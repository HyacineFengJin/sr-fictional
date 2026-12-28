import assert from 'node:assert/strict'
import {fixture,run,lab,actor,state,close} from './nihility-actors.fixture.mjs'

// 同一战斗环境固定白板，避免默认配装和敌方行动污染阈值。实战组合另测。
const script=fixture(`
const skill=(unit)=>place(unit.name+" · 战技",()=>unit.role.skill.run(b,unit))
const ult=(unit)=>place(unit.name+" · 终结技",()=>unit.role.ultimate.run(b,unit))
switch(+u.id){
case 1204:
 if(v)skill(v)
 else {skill(u);ult(u);skill(u)}
 break
case 1213:
 skill(u);skill(v);skill(v);break
case 1220:
 skill(u);ult(u);break
case 1221:
 ult(u);place('正面受击',()=>b.enemyAttack(m,{targets:[u],fixedDamage:50,energy:0}));break
case 1212:
 if(+v.id===1208){
  place('群体分摊',()=>b.enemyAttack(m,{aoe:true,fixedDamage:100,split:[.1,.2,.7],energy:0}))
 }else{
  skill(u);skill(u);cast('enhanced')
 }
 break
case 1205:
 place('三段',()=>b.enemyAttack(m,{targets:[u],fixedDamage:300,split:[.1,.2,.7],energy:0}))
 place('三次',()=>b.enemyAttack(m,{targets:[u],fixedDamage:100,segments:3,energy:0}))
 break
case 1210:skill(v);skill(u);ult(u);break
case 1215:skill(u);skill(v);break
case 1203:
 place("挂增益",()=>{b.buff(m,'旧',2,{}).beneficial=true;b.buff(m,'新',2,{}).beneficial=true;Object.assign(b.buff(m,'锁定',2,{}),{beneficial:true,undispellable:true})})
 ult(u);break
case 1207:cast('basic');cast('basic');break
}
`)
const empty=()=>({cone:"0",outer:"0",inner:"0",pairs:[],super:1})
const test=(id,team=[],rank=0,extra=()=>{})=>run(script,id,{team,rank,sp:5,configure(c){
 for(const t of c.team){ t.gear=empty();Object.assign(t.stats,{hp:4000,ehr:200,err:100,cr:50,cd:50,ignore:0,pen:0})}
 for(const e of c.enemies){ e.tough=200;e.weak=['风','雷','冰','虚数','物理','量子','火'];e.atk=50 }
 extra(c)
}})
const main=r=>r.hits.filter(h=>h.targetId==='e1')
const weights=(hits,list)=>{
 const total=hits.reduce((n,h)=>n+h.n,0)
 assert.equal(hits.length,list.length)
 hits.forEach((h,i)=>close(h.n/total,list[i]))
}
{
 const [pull,skill,lord]=test(1204,[1313],0,c=>c.team[1].rank=1)
 close(pull.after.shared.lightningLordAV,0)
 assert.equal(lord.label,'神君')
 close(lord.av,pull.av)
 weights(main(skill),[.4,.3,.3])
 assert.equal(skill.hits[0].ign,16)
 assert.equal(lord.hits[0].ign,40)
 assert.equal(lord.hits.filter(h=>h.n>.4).length,5)
 close(lord.after.shared.lightningLordAV,10000/60)
}
{
 const ordinary=test(1204)
 const rare=test(1204,[],6,c=>c.team[0].state.affinity=1)
 assert.equal(ordinary.length,3)
 assert.equal(state(ordinary.at(-1)).hits,10)
 assert.equal(state(rare[1]).hits,26)
 assert.equal(state(rare[2]).hits,30)
 const lord=rare[3]
 assert.equal(lord.label,'神君')
 assert.equal(new Set(lord.hits.map(h=>h.frame)).size,30)
 assert.equal(state(lord).hits,3)
 assert.equal(state(lord).empowered,4)
 assert.ok(lord.hits.some(h=>h.vul===36))
 assert.ok(!lord.after.foes.some(t=>t.effects.some(f=>f.name==='威灵有应破敌雠')))
}
{
 for(const affinity of [0,1]){
  const rows=test(1213,[1215],0,c=>Object.assign(c.team[0].state,{affinity,scale:2}))
  const basic=rows[0]
  assert.equal(basic.after.shared.sp,4)
  assert.equal(state(basic).scale,0)
  weights(main(basic),[.142,.142,.142,.142,.142,.142,.148])
  close(basic.after.foes[1].tough,160)
  close(basic.after.foes[0].tough,180)
  close(main(basic)[3].cd-main(basic)[2].cd,12)
  assert.equal(rows.length,affinity?4:3)
  if(affinity){
   const chase=rows[3]
   weights(main(chase),[.16,.16,.16,.16,.16,.2])
   close(chase.before.foes[0].tough-chase.after.foes[0].tough,10)
   assert.equal(state(chase).scale,1)
   assert.ok(chase.hits.every(h=>h.tag==='普攻'))
  }
 }
}
{
 const [skill,ult,follow]=test(1220,[1309],6,c=>{c.team[0].state.flying=3;c.enemies[1].tough=20;c.enemies[1].weak=[]})
 weights(main(skill),[.34,.33,.33])
 assert.equal(ult.hits.filter(h=>h.name==='钺贯天冲').length,2)
 assert.equal(ult.hits.filter(h=>h.name==='闪裂刃舞').length,4)
 const choices=ult.choices.filter(t=>t.title.includes('凿破大荒'))
 assert.equal(choices.length,6)
 const {pos,key}=choices[0]
 const changed=test(1220,[1309],6,c=>{c.team[0].state.flying=3;c.enemies[1].tough=20;c.enemies[1].weak=[];c.orders=[{pos,key,value:"08"}]})[1]
 assert.equal(changed.hits[0].name,"闪裂刃舞")
 assert.ok(changed.hits[0].n<ult.hits[0].n)
 assert.equal(state(ult).flying,0)
 assert.equal(state(follow).flying,1)
 assert.equal(follow.hits[0].tag,'终结技')
 close(follow.hits[0].stats.pen,20)
}
{
 for(const rank of [0,6]){
  const r=test(1221,[],rank).at(-1)
  assert.equal(r.label,"勘破•灭")
  assert.equal(r.hits.length,rank?33:30)
  close(r.after.foes.reduce((n,t)=>n+200-t.tough,0),rank?85:70)
 }
}
{
 const [split,triple,chase]=test(1205,[],6)
 assert.equal(state(split).charge,1)
 close(state(split).lost,300)
 assert.equal(state(triple).charge,4)
 assert.equal(state(chase).charge,0)
 weights(main(chase),[.33,.33,.34])
}
{
 const r=test(1212,[1205,1203,1215])[2]
 assert.equal(r.after.units[1].state.charge,1)
 assert.equal(state(r).light,3)
 weights(main(r),[.1,.1,.1,.2,.5])
 const z=test(1212,[1208,1205,1203],0,c=>{c.team[1].tech=true})[0]
 assert.equal(state(z).losses,4)
 assert.equal(z.after.units[2].state.charge,1)
}
{
 const burn=test(1210,[1218],4).at(-1)
 assert.equal(burn.hits.filter(h=>h.tag==='持续伤害').length,6)
 assert.ok(burn.after.foes.every(t=>t.effects.some(f=>f.name==='吞火'&&f.count===2)))
 assert.equal(state(test(1215,[1213]).at(-1)).refunds,1)
 const f=test(1203).at(-1).after.foes[1].buffs
 assert.ok(f.includes("旧")&&f.includes("锁定")&&!f.includes("新"))
 const [fast,slow]=test(1207)
 weights(main(fast),[.2,.2,.6])
 assert.equal(slow.hits.length,1)
}
for(const team of [[1204,1313,1309,1203],[1213,1306,1215,1208],[1212,1205,1203,1313],[1220,1112,1309,1304],[1221,1218,1210,1211],[1206,1207,1209,1214]]){
 for(const rank of [0,6]){
  const [id,...others]=team
  const rows=run(lab,id,{rank,team:others,tech:true,limit:310,configure(c){
   c.team.forEach(v=>{v.rank=rank;if(['1204','1213'].includes(v.id))v.state.affinity=rank?1:0})
   c.enemies.forEach(e=>{e.tough=120;e.atk=650;e.aoe=true;e.weak=['风','雷','冰','虚数','物理','量子','火']})
  }})
  assert.ok(rows.length&&rows.every(r=>Number.isFinite(r.damage)&&r.av<311))
  assert.ok(rows.some(r=>+r.id===id&&r.damage>0))
 }
}
console.log("通过 · 仙舟角色分段、奇缘、共同行动与六组跨队测试")

