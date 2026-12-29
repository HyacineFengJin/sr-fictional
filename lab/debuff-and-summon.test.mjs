import assert from 'node:assert/strict'
import {fixture,lab,run as simulate,close} from './nihility-actors.fixture.mjs'
function run(engine,id,opt={}){
 return simulate(engine,id,{...opt,configure(c){
  for(const a of c.team){a.gear={cone:'0',outer:'0',inner:'0',pairs:[]};a.stats.ehr=160}
  for(const e of c.enemies)Object.assign(e,{hp:3000000,tough:300,weak:[],effectRes:0})
  opt.configure?.(c)
 }})
}
const marks=r=>r.after.foes.map(e=>e.effects.find(f=>f.name==='集真赤')?.count||0)
const dream=(r,i=0)=>r.after.units[i].state.dream
const arc=e=>e.effects.find(f=>f.name==='奥迹')
const shots=(r,name)=>r.hits.filter(h=>h.name===name)
const withLabel=(rows,label)=>rows.find(r=>r.label===label)

// 黑天鹅战技的负面既在命中前出现，也在 attackEnd 由行迹追加。
// 黄泉放在监听顺序两端，均只得到一层。普攻附加的第二次负面仍给下一层。
const blind=fixture(`
 const swan=b.party.find(a=>a.id==1307)
 place("战技",()=>swan.role.skill.run(b,swan))
 place("普攻",()=>swan.role.basic.run(b,swan))
`)
for(const [id,team,index] of [[1308,1307,0],[1307,1308,1]]){
 const [s,a]=run(blind,id,{team:[team]})
 assert.equal(dream(s,index),6)
 assert.equal(Math.max(...marks(s)),6)
 assert.equal(dream(a,index),7)
 assert.equal(marks(a).reduce((x,y)=>x+y),7)
}

// 引擎旧角色直接写 debuff 的兼容路径，同名刷新按新的效果实例计入。
const legacy=fixture(`
 for(let n=0;n<2;n++)place("旧负面",()=>{b.buff(m,"旧负面",2,{},v).debuff=true})
 place("未刷新",()=>{})
 place("多段与追击",()=>{
   for(let n=0;n<2;n++)b.strike(v,"战技",()=>{b.buff(l,"故障",2,{defDown:10},v).debuff=true})
 })
`)
assert.deepEqual(run(legacy,1308,{team:[1217]}).slice(0,4).map(r=>dream(r)),[6,7,7,8])

// 专武泡影与八雷飞渡分别供给残梦。满九层后的额外两点保留给下一次循环。
const cone=fixture('cast("skill");cast("skill");cast("skill");cast("ultimate")')
for(const armed of [false,true]){
 const [a,b,c,d]=run(cone,1308,{configure(c){if(armed)c.team[0].gear={cone:"23024",super:1,inner:"0",outer:"0",pairs:[]}}})
 assert.deepEqual([a,b,c].map(r=>dream(r)),armed?[7,9,9]:[6,7,8])
 assert.equal(dream(d),armed?2:0)
 assert.equal(marks(d).reduce((x,y)=>x+y),dream(d))
}
// 跨波先恢复集真赤，不额外加残梦。九层集中在一人时，主目标削35、其余削20。
const slash=fixture(`
 place("退场",()=>{for(const e of b.foes)e.buffs=e.buffs.filter(f=>f.name!=="集真赤");u.state.dream=9})
 place("换波",()=>b.emit("waveStart",{wave:2,enemies:b.targets()}))
 cast("ultimate")
`)
{
 const rows=run(slash,1308)
 const w=withLabel(rows,"换波"),z=withLabel(rows,"ultimate")
 assert.equal(Math.max(...marks(w)),9)
 assert.equal(shots(z,'集真赤').length,9)
 assert.deepEqual(z.after.foes.map((e,i)=>z.before.foes[i].tough-e.tough).sort((a,b)=>a-b),[20,20,35])
}

