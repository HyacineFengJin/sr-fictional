import assert from 'node:assert/strict'
import {create} from './simulator.mjs'
import {srDialect} from './sre/language.mjs'

const lab=create()
const triple='三目标训练'
const cfg=(id,stage=triple)=>lab.axisConfig({stage,seed:'segments',limit:120,meanCrit:true,
  team:[{id,tech:false,...(id==='1308'?{state:{dream:9}}:{energy:140})}]})
const menu=r=>r.choices?.filter(c=>c.type==='enemy')||[]
const find=(result,label)=>result.rows.find(r=>r.label===label)
const choose=(row,enemies)=>menu(row).map(({pos,key},i)=>({pos,key,value:'e'+enemies[i]}))
const labels=['左侧靶机','中心靶机','右侧靶机']
function checkMove(id,label,plan,part,pattern){
 const c=cfg(id)
 const first=find(lab.simulate(c),label)
 assert.equal(menu(first).length,plan.length)
 assert.equal(new Set(menu(first).map(k=>k.title)).size,plan.length)
 c.orders=choose(first,plan)
 const result=lab.simulate(c)
 const row=find(result,label)
 assert.equal(result.orders.ignored,0)
 assert.equal(row.attacks.length,1)
 assert.deepEqual(menu(row).map(c=>c.source),plan.map(()=>'manual'))
 assert.deepEqual(row.hits.filter(h=>h.name===part).map(h=>h.target),pattern.map(k=>labels[k]))
 const json=JSON.parse(JSON.stringify(lab.exportAxis(c,result)))
 const check=lab.replayAxis(json)
 assert.deepEqual(lab.exportAxis(check.cfg,check.result),json)
 const solo=find(lab.simulate(cfg(id,'单目标训练')),label)
 assert.equal(menu(solo).length,0)
}
// Rainblade has three manual choices and six direct hits. Extra damage
// and its finisher must not become selectable or consume separate ults.
checkMove('1308','残梦尽染，一刀缭断',[2,0,1],'啼泽雨斩',[2,2,0,0,0,1])
// Rappa can choose the centre of each blast. Final AoE has no target prompt.
checkMove('1317','忍具•降魔花弁',[0,2],'忍具•降魔花弁',[0,1,1,2,0,1,2])

const code=`role Aim "aim" {
 path "智识" element "冰" stats {hp:3000, atk:2000, spd:150}
 basic "分段" {
   attack "普攻" {
     let first = main()
     deal(first, 100%, "第一段")
     deal(segmentTarget("第二段", first), 100%, "第二段")
     deal(main(), 100%, "原目标")
   }
 }
}`
for(const [file,src] of [['aim.sre',code],['选敌.srz',srDialect('aim.sre',code,'srz')]]){
 const l=create([],{[file]:src})
 const c=l.axisConfig({stage:triple,team:['aim'],seed:'switch',limit:90})
 const a=find(l.simulate(c),'分段')
 assert.equal(menu(a).length,2)
 c.orders=choose(a,[2,0])
 const order=find(l.simulate(c),'分段')
 assert.deepEqual(order.hits.map(x=>x.target),[labels[2],labels[0],labels[2]])
 // When an enemy dies the next segment receives a new list of legal targets.
 delete c.orders
 c.enemies[1].hp=1
 const after=find(l.simulate(c),'分段')
 assert.deepEqual(menu(after)[1].options.map(o=>o.id),['e0','e2'])
 assert.ok(after.hits.slice(1).every(h=>h.target!==labels[1]))
}
console.log('通过 · 黄泉三斩与乱破两段选敌、单目标、阵亡重选、主目标保留和双语脚本')
