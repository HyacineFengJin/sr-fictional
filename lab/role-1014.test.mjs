import assert from 'node:assert/strict'
import {create} from './simulator.mjs'

// 4.7.55 https://static.nanoka.cc/hsr/4.7.55/zh/character/1014.json
// https://news.17173.com/content/07102025/222705879.shtml 主副目标倍率、炉心固定回能
// https://www.taptap.cn/moment/692668234712746896 进战 3 点共鸣和 54 回能，强普重新激活魔力放出
// https://hsr-navigator.github.io/star-rail-builds/en/saber/ 终结技削韧 40 + 2 × 10
const lab=create()
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-6,`${actual} != ${expected}`)
const actor=(r,i=0)=>r.after.units[i]
const st=r=>actor(r).state
const build=(id,l=lab)=>({...l.defaultBuild(l.catalog[id]),rank:0,tech:false,energy:0})
const globals={1506:false,1407:false,1511:false}
function config({rank=0,count=1,tech=true,energy=0,resonance=0,err=100,limit=1,sp=3,disabledTraces=[],team=[]}={}){
 const c=lab.fresh()
 const u={...build(1014),rank,energy,tech,disabledTraces,state:{resonance}}
 u.stats.err=err
 c.sp=sp
 c.team=[u,...team.map(n=>build(n))]
 c.limit=limit
 c.meanCrit=true
 c.globalSkills=globals
 c.shared.joy=0
 c.enemies=c.enemies.slice(0,count)
 for(const e of c.enemies)Object.assign(e,{atk:0,speed:1,weak:['风'],tough:10000})
 return c
}
const run=opts=>lab.simulate(config(opts))
const totalRate=r=>r.hits.filter(h=>h.type==='直伤').reduce((n,h)=>n+h.n,0)
const cost=({before,after})=>before.foes.reduce((n,e,i)=>n+e.tough-after.foes[i].tough,0)
const mana='龙之骑士',lake='湖之祝福',crown='星之冠冕'
assert.deepEqual(lab.roles.get('1014').traceNodes,[mana,lake,crown])
{
 const cfg=config(),r=lab.simulate(cfg),u=r.initial.units[0]
 close(u.energy,216)
 close(u.state.resonance,3)
 close(u.stats.cr-cfg.team[0].stats.cr,20)
 close(u.stats.cd-cfg.team[0].stats.cd,12)
 assert.equal(u.state.mana,1)
 assert.equal(u.buffs.find(f=>f.name==='骑士王的登场').turns,2)
 const off=run({tech:false,energy:50,disabledTraces:[mana,lake,crown]}).initial.units[0]
 close(off.energy,50)
 close(off.stats.cr,cfg.team[0].stats.cr)
 close(off.stats.cd,cfg.team[0].stats.cd)
 close(off.state.resonance,1)
 assert.equal(off.state.mana,0)
 assert.ok(!off.buffs.some(f=>f.name==='骑士王的登场'))
}
for(let rank=0;rank<=6;rank++){
 const r=run({rank,count:3,energy:306,sp:0})
 assert.deepEqual(r.rows.map(t=>t.kind),['战技','终结技'])
 const [s,ult]=r.rows
 close(s.av,0)
 close(s.before.shared.sp,1)
 close(s.after.shared.sp,0)
 close(s.after.units[0].energy,360)
 assert.equal(st(s).resonance,rank>=1?1:0)
 assert.equal(st(s).earned,rank>=1?4:3)
 const extra=(rank>=5?.154:.14)+(rank>=2?.07:0)
 const center=rank>=5?1.65:1.5
 // 四段均为同一次战技。先主目标，再邻接目标，充能仅按主目标的 10/10/10/70%。
 assert.equal(s.hits.length,12)
 assert.equal(s.attacks.length,1)
 assert.deepEqual(s.gains.map(g=>g.base),[3,3,3,21,24])
 for(const [i,ratio] of [.1,.1,.1,.7].entries()){
   const hits=s.hits.slice(i*3,i*3+3)
   assert.deepEqual(hits.map(h=>h.targetId),['e1','e0','e2'])
   close(hits[0].n,(center+3*extra)*ratio)
   for(const h of hits.slice(1))close(h.n,(center/2+3*extra)*ratio)
 }
 close(cost(s),40)
 close(s.hits[1].ign,rank>=2?3:0)
 assert.equal(ult.hits.length,13)
 close(totalRate(ult),rank>=3?3.08*3+10*1.21:2.8*3+10*1.1)
 close(cost(ult),140)
 const extraBonus=(rank>=5?.66:.60)+(rank>=1?.60:0)
 close(ult.hits[0].bonus-s.hits[0].bonus,extraBonus)
 assert.ok(ult.hits.every(h=>h.res===(rank===6?-28:rank>=4?-8:0)))
 close(ult.hits[0].ign,rank>=2?7:0)
 close(actor(ult).energy,rank===6?341:41)
 assert.equal(st(ult).resonance,rank>=1?4:3)
 assert.equal(st(ult).golden,1)
 close(actor(ult).stats['风穿透']||0,rank>=4?12:0)
}
{
 // 魔力放出判定的是当前共鸣，不可预支下一次战技产生的 3 点。
 assert.equal(run({energy:305.99}).rows.length,0)
 assert.equal(run({energy:306,disabledTraces:[mana]}).rows.length,0)
 const [a,b,c,ult]=run({limit:200}).rows
 assert.deepEqual([st(a).resonance,st(b).resonance,st(c).resonance,st(ult).resonance],[6,9,0,3])
 assert.deepEqual([actor(a).energy,actor(b).energy,actor(c).energy,actor(ult).energy],[246,276,378,59])
 assert.equal(actor(b).next,0)
 close(b.av,c.av)
 close(totalRate(c),1.5+9*.14)
 close(ult.before.units[0].energy,378)
 const noCrown=run({limit:200,disabledTraces:[crown]}).rows
 close(c.hits[0].cd-noCrown[2].hits[0].cd,50+32)
 assert.equal(st(noCrown[2]).earned,9)
}
{
 // 30 × 120% + 3 × 8 = 60，只有技能自身的 30 点和终结技自身的 5 点吃充能。
 const [s,z]=run({energy:300,err:120}).rows
 close(actor(s).energy,360)
 assert.deepEqual(s.gains.map(g=>g.fixed),[false,false,false,false,true])
 close(s.gains.slice(0,4).reduce((v,g)=>v+g.actual,0),36)
 close(s.gains[4].actual,24)
 close(actor(z).energy,42)
 assert.deepEqual(z.gains.map(g=>[g.actual,g.fixed]),[[36,true],[6,false]])
 const cap=(rank,disabledTraces=[])=>run({rank,energy:350,resonance:30,disabledTraces}).rows[0]
 close(actor(cap(0)).energy,480)
 close(actor(cap(6)).energy,560)
 close(actor(cap(6,[lake])).energy,360)
}
for(const count of [1,2,3]){
 const [s,z,a]=run({energy:306,count,limit:105}).rows
 assert.equal(a.kind,'强化普攻')
 assert.equal(st(a).resonance,5)
 assert.equal(st(a).mana,1)
 assert.equal(st(a).golden,0)
 assert.equal(a.after.shared.sp,s.after.shared.sp+1)
 close(actor(a).energy-actor(z).energy,30)
 close(totalRate(a),count*(1.5+(count===1?2.2:count===2?1.5:0)))
 close(cost(a),20*count)
 assert.deepEqual(a.gains.map(g=>g.base),[15,15])
 assert.deepEqual(a.hits.filter(h=>h.targetId==='e0').map(h=>h.n),
   count===3?[.75,.75]:[.75,count===2?1.5:2.2,.75])
 assert.ok(!a.choices?.some(d=>d.type==='move'))
}
{
 // https://wikiwiki.jp/star-rail/セイバー 6+1 触发 300 → 大招后 341 → 强普后 371 → 连开第二次。
 const rows=run({rank:6,tech:false,energy:322,limit:120}).rows
 const [,z,a,y]=rows
 assert.deepEqual([actor(z).energy,actor(a).energy,actor(y).energy],[341,371,52])
 close(y.av,a.av)
 close(z.hits[0].res,-28)
 close(y.hits[0].res,-32)
 const pulse=create([`defineSystem({on(b,event,{unit:u}){
   if(event==='ultimateEnd' && u.state.casts<3) b.energy(u,360-u.energy,true,'测试 · 补能')
 }})`])
 const zs=pulse.simulate(config({rank:6,energy:306})).rows.filter(t=>t.kind==='终结技')
 assert.equal(zs.length,4)
 assert.deepEqual(zs.map(t=>t.gains.some(g=>g.source==='守护命运长夜')),[true,false,false,true])
 assert.deepEqual(zs.map(t=>t.hits[0].res),[-28,-32,-36,-40])
}
{
 // 队友开大当刻给三层共鸣。282 + 30 + (3 + 3) × 8 刚好到线，少 0.1 则不能触发。
 for(const energy of [281.9,282]){
   const c=config({energy,team:[1404]})
   c.team[1].energy=160
   const rows=lab.simulate(c).rows
   const ally=rows[0]
   assert.equal(ally.id,'1404')
   assert.equal(st(ally).resonance,6)
   assert.equal(ally.after.shared.sp,energy===282?4:3)
   if(energy===282){
     assert.deepEqual(rows.slice(1).map(t=>t.kind),['战技','终结技'])
     close(actor(rows[1]).energy,360)
     close(rows[1].av,ally.av)
   }else assert.equal(rows.length,1)
 }
 // 满能进战立即开大并衔接强普，第二次魔力放出已经刷新。
 const [ult,enhanced]=run({energy:360}).rows
 assert.equal(ult.kind,'终结技')
 assert.equal(enhanced.kind,'强化普攻')
 close(enhanced.av,0)
 assert.equal(st(enhanced).mana,1)
 assert.equal(run({resonance:99}).initial.units[0].state.resonance,99)
}
{
 // 复制攻击只重放伤害与削韧，不能重复战技点、回能或共鸣消耗。
 const duplicate=create([`defineSystem({on(b,evt,x){
   if(evt==='beforeStrike'&&x.tag==='战技')x.repeat()
 }})`])
 const [s]=duplicate.simulate(config({energy:306})).rows
 assert.equal(s.attacks.length,2)
 close(totalRate(s),2*(1.5+3*.14))
 close(cost(s),40)
 close(actor(s).energy,360)
 assert.deepEqual(s.gains.map(g=>g.base),[3,3,3,21,24])
 assert.equal(st(s).resonance,0)
 assert.equal(s.after.shared.sp,s.before.shared.sp-1)
}
{
 // 选招时插入藿藿大招，仅返还战技点，不将本回合的立即行动挪至下一回合。
 const c=config({team:[1217],energy:230,limit:102})
 c.team[0].stats.spd=105
 c.team[1].stats.spd=80
 c.team[1].energy=140
 const r=lab.simulate(c,false,null,({type,live})=>{
   if(type==='ult'&&live.some(o=>o.id==='p1'))return 'wait'
   if(type==='preUlt'&&live.some(o=>o.id==='p1'))return 'p1'
 })
 const hh=r.rows.find(t=>t.id==='1217')
 assert.equal(hh.kind,'终结技')
 close(actor(hh).energy,302)
 close(actor(hh).next,10000/105)
 assert.equal(st(hh).mana,0)
 assert.equal(hh.after.shared.sp,4)
 const s=r.rows.find(t=>t.kind==='战技'&&t.id==='1014')
 close(s.av,hh.av)
 close(actor(s).energy,380)
 assert.equal(r.rows.filter(t=>t.id==='1014'&&t.kind==='强化普攻').length,0)
}
{
 // 在真实手动指令中，发动魔力放出不等于强制战技，依然能选普攻、左右目标和憋大。
 for(const move of ['basic','skill']){
   const c=lab.axisConfig({stage:'三目标训练',team:[{id:'1014',tech:true,energy:306}],
     meanCrit:true,seed:'saber',shared:{joy:0},globalSkills:globals,limit:5})
   const r=lab.simulate(c,false,null,({type})=>({move,enemy:'e2',ult:'wait'})[type])
   assert.deepEqual(r.rows.map(t=>t.kind),move==='basic'?['普攻']:['战技','指令'])
   const [s]=r.rows
   assert.equal(s.kind,move==='basic'?'普攻':'战技')
   assert.ok(s.hits.some(h=>h.targetId==='e2')&&!s.hits.some(h=>h.targetId==='e0'))
   assert.equal(st(s).resonance,move==='basic'?3:0)
   const file=lab.exportAxis(c,r)
   const replay=lab.replayAxis(JSON.parse(JSON.stringify(file)))
   close(replay.result.total,r.total)
 }
}
{
 // 吉尔伽美什只读 360 实付，不按溢出后的能量计。连携后的整次终结技增幅并在结束时移除。
 const c=config({rank:1,team:[1509,1217],count:3,limit:500})
 const r=lab.simulate(c),list=r.rows
 const link=list.find(t=>t.label.includes('本王允许你进攻'))
 assert.ok(link)
 assert.ok(link.hits.some(h=>h.owner==='p0'&&h.element==='风'&&h.n===6))
 close(link.hits.filter(h=>h.owner==='p1'&&h.element==='雷'&&h.targetId==='e0').reduce((s,h)=>s+h.n,0),4)
 assert.ok(link.gains.some(g=>g.unit==='p0'&&g.fixed&&g.base===120))
 const z=list.slice(list.indexOf(link)+1).find(t=>t.id==='1014'&&t.kind==='终结技')
 assert.ok(z.hits.length===13&&z.hits.every(h=>h.mult===2))
 assert.ok(z.before.units[0].energy>360)
 assert.ok(z.gains.some(g=>g.unit==='p1'&&g.fixed&&g.base===108))
 assert.equal(actor(z,1).state.permit,0)
}
console.log('通过 · Saber 0–6 魂、魔力放出、溢出回能、手动目标与改轴、吉尔伽美什连携')
