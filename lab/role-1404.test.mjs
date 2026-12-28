import assert from 'node:assert/strict'
import {create} from './simulator.mjs'

const lab=create()
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`)
const config=(l,{rank=0,tech=true,energy=0,charge=0,limit=120}={})=>{
 const cfg=l.fresh()
 cfg.team=[{...l.defaultBuild(l.catalog[1404]),rank,tech,energy,state:{charge}}]
 cfg.limit=limit
 cfg.sp=0
 cfg.meanCrit=true
 cfg.globalSkills={1506:false,1407:false,1511:false}
 for(const e of cfg.enemies)e.atk=0
 return cfg
}
const actor=r=>r.after.units[0]
const state=r=>actor(r).state
const fixture=src=>create([`defineSystem({ready(b){
 const u=b.party[0],e=b.foes[0]
 const place=(name,fn)=>b.enqueue(u,'测试',name,fn,1)
 ${src}
}})`])

// 6+1 的实战算例来自 https://wikiwiki.jp/star-rail/モーディス ，包括溢出治疗。
// 16.2（变身）+ 50（秘技）+ 6（专武）+ 32.9（强化战技）= 105.1。
{
 const cfg=config(lab,{rank:6,limit:1})
 const {rows}=lab.simulate(cfg)
 const [tech,king,god]=rows
 assert.deepEqual(rows.map(r=>r.label),['折戟臣服的监牢','弑王成王','弑神登神'])
 assert.ok(rows.every(r=>r.av===0&&r.after.shared.sp===0))
 assert.equal(tech.after.foes.filter(e=>e.buffs.includes('嘲讽')).length,3)
 close(state(tech).charge,66.2)
 close(state(king).charge,105.1)
 close(state(god).charge,5.1)
 close(actor(king).hp/actor(king).stats.hp,0.611)
 close(actor(god).hp/actor(god).stats.hp,0.551)
 close(actor(tech).stats.hp,cfg.team[0].stats.hp*1.5)
 close(actor(tech).stats.cr,cfg.team[0].stats.cr+48)
 close(actor(tech).stats.def,0)
 close(actor(tech).stats.incomingHeal,50)
 close(actor(god).energy,40)
 assert.equal(god.hits.filter(h=>h.name==='弑神登神').length,6)
 for(const h of god.hits){close(h.n,3.38/2);close(h.ign,15)}
}
{
 const cfg=config(lab,{tech:false})
 const r=lab.simulate(cfg)
 const basicSkill=r.rows.find(a=>a.label==='万死无悔')
 assert.ok(basicSkill)
 assert.equal(state(basicSkill).vendetta,false)
 close(state(basicSkill).charge,53)
 close(actor(basicSkill).hp,cfg.team[0].stats.hp*0.47)
 close(basicSkill.hits[0].stats.dmg,80) // 学者 20%，实扣超过 500 的专武给 60%
 cfg.team[0].stats.hp=8000
 const small=lab.simulate(cfg).rows.find(a=>a.label==='万死无悔')
 close(small.hits[0].stats.dmg,50)
 cfg.team[0].hp=1
 const scarce=lab.simulate(cfg).rows.find(a=>a.label==='万死无悔')
 close(actor(scarce).hp,1)
 close(scarce.hits[0].stats.dmg,50)
}
{
 const cfg=config(lab,{tech:false,energy:160,limit:1})
 const ult=lab.simulate(cfg).rows[0]
 assert.equal(ult.label,'诛天焚骨的王座')
 close(state(ult).charge,26)
 close(actor(ult).energy,5)
 assert.equal(ult.after.foes.filter(e=>e.effects.some(z=>z.name==='嘲讽'&&z.turns===2)).length,3)
}
{
 const l=fixture(`
 place('开局',()=>{})
 place('治疗一',()=>{b.heal(u,1e6,u);b.heal(u,1e6,u)})
 place('治疗二',()=>b.heal(u,1e6,u))
 `)
 const cfg=config(l,{rank:2,charge:100,tech:false,limit:1})
 const [start,one,two]=l.simulate(cfg).rows
 close(state(start).charge,15)
 close(state(one).charge,55)
 close(state(two).charge,95)
 cfg.team[0].rank=1
 const uncharged=l.simulate(cfg).rows
 close(state(uncharged[2]).charge,0)
}
{
 const l=fixture(`
 place('免控',()=>b.control(e,u,{name:'测试冻结',turns:2}))
 place('受击',()=>b.enemyAttack(e,{targets:[u],fixedDamage:b.stat(u).hp*.1,energy:0}))
 place('护盾',()=>{u.shield=1e6;b.enemyAttack(e,{targets:[u],fixedDamage:1000,energy:0});u.shield=0})
 for(let i=1;i<=4;i++)place('致命'+i,()=>b.enemyAttack(e,{targets:[u],fixedDamage:1e6,energy:0}))
 `)
 const cfg=config(l,{charge:100,tech:false,limit:1})
 const rows=l.simulate(cfg).rows
 assert.ok(!actor(rows[0]).buffs.some(x=>x.control))
 close(state(rows[1]).charge,20)
 close(state(rows[2]).charge,20)
 for(let i=0;i<3;i++){
   assert.equal(state(rows[3+i]).lives,2-i)
   assert.equal(state(rows[3+i]).vendetta,true)
   close(state(rows[3+i]).charge,20)
 }
 assert.equal(state(rows[6]).vendetta,false)
 close(state(rows[6]).charge,0)
 close(actor(rows[6]).hp,actor(rows[6]).stats.hp*.75)
 cfg.team[0].disabledTraces=['三十僭主','水与泥土','血祥罩衫']
 const off=l.simulate(cfg).rows
 assert.ok(actor(off[0]).buffs.some(x=>x.control))
 close(state(off[1]).charge,10)
 assert.equal(state(off[3]).vendetta,false)
}
{
 const cfg=config(lab,{rank:6,limit:2})
 cfg.team.push({...lab.defaultBuild(lab.catalog[1415]),tech:false,state:{memory:24}})
 const r=lab.simulate(cfg)
 const gifted=r.rows.filter(x=>x.label==='弑神登神'&&x.kind==='战技')
 assert.ok(gifted.length>0)
 for(const row of gifted){
   close(state(row).charge,row.before.units[0].state.charge)
   const h=row.hits.find(t=>t.name==='弑神登神')
   close(h.cd-actor(row).stats.cd,200)
 }
 assert.ok(r.rows.some(x=>x.label==='弑神登神'&&x.kind==='额外回合'))
 cfg.team[0].rank=0
 const noVendetta=lab.simulate(cfg)
 assert.ok(!noVendetta.rows.some(x=>x.label==='弑神登神'&&x.kind==='战技'))
 assert.ok(noVendetta.rows.some(x=>x.label==='万死无悔'&&x.av===0))
}
{
 // https://wikiwiki.jp/star-rail/モーディス 的血祥罩衫说明。进战时风堇秘技能补足门槛，后续终结技不能。
 const cfg=config(lab,{tech:false,limit:1})
 cfg.team[0].stats.hp=7000
 cfg.team.push({...lab.defaultBuild(lab.catalog[1409]),tech:true,energy:140})
 const run=lab.simulate(cfg)
 const get=fig=>fig.units[0].buffs.find(z=>z.name==='血祥罩衫')?.mods
 close(get(run.initial).cr,30*1.2)
 const weather=run.rows.find(row=>row.kind==='秘技')
 close(get(weather.after).cr,35*1.2)
 close(get(weather.after).incomingHeal,35*.75)
 const sky=run.rows.find(row=>row.id==='1409'&&row.kind==='终结技')
 assert.ok(actor(sky).stats.hp>actor(weather).stats.hp)
 close(get(sky.after).cr,get(weather.after).cr)
 cfg.team[0].disabledTraces=['血祥罩衫']
 assert.equal(get(lab.simulate(cfg).final),undefined)
}
{
 // 血仇的 50% 受可转化生命变化影响。其它角色转化的生命给面板，不进入再次转化。
 const l=fixture(`
 place('满血',()=>{})
 place('普通提高',()=>b.buff(u,'普通提高',3,{hp:800}))
 place('转化提高',()=>b.buff(u,'转化提高',3,{hp:500},u,['hp']))
 place('免死',()=>b.enemyAttack(e,{targets:[u],fixedDamage:1e6,energy:0}))
 `)
 const c=config(l,{rank:0,charge:100,tech:false,limit:1})
 const [a,b,d,restored]=l.simulate(c).rows
 close(actor(b).stats.hp-actor(a).stats.hp,1200)
 close(actor(d).stats.hp-actor(b).stats.hp,500)
 close(actor(restored).stats.hp,actor(d).stats.hp)
 close(actor(restored).hp,actor(d).stats.hp*.75)
 assert.ok(!actor(restored).buffs.some(f=>f.name==='水与泥土'))
}
{
 // 一魂弑神两段，对五个敌人都削 30 韧。零魂只打主目标和相邻单位。
 const l=fixture("place('触发弑神',()=>b.enemyAttack(e,{targets:[u],fixedDamage:b.stat(u).hp*.5,energy:0}))")
 for(const rank of [0,1]){
   const c=config(l,{rank,charge:190,tech:false,limit:1})
   c.enemies=Array.from({length:5},(_,i)=>({...c.enemies[0],name:'目标 '+i,hp:1e8+(i===2?1e5:0),weak:['虚数'],tough:1000}))
   const god=l.simulate(c).rows.find(t=>t.label==='弑神登神')
   assert.ok(god)
   assert.equal(god.hits.length,rank?10:6)
   assert.deepEqual(god.before.foes.map((e,i)=>e.tough-god.after.foes[i].tough),rank?[30,30,30,30,30]:[0,20,30,20,0])
 }
}
console.log('通过 · 万敌 0–6 魂、专武扣血、治疗转充能、免死、纷争诗篇')
