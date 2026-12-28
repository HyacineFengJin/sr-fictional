import assert from 'node:assert/strict'
import {fixture,run,actor,state,close} from './nihility-actors.fixture.mjs'
function scene(sim,id,opt={}){
 return run(sim,id,{...opt,configure(c){
   for(const t of c.team) {
     t.gear={cone:'0',inner:'0',outer:'0',pairs:[]}
     Object.assign(t.stats,{hp:10000,healing:0,incomingHeal:0,aggro:0,cr:0,err:100})
   }
   for(const e of c.enemies)Object.assign(e,{hp:1e8,tough:999,weak:[]})
   opt.configure?.(c)
 }})
}
const buff=(v,name)=>v.buffs.find(f=>f.name===name)

// 白露。两次重抽皆可选择首目标。衣匠可选，死龙不可选。
const bounce=fixture(`
 place("布场",()=>v.role.ultimate.run(b,v))
 place("弹射",()=>{
   const mem=v.memosprite.unit
   const first=v.id==="1402"?mem:v
   first.hp=1
   const choose=targets=>{
     if(targets.includes(mem)!==(v.id==="1402"))throw Error("忆灵的选取范围不符")
     if(!targets.includes(first)||!targets.includes(u))throw Error("漏掉首目标或施放者")
     return first
   }
   const old=b.pick
   b.chooseAlly=choose
   b.pick=(targets,label)=>label==="云吟乍涌坠珠露"?choose(targets):old(targets,label)
   u.role.skill.run(b,u)
 })
`)
for(const id of [1402,1407]){
 const [,r]=scene(bounce,1211,{team:[id],rank:4,disabledTraces:['岐黄精义']})
 const t=r.after.units[1],recipient=id===1402?t.memo:t
 assert.equal(buff(recipient,'肘后备急除外障').mods.dmg,30)
 assert.equal(buff(id===1402?t:t.memo,'肘后备急除外障'),undefined)
 assert.equal(buff(actor(r),'肘后备急除外障'),undefined)
}

// 停云二魂。转给其他目标不会继承前一位的冷却，切回也不会刷新。
const cooldown=fixture(`
 const other=b.party[2]
 const give=t=>{b.chooseAlly=()=>t;u.role.skill.run(b,u)}
 const kill=t=>b.emit("kill",{unit:t,enemy:m})
 place("首人多杀",()=>{give(v);kill(v);kill(v)})
 place("停云行动",()=>{b.emit("turnStart",{unit:u});kill(v)})
 place("转赠",()=>{give(other);kill(v);kill(other)})
 place("切回",()=>{give(v);kill(v)})
 place("持有人行动",()=>{b.emit("turnStart",{unit:v});kill(v)})
`)
for(const rank of [1,2,4]){
 const rows=scene(cooldown,1202,{rank,team:[1001,1002],sp:5,configure(c){c.team[1].stats.err=140}})
 const values=rows.slice(0,5).map(r=>r.after.units.slice(1).map(v=>v.energy))
 assert.deepEqual(values,rank===1?Array.from({length:5},()=>[0,0]):[[7,0],[7,0],[7,5],[7,5],[14,5]])
}
const bonus=fixture(`
 cast("skill")
 place("群攻",()=>{
   const old=b.pick
   b.pick=(targets,label)=>label==="赐福 · 附伤目标"?targets.at(-1):old(targets,label)
   b.strike(v,"战技",()=>{for(const e of [l,m,r])b.deal(v,e,1,{label:"群攻"})},{primary:m})
 })
 place("单攻",()=>b.strike(v,"普攻",()=>b.deal(v,m,1,{label:"单攻"})))
 cast("basic")
`)
for(const rank of [0,4]){
 const [,aoe,one,normal]=scene(bonus,1202,{rank,team:[1001]})
 for(const [row,i] of [[aoe,2],[one,1]]){
   const hits=row.hits.filter(h=>h.name==='赐福')
   assert.equal(hits.length,1)
   assert.equal(hits[0].targetId,row.after.foes[i].uid)
   assert.equal(hits[0].element,'雷')
   close(hits[0].n,rank ? .6 : .4)
 }
 assert.equal(normal.hits.filter(h=>h.name==='紫电扶摇').length,1)
}

