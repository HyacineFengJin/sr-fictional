#!/usr/bin/env python3
"""Import complete, traceable character modules from the cached nanoka JSON."""
import argparse
from collections import Counter, defaultdict
import copy
from decimal import Decimal, ROUND_HALF_UP
import json
from pathlib import Path

from build_corpus import clean, render
from crawl import ROOT, save

KINDS = {
    '普攻': 'basic_attack', '战技': 'skill', '终结技': 'ultimate',
    '天赋': 'talent', '秘技': 'technique', '忆灵技': 'memosprite_skill',
    '忆灵天赋': 'memosprite_talent', '欢愉技': 'elation_skill',
}
PATHS = {'Warrior': '毁灭', 'Rogue': '巡猎', 'Mage': '智识', 'Shaman': '同谐',
         'Warlock': '虚无', 'Knight': '存护', 'Priest': '丰饶',
         'Memory': '记忆', 'Elation': '欢愉'}
ELEMENTS = {'Physical': '物理', 'Fire': '火', 'Ice': '冰', 'Thunder': '雷',
            'Wind': '风', 'Quantum': '量子', 'Imaginary': '虚数'}
METADATA_FIELDS = ('sp_base', 'bp_need', 'bp_add', 'show_stance_list',
                   'elation_priority_value', 'skill_combo_value_delta')
TRACE_LABELS = {'additional_ability': '额外能力', 'stat_bonus': '属性行迹',
                'skill_upgrade': '技能升级节点', 'special_ability': '特殊能力节点',
                'unclassified': '待分类节点'}


def clone(value):
    return copy.deepcopy(value)


def ref(cid, path):
    return str(cid) + '/' + '/'.join(str(p) for p in path)


def source_ref(cid, path, source):
    return {'id': ref(cid, path), 'json_path': '/' + '/'.join(map(str, path)),
            'url': source.get('url'), 'page_url': source.get('page_url')}


def describe(cid, path, node, source, field='desc', level_map=None):
    """Retain raw markup, cleaned template, every parameter level and provenance."""
    if field not in node or node[field] is None:
        return None
    params_by_level = clone(level_map) if level_map is not None else {
        str(k): clone(v.get('param_list', []))
        for k, v in (node.get('level') or {}).items() if isinstance(v, dict)
    }
    params = clone(node.get('param_list', node.get('param', [])))
    selected_level = '1' if '1' in params_by_level else next(iter(params_by_level), None)
    selected_params = params_by_level[selected_level] if selected_level else params
    template = clean(node[field])
    rendered, unresolved = render(template, selected_params or [])
    return {'source_unit_id': ref(cid, path + (field,)),
            'source': source_ref(cid, path + (field,), source),
            'raw_template': node[field], 'text_template': template,
            'params': params, 'params_by_level': params_by_level,
            'rendered_level': selected_level, 'rendered_text': rendered,
            'unresolved_params': unresolved}


def field_value(node, field):
    """Missing, null, zero and sentinels must remain distinguishable."""
    return {'source_field': field, 'present': field in node,
            'raw': clone(node.get(field))}


def site_skill_points(node):
    """Mirror nanoka's display precedence, without asserting total battle income."""
    if node.get('bp_add') is not None:
        return '+' + str(node['bp_add'])
    need = node.get('bp_need')
    if isinstance(need, (int, float)) and need > 0:
        return '-' + str(need)
    return '—'


def site_toughness(raw):
    if not isinstance(raw, list):
        return None
    slots = []
    for index, value in enumerate(raw):
        converted = None
        if isinstance(value, (int, float)):
            number = (Decimal(str(value)) / 3).quantize(Decimal('.01'), rounding=ROUND_HALF_UP)
            converted = int(number) if number == number.to_integral_value() else float(number)
        slots.append({'slot': ('single_attack', 'aoe_attack', 'blast')[index] if index < 3 else 'unknown',
                      'label': ('单攻', '群攻', '扩散')[index] if index < 3 else f'未知槽{index}',
                      'raw': clone(value), 'site_display': converted})
    return slots


def skill_kind(node):
    if node.get('type_name') in KINDS:
        return KINDS[node['type_name']]
    if node.get('type') == 'MazeNormal':
        return 'overworld_attack'
    return 'unclassified'


