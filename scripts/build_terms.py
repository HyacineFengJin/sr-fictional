#!/usr/bin/env python3
"""Build a scoped, source-backed terminology registry from the local corpus."""
import argparse
from collections import Counter, defaultdict
import hashlib
import json
from pathlib import Path
import re

from build_corpus import clean, render
from crawl import ROOT, save

MECHANICAL = ('skills', 'ranks', 'skill_trees', 'enhanced', 'memosprite', 'unique')
TEXT_FIELDS = ('desc', 'point_desc', 'simple_desc')
# These IDs were inspected in the downloaded source. Unknown extra IDs remain
# character-scoped until reviewed; an ID pattern alone is not semantic proof.
GLOBAL_GLOSSARY_IDS = {
    '10000000', '10000001', '10000002', '10000003', '10000004',
    '10000005', '10000006', '10000007', '10000009', '10000010',
    '10000011', '10000013', '10000014', '10000015', '10000016',
    '10000017', '10000018', '10000019', '10000020', '10000021',
    '10000022', '10000023', '10000024', '10000025', '10000026',
    '10000027', '10000028', '10000029', '10000033',
    '30000001', '30000002', '30000005', '30000011',
}
# Confirmed by the source definitions, including copies in other characters'
# tooltips (e.g. 昔涟 refers to 白厄's 毁伤). Occurrence is not ownership.
CHARACTER_GLOSSARY_OWNERS = {'10013071': '1307', '10014081': '1408', '10014082': '1408'}
KIND_LABELS = {
    'system_term': '通用术语（源定义）',
    'character_term': '角色术语（源定义）',
    'named_term': '命名词候选',
    'skill_name': '技能名',
    'trace_name': '行迹名',
    'eidolon_name': '星魂名',
    'unique_ability_name': '独有能力名',
    'memosprite_name': '忆灵名',
    'character_name': '角色／形态名',
}


def pointer(parts):
    return '/' + '/'.join(str(p).replace('~', '~0').replace('/', '~1') for p in parts)


def get_pointer(data, path):
    for part in path.strip('/').split('/'):
        part = part.replace('~1', '/').replace('~0', '~')
        data = data[int(part)] if isinstance(data, list) else data[part]
    return data


def walk_nodes(node, path=()):
    if isinstance(node, dict):
        yield path, node
        for key, value in node.items():
            yield from walk_nodes(value, path + (key,))
    elif isinstance(node, list):
        for i, value in enumerate(node):
            yield from walk_nodes(value, path + (str(i),))


def variant_for(path):
    return 'enhanced:' + str(path[1]) if len(path) > 1 and path[0] == 'enhanced' else 'base'


