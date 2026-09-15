#!/usr/bin/env python3
"""Validate a small explicit effect DSL and render a fictional kit deterministically."""
import argparse
import json
import math
from pathlib import Path
from crawl import ROOT, save
from character_rules import KINDS, validate_character

RULES = json.loads((ROOT / 'rules/blocks.json').read_text())

def number(value, key):
    if type(value) not in (int, float) or not math.isfinite(value) or value < 0:
        raise ValueError(f'{key}: 必须是有限非负数')
    if key == 'duration' and (not isinstance(value, int) or value < 1):
        raise ValueError('duration: 必须是正整数')

def compile_rule(skill, actor, actors=None):
    """Compile one ordered rule shared by skills, trace abilities, and eidolons."""
    enums = RULES['enums']
    sid = skill['id']
    if skill.get('trigger') not in enums['trigger']:
        raise ValueError(f'{sid}: 不支持的触发器，需新增定义并审核')
    if not isinstance(skill.get('effects'), list) or not skill['effects']:
        raise ValueError(f'{sid}: 至少需要一个效果')
    sentences = []
    for effect in skill['effects']:
        block = RULES['blocks'].get(effect.get('block'))
        if not block:
            raise ValueError(f"未知效果 {effect.get('block')}，请新建模块并审核")
        expected = set(block['slots']) | {'block'}
        if 'stat_source' in effect:
            if effect['block'] not in ('damage','heal','shield'):
                raise ValueError('该效果不支持倍率属性来源')
            expected.add('stat_source')
        if set(effect) != expected:
            raise ValueError(f"{sid}/{effect['block']}: 字段必须为 {block['slots']}")
        target = effect['target']
        if target not in enums['target']:
            raise ValueError(f'无效目标 {target}')
        side = 'enemy' if target.startswith('enemy_') else 'ally'
        if side != block['target_side']:
            raise ValueError(f"{effect['block']} 与目标阵营不匹配")
        values = {'actor': actor}
        if effect.get('stat_source', 'owner') != 'owner':
            if not actors or effect['stat_source'] not in actors:
                raise ValueError('未定义的倍率属性来源')
            values['actor'] = actors[effect['stat_source']]
        for key, value in effect.items():
            if key in ('block', 'stat_source'):
                continue
            if key in enums:
                if value not in enums[key]:
                    raise ValueError(f'不支持的 {key}: {value}')
                values[key] = enums[key][value] if isinstance(enums[key], dict) else value
            else:
                number(value, key)
                values[key] = value
        sentences.append(block['template'].format(**values))
    prefix = enums['trigger'][skill['trigger']]
    if skill.get('kind') == '秘技' and skill['trigger'] == 'battle_start':
        prefix = '使用秘技后，下一次进入战斗时，'
    text = prefix + ''.join(sentences)
    if 'limit' in skill:
        limit = skill['limit']
        if set(limit) != {'times','window'} or limit['window'] != 'caster_turn' or type(limit['times']) is not int or limit['times'] < 1:
            raise ValueError('触发限制需正整数 times 与 window=caster_turn')
        text += f"该效果在自身每两个相邻回合开始时刻之间最多触发{limit['times']}次，战斗开始至自身首次回合开始也按同一上限计算。"
    if skill['trigger'] == 'after_self_heal' and 'limit' not in skill:
        raise ValueError('自动触发效果必须声明频率上限')
    return text

def compile_character(character):
    version = character.get('schema_version')
    if version == '0.2':
        validate_character(character)
    elif version != '0.1':
        raise ValueError('不支持的 schema_version')
    if character.get('fictional') is not True or not character.get('name'):
        raise ValueError('必须声明 fictional=true，并填写 name')
    enums = RULES['enums']
    if character.get('element') not in enums['element']:
        raise ValueError('角色属性不受当前原型支持')
    skills = character.get('skills')
    if not isinstance(skills, list) or not skills:
        raise ValueError('skills 必须是非空数组')
    ids, output = set(), []
    for skill in skills:
        sid = skill['id']
        if sid in ids:
            raise ValueError(f'重复技能 ID: {sid}')
        ids.add(sid)
        if skill.get('trigger') not in enums['trigger']:
            raise ValueError(f'{sid}: 不支持的触发器，需新增定义并审核')
        if skill.get('kind') not in KINDS or not skill.get('name'):
            raise ValueError(f'{sid}: 技能类型或名称无效')
        if not isinstance(skill.get('effects'), list) or not skill['effects']:
            raise ValueError(f'{sid}: 至少需要一个效果')
        owner = skill.get('owner', 'character')
        actor = character['name'] if owner == 'character' else next(c['name'] for c in character['companions'] if c['id'] == owner)
        actors = {'character': character['name'], **{c['id']: c['name'] for c in character.get('companions', [])}}
        text = compile_rule(skill, actor, actors)
        item = {'id': sid, 'name': skill['name'], 'kind': skill['kind'], 'text': text}
        if version == '0.2':
            item.update({key: skill[key] for key in ('owner','form','level','max_level','term_refs','energy','skill_points','toughness','participation_number')})
        output.append(item)
    return output

