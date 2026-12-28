import assert from 'node:assert/strict'
import {create} from './simulator.mjs'
const lab=create(),cfg=lab.fresh()
cfg.limit=100
cfg.seed='sre-recalculate'
const base=lab.exportAxis(cfg,lab.simulate(cfg))
const apply=a=>lab.recalculateAxis(a)
const copy=()=>structuredClone(base)
const change=mutate=>{const a=copy();mutate(a);return a}
assert.throws(()=>apply({team:['1001']}),/完整行动轴/)
assert.deepEqual(apply(base).comparison.changes,[])
const edited=change(a=>{
 const s=a.steps[0]
 s.damage+=8;s.joy++;s.sp++;s.rng.push(7);s.targets.push('extra')
 s.round+=1;s.av+=1
 a.result.damage+=8
})
assert.throws(()=>lab.replayAxis(edited),/重算结果|随机抽样/)
const compare=apply(edited)
assert.deepEqual(compare.comparison.changes.map(x=>x.field).sort(),['av','damage','joy','rng','round','sp','targets'])
assert.deepEqual(compare.comparison.before,edited.result)
assert.deepEqual(compare.comparison.after,base.result)
assert.deepEqual(lab.exportAxis(compare.cfg,compare.result),base)
// A detached special attack cannot consume a command or move the AV clock.
function duplicate(a,index,extra){
 const row={...structuredClone(a.steps[index]),move:null,commands:[],kind:'specialAttack',...extra}
 a.steps.splice(index+1,0,row)
 for(const [i,r] of a.steps.entries())r.step=i+1
}
const old=change(a=>duplicate(a,0,{}))
assert.throws(()=>lab.replayAxis(old))
assert.deepEqual(apply(old).comparison.changes.map(c=>c.field),['specialAttack'])
for(const bad of [{av:1},{wave:2},{round:2},{move:'skill'},{kind:'basic'}])
 assert.throws(()=>apply(change(a=>duplicate(a,0,bad))),/指令|不匹配/)
const end=change(a=>duplicate(a,a.steps.length-1,{kind:'followUp'}))
assert.equal(apply(end).comparison.changes.at(-1).field,'tail')
for(const bad of [{av:1e6},{round:999},{wave:99},{move:'skill'},{kind:'basic'}])
 assert.throws(()=>apply(change(a=>duplicate(a,a.steps.length-1,{kind:'followUp',...bad}))),/不匹配/)
for(const bad of [{value:'no-such-action'},{op:'wrong-event'},{source:'plan'},{index:112}])
 assert.throws(()=>apply(change(a=>Object.assign(a.steps.find(s=>s.commands.length).commands[0],bad))),/不可用|不匹配|指令/)
for(const bad of [{actor:'p77'},{kind:'ultimate'},{move:'enhancedBasic'},{wave:99}])
 assert.throws(()=>apply(change(a=>Object.assign(a.steps[0],bad))),/不匹配/)
const missing=change(a=>a.steps.findLast(r=>r.commands.length).commands.pop())
assert.throws(()=>apply(missing),/不匹配/)
console.log('通过 · 严格重放与显式重算独立，原操作和波次不可修改，无选择的同刻特殊攻击可单列')