def digest(value):
    return hashlib.sha256(json.dumps(value, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:16]


def scope_for(record, path):
    data = record['data']
    return {'kind': 'character', 'character_id': str(record['id']),
            'character_name': '开拓者' if data['name'] == '{NICKNAME}' else clean(data['name']),
            'form_id': str(record['id']), 'path': data.get('base_type'),
            'element': data.get('damage_type'), 'variant': variant_for(path)}


def scope_key(scope):
    return ('global',) if scope['kind'] == 'global' else (scope['character_id'], scope['variant'])


def entity_kind(path):
    if len(path) > 1 and path[0] == 'enhanced':
        path = path[2:]
    if (len(path) == 2 and path[0] == 'skills') or (len(path) == 3 and path[:2] == ('memosprite', 'skills')):
        return 'skill_name'
    if len(path) == 2 and path[0] == 'ranks':
        return 'eidolon_name'
    if len(path) == 3 and path[0] == 'skill_trees':
        return 'trace_name'
    if len(path) == 2 and path[0] == 'unique':
        return 'unique_ability_name'
    if path == ('memosprite',):
        return 'memosprite_name'
    return None


def sentence_at(text, start, end):
    left = max(text.rfind('。', 0, start), text.rfind('；', 0, start), text.rfind('\n', 0, start)) + 1
    rights = [p for sep in ('。', '；', '\n') if (p := text.find(sep, end)) != -1]
    right = min(rights) + 1 if rights else len(text)
    return text[left:right].strip()


def build_registry(records, units, version, seeds=None):
    """Return a serializable registry; no network or writes are performed here.

    records: [{id, data, page_url, source_url}]; units: build_corpus output.
    Registry identities retain entity JSON paths, character forms and variants.
    """
    unit_index = {(str(u['character_id']), u['json_path']): u for u in units}
    records_by_id = {str(r['id']): r for r in records}
    terms, texts = {}, []
    exact = defaultdict(list)
    aliases = defaultdict(list)
    source_references = defaultdict(list)
    source_count = Counter()

    def provenance(record, path, field):
        cid = str(record['id'])
        jpath = pointer(path + (field,))
        unit = unit_index.get((cid, jpath)) or unit_index.get((cid, pointer(path + ('desc',))))
        return {'character_id': cid, 'variant': variant_for(path),
                'json_path': jpath, 'unit_id': unit['id'] if unit else None,
                'raw_file': f'raw/{cid}.json', 'page_url': record.get('page_url'),
                'source_url': record.get('source_url')}

    def add_term(name, kind, scope, identity, declaration=None):
        prefix = 'global' if scope['kind'] == 'global' else f"character:{scope['character_id']}:{scope['variant']}"
        tid = f'{prefix}:{kind}:{digest(identity)}'
        if tid not in terms:
            terms[tid] = {'id': tid, 'name': name, 'kind': kind, 'scope': scope,
                          'review_status': 'pending_semantic_review',
                          'evidence_status': 'source_declared' if declaration else 'candidate',
                          'aliases': [], 'definitions': [], 'declarations': [],
                          'mentions': [], 'definition_candidates': [],
                          'semantic_hints': [], 'candidate_target_ids': []}
            exact[(scope_key(scope), name)].append(tid)
        if declaration and declaration not in terms[tid]['declarations']:
            terms[tid]['declarations'].append(declaration)
        return terms[tid]

    for record in records:
        data = record['data']
        name = '开拓者' if data['name'] == '{NICKNAME}' else clean(data['name'])
        term = add_term(name, 'character_name', scope_for(record, ()), '/name',
                        provenance(record, (), 'name'))
        term['source_name'] = data['name']
        for category in MECHANICAL:
            for path, node in walk_nodes(data.get(category, {}), (category,)):
                scope = scope_for(record, path)
                if len(path) >= 2 and path[-2] == 'extra' and isinstance(node.get('name'), str):
                    source_id = str(path[-1])
                    glossary_scope = {'kind': 'global', 'version': version} if source_id in GLOBAL_GLOSSARY_IDS else scope
                    owner_id = CHARACTER_GLOSSARY_OWNERS.get(source_id)
                    if owner_id and owner_id in records_by_id and owner_id != str(record['id']):
                        # External references resolve to the owner's base form;
                        # the source contains no claim about an enhanced variant.
                        glossary_scope = scope_for(records_by_id[owner_id], ())
                    description = clean(node.get('desc'))
                    params = node.get('param', [])
                    kind = 'system_term' if glossary_scope['kind'] == 'global' else 'character_term'
                    term = add_term(clean(node['name']), kind, glossary_scope,
                                    [source_id, clean(node['name']), description, params],
                                    provenance(record, path, 'name'))
                    term['source_id'] = source_id
                    source_references[(scope_key(scope), clean(node['name']))].append(term['id'])
                    definition = {'kind': 'source_glossary_definition', 'text_template': description,
                                  'params': params, 'source': provenance(record, path, 'desc')}
                    definition['rendered_text'], definition['unresolved_params'] = render(description, params)
                    if definition not in term['definitions']:
                        term['definitions'].append(definition)
                elif (kind := entity_kind(path)):
                    field = 'point_name' if isinstance(node.get('point_name'), str) else 'name'
                    name = clean(node.get(field))
                    # Attribute nodes and skill-level upgrade labels belong to
                    # the character structure, not the named extra abilities.
                    if kind == 'trace_name' and not node.get('point_desc'):
                        name = ''
                    if name:
                        term = add_term(name, kind, scope, pointer(path), provenance(record, path, field))
                        term['skill_type'] = node.get('type_name') if kind == 'skill_name' else None
                        desc_field = 'point_desc' if 'point_desc' in node else 'desc'
                        if node.get(desc_field):
                            definition = {'kind': 'named_entity_description',
                                          'text_template': clean(node[desc_field]),
                                          'source': provenance(record, path, desc_field)}
                            unit = unit_index.get((str(record['id']), pointer(path + (desc_field,))))
                            if unit:
                                definition['params_by_level'] = unit.get('params_by_level', {})
                                definition['params'] = unit.get('params', [])
                            term['definitions'].append(definition)
                for field in TEXT_FIELDS:
                    if isinstance(node.get(field), str) and node[field].strip():
                        text = clean(node[field])
                        texts.append({'scope': scope, 'text': text, 'raw': node[field],
                                      'field': field, 'source': provenance(record, path, field)})

    # A small, explicit supplement supports unmarked names and sourced aliases.
    # Each entry must still be found verbatim in its cited raw source field.
    for seed in seeds or []:
        cid = str(seed['character_id'])
        if cid not in records_by_id:
            continue
        record = records_by_id[cid]
        path = seed['source_json_path']
        evidence = clean(get_pointer(record['data'], path))
        if seed['name'] not in evidence:
            raise ValueError(f"Term seed {seed['name']} is absent from {cid}{path}")
        parts = tuple(path.strip('/').split('/'))
        scope = scope_for(record, parts)
        source = provenance(record, parts[:-1], parts[-1])
        if seed.get('alias_of'):
            targets = exact.get((scope_key(scope), seed['alias_of']), [])
            if len(targets) != 1:
                raise ValueError(f"Alias target is not unique: {seed['alias_of']}")
            term = terms[targets[0]]
            term['aliases'].append({'name': seed['name'], 'source': source,
                                    'review_status': 'manually_linked'})
            aliases[(scope_key(scope), seed['name'])].append(term['id'])
        else:
            term = add_term(seed['name'], 'named_term', scope, seed['name'])
            term['discovery_method'] = 'source_checked_seed'
            term['definition_candidates'].append({'text': evidence, 'source': source,
                                                  'reason': 'manual_seed_context'})

    def resolve(name, scope):
        local = (exact.get((scope_key(scope), name), []) + aliases.get((scope_key(scope), name), [])
                 + source_references.get((scope_key(scope), name), []))
        declared = [tid for tid in local if terms[tid]['kind'] != 'named_term']
        if declared:
            return sorted(set(declared))
        global_terms = exact.get((('global',), name), [])
        return sorted(set(global_terms or local))

    for doc in texts:
        text, scope = doc['text'], doc['scope']
        occurrences = {}
        for match in re.finditer(r'【([^【】\n]+)】', text):
            occurrences[(match[1], match.start(1), match.end(1))] = 'bracketed'
        # Underlining denotes a tooltip reference in this source, but missing
        # tooltip definitions are still candidates rather than invented facts.
        for match in re.finditer(r'<u>(.*?)</u>', doc['raw'], flags=re.S):
            name = clean(match[1])
            if name:
                for found in re.finditer(re.escape(name), text):
                    occurrences.setdefault((name, found.start(), found.end()), 'underlined')
        # Known shared vocabulary and declared sprites can appear unmarked.
        search_names = {name for (key, name), ids in exact.items()
                        if key in (('global',), scope_key(scope))
                        and any(terms[tid]['kind'] in ('system_term', 'character_term', 'memosprite_name')
                                or terms[tid].get('discovery_method') == 'source_checked_seed' for tid in ids)}
        search_names.update(name for key, name in aliases if key == scope_key(scope))
        search_names.update(name for key, name in source_references if key == scope_key(scope))
        for name in search_names:
            for match in re.finditer(re.escape(name), text):
                occurrences.setdefault((name, match.start(), match.end()), 'known_name')
        for (name, start, end), notation in sorted(occurrences.items(), key=lambda x: (x[0][1], x[0][0])):
            targets = resolve(name, scope)
            if len(targets) == 1:
                term = terms[targets[0]]
            else:
                term = add_term(name, 'named_term', scope, name)
                term.setdefault('discovery_method', 'marked_text')
                term['candidate_target_ids'] = sorted(set(term['candidate_target_ids'] + targets))
            excerpt = sentence_at(text, start, end)
            mention = {'surface': name, 'notation': notation, 'span': [start, end],
                       'excerpt': excerpt, 'source': doc['source']}
            if mention not in term['mentions']:
                term['mentions'].append(mention)
                source_count[notation] += 1
            if term['kind'] == 'named_term':
                # These are clues to review, never executable classifications.
                hints = []
                escaped = re.escape(name)
                if re.search(r'【' + escaped + r'】状态', excerpt):
                    hints.append('explicit_state_wording')
                if re.search(r'(?:境界|结界)【' + escaped + r'】', excerpt):
                    hints.append('field_wording')
                if re.search(r'(?:施放|发动|释放)【' + escaped + r'】', excerpt):
                    hints.append('action_name_wording')
                if re.search(r'(?:点|层|个)【' + escaped + r'】', excerpt):
                    hints.append('counted_resource_wording')
                if hints:
                    term['semantic_hints'] = sorted(set(term['semantic_hints'] + hints))
                    candidate = {'text': excerpt, 'source': doc['source'], 'reason': 'lexical_context_only'}
                    if candidate not in term['definition_candidates']:
                        term['definition_candidates'].append(candidate)

    ordered = sorted(terms.values(), key=lambda t: (t['scope'].get('character_id', ''),
                     t['scope'].get('variant', ''), t['kind'], t['name'], t['id']))
    stats = {'terms': len(ordered), 'by_kind': dict(sorted(Counter(t['kind'] for t in ordered).items())),
             'mentions': sum(len(t['mentions']) for t in ordered), 'mention_notation': dict(source_count),
             'source_definition_terms': sum(bool(t['definitions']) for t in ordered if t['kind'].endswith('_term')),
             'ambiguous_names': sum(bool(t['candidate_target_ids']) for t in ordered),
             'characters': len(records)}
    return {'schema_version': 1, 'source_version': version, 'stats': stats, 'terms': ordered,
            'coverage': ['机械描述、简述、extra 释义中的【词】和下划线引用；显式角色、技能、星魂、行迹和忆灵名称。',
                         '已知通用词和忆灵名补充无标记提及；无标记角色专属名称仅提取显式种子，不能视作穷尽。',
                         '词条分类记录来源身份；全部机制含义仍待语义审核，不可据括号自动执行。']}


def md_escape(text):
    return str(text).replace('|', '\\|').replace('\n', '<br>')


def write_markdown(registry, output):
    lines = ['# 研究用名称与术语索引', '', f"数据版本：{registry['source_version']}。含技能、忆灵等名称候选，不等同于原站下划线术语；原站明确释义见 `site_terms.md`。详见同目录 `terms.json` 的来源、参数、提及与审核状态。", '',
             '名称相同不表示机制相同。角色／形态与强化版分别列出；命名词候选不会自动认定为状态、资源或新机制。', '',
             '| 类别 | 数量 |', '| --- | ---: |']
    for kind, count in registry['stats']['by_kind'].items():
        lines.append(f'| {KIND_LABELS[kind]} | {count} |')
    lines += ['', '## 通用术语：已有源定义', '', '| 名称 | 来源术语 ID | 定义 |', '| --- | --- | --- |']
    for term in registry['terms']:
        if term['kind'] == 'system_term':
            definition = term['definitions'][0]
            link = definition['source']['page_url']
            lines.append(f"| {md_escape(term['name'])} | {term['source_id']} | {md_escape(definition['rendered_text'])} [来源]({link}) |")
    groups = defaultdict(list)
    for term in registry['terms']:
        if term['scope']['kind'] == 'character':
            groups[(term['scope']['character_id'], term['scope']['variant'])].append(term)
    for (cid, variant), terms in sorted(groups.items()):
        scope = terms[0]['scope']
        lines += ['', f"## {scope['character_name']} · {cid} · {scope['path']}／{scope['element']} · {variant}", '']
        for kind in ('memosprite_name', 'character_term', 'named_term', 'skill_name', 'trace_name', 'eidolon_name', 'unique_ability_name'):
            subset = [t for t in terms if t['kind'] == kind]
            if not subset:
                continue
            lines += [f'### {KIND_LABELS[kind]}', '']
            if kind == 'character_term':
                for term in subset:
                    definition = term['definitions'][0]
                    lines += [f"- **{term['name']}**（`{term['source_id']}`）：{definition['rendered_text']}"]
            elif kind == 'named_term':
                lines += ['| 名称 | 提及数 | 待审线索 | 首次来源 |', '| --- | ---: | --- | --- |']
                labels = {'explicit_state_wording': '原文有“状态”', 'field_wording': '原文有“境界／结界”',
                          'action_name_wording': '原文有“施放／发动”', 'counted_resource_wording': '原文有“点／层／个”'}
                for term in subset:
                    first = (term['mentions'] or term['definition_candidates'])[0]['source']
                    hint = '；'.join(labels[h] for h in term['semantic_hints']) or '仅名称证据'
                    if term['candidate_target_ids']:
                        hint += '；引用歧义'
                    lines.append(f"| {md_escape(term['name'])} | {len(term['mentions'])} | {hint} | `{first['json_path']}` |")
            else:
                for term in subset:
                    qualifier = f" · {term['skill_type']}" if term.get('skill_type') else ''
                    alias = '；别名：' + '、'.join(a['name'] for a in term['aliases']) if term['aliases'] else ''
                    path = term['declarations'][0]['json_path']
                    lines.append(f"- {term['name']}{qualifier}{alias}（`{path}`）")
    lines += ['', '## 覆盖范围', ''] + ['- ' + note for note in registry['coverage']]
    output.write_text('\n'.join(lines) + '\n', encoding='utf-8')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--version', required=True)
    args = parser.parse_args()
    folder = ROOT / 'data' / args.version
    manifest = json.loads((folder / 'manifest.json').read_text())
    units = json.loads((folder / 'units.json').read_text())
    records = [{'id': str(entry['id']),
                'data': json.loads((folder / 'raw' / f"{entry['id']}.json").read_text()),
                'page_url': entry['page_url'], 'source_url': entry['url']}
               for entry in manifest['characters'] if entry['status'] == 'ok']
    seeds = json.loads((ROOT / 'rules' / 'term_seeds.json').read_text())
    registry = build_registry(records, units, args.version, seeds)
    save(folder / 'terms.json', registry)
    write_markdown(registry, folder / 'terms.md')
    print(json.dumps(registry['stats'], ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
