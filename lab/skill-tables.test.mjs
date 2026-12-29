// 独立验证终结技摘要和动态取列。给同值列不同哨兵，防止错列后仍然通过。
import assert from 'node:assert/strict'
import {lab,fixture,run,close} from './nihility-actors.fixture.mjs'
const clean=(n=3)=>c=>{
 c.enemies=c.enemies.slice(0,n)
 for(const e of c.enemies)Object.assign(e,{hp:1e8,tough:400,weak:[]})
 for(const u of c.team)u.gear={cone:'0',inner:'0',outer:'0',pairs:[]}
}
const ultimate=fixture('cast("ultimate")')
for(const id of [8002,1510]){
 const t=lab.kits[id].params
 for(let i=0;i<15;i++){
  const a=t['08'][i],b=t['09'][i],p=t['03'][i]
  if(id===8002)assert.deepEqual(p,[...a,...b])
  else {
   const [count,last]=t['14'][i]
   assert.deepEqual(p.slice(0,8),[a[0],a[1],...b,a[2],last,count])
   const group=a[0]*6+b[0]*3
   close(p[8],group+3*a[2]*b[2]+count*last)
   close(p[9],group)
  }
 }
}
// 合计列只展示理论上限。黄泉连续三斩各消三层，飞霄六击皆用对应倍率。
for(let i=0;i<15;i++){
 const p=lab.kits[1308].params['03'][i]
 close(p[4],4*p[1])
 close(p[5],3*(p[0]+p[4])+p[2])
 close(p[6],3*p[4]+p[2])
 const t=lab.kits[1220].params,u=t['03'][i]
 for(const key of ['08','09']){
  const [base,extra]=t[key][i]
  close(u[3],u[2]*(base+extra)+u[0])
 }
}
for(const rank of [0,5])for(const n of [1,3]){
 const [r]=run(ultimate,8002,{rank,configure:clean(n)})
 const [single,main,side]=lab.kits[8002].params['03'][rank===5?11:9]
 assert.deepEqual(r.hits.map(h=>h.n),n===1?[single]:[side,main,side])
}
const show=fixture('place("欢愉技",()=>u.role.show.run(b,u,10))')
for(const rank of [0,3,5])for(const n of [1,2,3]){
 const [r]=run(show,8010,{rank,configure:clean(n)})
 const [count,one,total]=lab.kits[8010].params['20'][rank===5?11:rank===3?10:9]
 assert.equal(r.hits.length,count+n)
 for(const h of r.hits.slice(0,count))close(h.n,one)
 const tail=r.hits.slice(count)
 assert.equal(new Set(tail.map(h=>h.targetId)).size,n)
 for(const h of tail)close(h.n,total/n)
}
console.log('通过 · 8002、1510、1308 和 1220 终结技汇总、8010 均分')
