import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {definitions,fromExample,copy,uid,instance,findDef,renderNode,renderEntry,candidateDefinition,validateDefinition,restoreProject,inspect,markdown} from '../webui/dist/engine.js';
const catalog=JSON.parse(fs.readFileSync(new URL('../webui/dist/catalog.json',import.meta.url),'utf8'));
const base=definitions(catalog);
const example=(name='xingzhu')=>fromExample(catalog.examples[name],catalog,base);

test('same-name skills and companion scaling stay independent',()=>{
 const state=example('memory_demo');const a=state.skills.find(s=>s.id==='memo.basic'),b=state.skills.find(s=>s.id==='memo.enhanced');
 assert.equal(a.name,b.name);assert.notEqual(a.id,b.id);assert.equal(b.owner,'paper_kite');
 assert.match(renderEntry(state,base,a),/纸鸢80%/);assert.match(renderEntry(state,base,b),/霁灯120%/);
});
test('repeated blocks get independent instances and parameter values',()=>{
 const state=example(),e=state.skills[0],def=findDef(state,base,'damage');e.nodes=[instance(def),instance(def)];
 e.nodes[0].params.ratio=999;assert.notEqual(e.nodes[0].id,e.nodes[1].id);assert.equal(e.nodes[1].params.ratio,100);
});
test('Chinese custom slots work and missing input stays visible',()=>{
 const state=example(),def={id:uid(),name:'充能',template:'获得{数量}层【{状态名}】。',category:'custom',fields:{数量:{type:'text',default:'2'},状态名:{type:'text',default:''}},status:'local'};
 state.customBlocks.push(def);const node=instance(def),entry=state.skills[0];
 assert.equal(renderNode(state,base,entry,node).plain,'获得2层【{状态名}】。');assert.deepEqual(renderNode(state,base,entry,node).missing,['状态名']);
 node.params.状态名='余辉';assert.equal(renderNode(state,base,entry,node).plain,'获得2层【余辉】。');
});
test('candidate percent includes percent sign exactly once',()=>{
 const c={template:'造成{p1_pct}攻击力伤害并恢复{p2}点能量。',params:[1.2,20],source:'test',skill:'test'};
 const def=candidateDefinition(c),state=example();state.customBlocks.push(def);
 assert.equal(renderNode(state,base,state.skills[0],instance(def)).plain,'造成120%攻击力伤害并恢复20点能量。');
});
test('local override changes template without mutating base and can be restored',()=>{
 const state=example(),entry=state.skills[0],original=renderEntry(state,base,entry),baseText=base.find(d=>d.id==='damage').template;
 state.overrides.damage={...copy(findDef(state,base,'damage')),template:'{actor}造成{ratio}%伤害，然后获得{充能}层。'};
 assert.match(renderEntry(state,base,entry),/\{充能\}/);assert.equal(base.find(d=>d.id==='damage').template,baseText);
 delete state.overrides.damage;assert.equal(renderEntry(state,base,entry),original);
});
test('roundtrip retains custom blocks, companions, terms, traces and metadata',()=>{
 const state=example('memory_demo');state.overrides.damage=copy(findDef(state,base,'damage'));state.overrides.damage.template+='测试。';
 assert.deepEqual(restoreProject(JSON.stringify(state),base),state);
});
test('unknown is not zero and zero participation is valid',()=>{
 const state=example('elation_demo'),e=state.skills.find(s=>s.kind==='欢愉技');e.participation=0;e.energy.gain=null;
 const restored=restoreProject(JSON.stringify(state),base);assert.equal(restored.skills.find(s=>s.id===e.id).energy.gain,null);
 assert.ok(!inspect(state,base).some(s=>s.includes('参演')));e.participation=null;assert.ok(inspect(state,base).some(s=>s.includes('参演')));
});
test('HTML in custom content is escaped in preview',()=>{
 const state=example(),e=state.skills[0];e.nodes[0].params.target='<img src=x onerror=alert(1)>';
 assert.ok(!renderNode(state,base,e,e.nodes[0]).html.includes('<img'));
});
test('invalid or mismatched imported blocks are rejected',()=>{
 const state=example();state.skills[0].nodes[0].blockId='absent';assert.throws(()=>restoreProject(JSON.stringify(state),base));
 const other=example();other.skills[0].nodes[0].id='x" onclick="alert(1)';assert.throws(()=>restoreProject(JSON.stringify(other),base));
 assert.throws(()=>restoreProject(JSON.stringify({schema_version:'0.2'}),base));
});
test('missing temporary definition cannot be silently dropped',()=>{
 const state=example(),entry=state.traces.find(s=>s.nodes.some(n=>state.customBlocks.some(d=>d.id===n.blockId)));
 const id=entry.nodes[0].blockId;state.customBlocks=state.customBlocks.filter(d=>d.id!==id);
 assert.throws(()=>restoreProject(JSON.stringify(state),base));
});
test('invalid reserved slot names rejected',()=>{
 assert.throws(()=>validateDefinition({name:'bad',template:'{__proto__}'}));
});
test('Markdown includes full kit and separate SP fields',()=>{
 const state=example('elation_demo'),out=markdown(state,base);assert.match(out,/## 行迹/);assert.match(out,/## 星魂/);assert.match(out,/参演编号：128/);assert.match(out,/战技点消耗：2；恢复：0/);
});
