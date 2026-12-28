import assert from 'node:assert/strict'
import {fixture,run,close} from './nihility-actors.fixture.mjs'

// Nanoka 4.7.55 lightcone/23013, 23025 and 23042. Resolve each copy via
// its own superimposition. No artifacts, buffs or attacks from normal turns.
function pair(scene,ids,cone,ranks){
 return run(scene,ids[0],{team:ids.slice(1),configure(c){
  for(const [i,t] of c.team.entries()){
   t.gear={cone:i<2?String(cone):null,super:ranks[i]||1,outer:null,inner:null,pairs:[]}
   t.disabledTraces=scene.catalog[t.id].traceNodes
   t.hp=70
  }
  for(const e of c.enemies)Object.assign(e,{hp:1e8,tough:1000,speed:100,effectRes:0})
 }})
}
const route=fixture(`
 const hit=(who,type)=>place(type,()=>b.deal(who,m,1,{base:100,type,additional:true}))
 hit(u,'击破');hit(v,'超击破');hit(b.party[2],'击破');hit(u,'超击破')
`)
const rainbow=fixture(`
 for(const who of [u,v])place('忆灵技',()=>b.strike(who,'忆灵技',()=>b.deal(who,m,.01)))
 place('队友',()=>b.strike(b.party[2],'普攻',()=>b.deal(b.party[2],l,.01)))
`)
const season=fixture(`
 const ally=b.party[2]
 const hit=()=>b.strike(ally,'普攻',()=>b.deal(ally,m,.01))
 place('双治疗',()=>{
  b.buff(m,'易伤',5,{vul:90})
  b.heal(ally,120,u);b.heal(v,30,u);b.heal(ally,300,v);hit()
 })
 place('均冷却',()=>{b.heal(ally,80,v);b.heal(ally,40,u);hit()})
 for(const who of [u,v])place('刷新',()=>{who.turn++;b.emit('turnStart',{unit:who,extra:false});hit()})
`)
for(const ranks of [[1,5],[5,1],[3,3]]){
 const shots=pair(season,[1105,1203,1002],23013,ranks)
 const coeff=ranks.map(r=>season.cones[23013].params[r-1][2])
 for(const [i,row] of shots.entries()){
  const hits=row.hits.filter(h=>h.name==='时节不居')
  assert.deepEqual(hits.map(h=>h.owner),[['p0','p1'],[],['p0'],['p1']][i])
  for(const h of hits){
   const n=Number(h.owner.slice(1))
   close(h.value,(i?[40,80]:[150,300])[n]*coeff[n])
   assert.equal(h.targetId,row.hits[0].targetId)
   assert.equal(h.element,n?'虚数':'物理')
   assert.equal(h.tag,'附加伤害')
  }
 }
 const routed=pair(route,[1107,1205,1002],23025,ranks)
 for(const [i,row] of routed.entries()){
  const j=[0,1,2,0][i]
  close(row.hits[0].vul,j===2?0:100*route.cones[23025].params[ranks[j]-1][1])
  const foe=row.after.foes[1]
  close(foe.speed,80)
  const statuses=foe.effects.filter(f=>f.name==='溃败')
  assert.equal(statuses.length,1)
  assert.equal(statuses[0].by,i===1||i===2?'p1':'p0')
 }
 const rows=pair(rainbow,[8008,1409,1002],23042,ranks)
 for(const [i,row] of rows.entries()){
  const expected=100*rainbow.cones[23042].params[(i?Math.max(...ranks):ranks[0])-1][3]
  close(row.hits[0].vul,expected)
  for(const foe of row.after.foes)assert.equal(foe.effects.filter(f=>f.name==='忆灵易伤').length,1)
 }
}
console.log('通过 · 时节不居双治疗与独立冷却、溃败首段与换源、忆灵易伤不叠加')
