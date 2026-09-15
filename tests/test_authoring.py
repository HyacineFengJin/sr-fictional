import copy
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from compose import compile_module, compile_character
from lmstudio import make_request, check_draft


class AuthoringTests(unittest.TestCase):
    def load(self, name='xingzhu'):
        return json.loads((ROOT / 'examples' / f'{name}.json').read_text())

    def test_all_three_complete_module_examples(self):
        for name in ('xingzhu','memory_demo','elation_demo'):
            compiled = compile_module(self.load(name))
            self.assertEqual(len(compiled['compiled_eidolons']),6)
            self.assertTrue(compiled['compiled_traces'])

    def test_same_name_kind_survive_and_points_are_independent(self):
        kit=compile_module(self.load('elation_demo'))
        normals=[s for s in kit['compiled_skills'] if s['kind']=='普攻']
        self.assertEqual(len(normals),2)
        self.assertEqual(normals[0]['name'],normals[1]['name'])
        self.assertEqual([s['skill_points']['cost'] for s in normals],[0,2])
        self.assertEqual(normals[0]['skill_points']['gain'],0)
        self.assertEqual(next(s for s in kit['compiled_skills'] if s['kind']=='战技')['skill_points']['cost'],0)

    def test_elation_participation_only_on_elation_skill(self):
        kit=self.load('elation_demo')
        self.assertEqual(next(s for s in compile_character(kit) if s['kind']=='欢愉技')['participation_number'],128)
        kit['skills'][0]['participation_number']=128
        with self.assertRaisesRegex(ValueError,'只有欢愉技'):
            compile_module(kit)

    def test_elation_requires_number(self):
        kit=self.load('elation_demo')
        next(s for s in kit['skills'] if s['kind']=='欢愉技')['participation_number']=None
        with self.assertRaisesRegex(ValueError,'参演编号'):
            compile_module(kit)

    def test_memosprite_executes_but_character_supplies_scaling(self):
        kit=compile_module(self.load('memory_demo'))
        skills={s['id']:s for s in kit['compiled_skills']}
        self.assertIn('纸鸢80%',skills['memo.basic']['text'])
        self.assertIn('霁灯120%',skills['memo.enhanced']['text'])
        self.assertEqual(skills['memo.enhanced']['owner'],'paper_kite')
        self.assertEqual(len([n for n in kit['traces'] if n['kind']=='extra_ability']),4)

    def test_bad_memosprite_owner(self):
        kit=self.load('memory_demo')
        next(s for s in kit['skills'] if s['id']=='memo.enhanced')['owner']='character'
        with self.assertRaisesRegex(ValueError,'忆灵技能必须'):
            compile_module(kit)

    def test_unknown_and_zero_are_distinct(self):
        kit=self.load();kit['skills'][0]['energy']['gain']=None
        kit['skills'][0]['energy']['gain_basis']='unknown'
        result=compile_character(kit)
        self.assertIsNone(result[0]['energy']['gain'])
        self.assertEqual(result[0]['skill_points']['cost'],0)
        del kit['skills'][0]['skill_points']['gain']
        with self.assertRaises(ValueError):
            compile_module(kit)

    def test_negative_sentinel_rejected_in_authored_numbers(self):
        kit=self.load();kit['skills'][0]['skill_points']['cost']=-1
        with self.assertRaises(ValueError):
            compile_module(kit)

    def test_conflicting_none_resources_rejected(self):
        for resource in ('energy','skill_points'):
            kit=self.load()
            if resource=='energy':kit['skills'][0]['energy']['gain_basis']='none'
            else:kit['skills'][0]['skill_points']['timing']='none'
            with self.assertRaises(ValueError):
                compile_module(kit)

    def test_empty_and_mismatched_level_reference_rejected(self):
        for value in ('', 'memo.basic'):
            kit=self.load('memory_demo')
            skill=next(s for s in kit['skills'] if s['id']=='memo.enhanced')
            skill['form']['shares_level_with']=value
            if value:skill['level']=2
            with self.assertRaises(ValueError):
                compile_module(kit)

    def test_empty_eidolon_and_duplicate_upgrades_rejected(self):
        kit=self.load();kit['eidolons'][0]['rules']=[]
        with self.assertRaises(ValueError):compile_module(kit)
        kit=self.load();kit['eidolons'][2]['skill_upgrades']*=2
        with self.assertRaises(ValueError):compile_module(kit)

    def test_trace_dependency_cycle_rejected(self):
        kit=self.load();a,b=kit['traces'][:2]
        a['unlock']['requires']=[b['id']];b['unlock']['requires']=[a['id']]
        with self.assertRaisesRegex(ValueError,'有环'):compile_module(kit)

    def test_trace_bad_effect_rejected_before_model_request(self):
        kit=self.load();kit['traces'][0]['rules'][0]['effects']=[{'block':'heal'}]
        with self.assertRaises(ValueError):make_request(kit,'test-model')

    def test_model_context_and_metadata_cannot_be_changed(self):
        kit=self.load('memory_demo');request=make_request(kit,'test-model')
        body=json.loads(request['messages'][1]['content'])
        self.assertEqual(len(body['read_only_context']['compiled_eidolons']),6)
        self.assertTrue(body['read_only_context']['companions'])
        original=compile_character(kit)
        draft={'skills':[{'id':s['id'],'text':s['text']} for s in original]}
        draft['skills'][0]['energy']={'gain':999}
        with self.assertRaises(ValueError):check_draft(original,draft)

    def test_source_term_reference_resolves_version_and_id(self):
        kit=self.load('memory_demo')
        catalog=json.loads((ROOT/'data/4.5.54/terms.json').read_text())
        kit['terms'][0]['source_term_id']=next(t['id'] for t in catalog['terms'] if t['kind']=='memosprite_name')
        kit['terms'][0]['source_catalog_version']='4.5.54'
        self.assertTrue(compile_module(kit)['compiled_skills'])
        kit['terms'][0]['source_term_id']='does-not-exist'
        with self.assertRaisesRegex(ValueError,'不存在'):compile_module(kit)

    def test_source_term_id_without_version_rejected(self):
        kit=self.load('memory_demo');kit['terms'][0]['source_term_id']='some-term'
        with self.assertRaisesRegex(ValueError,'成对'):compile_module(kit)

if __name__=='__main__':
    unittest.main()
