import copy
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from build_terms import build_registry, clean, get_pointer


def fixture(cid, name='甲'):
    return {'id': str(cid), 'page_url': f'https://example.test/{cid}/',
            'source_url': f'https://example.test/{cid}.json',
            'data': {'name': name, 'base_type': 'Memory', 'damage_type': 'Ice',
                     'skills': {'a': {'name': '发动一式', 'type_name': '普攻', 'desc': '获得【微光】。'}},
                     'memosprite': {'name': '小光', 'skills': {
                         'b': {'name': '光辉', 'type_name': '忆灵技', 'desc': '施放【光辉】。'}}}}}


class TerminologyTests(unittest.TestCase):
    def test_same_name_keeps_character_and_enhancement_scope(self):
        first, second = fixture(1), fixture(2)
        first['data']['enhanced'] = {'1': {'skills': {'a': {
            'name': '发动一式', 'type_name': '普攻', 'desc': '获得【微光】状态。'}}}}
        registry = build_registry([first, second], [], 'test')
        names = [t for t in registry['terms'] if t['name'] == '微光']
        self.assertEqual(len(names), 3)
        self.assertEqual(len({t['id'] for t in names}), 3)
        for term in names:
            self.assertEqual(term['kind'], 'named_term')
            self.assertEqual(term['definitions'], [])
            self.assertTrue(all(m['source']['character_id'] == term['scope']['character_id']
                                and m['source']['variant'] == term['scope']['variant'] for m in term['mentions']))

    def test_brackets_bind_to_skill_and_do_not_create_state(self):
        record = fixture(1)
        registry = build_registry([record], [], 'test')
        terms = [t for t in registry['terms'] if t['name'] == '光辉']
        self.assertEqual(len(terms), 1)
        self.assertEqual(terms[0]['kind'], 'skill_name')
        self.assertEqual(terms[0]['skill_type'], '忆灵技')
        self.assertEqual(terms[0]['mentions'][0]['notation'], 'bracketed')
        self.assertEqual(terms[0]['semantic_hints'], [])

    def test_same_named_skills_preserve_ambiguity(self):
        record = fixture(1)
        record['data']['memosprite']['skills']['c'] = {
            'name': '光辉', 'type_name': '忆灵技', 'desc': '造成更多伤害。'}
        registry = build_registry([record], [], 'test')
        terms = [t for t in registry['terms'] if t['name'] == '光辉']
        self.assertEqual(sum(t['kind'] == 'skill_name' for t in terms), 2)
        unresolved = next(t for t in terms if t['kind'] == 'named_term')
        self.assertEqual(len(unresolved['candidate_target_ids']), 2)
        self.assertTrue(unresolved['mentions'])

    def test_global_definition_merges_only_identical_source_identity(self):
        records = [fixture(1), fixture(2), fixture(3)]
        for record in records:
            record['data']['skills']['a']['extra'] = {'10000027': {
                'name': '笑点', 'desc': '笑点定义：#1[i]。', 'param': [1]}}
        records[-1]['data']['skills']['a']['extra']['10000027']['param'] = [2]
        registry = build_registry(records, [], 'test')
        terms = [t for t in registry['terms'] if t['name'] == '笑点']
        self.assertEqual(len(terms), 2)
        self.assertTrue(all(t['scope']['kind'] == 'global' for t in terms))
        self.assertEqual(sorted(len(t['definitions']) for t in terms), [1, 2])
        self.assertEqual({d['rendered_text'] for t in terms for d in t['definitions']},
                         {'笑点定义：1。', '笑点定义：2。'})

    def test_unknown_tooltip_id_is_not_assumed_global(self):
        records = [fixture(1), fixture(2)]
        for record in records:
            record['data']['skills']['a']['extra'] = {'99999999': {'name': '微光', 'desc': '源定义。'}}
        terms = [t for t in build_registry(records, [], 'test')['terms'] if t['name'] == '微光']
        self.assertEqual(len(terms), 2)
        self.assertTrue(all(t['kind'] == 'character_term' and t['scope']['kind'] == 'character' for t in terms))

    def test_stat_and_skill_level_labels_are_not_proper_ability_names(self):
        record = fixture(1)
        record['data']['skill_trees'] = {
            'point1': {'1': {'point_name': '攻击强化', 'point_desc': None,
                            'status_add_list': [{'name': '攻击力'}]}},
            'point2': {'1': {'point_name': '发动一式', 'point_desc': None}},
            'point3': {'1': {'point_name': '额外光华', 'point_desc': '提高伤害。'}}}
        terms = build_registry([record], [], 'test')['terms']
        self.assertEqual([t['name'] for t in terms if t['kind'] == 'trace_name'], ['额外光华'])
        self.assertEqual(sum(t['name'] == '发动一式' for t in terms), 1)

    def test_seed_and_alias_require_verbatim_source(self):
        record = fixture(1)
        record['data']['skills']['a']['desc'] = '召唤小光，简称光灵。获得无括号资源。'
        seeds = [{'character_id': '1', 'name': '无括号资源', 'source_json_path': '/skills/a/desc'},
                 {'character_id': '1', 'name': '光灵', 'alias_of': '小光', 'source_json_path': '/skills/a/desc'}]
        terms = build_registry([record], [], 'test', seeds)['terms']
        sprite = next(t for t in terms if t['name'] == '小光')
        self.assertEqual(sprite['aliases'][0]['name'], '光灵')
        self.assertTrue(any(m['surface'] == '光灵' for m in sprite['mentions']))
        self.assertTrue(next(t for t in terms if t['name'] == '无括号资源')['mentions'])
        bad = copy.deepcopy(seeds)
        bad[0]['name'] = '不存在的名词'
        with self.assertRaisesRegex(ValueError, 'absent'):
            build_registry([record], [], 'test', bad)

    def test_real_registry_sources_and_ownership(self):
        folder = ROOT / 'data' / '4.5.54'
        if not (folder / 'terms.json').exists():
            self.skipTest('Run build_terms first')
        registry = json.loads((folder / 'terms.json').read_text())
        raw = {p.stem: json.loads(p.read_text()) for p in (folder / 'raw').glob('*.json')}
        terms = registry['terms']
        ids = {t['id'] for t in terms}
        self.assertEqual(len(ids), len(terms))
        for term in terms:
            self.assertTrue(set(term['candidate_target_ids']).issubset(ids))
            for declaration in term['declarations']:
                value = get_pointer(raw[declaration['character_id']], declaration['json_path'])
                expected = '{NICKNAME}' if term.get('source_name') == '{NICKNAME}' else term['name']
                self.assertEqual(clean(value), expected)
            for definition in term['definitions']:
                source = definition['source']
                self.assertEqual(clean(get_pointer(raw[source['character_id']], source['json_path'])),
                                 definition['text_template'])
            for mention in term['mentions']:
                source = mention['source']
                text = clean(get_pointer(raw[source['character_id']], source['json_path']))
                start, end = mention['span']
                self.assertEqual(text[start:end], mention['surface'])
        damage_resource = [t for t in terms if t.get('source_id') == '10014081']
        self.assertEqual(len(damage_resource), 1)
        self.assertEqual(damage_resource[0]['scope']['character_id'], '1408')
        self.assertTrue(any(d['source']['character_id'] == '1415' for d in damage_resource[0]['definitions']))
        self.assertEqual(len([t for t in terms if t['name'] == '迷迷' and t['kind'] == 'memosprite_name']), 2)
        self.assertTrue(any(t['name'] == '琼玉牌' for t in terms))
        self.assertTrue(any(t['kind'] == 'skill_name' and t['skill_type'] == '欢愉技' for t in terms))


if __name__ == '__main__':
    unittest.main()
