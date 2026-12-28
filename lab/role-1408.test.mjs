import assert from 'node:assert/strict'
import {create} from './simulator.mjs'
const lab=create()
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`)
const actor=row=>row.after.units[0]
const state=row=>actor(row).state
const meta={ult:'永劫燔世，其将背负',final:'最后一击',charge:'灾厄•弑魂焚诏',counter:'弑魂之炽',meteor:'支柱•死星天裁',basic:'创生•血棘渡亡'}
function config(l,{rank=0,tech=true,fire=12,limit=210,cyrene=false}={}){
 const c=l.fresh()
 c.globalSkills={1506:false,1407:false,1511:false}
 c.team=[{...l.defaultBuild(l.catalog[1408]),rank,tech,state:{coreflame:fire}}]
 if(cyrene)c.team.push({...l.defaultBuild(l.catalog[1415]),tech:false,state:{memory:24}})
 c.limit=limit
 c.meanCrit=true
 return c
}
// https://news.17173.com/content/07032025/103301760.shtml
// 首次立即行动，以七个等距离间隔跑完八个倒计时。
for(const rank of [0,1,2,3,4,5,6]){
 const cfg=config(lab,{rank})
 cfg.team.push({...lab.defaultBuild(lab.catalog[1404]),tech:false,energy:0})
 const av=10000/((94+12)*(rank>=1?.66:.60))
 const r=lab.simulate(cfg)
 const hero=r.rows.filter(t=>t.id==='1408')
 const ult=hero.find(t=>t.label===meta.ult)
 const actions=hero.filter(t=>t.kind==='额外回合')
 const regular=actions.filter(t=>t.cause==='时墟铁墓')
 const bonus=actions.filter(t=>t.cause==='天与地，世间的泡沫')
 const last=hero.find(t=>t.label===meta.final)
 assert.equal(regular.length,7)
 for(const [i,step] of regular.entries())close(step.av,av*i/7)
 close(last.av,av)
 assert.equal(ult.after.units[1].away,true)
 assert.equal(last.after.units[1].away,undefined)
 close(ult.after.units[1].energy,25)
 assert.ok(ult.after.foes.every(e=>e.weak.includes('物理')))
 assert.ok(last.after.foes.every(e=>!e.weak.includes('物理')))
 assert.ok(!r.rows.some(t=>t.id==='1404'&&t.av<last.av))
 assert.ok(r.rows.filter(t=>t.incoming&&t.av<last.av).every(t=>!t.incoming.includes('p1')))
 assert.ok(actions.every(t=>t.after.shared.sp===4&&actor(t).turn===0&&actor(t).buffs.some(z=>z.name==='烈阳')))
 assert.equal(actor(ult).maxEnergy,0)
 assert.equal(state(ult).scourge,6)
 assert.equal(state(ult).overfire,rank===6?7:1)
 assert.equal(state(last).coreflame,rank===6?10:4)
 assert.equal(state(last).earth,false)
 assert.equal(state(last).hero,2)
 const meteor=actions[0]
 assert.equal(meteor.label,meta.meteor)
 const direct=meteor.hits.filter(t=>t.name.startsWith(meta.meteor))
 assert.equal(direct.length,19)
 close(direct.reduce((a,h)=>a+h.n,0),rank>=5?12.87:11.70)
 close(last.hits.reduce((a,h)=>a+h.n,0),rank>=3?10.56:9.6)
 close(direct[0].ign,18)
 close(direct[0].res,rank>=2?-20:0)
 const truth=meteor.hits.find(t=>t.name==='亘古长升，蚀火残阳')
 if(rank===6)close(truth.value,direct.reduce((a,h)=>a+h.value,0)*.36)
 else assert.equal(truth,undefined)
 if(rank>=2){
   assert.ok(bonus.length>0)
   close(bonus[0].av,0)
   assert.equal(state(bonus[0]).remaining,state(meteor).remaining)
 }else assert.equal(bonus.length,0)
 const counter=hero.find(t=>t.label===meta.counter)
 assert.equal(counter.attacks[0].tag,'反击')
 assert.ok(counter.hits.every(t=>t.tag==='战技'))
 assert.equal(counter.hits.length,7)
 close(counter.hits[0].n,(rank>=5?.44:.4)*(1+.2*(rank>=4?8:4)))
 assert.equal(state(counter).fury,0)
}
{
 const cfg=config(lab,{tech:false,fire:0,limit:120})
 const r=lab.simulate(cfg)
 assert.ok(!r.rows.some(t=>t.label===meta.ult))
 const skill=r.rows.find(t=>t.label==='黎明创世，地辟天开')
 assert.equal(state(skill).coreflame,4)
 assert.equal(skill.after.shared.sp,2)
 assert.ok(!actor(skill).buffs.some(t=>t.name==='烈阳'))
 cfg.team[0].disabledTraces=['照见英雄本色','行向世界终点']
 const base=lab.simulate(cfg).rows.find(t=>t.label===skill.label)
 assert.equal(state(base).coreflame,3)
 assert.equal(state(base).hero,0)
}
{
 const cfg=config(lab,{tech:false,limit:269})
 const r=lab.simulate(cfg,false,null,({type,live})=>{
   if(type==='move'&&live.some(t=>t.id==='meteor'))return 'basic'
 })
 const list=r.rows.filter(t=>t.label===meta.basic)
 assert.equal(list.length,7)
 assert.equal(state(list[0]).scourge,6)
 assert.equal(state(list[6]).scourge,7)
 assert.ok(!r.rows.some(t=>t.label===meta.meteor))
 const resumed=r.rows.find(t=>t.label==='黎明创世，地辟天开')
 assert.ok(resumed&&!actor(resumed).buffs.some(t=>t.name==='烈阳'))
 const file=lab.exportAxis(cfg,r)
 const replay=lab.replayAxis(JSON.parse(JSON.stringify(file)))
 close(replay.result.total,r.total)
}
for(const rank of [0,6]){
 const cfg=config(lab,{rank,fire:0,cyrene:true})
 const r=lab.simulate(cfg)
 const first=r.rows.find(t=>t.label.startsWith('诗的'))
 const verse=r.rows.find(t=>t.label.endsWith(' · 白厄'))
 const hero=r.rows.find(t=>t.label===meta.ult)
 const firstHit=r.rows.find(t=>t.label===meta.meteor)
 assert.equal(state(first).coreflame,12)
 assert.equal(state(verse).coreflame,rank===6?19:15)
 assert.equal(state(hero).overfire,rank===6?7:3)
 close(actor(hero).stats.cr-actor(verse).stats.cr,16)
 close(actor(hero).stats.cd-actor(verse).stats.cd,rank===6?122:36)
 const extra=firstHit.hits.filter(t=>t.name==='永续的燃烧')
 assert.equal(extra.length,5)
 assert.ok(extra.every(h=>h.element==='火'&&h.tag==='附加伤害'&&h.n===.10))
 const last=r.rows.find(t=>t.label===meta.final)
 assert.equal(state(last).earth,true)
 assert.equal(state(last).remaining,8)
 assert.equal(last.after.units[1].away,true)
 const restart=r.rows.slice(r.rows.indexOf(last)+1).find(t=>t.id==='1408')
 close(restart.av,last.av)
 assert.equal(restart.label,meta.meteor)
}
{
 // 目标与回能各给火种，同次技能点名去重。关闭对应行迹只关掉额外一点。
 const m=create([`defineSystem({ready(b){
   const [u,source]=b.party
   b.enqueue(source,'战技','转火测试',()=>{
     b.emit('targetAlly',{unit:source,target:u,kind:'战技'})
     b.emit('targetAlly',{unit:source,target:u,kind:'战技'})
     b.energy(u,20,true,'测试回能')
     b.heal(u,400,source)
   },0)
 }})`])
 const c=config(m,{fire:0,tech:false,limit:1})
 c.team.push({...m.defaultBuild(m.catalog[1404]),tech:false})
 const [row]=m.simulate(c).rows
 assert.equal(state(row).coreflame,3)
 assert.ok(actor(row).buffs.some(t=>t.name==='身承炎炬万千'&&t.mods.dmg===45))
 assert.ok(actor(row).buffs.some(t=>t.name==='此身为炬'&&t.mods.cd===30))
 c.team[0].disabledTraces=['身承炎炬万千']
 const off=m.simulate(c).rows[0]
 assert.equal(state(off).coreflame,2)
 assert.ok(!actor(off).buffs.some(t=>t.name==='身承炎炬万千'))
}
{
 // 余六个倒计时时遭受致命伤。按剩余次数折减最后一击，然后归还行动条与队友。
 const cfg=config(lab,{limit:50})
 cfg.team.push({...lab.defaultBuild(lab.catalog[1001]),tech:false,energy:0})
 cfg.enemies[1].atk=1e9
 const rows=lab.simulate(cfg).rows
 const lethal=rows.find(row=>row.label==='群体攻击')
 const end=rows.find(row=>row.label===meta.final)
 assert.equal(state(lethal).remaining,6)
 close(actor(lethal).hp/actor(lethal).stats.hp,.25)
 close(end.av,lethal.av)
 close(end.hits.reduce((n,h)=>n+h.n,0),9.6*(1-.125*6))
 close(actor(end).hp/actor(end).stats.hp,.45)
 assert.equal(state(end).earth,false)
 assert.ok(!end.after.units[1].away)
 assert.ok(!rows.some(row=>row.label===meta.counter))
}
{
 // Skill21 反击的全体削韧取第二列 5，四次单体弹射分别取第一列 10。
 const cfg=config(lab,{tech:false,limit:210})
 for(const e of cfg.enemies)Object.assign(e,{atk:0,tough:10000})
 const {rows}=lab.simulate(cfg)
 const cost=t=>t.before.foes.reduce((sum,e,i)=>sum+e.tough-t.after.foes[i].tough,0)
 close(cost(rows.find(t=>t.label===meta.counter)),3*5+4*10)
 close(cost(rows.find(t=>t.label===meta.meteor)),16*10/3+20)
 close(cost(rows.find(t=>t.label===meta.final)),20)
 const forced=()=>lab.simulate(cfg,false,null,({type,live})=>{
   if(type==='enemy'&&live.some(t=>t.id==='e1'))return 'e1'
   if(type==='move'&&live.some(t=>t.id==='meteor'))return 'basic'
 }).rows.find(t=>t.label===meta.basic)
 const manual=forced()
 assert.equal(manual.hits.length,6)
 close(manual.hits[0].n,2.5*.3)
 close(manual.hits[3].n,2.5*.7)
 close(cost(manual),30+20+20)
 close(manual.hits[1].n,.75*.3)
 close(manual.hits[5].n,.75*.7)
 cfg.team[0].traces.basic=1
 const low=forced()
 close(low.hits[0].n,1.25*.3)
 close(low.hits[1].n,.375*.3)
}
console.log('通过 · 白厄 0–6 魂、烈阳、时墟铁墓、额外回合与反击、手动改轴、负世诗篇')