// 敌人主动施放、其他敌人插入、冻结与待机。通过角色状态记录事件次数，避免只看最终伤害。
const hooks=fixture(`
b.party[0].state.normalCasts=0
b.party[0].state.insertedCasts=0
const on=u.role.on
u.role.on=(battle,owner,event,x)=>{
 if(event==="enemySkillStart")owner.state[x.inserted?"insertedCasts":"normalCasts"]++
 return on?.(battle,owner,event,x)
}
m.ai={act(b,e){
 if(+u.id===1221)return
 b.enemyAttack(m,{targets:[v],fixedDamage:10,segments:2,split:[.3,.7]})
 b.enemyAttack(m,{targets:[v],fixedDamage:10})
 b.enemyAttack(r,{targets:[v],fixedDamage:10})
}}
l.frozen=true
cast("ultimate")
`)
function actionTest(id){
 return run(hooks,id,{team:[1205],rank:6,limit:55,configure(c){
   for(const v of c.team){v.gear=empty();Object.assign(v.stats,{spd:80,ehr:250})}
   for(const [i,e] of c.enemies.entries()){e.speed=200;e.atk=i===2?0:100;e.tough=100}
 }})
}
{
 const rows=actionTest(1218)
 const s=state(rows.at(-1))
 assert.equal(s.normalCasts,1)
 assert.equal(s.insertedCasts,1)
 assert.equal(s.quota,4)
 assert.ok(rows.some(r=>r.label==="解除冻结"&&state(r).quota===6))
}
{
 const rows=actionTest(1221)
 assert.ok(rows.some(r=>r.label==="勘破•斩"))
 assert.ok(!rows.some(r=>r.label==="勘破•灭"))
}
const silent=fixture(`
l.ai={act(b,e){b.note('敌方无伤害技能')}}
cast("ultimate")
`)
for(const rank of [0,6]){
 const rows=run(silent,1221,{rank,limit:55,configure(c){
  c.team[0].gear=empty();c.team[0].stats.spd=80
  c.enemies[0].speed=200;c.enemies[0].atk=100
 }})
 assert.equal(rows.at(-1).label,rank?"勘破•灭":"勘破•斩")
}
// 解形只将当前飞霄的终结技视作追击，其他角色的终结技不受影响。
{
 const invoke=fixture('cast("ultimate");place("知更鸟对照",()=>b.strike(v,"终结技",()=>b.deal(v,m,1)))')
 for(const disabledTraces of [[],['解形']]){
  const [sky,other]=run(invoke,1220,{team:[1309],disabledTraces,configure(c){
    c.team.forEach(t=>{t.gear=empty();t.stats.cd=50})
    c.team[0].state.flying=6;c.team[1].state.concert=1
  }})
  close(sky.hits[0].cd,disabledTraces.length?70:131)
  close(other.hits[0].cd,70)
 }
}
console.log("通过 · 敌方出招去重与单次攻击追击标记")