// 彦卿。固定和平均伤害使用相同的分段暴击判定，完全挡住的攻击保留智剑。
const bladeheart=fixture(`
 cast("skill")
 place("护盾",()=>{u.shield=200;b.enemyAttack(l,{targets:[u],fixedDamage:200,split:[.4,.6]})})
 place("实损",()=>b.enemyAttack(l,{targets:[u],fixedDamage:200,split:[.4,.6]}))
`)
for(const meanCrit of [false,true])for(const cr of [0,45,100]){
 const rows=scene(bladeheart,1209,{configure(c){c.team[0].stats.cr=cr-20;c.meanCrit=meanCrit}})
 const a=rows[0],s=rows.find(r=>r.label==='护盾'),h=rows.find(r=>r.label==='实损')
 assert.equal(actor(a).stats.aggro,-60)
 assert.equal(actor(s).stats.aggro,-60)
 assert.equal(actor(h).stats.aggro,0)
 assert.equal(a.hits.length,4)
 const success=a.hits.some(x=>x.roll*100<cr)
 assert.equal(!!buff(actor(a),'轻吕'),success)
 if(success)assert.equal(buff(actor(a),'轻吕').turns,2)
 assert.equal(a.hits.some(x=>x.crit),!meanCrit&&success)
}
const noTrace=scene(bladeheart,1209,{disabledTraces:['轻吕'],configure(c){c.team[0].stats.cr=100}})[0]
assert.ok(!buff(actor(noTrace),'轻吕'))

// 刃。盾只挡前段、两次独立攻击、分段间治疗重新越过半血。
const shield=fixture(`
 place("全挡",()=>{u.shield=1000;b.enemyAttack(l,{targets:[u],fixedDamage:600,split:[.2,.3,.5]})})
 place("部分抵挡",()=>b.enemyAttack(l,{targets:[u],fixedDamage:1000,split:[.4,.3,.3]}))
 place("两次攻击",()=>b.enemyAttack(l,{targets:[u],fixedDamage:100,segments:2,split:[.2,.8]}))
`)
{
 const rows=scene(shield,1205)
 assert.deepEqual(rows.map(r=>[state(r).charge,state(r).lost]),[[0,0],[1,600],[3,800]])
}
const cross=fixture(`
 place("跨过半血",()=>b.enemyAttack(l,{targets:[u],fixedDamage:6500,split:[51/65,14/65],
   afterHit(t,i){if(i===0&&b.cfg.intervene)b.heal(t,1400,t)}
 }))
`)
for(const rank of [0,4])for(const heal of [true,false]){
 const [r]=scene(cross,1205,{rank,disabledTraces:['吞忍百死'],configure(c){c.intervene=heal}})
 close(actor(r).hp,heal?4900:3500)
 close(state(r).lost,6500)
 assert.equal(state(r).charge,1)
 assert.equal(state(r).growth,rank===0?0:heal?2:1)
}
// 地狱变是自选战技。首发增强普攻获益，但增强普攻不再触发重循苦旅。
const robe=fixture('cast("skill");cast("enhanced")')
for(const full of [false,true]){
 const [a,h]=scene(robe,1205,{configure(c){
   c.team[0].stats.cd=100
   c.team[0].gear={cone:'0',inner:'0',outer:full?'121':'0',pairs:['121']}
 }})
 close(actor(a).stats.cd,full?118:100)
 close(h.hits[0].cd,full?118:100)
 assert.equal(actor(h).buffs.filter(f=>f.name==='重循苦旅').length,full?1:0)
}
console.log('白露弹射、停云赐福与二魂、彦卿仇恨和轻吕、刃分段实损与充能通过')

// 有完整的正常回合才会触发持续时间边界，不能只在同一时点连调三次招式。
{
 const {create}=await import('./simulator.mjs')
 const lab=create()
 const cfg=lab.axisConfig({stage:'单目标训练',team:[{id:'1205',tech:false}],limit:340,meanCrit:true,seed:'blade121'})
 cfg.team[0].gear={outer:'121',pairs:[],inner:'0',cone:'0'}
 Object.assign(cfg.team[0].stats,{cd:100,spd:100})
 const result=lab.simulate(cfg)
 const blows=result.rows.filter(r=>r.id==='1205'&&r.label==='无间剑树')
 assert.deepEqual(blows.map(r=>r.hits[0].cd),[118,118,100])
}
