"""Authoring schema v0.2 and semantic checks, using only the standard library."""
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
KINDS = ['普攻', '战技', '终结技', '天赋', '秘技', '忆灵技', '忆灵天赋', '欢愉技', '场外攻击']

def validate_schema(value, schema, root=None, path='$'):
    """Validate the JSON Schema keywords used by our bundled schema (not a general validator)."""
    root = root or schema
    if '$ref' in schema:
        target = root
        for key in schema['$ref'][2:].split('/'):
            target = target[key]
        return validate_schema(value, target, root, path)
    types = schema.get('type', [])
    types = [types] if isinstance(types, str) else types
    checks = {'object': isinstance(value, dict), 'array': isinstance(value, list),
              'string': isinstance(value, str), 'boolean': type(value) is bool,
              'integer': type(value) is int, 'number': type(value) in (int, float) and math.isfinite(value),
              'null': value is None}
    if types and not any(checks[t] for t in types):
        raise ValueError(f'{path}: 需要 {types}')
    if 'enum' in schema and value not in schema['enum']:
        raise ValueError(f'{path}: 不在允许值 {schema["enum"]} 中')
    if 'const' in schema and (value != schema['const'] or type(value) is not type(schema['const'])):
        raise ValueError(f'{path}: 必须为 {schema["const"]}')
    if type(value) in (int, float):
        for key, ok in [('minimum', lambda n: value >= n), ('maximum', lambda n: value <= n)]:
            if key in schema and not ok(schema[key]):
                raise ValueError(f'{path}: 超出 {key}={schema[key]}')
    if isinstance(value, str) and len(value) < schema.get('minLength', 0):
        raise ValueError(f'{path}: 字符串太短')
    if isinstance(value, dict):
        for field in schema.get('required', []):
            if field not in value:
                raise ValueError(f'{path}: 缺少 {field}')
        for key, item in value.items():
            child = schema.get('properties', {}).get(key)
            if child is None:
                if schema.get('additionalProperties') is False:
                    raise ValueError(f'{path}: 不支持字段 {key}')
                if isinstance(schema.get('additionalProperties'), dict):
                    child = schema['additionalProperties']
            if child is not None:
                validate_schema(item, child, root, f'{path}.{key}')
    if isinstance(value, list):
        if len(value) < schema.get('minItems', 0) or len(value) > schema.get('maxItems', math.inf):
            raise ValueError(f'{path}: 数组长度不符合规则')
        if schema.get('uniqueItems') and len({json.dumps(v, sort_keys=True) for v in value}) != len(value):
            raise ValueError(f'{path}: 不允许重复值')
        for i, item in enumerate(value):
            validate_schema(item, schema.get('items', {}), root, f'{path}[{i}]')

def unique(items, field, label):
    keys = [v[field] for v in items]
    if len(keys) != len(set(keys)):
        raise ValueError(f'{label}: {field} 重复')
    return set(keys)

