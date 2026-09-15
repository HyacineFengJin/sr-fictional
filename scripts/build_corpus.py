#!/usr/bin/env python3
"""Preserve mechanical descriptions and mine traceable, unreviewed templates."""
import argparse
from collections import Counter
from decimal import Decimal
import hashlib
import html
import json
from pathlib import Path
import re
from crawl import ROOT, save

PARAM = re.compile(r'#(\d+)\[([a-z]\d*)\](%)?')
ELEMENTS = '物理|火|冰|雷|风|量子|虚数'
MECHANICAL = ('skills', 'ranks', 'skill_trees', 'enhanced', 'memosprite', 'unique')
TAGS = {
    'damage': r'造成.*伤害', 'heal': r'恢复.*生命|治疗', 'shield': r'护盾',
    'resource': r'能量|战技点|充能', 'buff': r'提高|提升|增加',
    'debuff': r'降低|负面效果|无法行动', 'action': r'行动提前|行动延后|回合不会结束|额外回合',
    'follow_up': r'追加攻击', 'summon': r'召唤|忆灵', 'duration': r'持续.*回合|回合结束',
    'limit': r'最多|上限|每回合|每次|无法|仅', 'condition': r'若|如果|当|时，|后，|前，',
}

def clean(value):
    value = re.sub(r'<[^>]+>', '', html.unescape(value or ''))
    value = re.sub(r'\\+n', '\n', value)
    return value.strip()

def render(template, params):
    warnings = []
    def sub(m):
        i, fmt, percent = int(m[1]) - 1, m[2], m[3]
        if i >= len(params) or not isinstance(params[i], (float, int)) or fmt not in ('i', 'f1', 'f2'):
            warnings.append(m[0])
            return m[0]
        value = Decimal(str(params[i])) * (100 if percent else 1)
        # Keep precision instead of silently rounding unsupported display semantics.
        number = format(value, 'f').rstrip('0').rstrip('.') if '.' in format(value, 'f') else str(value)
        return number + ('%' if percent else '')
    return PARAM.sub(sub, template), warnings

def walk(node, path=()):
    if isinstance(node, dict):
        for key in ('desc', 'point_desc'):
            if isinstance(node.get(key), str) and node[key].strip():
                yield path, node, key
        for key, value in node.items():
            if key != 'extra':  # glossary definitions are extracted separately
                yield from walk(value, path + (key,))
    elif isinstance(node, list):
        for i, value in enumerate(node):
            yield from walk(value, path + (str(i),))

