import copy
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from build_corpus import clean, render
from compose import compile_character
from lmstudio import check_draft

class PipelineTests(unittest.TestCase):
    def setUp(self):
        self.char = json.loads((ROOT/'examples/xingzhu.json').read_text())

    def test_percentage_vs_flat_and_cleaning(self):
        text = clean(r'<unbreak>#1[f1]%</unbreak>生命上限+<unbreak>#2[i]</unbreak>\\n持续#3[i]回合。')
        output, issues = render(text,[0.125,200,2])
        self.assertEqual(output,'12.5%生命上限+200\n持续2回合。')
        self.assertEqual(issues,[])

    def test_unknown_parameter_is_preserved(self):
        output, issues = render('#2[i]%',[0.1])
        self.assertEqual(output,'#2[i]%')
        self.assertEqual(issues,['#2[i]%'])

    def test_target_side_mismatch_rejected(self):
        self.char['skills'][0]['effects'][0]['target']='ally_all'
        with self.assertRaisesRegex(ValueError,'阵营'):
            compile_character(self.char)

    def test_duration_clock_required(self):
        del self.char['skills'][1]['effects'][1]['clock']
        with self.assertRaises(ValueError):
            compile_character(self.char)

    def test_nan_rejected(self):
        self.char['skills'][0]['effects'][0]['ratio']=float('nan')
        with self.assertRaises(ValueError):
            compile_character(self.char)

    def test_passive_limit_required(self):
        del self.char['skills'][3]['limit']
        with self.assertRaisesRegex(ValueError,'频率'):
            compile_character(self.char)

    def test_novel_mechanism_rejected(self):
        self.char['skills'][0]['effects'][0]['block']='new_mechanic'
        with self.assertRaises(ValueError):
            compile_character(self.char)

    def test_polish_cannot_silently_change_numbers(self):
        original=compile_character(self.char)
        draft={'skills':[{'id':s['id'],'text':s['text']} for s in original]}
        draft['skills'][0]['text']=draft['skills'][0]['text'].replace('100%','200%')
        self.assertTrue(check_draft(original,draft)['automatic_warnings'])
        self.assertEqual(check_draft(original,draft)['status'],'needs_human_review')

    def test_duplicate_model_ids_rejected(self):
        original=compile_character(self.char)
        draft={'skills':[{'id':s['id'],'text':s['text']} for s in original]}
        draft['skills'][1]['id']=draft['skills'][0]['id']
        with self.assertRaises(ValueError):
            check_draft(original,draft)

    def test_real_corpus_source_integrity(self):
        folder=ROOT/'data/4.5.54'
        if not folder.exists():
            self.skipTest('Run crawler and corpus builder first')
        units=json.loads((folder/'units.json').read_text())
        self.assertEqual(len({u['id'] for u in units}),len(units))
        manifest=json.loads((folder/'manifest.json').read_text())
        self.assertEqual({u['character_id'] for u in units},{c['id'] for c in manifest['characters'] if c['status']=='ok'})
        raw={}
        for u in units:
            raw.setdefault(u['character_id'],json.loads((folder/'raw'/f"{u['character_id']}.json").read_text()))
            node=raw[u['character_id']]
            for part in u['json_path'].strip('/').split('/'):
                node=node[int(part)] if isinstance(node,list) else node[part]
            self.assertEqual(clean(node),u['text_template'])
            self.assertFalse(u['unresolved_params'])
        tingyun=next(u for u in units if u['id']=='1202/skills/120201/desc')
        self.assertEqual(tingyun['params_by_level']['6'],[1])
        self.assertIn('50%攻击力',tingyun['text_level_1'])
        self.assertTrue(any(u['variant'].startswith('enhanced:') for u in units))
        self.assertTrue(any(u['category']=='memosprite' for u in units))

if __name__=='__main__':
    unittest.main()
