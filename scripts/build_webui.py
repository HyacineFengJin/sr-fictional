#!/usr/bin/env python3
"""Package only the public local research catalog needed by the browser UI."""
import argparse
import json
import re
from pathlib import Path
from crawl import ROOT, save
from build_archive import archive_characters, growth_indices, marked_source, source_annotations
from build_corpus import clean, render

def build(version='4.5.54'):
    folder = ROOT / 'data' / version
    units = json.loads((folder / 'units.json').read_text())
    by_id = {u['id']: u for u in units}
    candidates = json.loads((folder / 'block_candidates.json').read_text())
    raw_documents={p.stem:json.loads(p.read_text()) for p in (folder/'raw').glob('*.json')}
    compact = []
    for c in candidates:
        source = c['sources'][0]
        unit = by_id.get(source['unit_id'], {})
        raw_node=raw_documents.get(unit.get('character_id'),{})
        for key in unit.get('json_path','').strip('/').split('/'):
            raw_node=raw_node.get(key,{}) if isinstance(raw_node,dict) else {}
        marks=[]
        if isinstance(raw_node,str):
            for sentence in re.findall(r'[^。；\n]+[。；]?',marked_source(raw_node)):
                if sentence.replace('\ue000','').replace('\ue001','')==source['sentence']:
                    marks=source_annotations(sentence)
                    break
        compact.append({'id':c['id'], 'template':c['template'], 'tags':c['tags'],
                        'count':len(c['sources']), 'character':unit.get('character_name',''),
                        'skill':unit.get('name',''), 'source':source['unit_id'], 'characterId':unit.get('character_id'), 'variant':unit.get('variant','base'),
                        'params':unit.get('params',[]), 'paramsByLevel':unit.get('params_by_level',{}),
                        'growthIndices':growth_indices(unit.get('params_by_level',{})) if '/skills/' in unit.get('id','') else [],
                        'sourceCategory': 'skills' if '/skills/' in unit.get('id','') else 'traces' if '/skill_trees/' in unit.get('id','') else 'eidolons',
                        'siteTerms':marks, 'text':source['sentence']})
    raw_terms = json.loads((folder / 'terms.json').read_text())['terms']
    terms = []
    for t in raw_terms:
        if not any(d['kind']=='source_glossary_definition' for d in t.get('definitions',[])):
            continue
        item = {k:t.get(k) for k in ('id','name','kind','scope','semantic_hints')}
        item['name'] = clean(item['name']).replace('{NICKNAME}','开拓者')
        definitions = [d for d in t.get('definitions',[]) if d['kind']=='source_glossary_definition']
        item['definitions'] = []
        seen = set()
        for d in definitions:
            text = d.get('rendered_text') or render(d.get('text_template',''),d.get('params',[]))[0]
            if text in seen: continue
            seen.add(text)
            item['definitions'].append({'kind':d['kind'],'rendered_text':text,'source':d.get('source'),
                                        'textTemplate':d.get('text_template',''),'params':d.get('params',[]),
                                        'paramsByLevel':d.get('params_by_level',{})})
        item['contexts'] = []
        item['contextDetails'] = []
        for d in t.get('definition_candidates',[]) or t.get('mentions',[]):
            unit=by_id.get(d.get('source',{}).get('unit_id'),{})
            template=d.get('text') or d.get('excerpt','')
            text=render(template,unit.get('params',[]))[0]
            if text not in item['contexts']:
                item['contexts'].append(text)
                item['contextDetails'].append({'textTemplate':template,'params':unit.get('params',[]),
                                               'paramsByLevel':unit.get('params_by_level',{}),'source':d.get('source')})
        terms.append(item)
    characters = json.loads((folder/'character_modules.json').read_text())['characters']
    index = json.loads((folder/'index.json').read_text())
    roster = archive_characters(characters,index)
    payload = {'version':version, 'rules':json.loads((ROOT / 'rules/blocks.json').read_text()),
               'examples':{n:json.loads((ROOT / f'examples/{n}.json').read_text()) for n in ('xingzhu','memory_demo','elation_demo')},
               'candidates':compact, 'terms':terms,
               'stats':{'characters':len(characters),'skills':sum(len(c['skills']) for c in characters),'candidates':len(compact),'terms':len({t['name'] for t in terms})}}
    for name in ('regular_advanced','memory_advanced','elation_advanced'):
        path=ROOT / f'examples/advanced/{name}.zh.json'
        if path.exists(): payload['examples'][name]=json.loads(path.read_text())
    showcase=ROOT / 'examples/advanced/showcase.json'
    if showcase.exists(): payload['showcase']=json.loads(showcase.read_text())
    save(ROOT / 'webui/dist/catalog.json',payload)
    save(ROOT / 'webui/dist/roster.json',{'version':version,'characters':roster,'indexedCount':len(index)})
    save(folder / 'site_terms.json', {'version':version, 'terms':terms})
    lines=['# 原站明确释义的专有名词', '',
           f'来源版本：{version}。共 {payload["stats"]["terms"]} 个名称；保留强化版本归属后为 {len(terms)} 条记录。', '',
           '仅收录原始 extra 提供的独立释义。网页下划线另外按正文原始 `<u>` 出现位置保留；技能名、忆灵名及【括号名称】不自动视为术语。', '']
    for t in terms:
        lines += [f'## {t["name"]}', '', t['scope'].get('character_name','通用术语')+' · '+t['scope'].get('variant',version), '']
        lines += [d['rendered_text']+'\n' for d in t['definitions']]
    (folder / 'site_terms.md').write_text('\n'.join(lines)+'\n', encoding='utf-8')
    # Rebuild local bilingual assets together when the English corpus is available.
    if all((folder/'en/raw'/f'{cid}.json').exists() for cid in index):
        from build_english import build as build_english
        from build_trace_patterns import build as build_trace_patterns
        build_english(version)
        build_trace_patterns(version)
    print('WebUI catalog ready:', ROOT / 'webui/dist/catalog.json')

if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--version',default='4.5.54')
    build(parser.parse_args().version)
