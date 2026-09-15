"""Build the English source library without changing canonical skill/category IDs."""
import copy
import json
import re
from crawl import ROOT,save
from build_characters import import_character
from build_archive import archive_characters
from build_corpus import clean,render


def at(obj,path):
    for key in path.strip('/').split('/'):
        if not isinstance(obj,dict):return None
        obj=obj.get(key)
    return obj

def walk(obj,path=()):
    if isinstance(obj,dict):
        for key,value in obj.items():yield from walk(value,path+(key,))
    elif isinstance(obj,str):yield '/'+('/'.join(path)),obj

def gender(obj,cid):
    if isinstance(obj,dict):return {k:gender(v,cid) for k,v in obj.items()}
    if isinstance(obj,list):return [gender(v,cid) for v in obj]
    if isinstance(obj,str):
        return re.sub(r'\{F#([^}]+)\}\{M#([^}]+)\}',lambda m:m[2] if int(cid)%2 else m[1],obj)
    return obj

def marks(text):return [clean(x) for x in re.findall(r'<u>(.*?)</u>',text or '')]
def chinese_names(text):return ['连携攻击','追加攻击'] if text=='连携追加攻击' else [text.strip('【】')]

def build(version='4.5.54'):
    folder=ROOT/'data'/version
    index=json.loads((folder/'index.json').read_text())
    zh={cid:json.loads((folder/'raw'/f'{cid}.json').read_text()) for cid in index}
    en={cid:gender(json.loads((folder/'en/raw'/f'{cid}.json').read_text()),cid) for cid in index}
    catalog=json.loads((ROOT/'webui/dist/catalog.json').read_text())
    canonical=json.loads((folder/'character_modules.json').read_text())['characters']
    translations={};english_terms=[]
    for term in catalog['terms']:
        item=copy.deepcopy(term);item['definitions']=[]
        for d in term['definitions']:
            source=copy.deepcopy(d['source']);cid=source['character_id'];node=at(en[cid],source['json_path'].rsplit('/',1)[0])
            if not isinstance(node,dict) or not node.get('desc'):raise ValueError('Missing English glossary '+term['name'])
            translations[term['name']]=clean(node['name']);item['name']=clean(node['name'])
            source['source_url']=source.get('source_url','').replace('/zh/','/en/')
            template=clean(node['desc']);params=node.get('param',[])
            item['definitions'].append({'kind':'source_glossary_definition','textTemplate':template,'params':params,'paramsByLevel':{},'rendered_text':render(template,params)[0],'source':source})
        item['contexts']=[];item['contextDetails']=[]
        if item['scope'].get('character_id'):item['scope']['character_name']=clean(en[item['scope']['character_id']]['name']).replace('{NICKNAME}','Trailblazer')
        english_terms.append(item)
    # English grammar changes the visible phrase; resolve only inside original <u> spans.
    names_by_id={}
    def collect(node):
        if isinstance(node,dict):
            for key,extra in node.get('extra',{}).items():names_by_id[key]=clean(extra['name'])
            for value in node.values():collect(value)
        elif isinstance(node,list):
            for value in node:collect(value)
    for raw in en.values():collect(raw)
    normalize=lambda value:value.strip(' \"\'.“”').casefold()
    aliases={normalize(name):(name,) for name in names_by_id.values()}
    groups={
      '10000000':['extra turns'],
      '10000001':['Advanced Forward','action','action advanced','action advances','advances the action','advances action','Advances','advances the next action',"advance Castorice's action",'advances its action','advance action',"advances Mydei's action"],
      '10000002':['actions delayed','actions are delayed',"delay all enemies' action",'delay','delays the action','delaying their action','delayed','delays their action','action delayed'],
      '10000003':['Counters','Counter(s)'],'10000004':['Follow-Up ATKs',"Follow-Up ATKs'"],
      '10000006':['Weakness Broken','Weakness Break','Break their Weakness','Weakness-Broken','Weakness Broken state'],
      '10000007':['knocked down','downed'],'10000009':['buff(s)','buffs'],'10000010':['debuff(s)','debuffed','debuffs'],
      '10000011':['Crowd Control debuffs'],'10000013':['Distributed'],'10000016':['depart'],
      '10000018':['summons the memosprite','Summons memosprite','summon memosprite'],'10000019':['Joint ATK'],
      '10000022':['Continuous Effects'],'10000026':["Aha's"],'10000027':['Punchline(s)'],
      '10014082':["Khaslana's extra turn(s)","Khaslana's extra turns"],'30000011':['merrymakes']}
    for tid,phrases in groups.items():
        for phrase in phrases:aliases[normalize(phrase)]=(names_by_id[tid],)
    aliases['joint follow-up atk']=(names_by_id['10000019'],names_by_id['10000004'])
    characters=[];unresolved=[]
    for cid,raw in en.items():
        c=import_character(raw,{'id':cid,'url':f'https://static.nanoka.cc/hsr/{version}/en/character/{cid}.json','page_url':f'https://hsr.nanoka.cc/character/{cid}/'},version)
        c['locale']='en';c['display_name']=clean(raw['name']).replace('{NICKNAME}','Trailblazer')
        original=next(x for x in canonical if x['id']==cid)
        for s in c['skills']:
            z=next(x for x in original['skills'] if x['id']==s['id']);s['type_name']=z['type_name'];s['kind']=z['kind']
        def annotate(obj):
            if isinstance(obj,dict):
                if 'raw_template' in obj:
                    obj['site_aliases']={}
                    for display in marks(obj['raw_template']):
                        names=aliases.get(normalize(display),())
                        # Placeholder-bearing English phrases must survive actor substitution.
                        key=display.replace(c['display_name'],'{actor}')
                        if names:obj['site_aliases'][key]=list(names)
                        elif 'special effect' not in display.lower():unresolved.append([cid,obj.get('source_unit_id'),display])
                for v in list(obj.values()):annotate(v)
            elif isinstance(obj,list):
                for v in obj:annotate(v)
        annotate(c);characters.append(c)
    roster=archive_characters(characters,index)
    candidates=[]
    for c in roster:
        for m in c['modules']:
            for d in m['blocks']:
                if m.get('layout')=='stat-summary':continue
                definition=copy.deepcopy(d);definition.update(sourceCharacterId=c['id'],sourceVariant=m['variant'],sourceLevel='1')
                candidates.append({'id':'en-'+d['id'],'template':d['template'],'definition':definition,'tags':[],'count':1,'character':c['name'],'skill':m['name'],'source':m['id'],'characterId':c['id'],'variant':m['variant'],'params':[],'siteTerms':d['siteTerms']})
    templates={
      'damage':"Deals {element} DMG equal to {ratio}% of {actor}'s {stat} to {target}.",
      'elation_damage':'Deals {ratio}% {element} Elation DMG to {target}.',
      'heal':"Restores HP equal to {ratio}% of {actor}'s {stat} plus {flat} to {target}.",
      'shield':"Grants {target} a Shield that absorbs DMG equal to {ratio}% of {actor}'s {stat} plus {flat}, lasting for {duration} turn(s) {clock}. When reapplied: {stacking}.",
      'buff':"Increases {attribute} by {amount}% for {target}, lasting for {duration} turn(s) {clock}. When reapplied: {stacking}.",
      'energy':'Regenerates {amount} Energy for {target}.'}
    for key,value in templates.items():catalog['rules']['blocks'][key]['template']=value
    catalog.update(locale='en',terms=english_terms,candidates=candidates)
    catalog['stats']['candidates']=len(candidates);catalog['stats']['terms']=len(set(t['name'] for t in english_terms))
    sample_copy={
      '微光叩门':'A Glimmer at the Door','借一盏春灯':'Borrow a Spring Lantern','长夜尽处':"At the Night's End",'灯火回响':'Lantern Echoes','提灯候雪':'A Lantern for the Snow',
      '云间来信':'Letters from the Clouds','纸上的晨光':'Daybreak on Paper','掌声借我一拍':'Lend Me a Beat of Applause','生命强化':'HP Boost','续写的尾声':'An Epilogue Continued','纸鸢':'Paper Kite',
      '满足本技能的施放或触发条件':'Available when its casting or trigger conditions are met.',
      '仅结构演示：设计者启用强化形态时可用':'Available when the enhanced form is enabled in this example.',
      '元数据仅表示技能固有产出；正文额外回能独立结算。':'Metadata records innate Energy generation; extra Energy in the description resolves separately.',
      '本设计明确声明战技不消耗战技点。':'This Skill explicitly consumes no Skill Points.',
      '霁灯的忆灵；本例用来验证独立拥有者和技能形态，不实现召唤生命周期。':"Rainlight's memosprite. This example shows independent owners and skill forms; it does not simulate summon lifecycles.",
      '霁灯生命上限的40%':"40% of Rainlight's Max HP",'持续在场直至被解除；生命周期尚未执行模拟':'Remains on the field until dismissed; lifecycle simulation is not implemented.',
      '公式保存为显式设计文本，不自动解释为可执行代码。':'The formula is saved as design text, not executable code.',
      '验证模块组合的虚构样例；数值未经过战斗平衡测试。':'A fictional example of modular composition; values have not been balanced in combat.',
      '记忆创作结构演示，含同名多忆灵技；数值与触发设计均为虚构。':'A fictional Remembrance example with multiple same-name Memosprite Skills.',
      '欢愉创作结构演示，含参演编号、零回点普攻和零耗点战技。欢愉伤害计算尚未实现。':'An Elation example with a Participation Number, a Basic ATK that restores no Skill Points, and a Skill that consumes none. Elation DMG is not simulated.'}
    sample_copy.update({f'灯路·{i}':f'Lantern Path {i}' for i in range(1,4)})
    sample_copy.update({f'星灯第{i}章':f'Starlight, Chapter {i}' for i in range(1,7)})
    def translate_sample(value):
        if isinstance(value,dict):return {k:translate_sample(v) for k,v in value.items()}
        if isinstance(value,list):return [translate_sample(v) for v in value]
        return sample_copy.get(value,value) if isinstance(value,str) else value
    for key,name in [('xingzhu','Starlume'),('memory_demo','Rainlight'),('elation_demo','Curtaincall')]:
        e=translate_sample(catalog['examples'][key]);e['name']=name;e['locale']='en';catalog['examples'][key]=e
    for key in ('regular_advanced','memory_advanced','elation_advanced'):
        if key in catalog['examples']:
            catalog['examples'][key]=json.loads((ROOT/f'examples/advanced/{key}.en.json').read_text())
    save(ROOT/'webui/dist/catalog.en.json',catalog)
    save(ROOT/'webui/dist/roster.en.json',{'locale':'en','version':version,'characters':roster,'indexedCount':len(index)})
    save(folder/'en/underline_audit.json',{'unresolved':unresolved,'aliases':aliases})
    print(f'English: {len(roster)} characters, {len(candidates)} blocks, {len(english_terms)} glossary records; unresolved marks: {len(unresolved)}')
if __name__=='__main__':build()