def compile_module(character):
    output = {**character, 'compiled_skills': compile_character(character)}
    names = {s['id']: s['name'] for s in character['skills']}
    for category in ('traces', 'eidolons'):
        result = []
        for node in character.get(category, []):
            actors = {'character': character['name'], **{c['id']: c['name'] for c in character.get('companions', [])}}
            parts = [compile_rule(rule, character['name'], actors) for rule in node['rules']]
            parts.extend(f"{b['property']}增加{b['value']}（{b['unit']}）。" for b in node['stat_bonuses'])
            parts.extend(f"【{names[u['skill_id']]}】（{u['skill_id']}）等级提高{u['delta']}，最多不超过{u['cap']}级。" for u in node['skill_upgrades'])
            result.append({**node, 'text': ''.join(parts)})
        output['compiled_' + category] = result
    return output

def metadata_lines(skill):
    if 'energy' not in skill:
        return ['旧版样例：未声明技能元数据。']
    def value(n):
        return '未知' if n is None else str(n)
    energy, points = skill['energy'], skill['skill_points']
    result = [f"拥有者：`{skill['owner']}`；等级：{skill['level']}/{skill['max_level']}；形态：{skill['form']['label']}。",
              f"可用条件：{skill['form']['availability']}",
              f"能量产出：{value(energy['gain'])}；消耗：{value(energy['cost'])}；结算口径：{energy['gain_basis']}；接收者：{energy['recipient']}。{energy['notes']}",
              f"战技点消耗：{value(points['cost'])}；恢复：{value(points['gain'])}；时点：{points['timing']}。{points['notes']}"]
    toughness = skill['toughness']
    parts = [f"{e['target']}={e['amount']}（{e['basis']}" + (f"，{e['hits']}段" if e['hits'] else '') + '）' for e in toughness['entries']]
    result.append('削韧（游戏显示单位）：' + ('；'.join(parts) if parts else {'none':'无','unknown':'未知'}[toughness['status']]) + '。' + toughness['notes'])
    if skill['participation_number'] is not None:
        result.append(f"参演编号：{skill['participation_number']}。")
    return result

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('file', type=Path)
    ap.add_argument('--out', type=Path, default=ROOT / 'output')
    args = ap.parse_args()
    character = json.loads(args.file.read_text())
    module = compile_module(character)
    skills = module['compiled_skills']
    save(args.out / 'character.json', module)
    lines = [f"# {character['name']} · 虚构角色", '', f"{character['element']} / {character.get('path', '')}", '',
             '模块组合演示。数值未经过平衡测试；元数据参与校验和展示，尚未执行战斗模拟。', '']
    if 'base_attributes' in character:
        lines += ['## 基本属性', '', '| 属性 | 数值 |', '| --- | --- |']
        lines += [f'| {k} | {v} |' for k, v in character['base_attributes'].items() if k != 'other'] + ['']
        if character['base_attributes']['other']:
            lines += [json.dumps(character['base_attributes']['other'], ensure_ascii=False), '']
        lines += ['## 专有名词', '']
        lines += [f"- **{t['name']}**（`{t['id']}` / {t['kind']}）：{t['description']}" for t in character['terms']]
        lines += ['']
        if character['companions']:
            lines += ['## 忆灵与召唤物', '']
            for c in character['companions']:
                lines += [f"**{c['name']}**（`{c['id']}`）：{json.dumps(c['attributes'], ensure_ascii=False)}", '']
    for skill in skills:
        lines += [f"## {skill['kind']} · {skill['name']} · {skill['id']}", '', skill['text'], '']
        lines += [f'- {line}' for line in metadata_lines(skill)] + ['']
    for category, title in [('traces', '行迹'), ('eidolons', '星魂')]:
        lines += [f'## {title}', '']
        for node in module['compiled_' + category]:
            label = f"第{node['rank']}魂" if 'rank' in node else node['kind']
            lines += [f"### {node['name']} · {label} · {node['id']}", '', node['text'], '']
            if 'unlock' in node:
                lines += ['解锁条件：' + json.dumps(node['unlock'], ensure_ascii=False), '']
    (args.out / 'character.md').write_text('\n'.join(lines), encoding='utf-8')
    print(args.out / 'character.md')

if __name__ == '__main__':
    main()