def validate_character(character):
    schema = json.loads((ROOT / 'rules/character.schema.json').read_text())
    validate_schema(character, schema)
    skills = character['skills']
    skill_ids = unique(skills, 'id', '技能')
    term_ids = unique(character['terms'], 'id', '专有名词')
    catalogs = {}
    for term in character['terms']:
        source_id, version = term['source_term_id'], term['source_catalog_version']
        if (source_id is None) != (version is None):
            raise ValueError('来源术语 ID 与目录版本必须成对填写')
        if version is not None:
            if not all(c.isdigit() or c == '.' for c in version) or not version[0].isdigit():
                raise ValueError('无效的术语目录版本')
            if version not in catalogs:
                file = ROOT / 'data' / version / 'terms.json'
                if not file.is_file():
                    raise ValueError('来源术语目录未下载')
                catalogs[version] = {t['id'] for t in json.loads(file.read_text())['terms']}
            if source_id not in catalogs[version]:
                raise ValueError('来源术语 ID 不存在于指定版本')
    companion_ids = unique(character['companions'], 'id', '召唤物')
    if 'character' in companion_ids:
        raise ValueError('character 是保留的拥有者 ID')
    owners = {'character'} | companion_ids
    companions = {c['id']: c for c in character['companions']}
    systems = set(character['systems'])
    if character['path'] == '记忆' and 'memory' not in systems:
        raise ValueError('记忆命途必须声明 memory 系统')
    if character['path'] == '欢愉' and 'elation' not in systems:
        raise ValueError('欢愉命途必须声明 elation 系统')
    if any(c['kind'] == 'memosprite' for c in companions.values()) and 'memory' not in systems:
        raise ValueError('忆灵需要声明 memory 系统')
    for c in companions.values():
        if c['term_id'] not in term_ids:
            raise ValueError(f"{c['id']}: 忆灵/召唤物名称必须引用已定义专有名词")
    if 'memory' in systems:
        if not any(c['kind'] == 'memosprite' for c in companions.values()):
            raise ValueError('memory 系统需要至少一个忆灵')
        for c in companions.values():
            if c['kind'] == 'memosprite':
                kinds = {s['kind'] for s in skills if s['owner'] == c['id']}
                if not {'忆灵技', '忆灵天赋'} <= kinds:
                    raise ValueError(f"{c['id']}: 需要忆灵技与忆灵天赋数组条目")
    if 'elation' in systems and not any(s['kind'] == '欢愉技' for s in skills):
        raise ValueError('elation 系统需要至少一个欢愉技')
    for s in skills:
        sid = s['id']
        if s['owner'] not in owners:
            raise ValueError(f'{sid}: 未定义的技能拥有者')
        if s['level'] > s['max_level']:
            raise ValueError(f'{sid}: 技能等级超过上限')
        if s['kind'] in ('忆灵技', '忆灵天赋'):
            if s['owner'] not in companions or companions[s['owner']]['kind'] != 'memosprite':
                raise ValueError(f'{sid}: 忆灵技能必须属于忆灵')
        if s['kind'] == '欢愉技':
            if 'elation' not in systems or s['participation_number'] is None:
                raise ValueError(f'{sid}: 欢愉技需要 elation 系统与参演编号')
        elif s['participation_number'] is not None:
            raise ValueError(f'{sid}: 只有欢愉技可以填写参演编号')
        for ref in s['form']['replaces'] + ([s['form']['shares_level_with']] if s['form']['shares_level_with'] is not None else []):
            if ref not in skill_ids or ref == sid:
                raise ValueError(f'{sid}: 技能形态引用无效 {ref}')
        if set(s['term_refs']) - term_ids:
            raise ValueError(f'{sid}: 引用了未定义专有名词')
        if s['energy']['gain_basis'] == 'none' and s['energy']['gain'] != 0:
            raise ValueError(f'{sid}: 无能量产出必须明确 gain=0')
        if s['skill_points']['timing'] == 'none' and (s['skill_points']['cost'] != 0 or s['skill_points']['gain'] != 0):
            raise ValueError(f'{sid}: 无战技点结算必须明确 cost=gain=0')
        toughness = s['toughness']
        if (toughness['status'] == 'specified') != bool(toughness['entries']):
            raise ValueError(f'{sid}: 削韧状态与数值明细不匹配')
        for entry in toughness['entries']:
            if entry['basis'] == 'per_hit' and entry['hits'] is None:
                raise ValueError(f'{sid}: 每段削韧需声明段数')
            if entry['basis'] != 'per_hit' and entry['hits'] is not None:
                raise ValueError(f'{sid}: 总削韧不能再次填写段数')
    # Shared level references form a DAG; replacement links may be reversible state switches.
    by_id = {s['id']: s for s in skills}
    for s in skills:
        seen, current = set(), s['id']
        while current is not None:
            if current in seen:
                raise ValueError('共享技能等级不能循环引用')
            seen.add(current)
            current = by_id[current]['form']['shares_level_with']
        ref = s['form']['shares_level_with']
        if ref is not None and (s['level'], s['max_level']) != (by_id[ref]['level'], by_id[ref]['max_level']):
            raise ValueError('共享等级的形态必须有相同当前等级与基础等级上限')
    trace_ids = unique(character['traces'], 'id', '行迹')
    unique(character['eidolons'], 'id', '星魂')
    unique(character['eidolons'], 'rank', '星魂')
    for node in character['traces'] + character['eidolons']:
        if set(node['term_refs']) - term_ids:
            raise ValueError(f"{node['id']}: 引用了未定义专有名词")
        unique(node['rules'], 'id', node['id'])
        unique(node['skill_upgrades'], 'skill_id', node['id'])
        if not any(node[k] for k in ('rules','stat_bonuses','skill_upgrades')):
            raise ValueError(f"{node['id']}: 行迹或星魂不能是空条目")
        for upgrade in node['skill_upgrades']:
            if upgrade['skill_id'] not in skill_ids:
                raise ValueError('等级加成引用了不存在的技能 ID')
            if upgrade['cap'] < by_id[upgrade['skill_id']]['level']:
                raise ValueError('等级加成上限低于当前技能等级')
    for node in character['traces']:
        if set(node['unlock']['requires']) - trace_ids or node['id'] in node['unlock']['requires']:
            raise ValueError(f"{node['id']}: 行迹前置引用无效")
        contents = {'extra_ability': bool(node['rules']), 'stat_bonus': bool(node['stat_bonuses']),
                    'skill_upgrade': bool(node['skill_upgrades'])}
        if not contents[node['kind']] or any(present for kind, present in contents.items() if kind != node['kind']):
            raise ValueError('行迹类别与内容不匹配')
    graph = {n['id']: n['unlock']['requires'] for n in character['traces']}
    def visit(key, stack, done):
        if key in stack:
            raise ValueError('行迹前置依赖不能有环')
        if key not in done:
            for parent in graph[key]:
                visit(parent, stack | {key}, done)
            done.add(key)
    done = set()
    for key in graph:
        visit(key, set(), done)
    effects = [effect for s in skills for effect in s['effects']]
    effects += [effect for node in character['traces'] + character['eidolons'] for rule in node['rules'] for effect in rule['effects']]
    for effect in effects:
        if 'stat_source' in effect:
            if effect['block'] not in ('damage','heal','shield') or effect['stat_source'] not in owners | {'owner'}:
                raise ValueError('倍率属性来源必须引用角色、拥有者或已定义的召唤物，且效果必须有属性倍率')
    return character
