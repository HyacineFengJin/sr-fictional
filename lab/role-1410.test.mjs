import assert from 'node:assert/strict'
import {run,actor,close,fixture,lab,state} from './nihility-actors.fixture.mjs'
const test=(l,opt={})=>run(l,1410,opt)
const dots=(r,i=1)=>r.after.foes[i].effects.filter(f=>f.dot)
const zone=f=>f.name==='绝海回涛，噬魂舞曲'
const echo=h=>h.name==='绝海回涛，噬魂舞曲 · 结界'
// DimbreathBot/TurnBasedGameData @ 252855699b4c177e7b249cfd92e57781ec455a67
// Config/ConfigAbility/Avatar/Avatar_Harscyline_00_Ability.json
const four=fixture('for(let i=0;i<4;i++)cast("basic")')
const cast=fixture('cast("basic");place("上限",()=>b.emit("dotEnd",{enemy:m,count:14}));cast("skill");cast("ultimate")')
{
 const scenario=fixture('place("两次攻击",()=>{for(let n=0;n<2;n++)b.strike(v,"战技",()=>{for(let i=0;i<2;i++){for(let j=0;j<6;j++)b.deal(v,m,.01,{damageTag:"持续伤害",additional:true});b.emit("dotEnd",{enemy:m,count:6});b.deal(v,l,.01,{damageTag:"持续伤害",additional:true});b.emit("dotEnd",{enemy:l,count:1})}})})')
 for(const rank of [0,1,6]){
   const [r]=test(scenario,{rank,team:[1217]})
   const echoes=r.hits.filter(echo)
   assert.equal(echoes.filter(h=>h.targetId==='e1').length,rank>=6?24:16)
   assert.equal(echoes.filter(h=>h.targetId==='e0').length,4)
   assert.ok(r.hits.slice(0,14).every(h=>!echo(h)))
   assert.ok(r.hits.every(h=>Math.abs(h.mult-(rank?1.16:1))<1e-6))
 }
}
for(const [level,def,hit,dot] of [[1,15,.32,.1],[10,25,.8,.25]]){
 const [basic,limit,,ult]=test(cast,{configure(c){Object.assign(c.team[0].traces,{ultimate:level,talent:level})}})
 assert.deepEqual(basic.hits.map(h=>h.n),[.5,.5])
 close(basic.after.foes[1].effects.find(zone).mods.defDown,def)
 close(limit.hits[0].n,hit)
 const effects=dots(test(four,{configure(c){c.team[0].traces.talent=level}}).at(-1)).map(f=>f.dot)
 assert.ok(effects.some(f=>f.kind==='裂伤')&&effects.some(f=>f.kind!=='裂伤'))
 for(const f of effects)close(f.kind==='裂伤'?f.cap:f.multiplier,dot)
}
for(const rank of [0,1,2,3,4,5,6]){
 const [basic,limit,skill,ult]=test(cast,{rank,team:[1217],sp:2})
 assert.equal(basic.after.shared.sp,4)
 assert.equal(skill.after.shared.sp,3)
 assert.equal(ult.after.shared.sp,4)
 assert.equal(state(ult).zone,3)
 assert.equal(dots(basic).length,rank?2:1)
 assert.equal(dots(skill).length,rank?4:2)
 assert.equal(dots(ult).length,rank?6:3)
 assert.equal(dots(ult,0).length,rank?4:2)
 const f=basic.after.foes[1].effects.find(zone)
 close(f.mods.atkDown,15)
 close(f.mods.defDown,rank>=3?27:25)
 close(basic.hits[0].res,rank>=4?-20:0)
 close(basic.after.units[1].stats.dmg,rank>=2?90:0)
 assert.equal(limit.hits.length,rank===6?12:8)
 assert.ok(limit.hits.every(h=>echo(h)&&h.crit===false))
 close(limit.hits[0].n,rank===6?1.08:rank>=3 ? .88:.8)
 close(limit.hits[0].mult,rank?1.16:1)
 assert.equal(ult.hits.filter(echo).length,rank?14:7)
 assert.equal(ult.hits.filter(h=>h.n===1.5&&h.tag==='持续伤害').length,rank?14:7)
}
{
 const disabledTraces=['征服的剑旗','盛会的泡沫','珍珠的琴弦']
 const [basic,limit,,ult]=test(cast,{disabledTraces})
 assert.equal(state(basic).zone,0)
 assert.equal(basic.after.shared.sp,4)
 assert.equal(ult.after.shared.sp,3)
 assert.equal(limit.hits.length,0)
 assert.equal(ult.hits.length,3)
 assert.equal(state(ult).zone,3)
 close(actor(basic).stats.dmg,0)
 for(const [ehr,bonus] of [[60,0],[69.9,0],[70,15],[110,75],[140,90]]){
   close(actor(test(cast,{stats:{ehr}})[0]).stats.dmg,bonus)
 }
}
{
 const v=fixture('verse("m22",[1.2,.6,.8,60]);cast("skill");cast("basic")')
 const [s,b]=test(v,{team:[1217]})
 close(s.gains.find(g=>g.source==='暖流').actual,60*actor(s).stats.err/100)
 assert.equal(state(s).current,0)
 assert.equal(b.gains.some(g=>g.source==='暖流'),false)
 close(actor(s).stats.dmg,210)
 assert.equal(s.hits.filter(h=>h.name.startsWith('海妖在欢唱')&&h.n===.8).length,3)
 assert.equal(b.hits.filter(h=>h.name.startsWith('海妖在欢唱')&&h.n===.6).length,2)
}
{
 const v=fixture('place("开局",()=>{});cast("basic");cast("basic");for(let i=0;i<3;i++)place("回合",()=>b.emit("turnStart",{unit:u}))')
 const [opening,,full,,,end]=test(v,{tech:true})
 for(let i=0;i<3;i++)assert.equal(new Set(dots(opening,i).map(f=>f.dot.kind)).size,2)
 assert.equal(new Set(dots(full).map(f=>f.dot.kind)).size,4)
 assert.equal(state(end).zone,0)
 assert.ok(end.after.foes.every(e=>!e.effects.some(zone)))
 const [empty,,resisted]=test(v,{tech:true,configure(c){for(const e of c.enemies)e.effectRes=100}})
 assert.equal(dots(empty).length,0)
 assert.equal(dots(resisted).length,0)
 const natural=test(lab,{tech:true,limit:75}).find(r=>r.hits.some(echo))
 assert.ok(natural&&natural.hits.some(h=>h.tag==='持续伤害'&&h.attack===null))
}
{
 // 秘技两轮，每轮先选原状态未覆盖的种类，再独立施加原状态和副本。
 const open=fixture('place("开局",()=>{});cast("basic");cast("basic");cast("ultimate")')
 const [initial,first,full,ult]=test(open,{rank:1,tech:true})
 for(let i=0;i<3;i++){
  const effects=dots(initial,i)
  assert.equal(effects.length,4)
  assert.equal(new Set(effects.map(f=>f.dot.kind)).size,2)
  for(const f of effects.filter(f=>!f.name.includes('一魂'))){
   assert.ok(effects.some(g=>g.name.includes('一魂')&&g.dot.kind===f.dot.kind))
  }
 }
 assert.equal(dots(first).length,6)
 assert.equal(dots(full).length,8)
 assert.equal(ult.hits.filter(h=>echo(h)&&h.targetId==='e1').length,8)
 const [resisted]=test(open,{rank:1,tech:true,configure(c){for(const e of c.enemies)e.effectRes=100}})
 assert.equal(dots(resisted).length,0)
}
{
 // 从实际随机记录核对两次独立命中，覆盖原效果被抵抗、仅副本命中。
 const single=fixture('cast("basic")')
 const cases=new Set()
 for(let i=0;i<40&&cases.size<4;i++){
  const [row]=test(single,{rank:1,stats:{ehr:0},configure(c){
   c.seed='hysilens-'+i
   for(const e of c.enemies)e.effectRes=50
  }})
  const rolls=row.rolls.filter(t=>t.label.startsWith('海妖在欢唱'))
  assert.equal(rolls.length,3)
  const [,main,copy]=rolls
  const applied=dots(row)
  assert.equal(applied.some(f=>!f.name.includes('一魂')),main.n<.5)
  assert.equal(applied.some(f=>f.name.includes('一魂')),copy.n<.5)
  cases.add([main.n<.5,copy.n<.5].join())
 }
 assert.equal(cases.size,4)
}
{
 // PassiveDot_Trigger：持有海洋之诗时，昔涟本体命中也增加计数，不改变伤害类型。
 const poet=fixture(`
   const hit=()=>b.strike(v,'普攻',()=>{for(let i=0;i<2;i++)b.deal(v,m,.1)})
   place('未赋诗',hit)
   place('赋诗',()=>verse("m22",[1.2,.6,.8,60]))
   place('持诗',hit)
   place('忆灵',()=>b.strike(v,'忆灵技',()=>b.deal(v,m,.1,{memo:true})))
 `)
 const [before,,after,memo]=test(poet,{team:[1415]})
 assert.equal(before.hits.filter(echo).length,0)
 assert.equal(after.hits.filter(echo).length,2)
 assert.deepEqual(after.hits.slice(0,2).map(h=>h.tag),['普攻','普攻'])
 assert.equal(memo.hits.filter(echo).length,0)
 const [,,other]=test(poet,{team:[1217]})
 assert.equal(other.hits.filter(echo).length,0)
}
{
 // 只推进敌人回合开始阶段，刻意不跑通用回合末 tick。
 const phases=fixture(`
   cast('basic')
   for(let i=0;i<3;i++)place('回合开始',()=>{m.turn++;b.emit('enemyTurnStart',{unit:m})})
 `)
 for(const disabledTraces of [[],['征服的剑旗']]){
  const [applied,first,last,empty]=test(phases,{rank:1,disabledTraces})
  assert.deepEqual(dots(applied).map(f=>f.turns),[2,2])
  assert.deepEqual(dots(first).map(f=>f.turns),[1,1])
  assert.equal(dots(last).length,0)
  assert.equal(last.hits.filter(h=>h.name.startsWith('海妖在欢唱')).length,2)
  assert.equal(last.hits.filter(echo).length,disabledTraces.length?0:2)
  assert.equal(empty.hits.length,0)
 }
}
console.log('海瑟音 · 结界、四类持续伤害、主动引爆、自然结算、暖流和星魂通过')
