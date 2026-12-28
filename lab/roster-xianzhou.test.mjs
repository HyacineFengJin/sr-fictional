import assert from 'node:assert/strict'
import {fixture,run,lab,state,actor,close} from './nihility-actors.fixture.mjs'
const ids=[1203,1204,1205,1206,1207,1208,1209,1210,1211,1212,1213,1214,1215,1218,1220,1221]
const script=fixture(`
const hit=(t,n)=>place("受击",()=>b.enemyAttack(m,{targets:[t],fixedDamage:n,energy:0}))
const use=()=>cast("skill")
switch(+u.id){
 case 1203: hit(v,10);hit(v,2500);break
 case 1204: use();cast("ultimate");break
 case 1205: for(let i=0;i<4;i++)hit(u,50);break
 case 1206: use();place('击破',()=>m.tough=0);use();break
 case 1207: cast("ultimate");break
 case 1208: hit(v,100);break
 case 1209: use();place('盾',()=>u.shield=100);hit(u,50);hit(u,100);break
 case 1210: use();cast("ultimate");break
 case 1211: hit(v,99999);hit(v,99999);break
 case 1212: use();use();cast("enhanced");break
 case 1213: use();break
 case 1214: use();cast("ultimate");break
 case 1215: use();cast('basic');break
 case 1218: use();cast('ultimate');break
 case 1220: place('队友',()=>{for(let i=0;i<2;i++)b.strike(v,'战技',()=>b.deal(v,m,1))});break
 case 1221: cast("ultimate");hit(u,100);break
}
`)
const test=(id,rank=0,opt={})=>run(script,id,{team:[1217],rank,...opt,configure(c){
 for(const t of c.team){ t.gear={};t.stats.hp=4000;t.stats.ehr=200 }
 for(const e of c.enemies){e.tough=100;e.weak=["量子"];e.atk=100}
 opt.configure?.(c)
}})
const has=(r,name)=>actor(r).buffs.some(f=>f.name===name)
for(const id of ids)for(const rank of [0,6]){
 const rows=run(lab,id,{rank,tech:!!rank,limit:320,team:[1217],configure(c){c.enemies.forEach(e=>{e.atk=600;e.aoe=true;e.tough=120;e.weak=[lab.catalog[id].element]})}})
 assert.ok(rows.some(r=>+r.id===id),String(id))
 assert.ok(rows.every(r=>Number.isFinite(r.damage)))
}
{
 const rows=test(1203)
 assert.equal(state(rows[0]).cool,0)
 assert.ok(rows.some(r=>r.label.includes("自动")))
 assert.equal(state(rows.at(-1)).flower,1)
}
assert.equal(state(test(1204).at(-1)).hits,8)
assert.equal(state(test(1204,0,{configure(c){c.team[0].state.affinity=1}}).at(-1)).hits,26)
assert.equal(state(test(1205).at(-1)).charge,4)
assert.equal(state(test(1205,6).at(-1)).charge,0)
assert.equal(test(1206,1).at(-1).after.shared.sp,2)
assert.equal(test(1206).at(-1).after.shared.sp,1)
assert.equal(state(test(1207)[0]).crit,0)
assert.equal(state(test(1207,6)[0]).crit,1)
const withoutField=test(1208)[0],withField=test(1208,0,{tech:true})[0]
assert.equal(actor(withoutField).hp,withoutField.before.units[0].hp)
assert.ok(actor(withField).hp<withField.before.units[0].hp)
assert.ok(has(test(1209)[2],"智剑连心"))
assert.ok(!has(test(1209)[3],"智剑连心"))
assert.equal(test(1210)[1].hits.filter(h=>h.tag==="持续伤害").length,3)
assert.equal(state(test(1211).at(-1)).saved,1)
assert.equal(state(test(1211,6).at(-1)).saved,2)
assert.equal(state(test(1212)[0]).phase,0)
assert.equal(state(test(1212)[2]).moon,2)
assert.equal(state(test(1212,6)[2]).moon,4)
for(const sp of [1,2,3]) {
 const r=test(1213,0,{sp})[0]
 assert.equal(r.hits.filter(h=>h.targetId==="e1").length,2*sp+1)
 assert.equal(r.after.shared.sp,0)
}
assert.equal(state(test(1214)[0]).karma,4)
assert.equal(test(1214).at(-1).hits.length,3)
assert.equal(state(test(1215)[0]).refunds,0)
assert.equal(state(test(1215)[1]).refunds,1)
assert.equal(test(1218)[0].after.foes[1].effects.find(f=>f.name==="烬煨").count,2)
assert.equal(test(1218,6)[0].after.foes[1].effects.find(f=>f.name==="烬煨").count,3)
assert.equal(test(1220).filter(r=>r.label==="雷狩").length,1)
assert.equal(test(1221).at(-1).hits.length,30)
assert.equal(test(1221,6).at(-1).hits.length,33)
console.log("通过 · 仙舟十六位角色行动与条件分支")