def import_skill(cid, key, node, path, variant, owner, source):
    description = describe(cid, path, node, source)
    return {
        'id': ref(cid, path), 'source_id': clone(node.get('id', key)),
        'source_key': str(key), 'source': source_ref(cid, path, source),
        'source_unit_id': description['source_unit_id'] if description else None,
        'name': node.get('name'), 'owner': owner, 'variant': variant,
        'kind': skill_kind(node), 'source_type': node.get('type'),
        'type_name': node.get('type_name'), 'tag': node.get('tag'),
        'description': description,
        'simple_description': describe(cid, path, node, source, 'simple_desc'),
        'params_by_level': clone(description['params_by_level']) if description else {
            str(k): clone(v.get('param_list', [])) for k, v in node.get('level', {}).items()},
        'levels_raw': clone(node.get('level', {})),
        'metadata_raw': {k: clone(node[k]) for k in METADATA_FIELDS if k in node},
        'metadata_display': {
            'energy_generation': str(node['sp_base']) if node.get('sp_base') is not None else '—',
            'skill_points': site_skill_points(node),
            'toughness_reduction': site_toughness(node.get('show_stance_list')),
            'elation_participation_number': clone(node.get('elation_priority_value')),
            'note': '按来源网页算法换算；横杠不等于0，战技点显示不代表完整条件机制；削韧各槽原值÷3，完整列出网页隐藏的0槽。',
        },
        'mechanics': {
            'energy_generation': field_value(node, 'sp_base'),
            'skill_point_requirement': field_value(node, 'bp_need'),
            'skill_point_generation': field_value(node, 'bp_add'),
            'toughness_reduction': field_value(node, 'show_stance_list'),
            'elation_participation_number': field_value(node, 'elation_priority_value'),
        },
        'source_fields': {k: clone(v) for k, v in node.items()
                          if k not in ('desc', 'simple_desc', 'level')},
    }


def classify_trace(levels):
    nodes = [n for n in levels.values() if isinstance(n, dict)]
    if any(n.get('level_up_skill_id') for n in nodes):
        return 'skill_upgrade'
    if any(n.get('status_add_list') for n in nodes):
        return 'stat_bonus'
    if any(n.get('point_type') == 3 and n.get('point_desc') for n in nodes):
        return 'additional_ability'
    if any(n.get('point_desc') for n in nodes):
        return 'special_ability'
    return 'unclassified'


def import_trace(cid, key, levels, path, variant, source):
    first = next(iter(levels.values()), {})
    params_by_level = {str(k): clone(v.get('param_list', [])) for k, v in levels.items()}
    result = {
        'id': ref(cid, path), 'source_key': str(key),
        'source_id': first.get('point_id'), 'source': source_ref(cid, path, source),
        'variant': variant, 'name': first.get('point_name'),
        'kind': classify_trace(levels), 'params_by_level': params_by_level,
        'levels': {},
    }
    for level, node in levels.items():
        result['levels'][str(level)] = {
            'description': describe(cid, path + (str(level),), node, source,
                                    field='point_desc', level_map={str(level): node.get('param_list', [])}),
            'unlock': {k: clone(node[k]) for k in ('default_unlock', 'avatar_promotion_limit',
                        'avatar_level_limit', 'pre_point', 'material_list') if k in node},
            'level_up_skill_ids': clone(node.get('level_up_skill_id', [])),
            'stat_bonuses': clone(node.get('status_add_list', [])),
            'source_fields': clone(node),
        }
    return result


def import_named_description(cid, key, node, path, variant, source):
    return {'id': ref(cid, path), 'source_id': clone(node.get('id', key)),
            'source_key': str(key), 'source': source_ref(cid, path, source),
            'name': node.get('name'), 'variant': variant,
            'description': describe(cid, path, node, source),
            'source_fields': {k: clone(v) for k, v in node.items() if k != 'desc'}}


