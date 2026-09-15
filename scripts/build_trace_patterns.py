"""Measure trace-node tiers and layouts from the pinned local source corpus."""
from collections import Counter,defaultdict
from decimal import Decimal
import json
import re
from crawl import ROOT,save

def build(version='4.5.54'):
    folder=ROOT/'data'/version;characters=json.loads((folder/'character_modules.json').read_text())['characters']
    values=defaultdict(set);names={};names_en={};forms=[]
    for c in characters:
        english=json.loads((folder/'en/raw'/f"{c['id']}.json").read_text())
        def enwalk(node):
            if isinstance(node,dict):
                for bonus in node.get('status_add_list',[]):names_en[bonus['property_type']]=bonus.get('name',bonus['property_type'])
                for v in node.values():enwalk(v)
        enwalk(english)
        for variant in c['variants']:
            nodes=[]
            for trace in c['traces']:
                if trace['kind']!='stat_bonus' or trace['variant']!=variant['id']:continue
                level=trace['levels']['1']
                for bonus in level['stat_bonuses']:
                    prop=bonus['property_type'];value=Decimal(str(bonus['value']))*(1 if prop=='SpeedDelta' else 100)
                    names[prop]=re.sub(r'属性伤害提高$', '属性伤害',bonus.get('name',prop));values[prop].add(value)
                    nodes.append({'property':prop,'value':float(value),'sourceId':trace['id'],'unlock':level['unlock']})
            forms.append({'id':c['id'],'variant':variant['id'],'name':c['display_name'],'nodes':nodes})
    tiers={p:sorted(v) for p,v in values.items()}
    properties=[{'id':p,'name':names[p],'nameEn':names_en[p],'tiers':list(map(float,v)),'unit':'' if p=='SpeedDelta' else '%'} for p,v in tiers.items()]
    for f in forms:
        for n in f['nodes']:n['tier']=tiers[n['property']].index(Decimal(str(n['value'])))
        f['counts']=dict(Counter(n['property'] for n in f['nodes']))
    distribution=Counter('/'.join(map(str,sorted(f['counts'].values(),reverse=True))) for f in forms)
    payload={'version':version,'characters':len(characters),'forms':len(forms),'nodeCount':sum(len(f['nodes']) for f in forms),'distributions':dict(distribution),'properties':properties,'samples':forms,
        'defaultTierOrder':[0,0,0,0,1,1,1,1,2,2],'defaultAssignments':[0,1,0,2,0,1,0,2,1,0],
        'defaultLayoutCount':0,'defaultTierAllocationCount':0,'exceptionIds':[]}
    usual={5:[0,0,1,1,2],3:[0,1,2],2:[0,1]}
    for form in forms:
        by_property=defaultdict(list)
        for node in form['nodes']:by_property[node['property']].append(node['tier'])
        regular=sorted(form['counts'].values(),reverse=True)==[5,3,2] and all(t==usual.get(len(t)) for t in by_property.values())
        payload['defaultTierAllocationCount']+=regular
        if not regular:payload['exceptionIds'].append(form['id'])
        if sorted(form['counts'].values(),reverse=True)==[5,3,2]:
            order=sorted(form['counts'],key=form['counts'].get,reverse=True)
            payload['defaultLayoutCount']+=[order.index(n['property']) for n in form['nodes']]==payload['defaultAssignments']
    assert all(len(f['nodes'])==10 and [n['tier'] for n in f['nodes']]==payload['defaultTierOrder'] for f in forms)
    save(ROOT/'webui/dist/trace-patterns.json',payload)
    lines=['# 行迹属性节点：样本规律','',f'版本 {version}，{len(characters)} 个角色条目、{len(forms)} 个形态，共 {payload["nodeCount"]} 个属性节点。这是对来源样本的归纳，不是官方强制规则。','',
        '- 全部形态各有 10 个属性节点，档位顺序均为：低低低低、中中中中、高高。',
        '- 107 个形态为三种属性，数量分配 5 / 3 / 2；真珠为四种属性，3 / 3 / 2 / 2。',
        '- 常规配额：5 节点=低低中中高；3 节点=低中高；2 节点=低中，共 105 个形态符合。',
        '- 常见布局 A B A C A B A C B A，共 103 个形态；存护三月七和加拉赫排列不同，但常规总值相同。','',
        '| 属性 | 低 | 中 | 高 | 常规5节点 | 常规3节点 | 常规2节点 |','|---|---:|---:|---:|---:|---:|---:|']
    for p in properties:
        a,b,c=p['tiers'];numbers=[a,b,c,2*a+2*b+c,a+b+c,a+b];lines.append('| '+p['name']+' | '+' | '.join(f'{v:g}'+p['unit'] for v in numbers)+' |')
    lines+=['','上述总值是套用常规配额后的计算结果，不代表每个属性都实际出现过三种配额。','',
        '## 例外','',
        '- 记忆开拓者 8007 / 8008：暴伤 5 节点=37.3%；攻击 3 节点采用低低中=14%；生命 2 节点采用中高=14%。',
        '- 真珠：防御 22.5%、速度 9、效果抵抗 10%、欢愉度 10%。',
        '- 强化瓦尔特把 5 节点攻击力替换为效果命中，均为 28%；其余 9 个强化形态属性节点与基础版一致。','',
        '## 解锁顺序','',
        '角色等级1 → 突破2 → 突破3 → 突破3 → 突破4 → 突破5 → 突破5 → 突破6 → 等级75 → 等级80。还需满足来源前置节点和材料条件。','',
        '## 边界','',
        '同一种属性的三档数值在当前样本中一致，没有观察到命途或稀有度统一改变节点数值。命途不能直接决定选哪三种属性。源数据版本包含预览资料，后续版本仍需重新验证。']
    (ROOT/'rules/trace-patterns.md').write_text('\n'.join(lines)+'\n')
    print('Trace patterns:',dict(distribution))
if __name__=='__main__':build()
