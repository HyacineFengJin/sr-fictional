#!/usr/bin/env python3
"""Compact the complete source roster into editable, provenance-carrying modules."""
import hashlib
import re
from decimal import Decimal
from build_corpus import PARAM, clean, render
from build_characters import PATHS, ELEMENTS, TRACE_LABELS

PROPERTY = {'AttackAddedRatio':'攻击力','DefenceAddedRatio':'防御力','HPAddedRatio':'生命上限',
            'CriticalChanceBase':'暴击率','CriticalDamageBase':'暴击伤害','SpeedDelta':'速度',
            'StatusProbabilityBase':'效果命中','StatusResistanceBase':'效果抵抗','BreakDamageAddedRatioBase':'击破特攻',
            'HealRatioBase':'治疗量','PhysicalAddedRatio':'物理属性伤害','FireAddedRatio':'火属性伤害',
            'IceAddedRatio':'冰属性伤害','ThunderAddedRatio':'雷属性伤害','WindAddedRatio':'风属性伤害',
            'QuantumAddedRatio':'量子属性伤害','ImaginaryAddedRatio':'虚数属性伤害',
            'ElationDamageAddedRatioBase':'欢愉度'}

def growth_indices(levels):
    arrays = list(levels.values())
    return [i for i in range(max(map(len, arrays), default=0))
            if len({a[i] for a in arrays if i < len(a) and isinstance(a[i], (float,int))}) > 1]

def number(value, percent=False):
    return f'{value * (100 if percent else 1):.6f}'.rstrip('0').rstrip('.') + ('%' if percent else '')

def marked_source(raw):
    return clean((raw or '').replace('<u>', '\ue000').replace('</u>', '\ue001'))

def source_annotations(marked):
    """Keep exact underlined occurrences, including repeated but unmarked words."""
    result=[]
    for match in re.finditer('\ue000([^\ue000\ue001]+)\ue001', marked):
        name=match[1]
        before=marked[:match.start()].replace('\ue000','').replace('\ue001','')
        result.append({'text':name,'occurrence':before.count(name)})
    return result

def blocks_for(description, name, source_id, character, category, locale='zh'):
    if not description or not description.get('text_template'):
        return []
    levels = description.get('params_by_level', {})
    params = levels.get('1', next(iter(levels.values()), description.get('params', [])))
    growth = growth_indices(levels) if category == 'skills' else []
    text = marked_source(description.get('raw_template') or description['text_template']).replace('{NICKNAME}', character)
    result=[]
    # Preserve punctuation/newlines, since adjacent sentences can share conditions.
    sentences=re.findall(r'[^。；\n]+[。；\n]*',text) if locale=='zh' else re.split(r'(?<=[.!?])\s+(?=[A-Z{])|\n+',text.replace(character,'{actor}'))
    for index, sentence in enumerate(sentences):
        if not sentence.strip(): continue
        template=sentence.replace(character,'{actor}')
        fields={}
        def replace(m):
            key='p'+m[1]+('_pct' if m[3] else '')
            i=int(m[1])-1
            fields[key]={'label':'参数 '+m[1]+(' (%)' if m[3] else ''),'type':'text',
                         'default':number(params[i],bool(m[3])) if i<len(params) else m[0],
                         'growsWithLevel':i in growth,
                         'valuesByLevel':{level:number(values[i],bool(m[3])) for level,values in levels.items() if i<len(values)}}
            return '{'+key+'}'
        template=PARAM.sub(replace,template)
        site_terms=source_annotations(template)
        for term in site_terms:
            if term['text'] in description.get('site_aliases',{}):
                term['names']=description['site_aliases'][term['text']]
        template=template.replace('\ue000','').replace('\ue001','')
        result.append({'id':'source-'+hashlib.sha256(f'{source_id}:{index}'.encode()).hexdigest()[:20],
                       'name':name if index==0 else name+f' · {index+1}', 'template':template,
                       'category':'custom','fields':fields,'status':'source', 'source':source_id,
                       'locale':locale,'siteTerms':site_terms, 'defaultStatSource':'character', 'sourceCharacter':character, 'sourceCategory':category, 'sourceUnit':description.get('source_unit_id')})
    return result

def compact_module(item,category,c):
    d=item.get('description');name=clean(item.get('name') or '')
    kind=item.get('type_name') or ('场外攻击' if category=='skills' else TRACE_LABELS.get(item.get('kind'),'额外能力') if category=='traces' else '星魂')
    if category=='traces':
        first=next(iter(item['levels'].values()))
        d=first.get('description')
        if not d:
            parts=[]
            for b in first.get('stat_bonuses',[]):
                prop=b.get('property_type',b.get('type','属性'));value=b.get('value',0)
                parts.append(PROPERTY.get(prop,prop)+'提高'+number(value, prop!='SpeedDelta')+'。')
            for sid in first.get('level_up_skill_ids',[]):
                target=next((s['name'] for s in c['skills'] if s['source_id']==sid),str(sid))
                parts.append(f'【{clean(target)}】技能升级节点。')
            d={'text_template':''.join(parts),'params':[]}
        name=name or (clean(d.get('text_template','')).split('。')[0] if d else '') or kind
    name=name or kind
    out={k:item.get(k) for k in ('id','variant','owner','rank','source')}
    out.update(name=name,kind=kind,category=category,sourceId=str(item.get('source_id') or item.get('source_key')),
               locale=c.get('locale','zh'),blocks=blocks_for(d,name,item['id'],c['display_name'],category,c.get('locale','zh')),
               levels=sorted((d or {}).get('params_by_level',{}),key=int),metadata=item.get('metadata_raw',{}),
               displayMetadata=item.get('metadata_display'),description=(d or {}).get('rendered_text',''))
    if category=='traces':
        out['traceKind']=item['kind']
        out['unlocks']=first.get('unlock',{})
    return out

