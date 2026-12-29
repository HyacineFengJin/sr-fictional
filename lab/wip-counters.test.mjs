import assert from 'node:assert/strict'
import {fixture,run,state,close} from './nihility-actors.fixture.mjs'
const play=(s,id,{seed=1,adjust=()=>{},...options}={})=>run(s,id,{...options,configure(c){
 c.seed=seed
 for(const t of c.team)t.gear={cone:'0',outer:'0',inner:'0',pairs:[]}
 for(const e of c.enemies)Object.assign(e,{tough:300,hp:1e8,speed:10,elite:false,weak:[]})
 adjust(c)
}})
const counters=rows=>rows.filter(r=>r.label==='因为我们是家人')
const rolls=r=>r.rolls.filter(v=>v.label==='六魂 · 反击').map(v=>v.n<.5)
const hits=(r,name)=>r.hits.filter(h=>h.name===name)
{
 const attack=fixture(`
  place("双目标两段",()=>b.enemyAttack(m,{targets:[v,b.party[2]],fixedDamage:1,split:[.25,.75]}))
  cast("skill")
 `)
 for(const [seed,result] of [[1,[false,true]],[2,[false,false]]]){
  const rows=play(attack,1107,{seed,team:[1217,1002],rank:6})
  assert.deepEqual(rolls(rows[0]),result)
  assert.equal(counters(rows).length,result.some(Boolean)?1:0)
  assert(rows[0].after.foes[1].buffs.includes('反击标记'))
  assert.deepEqual(rows[1].hits.slice(0,4).map(h=>h.name),Array(4).fill('反击标记'))
  assert.equal(hits(rows[1],'史瓦罗在看着你').length,3)
 }
 const rows=play(attack,1107,{team:[1217,1002],rank:0})
 assert.equal(counters(rows).length,0)
 assert.equal(hits(rows[1],'反击标记').length,0)
}
{
 const s=fixture(`
  cast("ultimate")
  place("免反",()=>b.enemyAttack(m,{targets:[u],noCounter:true,fixedDamage:10}))
  place("两次群攻",()=>b.enemyAttack(m,{aoe:true,segments:2,split:[.3,.7],fixedDamage:10}))
 `)
 const rows=play(s,1107,{team:[1217],rank:4})
 assert.equal(state(rows[1]).counter,2)
 assert.equal(state(rows[1]).guard,true)
 assert(!rows[1].after.foes[1].buffs.includes('反击标记'))
 assert.equal(counters(rows).length,2)
 assert.equal(counters(rows)[0].hits.length,3)
 assert.equal(state(rows.at(-1)).counter,0)
 const block=fixture('cast("ultimate");place("受控",()=>{Object.assign(b.buff(u,"控制",1,{}),{control:true,skip:true});b.enemyAttack(m,{targets:[u],fixedDamage:1})})')
 const blocked=play(block,1107,{disabledTraces:['家人']})
 assert.equal(counters(blocked).length,0)
 assert.equal(state(blocked.at(-1)).counter,2)
}
{
 const s=fixture(`
  place("排队",()=>{
   u.state.hits=7;u.summonClock.gauge=1000
   if(u.rank===0)Object.assign(b.buff(u,"控制",1,{}),{control:true,skip:true})
  })
 `)
 const [start,skip,,lord]=play(s,1204,{limit:115})
 close(start.after.shared.lightningLordAV,10)
 close(skip.av,10)
 assert.equal(skip.kind,'受控')
 assert.equal(skip.hits.length,0)
 assert.equal(state(skip).hits,7)
 close(skip.after.shared.lightningLordAV,100)
 close(lord.av,110)
 assert.equal(new Set(lord.hits.map(h=>h.frame)).size,7)
 assert.equal(state(lord).hits,3)
 close(lord.after.shared.lightningLordAV,10000/60)
 const [,normal]=play(s,1204,{rank:1,limit:11})
 close(normal.av,10)
 assert.equal(normal.label,'神君')
 assert.equal(state(normal).hits,3)
}
const marks=r=>r.after.foes.map(e=>e.effects.find(f=>f.name==='集真赤')?.count||0)
{
 const s=fixture(`
  place("瞬时",()=>{
   const f=b.buff(l,'已消耗',1,{},v);f.debuff=true
   l.buffs=l.buffs.filter(t=>t!==f)
   b.buff(r,'常规增益',1,{},v).beneficial=true
  })
  place("双重通知",()=>{
   const f=b.buff(l,'双重',1,{defDown:10},v);f.debuff=true
   b.emit('debuffApplied',{unit:v,enemy:l,effect:f})
  })
  place("空白",()=>{})
 `)
 const rows=play(s,1308,{team:[1217],disabledTraces:['赤鬼']})
 assert.deepEqual(rows.map(r=>state(r).dream),[1,2,2])
 assert.deepEqual(marks(rows[0]),[1,0,0])
 assert(!rows[0].after.foes[0].buffs.includes('已消耗'))
}
{
 const s=fixture(`
  place("等级",()=>{for(const e of [l,m,r])b.buff(e,"易伤",2,{},v).debuff=true;b.buff(l,"额外",2,{},v).debuff=true})
  place("层数",()=>{m.elite=false;r.elite=true;for(const e of [m,r])b.buff(e,"刷新",2,{},v).debuff=true})
  place("负面数",()=>{r.elite=false;b.buff(l,"更多",2,{},v).debuff=true;for(const e of [l,r])b.buff(e,"另一种",2,{},v).debuff=true})
 `)
 const rows=play(s,1308,{team:[1217],disabledTraces:['赤鬼'],adjust(c){c.enemies[1].elite=true}})
 assert.deepEqual(rows.map(marks),[[0,1,0],[0,2,0],[1,2,0]])
 const tie=fixture('place("同档",()=>{for(const e of [l,m,r])b.buff(e,"同档",2,{},v).debuff=true})')
 const positions=new Set()
 for(let seed=1;seed<=10;seed++){
  const [row]=play(tie,1308,{seed,team:[1217],disabledTraces:['赤鬼']})
  const draw=row.rolls.find(r=>r.label==='集真赤 · 同优先级')
  const at=marks(row).indexOf(1)
  assert.equal(at,Math.floor(draw.n*3))
  positions.add(at)
 }
 assert(positions.size>1)
}
{
 const [s,z]=play(fixture('cast("skill");cast("ultimate")'),1308,{rank:1})
 const main=hits(s,'八雷飞渡').filter(h=>h.targetId==='e1')
 const sum=main.reduce((n,h)=>n+h.n,0)
 assert.equal(main.length,4)
 close(hits(z,'啼泽雨斩')[0].cr-main[0].cr,18)
 assert(!z.after.foes.some(e=>e.buffs.includes('红叶时雨 · 降抗')))
 assert.equal(state(z).dream,0)
 main.forEach((h,i)=>close(h.n/sum,[.1,.1,.1,.7][i]))
 assert.equal(hits(z,'啼泽雨斩').length,6)
 assert.equal(hits(z,'黄泉返渡').length,6)
}
{
 const s=fixture(`
  place("同时清空血条",()=>{
   b.buff(m,"集真赤",999,{},u).count=4
   u.state.dream=4
   for(const e of [l,m,r])b.deal(u,e,1e8)
  })
 `)
 const settings={disabledTraces:['赤鬼']}
 const phases=play(s,1308,{...settings,adjust(c){for(const e of c.enemies)Object.assign(e,{hp:100,bars:[1e6]})}})
 assert.equal(phases.filter(r=>r.kind==='转阶段').length,3)
 for(const row of phases)assert.deepEqual(marks(row),[0,4,0])
 const wave=play(s,1308,{...settings,adjust(c){
  c.nextWaves=[[{...c.enemies[0]}]]
  for(const e of c.enemies)e.hp=100
 }}).find(r=>r.kind==='换波')
 assert.equal(state(wave).dream,4)
 assert.deepEqual(marks(wave),[4])
}
console.log('通过 · 克拉拉受击、景元神君时钟、黄泉负面与集真赤')