def import_character(data, source, version):
    cid = str(source['id'])
    basic_fields = ('name', 'desc', 'rarity', 'base_type', 'damage_type', 'sp_need', 'avatar_vo_tag')
    char = {
        'id': cid, 'name': data.get('name'),
        'display_name': '开拓者' if data.get('name') == '{NICKNAME}' else data.get('name'),
        'version': version, 'source': clone(source),
        'basic': {k: clone(data[k]) for k in basic_fields if k in data},
        'stats_by_promotion': clone(data.get('stats', {})),
        'variants': [], 'skills': [], 'traces': [], 'eidolons': [],
        'memosprites': [], 'unique_mechanics': [],
    }
    branches = [('base', (), data)] + [
        ('enhanced:' + str(k), ('enhanced', str(k)), node)
        for k, node in data.get('enhanced', {}).items()]
    for variant, prefix, branch in branches:
        char['variants'].append({
            'id': variant, 'source': source_ref(cid, prefix, source),
            'inherits': None,
            'note': '来源基础条目' if variant == 'base' else '来源强化条目；没有自动继承或合并基础模块',
            'source_fields': {} if variant == 'base' else {
                k: clone(v) for k, v in branch.items()
                if k not in ('skills', 'ranks', 'skill_trees', 'memosprite', 'unique')},
        })
        owner = {'kind': 'character', 'id': cid, 'name': data.get('name')}
        for key, skill in branch.get('skills', {}).items():
            char['skills'].append(import_skill(cid, key, skill, prefix + ('skills', str(key)),
                                                variant, owner, source))
        for key, levels in branch.get('skill_trees', {}).items():
            char['traces'].append(import_trace(cid, key, levels, prefix + ('skill_trees', str(key)),
                                               variant, source))
        for key, rank in branch.get('ranks', {}).items():
            item = import_named_description(cid, key, rank, prefix + ('ranks', str(key)), variant, source)
            item['rank'] = int(key) if str(key).isdigit() else key
            char['eidolons'].append(item)
        sprite = branch.get('memosprite')
        if sprite:
            sprite_id = ref(cid, prefix + ('memosprite',))
            raw_fields = {k: clone(v) for k, v in sprite.items() if k != 'skills'}
            char['memosprites'].append({
                'id': sprite_id, 'variant': variant, 'name': sprite.get('name'),
                'source': source_ref(cid, prefix + ('memosprite',), source),
                'source_fields': raw_fields,
                'stat_formulas_raw': {k: clone(v) for k, v in raw_fields.items()
                                      if k in ('hp_base', 'hp_inherit', 'hp_skill',
                                               'speed_base', 'speed_inherit', 'aggro')},
                'formula_note': '保留来源字面量与 #n 参数引用；不把忆灵属性假定为角色固定属性。',
            })
            sprite_owner = {'kind': 'memosprite', 'id': sprite_id, 'name': sprite.get('name')}
            for key, skill in sprite.get('skills', {}).items():
                char['skills'].append(import_skill(cid, key, skill,
                    prefix + ('memosprite', 'skills', str(key)), variant, sprite_owner, source))
        for key, unique in branch.get('unique', {}).items():
            char['unique_mechanics'].append(import_named_description(
                cid, key, unique, prefix + ('unique', str(key)), variant, source))
    return char


