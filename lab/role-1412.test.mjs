import assert from 'node:assert/strict'
import {create} from './simulator.mjs'

// DimbreathBot/TurnBasedGameData @ 252855699b4c177e7b249cfd92e57781ec455a67
// Avatar_Cerydra_00_Ability OnAfterAttack · AttackTargetList / ByRandom
// Avatar_Tribbie_00_Ability SKL03 · TargetShuffle / CurrentHP / TargetTake
const lab=create()
function run(seed,rank,high=false,count=20){
 const cfg=lab.axisConfig({team:[{id:'1403',rank:1,energy:120,tech:false},{id:'1412',rank,tech:false,state:{holder:1,charge:0,count}}],stage:'三目标训练',meanCrit:true,limit:2,seed})
 cfg.enemies.forEach((e,i)=>Object.assign(e,{hp:1e7+(high&&i===1?1e5:0),weak:[],tough:1000}))
 return lab.simulate(cfg).rows[0]
}
for(const rank of [0,6]){
 const targets=new Set(),fields=new Set()
 for(let i=0;i<10;i++){
  const seed='field'+i
  const a=run(seed,rank)
  const direct=a.hits.slice(0,3),field=a.hits.slice(3,6),truth=a.hits[6],extra=a.hits[7]
  assert.equal(new Set(field.map(h=>h.targetId)).size,1)
  assert.equal(truth.targetId,field[0].targetId)
  assert.ok(Math.abs(truth.value-direct.reduce((n,h)=>n+h.value,0)*.24)<1e-6)
  assert.equal(extra.name,'荣光属于凯撒')
  assert.ok(direct.some(h=>h.targetId===extra.targetId))
  assert.equal(a.after.units[1].state.count,19)
  assert.equal(a.after.units[1].state.charge,1)
  targets.add(extra.targetId)
  fields.add(truth.targetId)
 }
 assert.ok(targets.size>1&&fields.size>1)
 const fixed=run('field0',rank,true,0)
 assert.equal(fixed.hits.length,7)
 assert.ok(fixed.hits.slice(3).every(h=>h.targetId==='e1'))
}
console.log('军功附伤随机目标、次数耗尽、结界同血与一魂真伤通过')

// Servant_CyreneServant · RemoveWhenCasterDead 和 Anaxa 的 OnListenCharacterDie。
const poems=create([`defineSystem({on(b,event,x){
 if(event!=='boot')return
 const [poet,tribbie,anaxa,cent]=b.party
 for(const [unit,code] of [[tribbie,'m15'],[anaxa,'m18'],[cent,'m23']]){
  const values=kits['1415'].params[code][6]
  if(!b.emit('verse',{source:poet,unit,code,values}).handled)throw Error(code)
 }
 if(!tribbie.portalVerse||!cent.lawVerse||!anaxa.state.reason)throw Error('未挂接诗篇')
 const sp=b.world.sp
 b.defeat(poet)
 if(tribbie.portalVerse||cent.lawVerse||anaxa.state.reason||anaxa.reason||anaxa.state.insight)throw Error('诗篇未清除')
 if(b.world.sp!==sp)throw Error('不应收回已给出的战技点')
}})`])
const cfg=poems.axisConfig({team:['1415','1403','1405','1412'],stage:'单目标训练',limit:5})
const r=poems.simulate(cfg)
assert.equal(r.initial.units[0].hp,0)
assert.equal(r.initial.units[2].state.reason,false)

// 律法按每次奇袭返还，门径仅强化缇宝自己追击引发的结界。
const linked=create([`defineSystem({on(b,event){
 if(event!=='boot')return
 const [anaxa,tribbie,cent]=b.party
 for(const [unit,code] of [[tribbie,'m15'],[cent,'m23']]){
  b.emit('verse',{source:{uid:'poet'},unit,code,values:kits['1415'].params[code][6]})
 }
}})`])
const team=[{id:'1405',energy:140,tech:false},{id:'1403',state:{field:2},tech:false,energy:0},{id:'1412',state:{holder:1,charge:6},tech:false,energy:0}]
const battle=linked.axisConfig({team,stage:'单目标训练',limit:110,seed:'poems'})
const rows=linked.simulate(battle).rows
const fields=row=>row.hits.filter(h=>h.name==='结界 · 量子附加')
assert.equal(fields(rows.find(t=>t.id==='1405'&&t.kind==='终结技')).length,1)
assert.equal(fields(rows.find(t=>t.id==='1403'&&t.kind==='追加攻击')).length,2)
const first=rows.find(t=>t.id==='1405'&&t.kind==='战技')
assert.equal(first.after.units[2].state.charge,first.before.units[2].state.charge-6+1+1)
console.log('门径只增追击结界、律法返还、昔涟阵亡移除三首诗通过')
