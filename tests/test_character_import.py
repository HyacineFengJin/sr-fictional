"""Regression coverage for source losses and game-specific import edge cases."""
import copy
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from build_characters import import_character, site_skill_points, site_toughness


class CharacterImportTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.folder = ROOT / 'data' / '4.5.54'
        if not (cls.folder / 'manifest.json').exists():
            raise unittest.SkipTest('Run the crawler before source regression tests')
        cls.manifest = json.loads((cls.folder / 'manifest.json').read_text())
        cls.raw = {}
        cls.characters = {}
        for source in cls.manifest['characters']:
            if source['status'] != 'ok':
                continue
            cid = source['id']
            raw = json.loads((cls.folder / 'raw' / f'{cid}.json').read_text())
            cls.raw[cid] = raw
            cls.characters[cid] = import_character(raw, source, '4.5.54')

    def skill(self, cid, key, variant='base'):
        return next(s for s in self.characters[str(cid)]['skills']
                    if s['source_key'] == str(key) and s['variant'] == variant)

    def test_complete_stats_and_trace_levels_are_preserved(self):
        for cid, char in self.characters.items():
            raw = self.raw[cid]
            self.assertEqual(char['stats_by_promotion'], raw['stats'])
            for trace in char['traces']:
                source = raw
                for part in trace['source']['json_path'].strip('/').split('/'):
                    source = source[part]
                self.assertEqual(set(trace['levels']), set(source))
                for level, record in trace['levels'].items():
                    self.assertEqual(record['source_fields'], source[level])
                    self.assertEqual(record['unlock']['pre_point'], source[level]['pre_point'])
                    self.assertEqual(record['stat_bonuses'], source[level]['status_add_list'])
                    self.assertEqual(record['level_up_skill_ids'], source[level]['level_up_skill_id'])

    def test_every_skill_including_descriptionless_variants_survives(self):
        total = 0
        ids = []
        for cid, char in self.characters.items():
            raw = self.raw[cid]
            branches = [raw] + list(raw['enhanced'].values())
            expected = sum(len(b.get('skills', {})) + len(b.get('memosprite', {}).get('skills', {}))
                           for b in branches)
            self.assertEqual(len(char['skills']), expected)
            total += expected
            for skill in char['skills']:
                source = raw
                for part in skill['source']['json_path'].strip('/').split('/'):
                    source = source[part]
                self.assertEqual(skill['levels_raw'], source.get('level', {}))
                self.assertEqual(skill['metadata_raw'], {k: source[k] for k in
                    ('sp_base', 'bp_need', 'bp_add', 'show_stance_list',
                     'elation_priority_value', 'skill_combo_value_delta') if k in source})
                ids.append(skill['id'])
        self.assertEqual(total, len(ids))
        self.assertEqual(len(ids), len(set(ids)))
        first, second = self.skill(1501, 150108), self.skill(1501, 150110)
        self.assertEqual(first['name'], second['name'])
        self.assertEqual(first['kind'], second['kind'])
        self.assertNotEqual(first['id'], second['id'])
        self.assertIsNone(second['description'])

    def test_special_path_skill_owners_and_priority(self):
        sprite = self.skill(8007, 1800703)
        self.assertEqual(sprite['kind'], 'memosprite_talent')
        self.assertEqual(sprite['owner']['kind'], 'memosprite')
        self.assertIsNone(sprite['source_type'])
        self.assertEqual(self.skill(8007, 1800701)['kind'], 'memosprite_skill')
        fire = self.skill(1501, 150120)
        self.assertEqual(fire['kind'], 'elation_skill')
        self.assertEqual(fire['metadata_raw']['elation_priority_value'], 144)
        self.assertEqual(fire['mechanics']['elation_participation_number']['raw'], 144)
        self.assertFalse(sprite['mechanics']['elation_participation_number']['present'])

    def test_resource_metadata_does_not_depend_on_skill_kind(self):
        no_gain = self.skill(1201, 120108)
        self.assertEqual(no_gain['kind'], 'basic_attack')
        self.assertIsNone(no_gain['mechanics']['skill_point_generation']['raw'])
        self.assertEqual(no_gain['metadata_display']['skill_points'], '—')
        self.assertIn('无法恢复战技点', no_gain['description']['text_template'])
        free_skill = self.skill(1212, 121209)
        self.assertEqual(free_skill['kind'], 'skill')
        self.assertEqual(free_skill['mechanics']['skill_point_requirement']['raw'], -1)
        for key, need in [(121308, 1), (121310, 2), (121312, 3)]:
            skill = self.skill(1213, key)
            self.assertEqual(skill['kind'], 'basic_attack')
            self.assertEqual(skill['mechanics']['skill_point_requirement']['raw'], need)
            self.assertEqual(skill['metadata_display']['skill_points'], f'-{need}')

    def test_missing_null_zero_and_sentinel_are_distinct(self):
        raw = copy.deepcopy(self.raw['1201'])
        source = next(s for s in self.manifest['characters'] if s['id'] == '1201')
        skill = raw['skills']['120101']
        skill['sp_base'] = 0
        skill['bp_need'] = -1
        skill['bp_add'] = None
        del skill['show_stance_list']
        imported = import_character(raw, source, 'test')['skills'][0]
        fields = imported['mechanics']
        self.assertEqual(fields['energy_generation']['raw'], 0)
        self.assertEqual(fields['skill_point_requirement']['raw'], -1)
        self.assertIsNone(fields['skill_point_generation']['raw'])
        self.assertTrue(fields['skill_point_generation']['present'])
        self.assertFalse(fields['toughness_reduction']['present'])
        self.assertNotIn('show_stance_list', imported['metadata_raw'])

    def test_toughness_display_conversion_and_source_preservation(self):
        self.assertEqual([s['site_display'] for s in site_toughness([30, 5, 15])], [10, 1.67, 5])
        self.assertEqual([s['label'] for s in site_toughness([30, 5, 15])], ['单攻', '群攻', '扩散'])
        self.assertEqual(site_skill_points({'bp_add': 1, 'bp_need': 3}), '+1')
        self.assertEqual(site_skill_points({'bp_add': None, 'bp_need': 3}), '-3')
        self.assertEqual(site_skill_points({'bp_need': 0}), '—')
        self.assertEqual(site_skill_points({'bp_need': -1}), '—')
        self.assertEqual(site_skill_points({'bp_add': 0}), '+0')

    def test_enhancements_are_separate_and_not_merged(self):
        char = self.characters['1306']
        raw = self.raw['1306']
        branch = raw['enhanced']['1']
        self.assertEqual(len([s for s in char['skills'] if s['variant'] == 'enhanced:1']), len(branch['skills']))
        enhanced = next(v for v in char['variants'] if v['id'] == 'enhanced:1')
        self.assertIsNone(enhanced['inherits'])
        self.assertEqual(enhanced['source_fields']['change_rank_list'], branch['change_rank_list'])
        self.assertEqual(len(char['eidolons']), len(raw['ranks']) + len(branch['ranks']))

    def test_memosprite_formulas_remain_literal(self):
        sprite = self.characters['8008']['memosprites'][0]
        self.assertEqual(sprite['stat_formulas_raw']['hp_skill'], 800704)
        self.assertEqual(sprite['stat_formulas_raw']['hp_base'], '#4')
        self.assertEqual(sprite['stat_formulas_raw']['hp_inherit'], '#2')
        self.assertEqual(sprite['source_fields'], {k: v for k, v in
            self.raw['8008']['memosprite'].items() if k != 'skills'})
        self.assertIsNone(self.characters['1407']['memosprites'][0]['stat_formulas_raw']['hp_skill'])

    def test_all_description_source_ids_match_existing_units(self):
        units = {u['id']: u for u in json.loads((self.folder / 'units.json').read_text())}
        descriptions = []
        for char in self.characters.values():
            descriptions += [s['description'] for s in char['skills'] if s['description']]
            descriptions += [v['description'] for t in char['traces'] for v in t['levels'].values()
                             if v['description']]
            descriptions += [m['description'] for m in char['eidolons'] + char['unique_mechanics']
                             if m['description']]
        for desc in descriptions:
            self.assertIn(desc['source_unit_id'], units)
            self.assertEqual(desc['text_template'], units[desc['source_unit_id']]['text_template'])
            self.assertFalse(desc['unresolved_params'])
        self.assertEqual(len(descriptions), len(units))


if __name__ == '__main__':
    unittest.main()