// 黑天鹅二魂初始三十一层。卡芙卡战技只引爆一次奥迹，主目标 75%，两侧 50%。
// 终结技同时引爆触电和奥迹，不能把奥迹拆成四份、减半或造成扩散。
const kafka=fixture('place("战技",()=>v.role.skill.run(b,v));place("终结技",()=>v.role.ultimate.run(b,v))')
{
 const [s,z]=run(kafka,1307,{team:[1005],rank:2})
 assert.deepEqual(shots(s,"奥迹").map(h=>h.n),[15.5,23.25,15.5])
 for(const e of s.after.foes){
  assert.equal(arc(e).dot.kind,"奥迹")
  assert.equal(arc(e).count,32)
 }
 assert.equal(shots(z,"奥迹").length,3)
 assert.equal(shots(z,"卡芙卡 · 触电").length,3)
 assert.equal(shots(z,"奥迹扩散").length,0)
 for(const h of shots(z,"奥迹")){close(h.n,38.4);close(h.ign,40.8)}
}

// 自然跳伤会扩散并触发黑天鹅自己的天赋，但不是另一次技能施放。
{
 const rows=run(lab,1308,{team:[1307],limit:75,configure(c){for(const e of c.enemies)e.speed=200}})
 const ticks=rows.filter(r=>r.kind==='敌方行动'&&shots(r,'奥迹').length)
 assert.ok(ticks.length>=3)
 for(const r of ticks){
  assert.ok(shots(r,'奥迹扩散').length)
  assert.equal(dream(r),r.before.units[0].state.dream)
 }
}

// 额外层数按实际值引爆，天赋叠层后再移除超过 50 层的部分。
const overflow=fixture(`
 place("预置60层",()=>{
  for(const e of b.targets()){
    const f=e.buffs.find(t=>t.name==="奥迹")
    f.count=f.dot.stacks=60
    f.dot.multiplier=u.param("talent","04")/60+u.param("talent","04",2)
  }
 })
 place("引爆",()=>v.role.skill.run(b,v))
`)
{
 const z=withLabel(run(overflow,1307,{team:[1005],rank:2}),"引爆")
 assert.deepEqual(shots(z,"奥迹").map(h=>h.n),[30,45,30])
 assert.ok(z.after.foes.every(e=>arc(e).count===50))
}

const sunday=fixture('cast("skill")')
for(const [team,name,skill] of [
 [[1204],'神君',true],[[1112],'账账',true],[[1222],'浮元',true],
 [[1402],'刺纹之陷',true],[[1510,1414],'生生之德',true],[[1309],null,false]
]){
 const rows=run(sunday,1313,{rank:1,team,configure(c){for(const t of c.team.slice(1))t.tech=true}})
 const cast=withLabel(rows,'skill')
 const gift=cast.after.units[1].buffs.find(f=>f.name==='纸与仪典的恩赐')
 assert.equal(gift.mods.dmg,skill?80:30)
 if(name){
  const action=withLabel(rows,name)
  assert.ok(action,name)
  assert.equal(action.av,cast.av)
  if(['神君','账账','浮元'].includes(name))close(shots(action,name)[0].ign,40)
  if(name==='神君')close(withLabel(rows,'紫霄震曜').hits[0].ign,16)
 }else{
  assert.ok(!cast.advances?.length)
  assert.equal(rows.length,1)
 }
}

// 低血量目标不能使致死一击提前跳过本次削韧。
const duel=fixture('cast("skill");cast("enhanced")')
for(const tough of [10,200]){
 const [s,a]=run(duel,1315,{configure(c){for(const e of c.enemies)Object.assign(e,{hp:1,tough,weak:["物理"]})}})
 assert.equal(s.after.units[0].state.duel,2)
 assert.equal(a.after.units[0].state.duel,0)
 assert.equal(a.after.units[0].state.pocket,(tough===10?2:1)+(lab.kits[1315].enhance===1?1:0))
}
// 真理医生的短见既非负面，也不因本人攻击消耗次数。
const verdict=fixture(`
 cast("ultimate")
 cast("basic")
 for(let n=0;n<4;n++)place("队友攻击",()=>v.role.basic.run(b,v))
`)
for(const rank of [0,6]){
 const rows=run(verdict,1305,{rank,team:[1217]})
 const n=rank?3:2
 const mark=r=>r.after.foes[1].effects.find(f=>f.name==="智者的短见")
 assert.equal(mark(rows[0]).count,n)
 assert.ok(!mark(rows[0]).debuff)
 assert.equal(mark(rows[1]).count,n)
 assert.equal(mark(rows[2]).count,n-1)
 assert.ok(!mark(rows[n+1]))
 assert.equal(rows.filter(r=>r.label==="我思故我在").length,n)
}
console.log('黄泉负面与转场、强化奥迹与引爆、星期日召唤物、波提欧击杀、智者的短见通过')