def trace_summary(c,variant):
    nodes=[t for t in c['traces'] if t['variant']==variant and t['kind']=='stat_bonus']
    if not nodes:
        return None
    totals={};sources=[]
    for node in nodes:
        first=node['levels'].get('1',next(iter(node['levels'].values())))
        for bonus in first['stat_bonuses']:
            prop=bonus['property_type']
            row=totals.setdefault(prop,{'name':re.sub(r'属性伤害提高$', '属性伤害', bonus.get('name') or PROPERTY.get(prop,prop)), 'value':Decimal(0),'sources':[]})
            row['value']+=Decimal(str(bonus['value']))
            row['sources'].append(node['id'])
            sources.append({'id':node['id'],'property':prop,'value':bonus['value'],'name':row['name']})
    module_id=f"{c['id']}/trace_summary/{variant}"
    blocks=[];bonuses=[]
    for prop,row in totals.items():
        unit='' if prop=='SpeedDelta' else '%'
        value=float(row['value']*(100 if unit else 1))
        bonuses.append({'property':prop,'name':row['name'],'value':value,'unit':unit})
        blocks.append({'id':'source-'+hashlib.sha256(f'{module_id}:{prop}'.encode()).hexdigest()[:20],
            'locale':c.get('locale','zh'),'name':row['name'],'category':'custom','template':('{属性} increases by {数值}'+unit+'.' if c.get('locale')=='en' else '{属性}提高{数值}'+unit+'。'),
            'fields':{'属性':{'type':'text','default':row['name']},'数值':{'type':'number','default':value,'growsWithLevel':False}},
            'status':'source','source':module_id,'sourceCharacter':c['display_name'],'sourceCategory':'traces',
            'statProperty':prop,'sourceModuleIds':row['sources'],'siteTerms':[]})
    return {'id':module_id,'locale':c.get('locale','zh'),'name':'Stat Boosts' if c.get('locale')=='en' else '属性提升','kind':'属性提升','traceKind':'stat_summary','layout':'stat-summary',
            'variant':variant,'category':'traces','blocks':blocks,'statBonuses':bonuses,'sourceNodes':sources,
            'sourceModuleIds':[n['id'] for n in nodes],'levels':['1'],'metadata':{}}

def exclusive_module(item,c):
    if 'levels' in item:
        result=compact_module(item,'traces',c)
    else:
        result=compact_module(item,'skills',c)
    result.update(kind='专属效果',category='skills',layout='exclusive-effect',levels=['1'])
    for block in result['blocks']:
        block['sourceCategory']='skills'
        for field in block['fields'].values():
            field['growsWithLevel']=False
    return result

def archive_characters(characters,index):
    result=[]
    for c in characters:
        b=c['basic']; name=clean(c['display_name']);c=dict(c,display_name=name)
        promotion=c['stats_by_promotion'].get('6',next(iter(c['stats_by_promotion'].values()),{}))
        stats={'level':80,'hp':round(promotion.get('hp_base',0)+79*promotion.get('hp_add',0),2),
               'attack':round(promotion.get('attack_base',0)+79*promotion.get('attack_add',0),2),
               'defence':round(promotion.get('defence_base',0)+79*promotion.get('defence_add',0),2),
               'speed':promotion.get('speed_base'),'crit_rate_pct':promotion.get('critical_chance',0)*100,
               'crit_damage_pct':promotion.get('critical_damage',0)*100,'energy_max':b.get('sp_need')}
        modules=[compact_module(item,'skills',c) for item in c['skills']]
        modules += [exclusive_module(item,c) for item in c.get('unique_mechanics',[])]
        modules += [exclusive_module(item,c) for item in c['traces'] if item['kind']=='special_ability']
        modules += [summary for v in c['variants'] if (summary:=trace_summary(c,v['id']))]
        modules += [compact_module(item,'traces',c) for item in c['traces'] if item['kind']=='additional_ability']
        modules += [compact_module(item,'eidolons',c) for item in c['eidolons']]
        result.append({'id':c['id'],'name':name,'path':PATHS.get(b.get('base_type'),b.get('base_type')),
                       'aliases':[v for k in ('zh','en') if isinstance((v:=index.get(c['id'],{}).get(k)),str)],'locale':c.get('locale','zh'),'artwork':f"https://static.nanoka.cc/assets/hsr/avatardrawcard/{c['id']}.webp",
                       'element':ELEMENTS.get(b.get('damage_type'),b.get('damage_type')),
                       'rarity':int(b.get('rarity','5')[-1]),'portrait':f"https://static.nanoka.cc/assets/hsr/avatarshopicon/{c['id']}.webp",
                       'pathIcon':f"https://static.nanoka.cc/assets/hsr/pathicon/{b['base_type'].lower()}.webp",
                       'elementIcon':f"https://static.nanoka.cc/assets/hsr/element/{b['damage_type'].lower()}.webp",
                       'release':index.get(c['id'],{}).get('release'), 'description':clean(b.get('desc')).replace('{NICKNAME}','开拓者'),
                       'stats':stats,'statsByPromotion':c['stats_by_promotion'],'variants':[v['id'] for v in c['variants']],
                       'companions':c['memosprites'],'modules':modules,'source':c['source']['page_url']})
    return result
