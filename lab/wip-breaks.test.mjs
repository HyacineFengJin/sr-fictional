import assert from 'node:assert/strict'
import {run,fixture,actor,state,close} from './nihility-actors.fixture.mjs'

const play=(scene,id,{rank=0,team=[],weak=[],tough=300,adjust=()=>{},...rest}={})=>
 run(scene,id,{rank,team,stats:{ehr:200},...rest,configure(c){
  for(const t of c.team){
   t.gear={cone:'0',outer:'0',inner:'0',pairs:[]}
   t.stats.err=100
  }
  for(const e of c.enemies)Object.assign(e,{weak:[...weak],hp:1e8,tough,elite:false,anchor:false})
  adjust(c)
 }})
const shots=(r,n)=>r.hits.filter(h=>h.name===n)
const effects=(r,k=1)=>r.after.foes[k].effects
const loss=r=>r.after.foes.map((e,i)=>r.before.foes[i].tough-e.tough)

{
 const scene=fixture('cast("skill")')
 const check=(bars,n)=>assert.equal(state(play(scene,1214,{weak:['量子'],adjust(c){c.enemies.forEach((e,i)=>e.tough=bars[i])}})[0]).karma,n)
 check([1,1,1],1)
 check([5,9,5],1)
 check([5,10,5],2)
 check([20,20,20],4)
 assert.equal(state(play(scene,1214)[0]).karma,0)
 const extra=fixture(`
  place("副条",()=>{m.tough=5;m.exo=15;u.role.skill.run(b,u)})
  place("队友",()=>b.strike(v,"普攻",()=>{for(const e of [l,r])b.deal(v,e,1,{breakPower:20,ignoreWeakness:true})}))
  place("转移",()=>b.strike(u,"战技",()=>b.shave(u,r,10,{transfer:true,ignoreWeakness:true})))
 `)
 const rows=play(extra,1214,{team:[1217],adjust(c){c.enemies[1].weak=['量子']}})
 assert.deepEqual(rows.slice(0,3).map(r=>state(r).karma),[2,3,4])
 assert.equal(rows[0].after.foes[1].exo,0)
}
{
 const scene=fixture('cast("skill"); cast("enhanced")')
 for(const [rank,tough,stacks,n] of [[0,20,1,0],[1,30,2,1.4],[2,31,1,0]]){
  const [s,a]=play(scene,1315,{weak:['物理'],rank,tough})
  assert.equal(state(a).pocket,stacks)
  assert.equal(state(a).duel,n||rank===0?0:2)
  assert.equal(shots(a,'击锤连弩').length,6)
  close(shots(a,'轮中五豆').reduce((sum,h)=>sum+h.n,0),n)
  close(actor(a).energy-actor(s).energy,tough===31?30:40)
 }
 const [,a]=play(scene,1315,{weak:['物理'],rank:2,tough:20})
 assert.equal(state(a).refund,1)
 assert.equal(a.after.shared.sp,3)
 assert.equal(shots(a,'轮中五豆').length,3)
 for(const [i,w] of [0.2,0.2,0.6].entries())close(shots(a,'轮中五豆')[i].n,1.4*w)
}
{
 const scene=fixture('cast("ultimate");cast("enhanced")')
 for(const [rank,weak,main,side] of [[0,['虚数'],40.5,25.5],[2,['虚数'],55.5,25.5],[0,[],21.75,14.25]]){
  const [z,a]=play(scene,1317,{rank,weak})
  assert.deepEqual(loss(a),[side,main,side])
  close(actor(a).energy-actor(z).energy,20)
  assert.equal(state(a).ink,2)
  assert.equal(a.after.shared.sp,z.after.shared.sp)
  assert.equal(a.hits[8].name,'忍具•降魔花弁')
  assert.equal(shots(a,'忍•科学•堪忍袋').length,3)
 }
 for(const [bar,n,left] of [[30,.55,0],[35,.3,1]]){
  const [,a]=play(scene,1317,{weak:['虚数'],adjust(c){c.enemies[1].tough=bar}})
  for(const h of shots(a,'忍•科学•堪忍袋'))close(h.n,n)
  assert.equal(state(a).charge,left)
 }
}
{
 const single=c=>{c.enemies=[c.enemies[1]]}
 const scene=fixture('cast("skill");cast("ultimate");cast("skill")')
 const [s,z,a]=play(scene,1004,{weak:['虚数'],rank:2,adjust:single})
 assert.deepEqual(loss(s),[50])
 assert.equal(shots(s,'审判').length,1)
 assert.equal(shots(s,'时空扭曲').length,4)
 close(actor(s).energy,30+30+4*3)
 assert.equal(shots(z,'时空扭曲').length,2)
 assert.equal(shots(z,'一魂 · 失重').length,0)
 assert.equal(effects(z,0).find(f=>f.name==='禁锢').control,true)
 assert.equal(shots(a,'一魂 · 失重').length,1)
 assert.equal(shots(a,'时空扭曲').length,5)
 assert.equal(a.after.foes[0].state.weightDelays,1)
 const cold=fixture('cast("ultimate")')
 for(const resist of [0,100]){
  const [r]=play(cold,1004,{adjust(c){for(const e of c.enemies)e.effectRes=resist}})
  assert.equal(shots(r,'时空扭曲').length,0)
  assert.equal(effects(r).some(f=>f.name==='禁锢'),!resist)
  assert(effects(r).some(f=>f.name==='失重'))
 }
}
{
 const scene=fixture(`
  cast("skill");cast("basic");cast("basic")
  place("再植入",()=>{for(const f of m.buffs)f.turns=1;u.role.basic.run(b,u)})
  place("转移",()=>b.deal(u,m,1e9))
 `)
 const rows=play(scene,1006,{adjust(c){for(const e of c.enemies)e.elite=true}})
 const bugs=r=>effects(r).filter(f=>f.name.startsWith('缺陷'))
 assert.deepEqual(rows.slice(0,4).map(r=>bugs(r).length),[1,2,3,3])
 assert.deepEqual(bugs(rows[3]).map(f=>f.turns).sort(),[1,1,4])
 assert.equal(effects(rows[4],0).find(f=>f.mods.weakness==='量子').turns,3)
 assert.equal(effects(rows[4],2).some(f=>f.mods.weakness),false)
 const [fallback]=play(scene,1006,{weak:['量子'],team:[1217]})
 assert.equal(effects(fallback).find(f=>f.mods.weakness).mods.weakness,'风')
 const [full]=play(scene,1006,{weak:['量子']})
 assert.equal(effects(full).some(f=>f.mods.weakness),false)
 const [e2]=play(scene,1006,{rank:2})
 assert.equal(bugs(e2).length,2)
}
{
 const rows=play(fixture('cast("basic")'),1214,{limit:110,weak:['量子'],tough:10,adjust(c){
  c.enemies=[Object.assign(c.enemies[1],{speed:300})]
 }})
 const recovery=rows.find(r=>r.before.foes[0].tough===0&&r.after.foes[0].tough===10)
 assert.equal(state(recovery).karma,1)
 assert.equal(state(rows.at(-1)).karma,2)
}
{
 const [z]=play(fixture('cast("ultimate")'),1004,{adjust(c){
  c.enemies[0].statusRes={control:100}
  c.enemies[2].statusRes={'禁锢':100}
 }})
 assert.deepEqual(z.after.foes.map(e=>e.buffs.includes('禁锢')),[false,true,false])
 assert(z.after.foes.every(e=>e.buffs.includes('失重')))
 const [s]=play(fixture('cast("skill")'),1006,{adjust(c){c.enemies[1].effectRes=100}})
 assert.deepEqual(s.after.foes[1].weak,[])
 assert.equal(effects(s).filter(f=>f.debuff).length,0)
}
{
 const s=fixture('cast("skill");cast("enhanced")')
 const cfg={weak:['物理'],tough:20,adjust(c){
  c.nextWaves=[[{...c.enemies[1]}]]
  c.enemies=[Object.assign(c.enemies[1],{hp:1})]
 }}
 const wave=play(s,1315,cfg).find(r=>r.kind==='换波')
 assert.equal(state(wave).pocket,2)
 assert.equal(state(wave).duel,0)
 assert(!wave.after.foes[0].buffs.includes('绝命对峙'))
 const [row]=play(fixture('place("双条",()=>{m.exo=5;b.strike(u,"战技",()=>b.shave(u,m,20))})'),1317,{weak:['虚数'],tough:15})
 assert.equal(state(row).charge,2)
 assert.equal(row.after.foes[1].exo,0)
}
console.log('通过 · 雪衣、波提欧、乱破、强化瓦尔特和银狼')
