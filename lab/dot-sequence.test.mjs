import assert from 'node:assert/strict'
import {run,fixture,lab,close} from './nihility-actors.fixture.mjs'

const checks=(l,id,{rank=0,tech=false,tough=100,off=[],weak=[],hp=50,configure=()=>{}}={})=>
 run(l,id,{tech,rank,disabledTraces:off,stats:{hp:10000,healing:0,err:100,ehr:200,cr:0},configure(c){
   c.team[0].gear={cone:null,outer:null,inner:null,pairs:[]}
   c.team[0].hp=hp
   for(let e of c.enemies)Object.assign(e,{hp:1e8,tough,weak,effectRes:0})
   configure(c)
 }})
const proc=row=>row.hits.filter(h=>h.name==='哈！火上浇油')
const actor=row=>row.after.units[0]
const dots=(row,i)=>row.after.foes[i].effects.filter(f=>f.dot)
const hook=fixture(`
 place("多目标",()=>{
   for(let t of [l,m,r].slice(0,b.cfg.lit)){
     b.buff(t,"火",2,{},u).dot={kind:"灼烧",element:"火",stacks:2,multiplier:.2}
   }
   if(b.cfg.arcana)b.buff(r,"奥迹",2,{},u).allDots=true
   u.state.boost=true
   u.role.skill.run(b,u)
 })
`)
for(let count=0;count<=3;count++)for(let rank of [0,4,6]){
 const [r]=checks(hook,1109,{rank,configure:c=>c.lit=count})
 assert.equal(proc(r).length,count)
 assert.deepEqual(proc(r).map(h=>h.targetId).sort(),['e0','e1','e2'].slice(0,count))
 assert.ok(r.hits.slice(0,3).every(h=>h.tag==='战技'))
 close(actor(r).energy,30+5*count)
 close(actor(r).hp-r.before.units[0].hp,500*count)
 assert.equal(actor(r).state.boost,false)
 if(rank>=4&&count>0)for(let i of [0,2])assert.ok(dots(r,i).some(f=>f.name==='虎克 · 灼烧'))
}
{
 const [r]=checks(hook,1109,{off:['童真'],configure:c=>{c.lit=1;c.arcana=true}})
 assert.deepEqual(proc(r).map(h=>h.targetId).sort(),['e0','e2'])
 close(actor(r).hp,r.before.units[0].hp)
}
const turns=fixture('cast("skill");cast("ultimate");cast("skill")')
{
 const [a,z,s]=checks(turns,1109)
 assert.equal(proc(a).length,0)
 assert.deepEqual(z.hits.map(h=>h.name),['轰！飞来焰火','轰！飞来焰火','哈！火上浇油'])
 assert.equal(proc(s).length,1)
 const [breakSkill]=checks(turns,1109,{weak:['火'],tough:20})
 assert.deepEqual(breakSkill.hits.map(h=>h.name),['嘿！记得虎克吗','弱点击破','哈！火上浇油'])
 assert.equal(dots(breakSkill,1).length,2)
}
// 三人的开战攻击对匹配弱点的目标各削韧 20，随机伤害不二次削韧。
for(const [id,element,label,n] of [[1210,'火','耍耍把式卖卖艺',4],[1109,'火','哎！瞧这一团糟',1],[1111,'物理','抢先者',1]]){
 const rows=checks(lab,id,{tech:true,weak:[element],configure:c=>c.enemies[2].weak=[]})
 const r=rows.find(x=>x.label===label)
 assert.deepEqual(r.after.foes.map(t=>t.tough),[80,80,100])
 assert.equal(r.hits.filter(h=>h.name===label).length,n)
 const broken=checks(lab,id,{tech:true,weak:[element],tough:20}).find(x=>x.label===label)
 assert.equal(broken.hits.filter(h=>h.name==='弱点击破').length,3)
 assert.equal(broken.hits.filter(h=>h.name===label).length,n)
 assert.equal(broken.hits.filter(h=>h.tag==='持续伤害').length,0)
 for(let i=0;i<3;i++)assert.equal(dots(broken,i).filter(f=>f.dot.breakDot).length,1)
}
const luka=fixture(`
 place("强化",()=>{
   const next=b.random
   let i=0
   b.random=name=>name==="粉碎斗志"?(b.cfg.proc[i++]?.1:.9):next(name)
   u.state.spirit=2
   u.role.enhanced.run(b,u)
 })
`)
for(const rolls of [[false,false,false],[true,false,false],[false,true,false],[true,true,true]]){
 const [r]=checks(luka,1111,{weak:['物理'],tough:7,configure:c=>c.proc=rolls})
 const expected=['直冲拳']
 if(rolls[0])expected.push('粉碎斗志')
 if(rolls[1])expected.push('粉碎斗志')
 expected.push('直冲拳','弱点击破')
 if(rolls[2])expected.push('粉碎斗志')
 expected.push('直冲拳','碎天拳','击破 · 裂伤')
 assert.deepEqual(r.hits.map(h=>h.name),expected)
 close(r.hits.at(-1).n,.85)
}
for(let threshold of [4,7,10,20,21]){
 const [r]=checks(luka,1111,{weak:['物理'],tough:threshold,configure:c=>c.proc=[true,true,true]})
 const index=r.hits.findIndex(h=>h.name==='弱点击破')
 if(threshold===21){assert.equal(index,-1);close(r.after.foes[1].tough,1)}
 else assert.equal(index,({4:1,7:4,10:6,20:7})[threshold])
}
console.log('通过 · 虎克主副目标灼烧与天赋时序、卢卡额外拳与击破帧、桂乃芬等三人秘技全体削韧')
