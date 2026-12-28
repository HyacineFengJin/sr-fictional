import assert from 'node:assert/strict'
import {run,actor,close,fixture,lab,state} from './nihility-actors.fixture.mjs'

const c=(l,options={})=>run(l,1406,options)
const cast=fixture('cast("skill");cast("basic");cast("ultimate")')
const sum=(r,fn)=>r.hits.reduce((s,h)=>s+fn(h),0)
const record=h=>h.type==='真实'?0:h.taken*(h.targetId==='e1' ? .12:.08)
for(const rank of [0,1,2,3,4,5,6]){
 const [skill,basic,ult]=c(cast,{rank})
 assert.ok(skill.after.foes[1].buffs.includes('老主顾'))
 assert.deepEqual(skill.after.foes.map(e=>e.buffs.includes('虚弱')),[true,true,true])
 assert.equal(skill.after.shared.sp,2)
 assert.equal(basic.after.shared.sp,3)
 close(actor(basic).energy,52.5)
 const center=skill.hits.filter(h=>h.targetId==='e1' && h.attack)
 assert.equal(center.length,6)
 for(const [j,hit] of center.entries())close(hit.n,(rank>=5?2.2:2)*(j===5?.5:.1))
 close(skill.hits[1].vul,rank>=2?70:40)
 assert.equal(skill.hits.some(h=>h.name==='东窗事发一溜烟'),rank>=4)
 const mult=rank>=1?3:2
 close(state(skill).record,mult*sum(skill,record))
 close(state(basic).record,mult*(sum(skill,record)+sum(basic,record)))
 const [single,...shares]=ult.hits.filter(h=>h.type==='真实')
 assert.equal(shares.length,3)
 close(single.value,(state(basic).record+mult*record(ult.hits[0]))*.25)
 const beforeSplit=ult.hits.slice(0,5).reduce((n,h)=>n+mult*record(h),state(basic).record)
 for(const h of shares)close(h.value,beforeSplit*.75/3)
 close(state(ult).record,rank===6 ? .2*(state(basic).record+mult*sum(ult,record)):0)
}
{
 const off=['神行宝鞋','三百侠盗','偷天换日']
 const [no]=c(cast,{disabledTraces:off})
 close(state(no).record,sum(no,h=>h.targetId==='e1'?h.taken*.12:0))
 close(no.hits[1].vul,0)
 for(const [spd,rate,cr] of [[139,1,0],[140,1.5,25],[169,1.5,25],[170,2,50]]){
   const [r]=c(cast,{stats:{spd}})
   close(state(r).record,sum(r,record)*rate)
   close(r.hits[1].cr-no.hits[1].cr,cr)
 }
 assert.equal(c(lab).length,0)
 const [tech]=c(lab,{tech:true,configure(c){c.enemies[1].hp*=2}})
 close(state(tech).record,4*sum(tech,record))
}
{
 const test=fixture('place("客人",()=>{});verse("m20",[.36,.20,.12]); cast("skill")')
 const [seed,r]=c(test,{team:[1217],configure(c){ c.enemies[0].hp*=2 }})
 assert.deepEqual(seed.after.foes.map(e=>e.buffs.includes('老主顾')),[true,false,false])
 assert.deepEqual(r.after.foes.map(e=>e.buffs.includes('老主顾')),[false,true,false])
 assert.deepEqual(r.hits.map(h=>h.ign),Array(6).fill([20,12,12]).flat())
 close(actor(r).stats.dmg,36)
 assert.equal(state(r).poem,1)
}
{
 const test=fixture('place("两次命中",()=>{for(let i=0;i<2;i++)b.strike(v,"普攻",()=>b.deal(v,l,1))})')
 for(const rank of [0,6]){
   const [r,fua,...rest]=c(test,{rank,team:[1217]})
   assert.equal(rest.length,0)
   assert.equal(fua.kind,'追加攻击')
   const direct=fua.hits.filter(h=>h.attack)
   assert.equal(direct.length,4)
   const total=direct.reduce((v,h)=>v+h.n,0)
   for(const [i,h] of direct.entries())close(h.n/total,[.2,.1,.1,.6][i])
   assert.equal(state(fua).chase,0)
   close(actor(fua).energy,5.25)
   close(state(fua).record-state(r).record,sum(fua,h=>h.taken*(.12+(rank===6&&h.attack ? .16:0)))*(rank===6?3:2))
   close(fua.hits[0].cd,actor(fua).stats.cd+100+(rank===6?16:0))
   if(rank===6)assert.ok(actor(fua).buffs.some(e=>e.name==='察言观色看笑脸'))
 }
}
{
 const test=fixture('place("溢出",()=>{b.deal(u,l,1,{type:"真实",base:1});b.deal(u,l,1,{base:1e6})})')
 const [r]=c(test,{configure(c){for(const e of c.enemies)e.hp=100}})
 close(state(r).record,99*.24)
}
console.log('赛飞儿 · 天赋记录、追击、真实伤害、切换目标、昔涟诗篇与星魂通过')
