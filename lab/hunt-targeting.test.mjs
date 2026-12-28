import assert from 'node:assert/strict'
import {fixture,run,lab,close} from './nihility-actors.fixture.mjs'

// Nanoka 4.7.55, 1220. 03.3 is a total printed in the ability description.
const params=lab.kits[1220].params
for(const [index,[end,,steps,total]] of params['03'].entries()){
 assert.equal(steps,6)
 for(const key of ['08','09']){
  const [direct,bonus]=params[key][index]
  close(total,steps*(direct+bonus)+end)
 }
}
function blank(c){
 for(const t of c.team){
  t.gear={cone:'',outer:'',inner:'',pairs:[]}
  t.stats.cd=50;t.stats.err=100;t.rank=0
 }
 for(const e of c.enemies){e.weak=[];e.tough=20;e.hp=1e7}
}
const sky=fixture('cast("ultimate");cast("skill")')
function flight(rank,enabled=true,orders=[]){
 return run(sky,1220,{team:[1304,1309],disabledTraces:enabled?[]:['解形'],configure(c){
  blank(c)
  c.team[0].rank=rank
  c.team[0].state.flying=3
  c.team[2].state.concert=1
  c.orders=orders
 }})
}
for(const rank of [0,1,2,3,4,5,6])for(const enabled of [true,false]){
 const [ult,skill,chase]=flight(rank,enabled)
 const hits=ult.hits.filter(h=>h.tag==='终结技')
 const multiplier=rank>=3?.978:.9
 assert.equal(ult.attacks.length,1)
 assert.equal(hits.length,7)
 assert.deepEqual(hits.map(h=>h.name),['钺贯天冲','钺贯天冲',...Array(4).fill('闪裂刃舞'),'凿破大荒'])
 for(const [i,h] of hits.entries()){
  close(h.n,(i<6?multiplier:rank>=3?1.728:1.6)*(rank?1+.1*Math.min(i,5):1))
  close(h.cd,enabled?131:70)
  close(h.stats.pen,rank===6?20:0)
 }
 assert.equal(ult.after.units[0].state.flying,0)
 assert.equal(ult.after.units[0].state.count,0)
 assert.equal(ult.after.units[0].state.extra,0)
 assert.equal(chase.after.units[0].state.flying,1)
 assert.equal(chase.after.units[0].state.extra,rank>=2?1:0)
 assert.equal(chase.hits[0].tag,rank===6?'终结技':'追加攻击')
 close(chase.hits[0].cd,enabled?131:95)
 close(chase.hits[0].n,rank===6?2.61:rank===5?1.21:1.1)
 for(const [i,row] of [ult,skill,chase].entries()){
  assert.equal(row.hits.filter(h=>h.name==='协奏').length,1)
  close(row.after.units[2].energy,2*(i+1))
  assert.equal(row.after.units[1].state.chips,Number(enabled)+Number(i===2))
 }
}
{
 const choices=flight(0)[0].choices.filter(t=>t.title.includes('凿破大荒'))
 assert.equal(choices.length,6)
 const manual=flight(0,true,choices.map(({pos,key},i)=>({pos,key,value:i<2?'08':'09'})))[0]
 const hits=manual.hits.filter(h=>h.tag==='终结技')
 for(const h of hits.slice(0,6))close(h.n,.6)
 close(hits.at(-1).n,1.6)
}
for(const [pulled,n] of [[0,4],[1,2],[9,10]]){
 const tech=run(lab,1220,{tech:true,configure(c){blank(c);c.team[0].state.pulled=pulled}})[0]
 assert.equal(tech.hits.length,3)
 assert.equal(tech.after.units[0].state.flying,4)
 for(const h of tech.hits)close(h.n,n)
}

// Departure excludes Moze from active ally targeting. Source notes:
// https://hsr.keqingmains.com/q/moze-quickguide/
// https://www.icy-veins.com/honkai-star-rail/moze-best-teams
const departed=fixture(`
const [moze,shield,robin,healer]=b.party
cast("skill")
place("队友选择",()=>{
 u.state.available=b.available().includes(u)
 u.state.auto=b.first(shield)?.uid
 u.state.chosen=b.chooseAlly(b.party,u)?.uid
 b.heal(u,100,healer)
})
place("护盾",()=>shield.role.skill.run(b,shield))
place("藿藿",()=>healer.role.ultimate.run(b,healer))
place("协奏",()=>robin.role.ultimate.run(b,robin))
cast("ultimate")
place("解除",()=>b.enemyLoseHP(u.prey,1e9,shield))
place("再选",()=>{
 u.state.available=b.available().includes(u)
 u.state.chosen=b.chooseAlly(b.party,u)?.uid
 b.heal(u,100,healer)
})
`)
for(const enabled of [true,false]){
 const rows=run(departed,1223,{team:[1304,1309,1217],disabledTraces:enabled?[]:['不折镆干'],configure(c){
  blank(c);c.auto={ally:'1'};c.team[0].hp=50
 }})
 const [skill,target,shield,heal,aura,ult,released,reselect]=rows.map(r=>r.after.units[0])
 assert.equal(skill.departed,true)
 assert.equal(target.state.available,false)
 assert.notEqual(target.state.auto,'p0')
 assert.notEqual(target.state.chosen,'p0')
 assert.ok(rows[1].choices.find(t=>t.type==='ally').options.every(o=>o.id!=='p0'))
 close(target.hp,skill.hp)
 close(shield.shield,skill.shield)
 assert.ok(rows[2].after.units[1].shield>rows[1].after.units[1].shield)
 close(heal.energy,skill.energy)
 close(heal.stats.atk,skill.stats.atk)
 assert.ok(aura.stats.atk>heal.stats.atk)
 close(aura.next,skill.next)
 assert.equal(ult.state.charge,8)
 assert.equal(rows[5].hits[0].tag,'终结技')
 assert.equal(rows[5].after.units[1].state.chips,Number(enabled))
 assert.ok(!released.departed)
 assert.equal(reselect.state.available,true)
 assert.equal(reselect.state.chosen,'p0')
 close(reselect.hp,skill.hp+100)
}
// Exercise the actual ultimate menu, not a direct call to the move.
{
 const ready=fixture('cast("skill")')
 const [start,cast,follow]=run(ready,1223,{energy:90,team:[1304],configure:blank})
 assert.equal(start.after.units[0].departed,true)
 assert.equal(cast.kind,'终结技')
 assert.equal(cast.after.units[0].state.charge,8)
 assert.equal(follow.kind,'追加攻击')
 assert.equal(follow.after.units[0].state.charge,8)
}
console.log('通过 · 飞霄 15 级倍率与全星魂、砂金知更鸟计数、貊泽离场选人与光环')