def glossaries(node):
    if isinstance(node, dict):
        if isinstance(node.get('extra'), dict):
            yield from node['extra'].items()
        for key, value in node.items():
            if key != 'extra':
                yield from glossaries(value)
    elif isinstance(node, list):
        for value in node:
            yield from glossaries(value)

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--version', required=True)
    args = ap.parse_args()
    folder = ROOT / 'data' / args.version
    manifest = json.loads((folder / 'manifest.json').read_text())
    units, glossary, blocks = [], {}, {}
    characters, notices = [], []
    for source in manifest['characters']:
        if source['status'] != 'ok':
            continue
        cid = source['id']
        data = json.loads((folder / 'raw' / f'{cid}.json').read_text())
        char = {'id': cid, 'name': data['name'], 'path': data.get('base_type'), 'element': data.get('damage_type'), 'units': []}
        for category in MECHANICAL:
            for path, node, field in walk(data.get(category, {}), (category,)):
                text = clean(node[field])
                level_map = {str(k): v.get('param_list', []) for k, v in (node.get('level') or {}).items() if isinstance(v, dict)}
                params = node.get('param_list', node.get('param', [])) or []
                # Explicitly use level 1. All other levels remain available, no misleading "max" assumption.
                selected_level = '1' if '1' in level_map else (next(iter(level_map)) if level_map else None)
                if selected_level:
                    params = level_map[selected_level]
                rendered, unresolved = render(text, params)
                uid = f"{cid}/{'/'.join(path)}/{field}"
                unit = {'id': uid, 'character_id': cid, 'character_name': data['name'],
                        'category': category, 'variant': f'enhanced:{path[1]}' if category == 'enhanced' else 'base',
                        'json_path': '/' + '/'.join(path + (field,)),
                        'name': node.get('name') or node.get('point_name') or '/'.join(path),
                        'type': node.get('type'), 'type_name': node.get('type_name'), 'tag': node.get('tag'),
                        'text_template': text, 'text_level_1': rendered, 'rendered_level': selected_level,
                        'params': params, 'params_by_level': level_map,
                        'simple_desc': clean(node.get('simple_desc')), 'source_url': source['url'],
                        'page_url': source['page_url'], 'unresolved_params': unresolved,
                        'metadata': {k: node[k] for k in ('bp_need','bp_add','sp_base','show_stance_list','elation_priority_value','skill_combo_value_delta','status_add_list') if k in node}}
                units.append(unit)
                char['units'].append(uid)
                if unresolved or re.search(r'#\d+\[', rendered):
                    notices.append({'id': uid, 'unresolved': unresolved, 'text': rendered})
                # Split only at sentence boundaries: commas carry conditional scope.
                for sentence in re.findall(r'[^。；\n]+[。；]?', text):
                    actor_name = '开拓者' if data['name'] == '{NICKNAME}' else data['name']
                    general = sentence.replace(actor_name, '{actor}')
                    general = re.sub(r'(' + ELEMENTS + r')属性', '{element}属性', general)
                    general = PARAM.sub(lambda m: '{p' + m[1] + ('_pct' if m[3] else '') + '}', general)
                    key = hashlib.sha256(general.encode()).hexdigest()[:16]
                    block = blocks.setdefault(key, {'id': key, 'template': general, 'review_status': 'candidate',
                        'tags': [k for k, pattern in TAGS.items() if re.search(pattern, sentence)],
                        'slots': sorted(set(re.findall(r'\{([^{}]+)\}', general))), 'sources': [],
                        'cautions': ['句间指代、触发范围和专属机制需要人工确认，不能按标签直接执行。']})
                    block['sources'].append({'unit_id': uid, 'sentence': sentence})
            for key, item in glossaries(data.get(category, {})):
                if isinstance(item, dict):
                    desc = clean(item.get('desc'))
                    gkey = key + ':' + hashlib.sha256(desc.encode()).hexdigest()[:8]
                    g = glossary.setdefault(gkey, {'source_id': key, 'name': item.get('name'), 'description': desc,
                                                  'params': item.get('param', []), 'character_ids': []})
                    if cid not in g['character_ids']:
                        g['character_ids'].append(cid)
        characters.append(char)
        subset = [u for u in units if u['character_id'] == cid]
        # Each record has a provenance path and explicit level to remain reviewable.
        lines = [f"# {data['name']} · {cid}", '', f"来源：{source['page_url']}", f"数据版本：{args.version}；技能展示等级：1；其他等级见 JSON。", '']
        for u in subset:
            lines += [f"## {u['name']} · {u['type_name'] or u['category']}", f"路径：`{u['json_path']}`", '', u['text_level_1'], '']
        out = folder / 'text' / f'{cid}.md'
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text('\n'.join(lines), encoding='utf-8')
    save(folder / 'characters.json', characters)
    save(folder / 'units.json', units)
    save(folder / 'glossary.json', list(glossary.values()))
    ordered = sorted(blocks.values(), key=lambda b: (-len(b['sources']), b['id']))
    save(folder / 'block_candidates.json', ordered)
    stats = {'version': args.version, 'characters': len(characters), 'units': len(units),
             'categories': dict(Counter(u['category'] for u in units)),
             'sentence_occurrences': sum(len(b['sources']) for b in ordered),
             'unique_block_candidates': len(ordered), 'glossary_entries': len(glossary),
             'unresolved_count': len(notices), 'unresolved': notices,
             'notes': ['索引存在不等于已实装；保留来源版本。', '强化版本独立记录，不与基础版叠加。',
                       '候选模板未通过语义审核；模板相同不代表机制相同。', '原始数据保留全部等级、行迹属性节点和未建模字段。']}
    save(folder / 'report.json', stats)
    (folder / 'units.jsonl').write_text(''.join(json.dumps(u, ensure_ascii=False) + '\n' for u in units), encoding='utf-8')
    print(json.dumps({k:v for k,v in stats.items() if k != 'unresolved'}, ensure_ascii=False, indent=2))

if __name__ == '__main__':
    main()