def raw_display(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'))


def display_field(node, name):
    if name not in node:
        return '缺失'
    if node[name] is None:
        return 'null（未填）'
    if name == 'bp_need' and node[name] == -1:
        return '-1（来源哨兵）'
    return raw_display(node[name])


def cell(value):
    return str(value).replace('|', '\\|').replace('\n', '<br>')


def unlock_display(unlock):
    labels = {'default_unlock': '默认解锁', 'avatar_promotion_limit': '突破要求',
              'avatar_level_limit': '角色等级要求', 'pre_point': '前置节点'}
    return '，'.join(f'{label}={raw_display(unlock[key])}'
                    for key, label in labels.items() if key in unlock)


def character_markdown(char):
    basic = char['basic']
    rarity_raw = str(basic.get('rarity', ''))
    rarity = rarity_raw[-1:] + '星' if rarity_raw.startswith('CombatPowerAvatarRarityType') else rarity_raw
    lines = [f"# {char['display_name']} · {char['id']}", '',
             f"来源：{char['source'].get('page_url')}；版本：{char['version']}", '',
             f"命途：{PATHS.get(basic.get('base_type'), basic.get('base_type'))}；"
             f"属性：{ELEMENTS.get(basic.get('damage_type'), basic.get('damage_type'))}；"
             f"稀有度：{rarity}；终结技资源需求原字段 sp_need：{raw_display(basic.get('sp_need'))}（资源类型需结合描述）。", '',
             '数值显示为来源原值。null、缺失、0、-1 分别保留，不能仅凭技能类型推定战技点收支。',
             '削韧列表顺序与换算见 [来源字段说明](../../../rules/source-fields.md)。描述使用技能 1 级；完整等级参数与升级材料见 [角色模块 JSON](../character_modules.json)。', '',
             '## 基本属性（全部突破阶段）', '',
             '| 突破阶段 | 生命基础 / 成长 | 攻击基础 / 成长 | 防御基础 / 成长 | 速度 | 暴击率 / 暴伤（原始比例） | 嘲讽 |',
             '|---|---|---|---|---|---|---|']
    for promotion, stats in char['stats_by_promotion'].items():
        lines.append('| ' + ' | '.join(cell(v) for v in [promotion,
            f"{stats.get('hp_base')} / {stats.get('hp_add')}",
            f"{stats.get('attack_base')} / {stats.get('attack_add')}",
            f"{stats.get('defence_base')} / {stats.get('defence_add')}",
            stats.get('speed_base'), f"{stats.get('critical_chance')} / {stats.get('critical_damage')}",
            stats.get('base_aggro')]) + ' |')
    for variant in char['variants']:
        vid = variant['id']
        skills = [s for s in char['skills'] if s['variant'] == vid]
        lines += ['', f'## 版本：{vid}', '', variant['note'], '',
                  '### 技能清单', '',
                  '| 来源技能 ID | 所有者 | 类型 | 名称 | 产出能量 sp_base | 战技点需求 bp_need | 战技点恢复 bp_add | 网页战技点显示 | 削韧显示（单攻 / 群攻 / 扩散）及原值 | 参演编号 |',
                  '|---|---|---|---|---|---|---|---|---|---|']
        for skill in skills:
            meta = skill['metadata_raw']
            owner_name = '开拓者' if skill['owner']['name'] == '{NICKNAME}' else skill['owner']['name']
            kind_name = skill['type_name'] or ('探索攻击' if skill['kind'] == 'overworld_attack' else skill['kind'])
            values = [skill['source_id'], owner_name, kind_name, skill['name']]
            values += [display_field(meta, k) for k in METADATA_FIELDS[:3]]
            toughness = skill['metadata_display']['toughness_reduction']
            display = ' / '.join(str(s['site_display']) for s in toughness) if toughness is not None else '—'
            values += [skill['metadata_display']['skill_points'],
                       display + '；原始 ' + display_field(meta, 'show_stance_list'),
                       display_field(meta, 'elation_priority_value')]
            lines.append('| ' + ' | '.join(cell(v) for v in values) + ' |')
        for skill in skills:
            desc = skill['description']
            if desc and desc['text_template']:
                lines += ['', f"#### {skill['name']} · {skill['source_id']}", '',
                          f"来源词块：`{desc['source_unit_id']}`；等级：{desc['rendered_level'] or '无等级字段'}；"
                          f"参数等级数：{len(skill['params_by_level'])}。", '', desc['rendered_text']]
            elif desc is None:
                lines += ['', f"#### {skill['name']} · {skill['source_id']}", '',
                          '来源没有提供描述；该技能以独立 ID 保留，没有自动复用同名技能文本。']
        sprites = [s for s in char['memosprites'] if s['variant'] == vid]
        for sprite in sprites:
            lines += ['', f"### 忆灵：{sprite['name']}", '', sprite['formula_note'], '',
                      '```json', json.dumps(sprite['stat_formulas_raw'], ensure_ascii=False, indent=2), '```']
        lines += ['', '### 行迹', '',
                  '| 节点 | 分类 | 名称 / 升级技能 | 等级数 | 解锁条件与前置依赖（逐等级） |',
                  '|---|---|---|---|---|']
        traces = [t for t in char['traces'] if t['variant'] == vid]
        for trace in traces:
            first = next(iter(trace['levels'].values()), {})
            unlock = '; '.join(f"L{k}: " + unlock_display(v['unlock'])
                               for k, v in trace['levels'].items())
            name = trace['name'] or raw_display(first.get('level_up_skill_ids'))
            lines.append('| ' + ' | '.join(cell(v) for v in [trace['source_id'],
                TRACE_LABELS[trace['kind']], name, len(trace['levels']), unlock]) + ' |')
        for trace in traces:
            for level, value in trace['levels'].items():
                if value['description']:
                    lines += ['', f"**{trace['name']} L{level}**：{value['description']['rendered_text']}", '']
                elif value['stat_bonuses']:
                    lines += ['', f"**{trace['name']} L{level}**：{raw_display(value['stat_bonuses'])}", '']
        lines += ['', '### 星魂', '']
        for eidolon in (e for e in char['eidolons'] if e['variant'] == vid):
            lines += [f"**{eidolon['rank']} · {eidolon['name']}**", '',
                      eidolon['description']['rendered_text'] if eidolon['description'] else '', '']
        for unique in (u for u in char['unique_mechanics'] if u['variant'] == vid):
            lines += [f"### 特殊模块：{unique['name']}", '',
                      unique['description']['rendered_text'] if unique['description'] else '', '']
    return '\n'.join(lines) + '\n'


def summarize(characters, version):
    skills = [s for c in characters for s in c['skills']]
    traces = [t for c in characters for t in c['traces']]
    duplicate_types = []
    for char in characters:
        groups = defaultdict(list)
        for skill in char['skills']:
            groups[(skill['variant'], skill['owner']['id'], skill['kind'])].append(skill['id'])
        duplicate_types.extend({'character_id': char['id'], 'variant': variant,
                                'owner_id': owner, 'kind': kind, 'skill_ids': ids}
                               for (variant, owner, kind), ids in groups.items() if len(ids) > 1)
    return {'version': version, 'characters': len(characters),
            'promotion_stages': sum(len(c['stats_by_promotion']) for c in characters),
            'skills': len(skills), 'skill_kinds': dict(Counter(s['kind'] for s in skills)),
            'traces': len(traces), 'trace_kinds': dict(Counter(t['kind'] for t in traces)),
            'trace_levels': sum(len(t['levels']) for t in traces),
            'eidolons': sum(len(c['eidolons']) for c in characters),
            'memosprites': sum(len(c['memosprites']) for c in characters),
            'enhanced_variants': sum(len(c['variants']) - 1 for c in characters),
            'unique_mechanics': sum(len(c['unique_mechanics']) for c in characters),
            'multiple_skills_same_kind_groups': len(duplicate_types),
            'multiple_skills_same_kind': duplicate_types,
            'metadata_presence': {field: dict(Counter(
                'missing' if field not in s['metadata_raw'] else raw_display(s['metadata_raw'][field])
                for s in skills)) for field in METADATA_FIELDS}}


def build(folder, version):
    manifest = json.loads((folder / 'manifest.json').read_text(encoding='utf-8'))
    characters = [import_character(
        json.loads((folder / 'raw' / f"{source['id']}.json").read_text(encoding='utf-8')),
        source, version) for source in manifest['characters'] if source['status'] == 'ok']
    report = summarize(characters, version)
    document = {'schema_version': '1.0', 'source_version': version,
                'model': 'source_character_modules', 'characters': characters}
    save(folder / 'character_modules.json', document)
    save(folder / 'character_modules_report.json', report)
    reports = folder / 'modules'
    reports.mkdir(parents=True, exist_ok=True)
    for char in characters:
        (reports / f"{char['id']}.md").write_text(character_markdown(char), encoding='utf-8')
    lines = ['# 角色模块索引', '', f"版本 {version} · {report['characters']} 个角色／形态条目。", '',
             f"{report['skills']} 条技能，{report['traces']} 个行迹节点，{report['trace_levels']} 个行迹等级记录，"
             f"{report['eidolons']} 个星魂，{report['memosprites']} 个忆灵，{report['enhanced_variants']} 个独立强化版本。", '',
             '同类型技能以独立 ID 保留，忆灵与角色具有不同 owner；强化版本不自动继承基础版。', '',
             '机器数据：[character_modules.json](character_modules.json)；统计：[character_modules_report.json](character_modules_report.json)；'
             '字段释义：[source-fields.md](../../rules/source-fields.md)。', '',
             '| ID | 角色 | 命途 | 技能 | 行迹 | 星魂 | 忆灵 |',
             '|---|---|---|---|---|---|---|']
    for char in characters:
        lines.append(f"| {char['id']} | [{char['display_name']}](modules/{char['id']}.md) | "
                     f"{PATHS.get(char['basic'].get('base_type'), char['basic'].get('base_type'))} | "
                     f"{len(char['skills'])} | {len(char['traces'])} | {len(char['eidolons'])} | {len(char['memosprites'])} |")
    (folder / 'character_modules.md').write_text('\n'.join(lines) + '\n', encoding='utf-8')
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--version', required=True)
    args = parser.parse_args()
    report = build(ROOT / 'data' / args.version, args.version)
    print(json.dumps({k: v for k, v in report.items() if k not in
                     ('metadata_presence', 'multiple_skills_same_kind')}, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
