import assert from 'node:assert/strict'
import {fixture,run,close,actor,state} from './nihility-actors.fixture.mjs'

// 直接让敌人攻击衣匠，随后攻击本体。全程走正常分摊、护盾、损血和退场流程。
const scene=fixture(`
 const hit=(target,n)=>b.enemyAttack(l,{targets:[target],fixedDamage:n,energy:0})
 place("召唤",()=>{
   v.role.ultimate.run(b,v)
   if(u.id==="1407")u.role.ultimate.run(b,u)
   if(u.id==="1211")u.role.ultimate.run(b,u)
 })
 place("非致死",()=>hit(v.memosprite.unit,100))
 place("击倒衣匠",()=>hit(v.memosprite.unit,20000))
 place("击倒本体",()=>hit(v,u.id==="1407"?5000:20000))
`)
function simulate(sim,id,{rank=2,team=[1402],global=false,tech=id===1208}={}){
 return run(sim,id,{team,rank,tech,configure(c){
   c.globalSkills[1407]=global
   for(const t of c.team){
     t.gear={cone:'0',outer:'0',inner:'0',pairs:[]}
     Object.assign(t.stats,{hp:t.id==='1402'?4000:50000,err:100,healing:0})
   }
 }})
}
const ally=r=>r.after.units[1]
for(const [id,rank,key,initial,after] of [[1208,2,'saved',0,1],[1211,0,'saved',0,1],[1217,2,'rescued',0,1],[1503,1,'rescues',2,1]]){
 const [start,soft,dead,saved]=simulate(scene,id,{rank})
 assert.ok(ally(soft).memo.hp>0)
 assert.equal(ally(dead).memo,undefined)
 assert.equal(ally(dead).state.stance,false)
 assert.equal(state(dead)[key],initial)
 assert.equal(state(saved)[key],after)
 assert.ok(ally(saved).hp>0)
 if(id===1208){
   close(actor(start).hp-actor(soft).hp,100*.65*.82)
   close(ally(start).memo.hp-ally(soft).memo.hp,100*.35*.82)
   close(ally(saved).hp,ally(saved).stats.hp*.7)
 }
 if(id===1211){
   // 生息能治疗忆灵。致死时不会消耗免死次数，也不能靠生息回到场上。
   close(ally(soft).memo.hp,ally(soft).memo.maxHp)
   const vigor=r=>ally(r).memo.buffs.find(f=>f.name==='生息').layers
   assert.equal(vigor(soft),vigor(start)-1)
 }
 if(id===1217)assert.equal(state(dead).ward,state(start).ward)
}
for(const [id,rank] of [[1208,1],[1217,1],[1503,0],[1001,0]]){
 const [,,dead,end]=simulate(scene,id,{rank})
 assert.equal(ally(dead).memo,undefined)
 assert.equal(ally(end).hp,0)
}
{
 const [,,dead,end]=simulate(scene,1001,{global:true})
 assert.equal(ally(dead).memo,undefined)
 assert.equal(ally(end).hp,1)
 assert.ok(ally(end).buffs.some(f=>f.name==='月茧'))
}
{
 const [start,,dead,end]=simulate(scene,1407,{rank:0})
 assert.equal(ally(dead).memo,undefined)
 assert.equal(state(dead).dragon,state(start).dragon)
 assert.equal(ally(end).hp,1)
 assert.ok(state(end).dragon>0&&state(end).dragon<state(dead).dragon)
}
{
 const split=fixture(`
  place("开阵",()=>v.role.ultimate.run(b,v))
  place("分摊致死",()=>{
    u.hp=10
    b.enemyAttack(l,{targets:[v.memosprite.unit],fixedDamage:100})
  })
 `)
 const [a,r]=simulate(split,1208)
 assert.equal(state(r).saved,1)
 close(actor(r).hp,actor(r).stats.hp*.7)
 close(ally(a).memo.hp-ally(r).memo.hp,100*.35*.82)
}
{
 const cost=fixture(`
  place("召唤",()=>{v.role.ultimate.run(b,v);u.role.ultimate.run(b,u)})
  place("衣匠耗血",()=>b.drain(v.memosprite.unit,10000,u))
  place("本体耗血",()=>{b.drain(v,3999,u);b.drain(v,100,u)})
 `)
 const [start,m,a]=simulate(cost,1407,{rank:0})
 assert.equal(ally(m).memo.hp,1)
 assert.equal(state(m).dragon,state(start).dragon)
 assert.equal(ally(a).hp,1)
 close(state(a).dragon,state(m).dragon-500)
}
{
 // 同一行动的角色共享柔兆。忆灵依旧退场，下一次单独攻击不再免死。
 const area=fixture(`
  place("召唤",()=>v.role.ultimate.run(b,v))
  place("同次攻击",()=>{
    u.hp=10
    b.enemyAttack(l,{targets:[v.memosprite.unit,v],fixedDamage:20000})
  })
  place("下次攻击",()=>b.enemyAttack(l,{targets:[v],fixedDamage:50000}))
 `)
 const [,r,end]=simulate(area,1208)
 assert.equal(ally(r).memo,undefined)
 assert.ok(actor(r).hp>0)
 close(ally(r).hp,ally(r).stats.hp*.7)
 assert.equal(ally(end).hp,0)
}
{
 const self=fixture('place("致死",()=>b.enemyAttack(l,{targets:[u],fixedDamage:99999}))')
 const [r]=simulate(self,1211,{rank:6})
 assert.equal(actor(r).hp,0)
 assert.equal(state(r).saved,0)
}
console.log('忆灵退场、分摊、角色救援、死龙后援和月茧通过')
