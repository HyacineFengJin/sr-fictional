// 忘归人是内置角色（无 Sources/role-1225.json）。用真实的 enemyEnter
// 事件分别检查召唤、已消耗的虚韧和未带忘归人的情况。
import assert from 'node:assert/strict'
import {create} from './simulator.mjs'
const api=create([`defineSystem({ready(b){
 const owner=b.foes[0]
 b.enqueue(b.party[0],'指令','分批增援',()=>{
   const add=side=>b.summonEnemy(owner,stageFoe('增援',95,100000,100,140,['火'],0,0,{}),side)
   const first=add(-1)
   if(first.maxExo)first.exo-=15
   add(1)
 })
}})`])
for(const fog of [false,true]){
 const cfg=api.axisConfig({stage:'三目标训练',team:[{id:fog?'1225':'1321',tech:false}],limit:1})
 cfg.enemies=cfg.enemies.slice(0,1)
 const r=api.simulate(cfg,false)
 const step=r.rows.find(t=>t.label==='分批增援')
 const adds=step.after.foes.filter(e=>e.name==='增援')
 assert.deepEqual(adds.map(e=>e.exo||0),fog?[41,56]:[0,0])
 assert.equal(step.before.foes[0].exo||0,step.after.foes.find(e=>e.name!=='增援').exo||0)
}
console.log('通过 · 忘归人给新援军补充虚韧，不重置在场敌人的虚韧')

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`)
const [delay,charge,bless]=['青丘重光','涂山玄设','玑星太素']
const none={1506:false,1407:false,1511:false}
function prepare(b){
 const [u,v]=b.party, e=b.foes[0]
 const place=(unit,label,fn)=>b.enqueue(unit,'测试',label,fn,1)
 const skill=()=>place(u,'狐祈',()=>u.role.skill.run(b,u))
 const strike=(unit,label,cuts,element,extra={})=>place(unit,label,()=>{
   b.strike(unit,'战技',()=>{
     for(const n of cuts)b.deal(unit,e,1,{label,breakPower:n,element,...extra})
   })
 })
 switch(b.cfg.test){
   case 'double':
     skill()
     strike(v,'跨过两条',[20],'风')
     skill()
     break
   case 'any':
     strike(v,'未匹配',[12],'火')
     strike(v,'初次击破',[21],'风')
     strike(v,'属性不同',[3,4,5],'火')
     strike(v,'空条非弱点',[8],'火')
     break
   case 'blaze':
     skill()
     strike(v,'狐祈三段',[3,4,5],'火')
     strike(v,'更高无视弱点',[20],'火',{rainbow:.8})
     strike(u,'本人非弱点',[10],'火')
     break
   case 'lock':
     e.state.toughLocked=true
     place(u,'锁韧施放终结技',()=>u.role.ultimate.run(b,u))
     break
   case 'retire':
     skill()
     place(u,'离场',()=>b.defeat(u))
     strike(v,'离场后',[30],'风')
     break
   case 'meter':
     place(v,'虚韧优先',()=>{
       b.strike(v,'战技',()=>b.deal(v,e,1,{label:'单段',breakPower:30}))
     })
 }
}
const lab=create(['defineSystem({ready:'+prepare.toString()+'})'],{'Overflow.sre':`library Overflow {
  battle {
    system "test/overflow" {
      toughness: fn(b, phase, x) {
        if b.cfg.test == "meter" and phase == "after" {
          b.world.overflow = (b.world.overflow or 0) + x.remaining
        }
      }
    }
  }
}`})
const actor=(r,i=0)=>r.after.units[i]
const enemy=r=>r.after.foes[0]
const diff=r=>r.before.foes[0].tough-enemy(r).tough
const direct=r=>r.hits.filter(h=>h.type==='直伤')
const broken=r=>r.hits.filter(h=>h.type==='击破')
const superHits=r=>r.hits.filter(h=>h.type==='超击破')
function config({test='',rank=0,be=190,disabledTraces=[],energy=0,tech=false,err=120,limit=1,tough=20,weak=['风'],effectRes=0}={}){
 const c=lab.fresh()
 const build=id=>({id:String(id),rank:0,energy:0,tech:false,gear:{cone:'',outer:'',inner:'',pairs:[]},
   stats:{hp:5000,atk:2000,def:1400,spd:100,cr:12,cd:60,err:100,ehr:0,be:0,dmg:0,pen:0}})
 const u={...build(1225),rank,tech,disabledTraces,energy}
 Object.assign(u.stats,{be,err})
 c.team=[u,build(1002)]
 c.globalSkills=none
 c.seed='fugue-1225'
 c.shared.joy=0
 c.enemies=c.enemies.slice(0,1)
 Object.assign(c.enemies[0],{weak,tough,hp:1e9,speed:100,spd:100,effectRes,atk:0})
 Object.assign(c,{test,limit,sp:3,meanCrit:true})
 return c
}
const run=opts=>lab.simulate(config(opts))

{
 // 单段 20 × 1.5，依次跨过 20 白条和 8 云火昭。按整段结算的超击破只计 10。
 const [first,t,second]=run({test:'double',rank:2}).rows
 const bars=broken(t)
 assert.deepEqual([first,t,second].map(r=>r.after.shared.sp),[3,3,2])
 assert.equal(actor(first).stats.be,220)
 assert.equal(actor(first,1).stats.be,30)
 assert.equal(actor(first,1).state.penReady,true)
 assert.deepEqual(bars.map(h=>[h.name,h.mult,h.stats.be]),[['弱点击破',.9,48],['云火昭击破',1,66]])
 for(const h of t.hits) assert.equal(h.ign,18)
 assert.deepEqual([enemy(t).tough,enemy(t).exo,enemy(t).delay],[0,0,180])
 assert.equal(actor(t,1).buffs.find(f=>f.name===bless).turns,2)
 close(actor(t).energy-actor(first).energy,2*3*1.2)
 assert.equal(superHits(t).length,1)
 close(superHits(t)[0].base,3767.5533*1.66)
 const [meter]=run({test:'meter'}).rows
 assert.equal(meter.after.shared.overflow,2)
 assert.equal(broken(meter).length,2)
 close(superHits(meter)[0].base,3767.5533*1.36)
 const natural=run({test:'double',rank:2,limit:182,effectRes:100}).rows.find(t=>t.actor==='左侧靶机')
 assert.deepEqual([enemy(natural).tough,enemy(natural).exo],[20,8])
}
{
 // 三条额外能力独立关。189.99 + 30 尚未满足 220 门槛。
 const trial=(disabledTraces,be=190)=>run({test:'double',rank:2,disabledTraces,be}).rows
 const [first,t,second]=trial([charge])
 assert.deepEqual([actor(first).stats.be,first.after.shared.sp,second.after.shared.sp],[190,2,1])
 assert.deepEqual(broken(t).map(h=>h.stats.be),[36,42])
 assert.deepEqual(broken(trial([],189.99)[1]).map(h=>h.stats.be),[36,42])
 assert.deepEqual(broken(trial([bless])[1]).map(h=>h.stats.be),[30,30])
 assert.equal(enemy(trial([delay])[1]).delay,150)
 const exact=run({test:'double'}).rows[1]
 assert.deepEqual([enemy(exact).tough,enemy(exact).exo,actor(exact).energy],[0,8,36])
 assert.equal(superHits(exact).length,0)
}
{
 // 完整白条要求属性匹配。破后可全额削虚韧，三段削韧合计一次超击破。
 const [miss,wind,fire,empty]=run({test:'any'}).rows
 assert.deepEqual([diff(miss),enemy(miss).exo,superHits(miss).length],[0,8,0])
 assert.equal(enemy(wind).exo,7)
 close(superHits(wind)[0].base,3767.5533*.1*1.18)
 assert.deepEqual(broken(fire).map(h=>[h.name,h.element,h.n]),[['云火昭击破','火',2]])
 assert.equal(fire.hits.at(-1).type,'超击破')
 assert.equal(superHits(fire).length,1)
 close(superHits(fire)[0].base,3767.5533*1.2*1.36)
 close(superHits(empty)[0].base,3767.5533*.8*1.36)
 assert.equal(broken(empty).length,0)
}
for(let rank=0;rank<=6;rank++){
 const [first,t,high,self]=run({test:'blaze',rank,tough:100}).rows
 const efficiency=rank>=1?1.5:1
 const debuff=rank>=3?20:18
 assert.equal(actor(first,1).stats.be,rank>=3?33:30)
 assert.equal(actor(first).stats.efficiency||0,rank===6?100:0)
 assert.equal(t.rolls.filter(x=>x.label==='狐祈减防').length,1)
 assert.equal(enemy(t).effects.find(f=>f.name==='狐祈减防').turns,2)
 assert.ok(t.hits.every(h=>h.ign===debuff))
 close(diff(t),6*efficiency)
 close(diff(high),16*efficiency)
 close(diff(self),rank===6?10:0)
 const hit=run({test:'double',rank}).rows[1]
 assert.equal(broken(hit)[0].bonus,rank>=4?1.2:1)
 if(rank>0) close(superHits(hit)[0].n,rank>=5?1.1:1)
}
{
 const immune=run({test:'blaze',tough:100,effectRes:100}).rows[1]
 assert.ok(immune.hits.every(h=>h.ign===0))
 for(const effectRes of [0,100]){
   const [first]=run({tech:true,effectRes}).rows
   close(actor(first).next,60)
   assert.equal(enemy(first).effects.find(f=>f.name==='狐祈减防')?.turns,effectRes?undefined:2)
 }
 const [ult]=run({energy:130,rank:2,tough:10}).rows
 assert.deepEqual(direct(ult).map(h=>h.n),[1.2,.2,.2,.2,.2])
 assert.equal(broken(ult).length,2)
 assert.equal(superHits(ult).length,1)
 assert.equal(ult.hits.at(-1).type,'超击破')
 close(actor(ult).energy,(5+2*3)*1.2)
 close(actor(ult).next,76)
 close(actor(ult,1).next,76)
 const [locked]=run({test:'lock'}).rows
 assert.deepEqual([enemy(locked).tough,enemy(locked).exo,locked.hits.length],[20,8,5])
 const [,retired,last]=run({test:'retire'}).rows
 assert.equal(enemy(retired).exo,0)
 assert.equal(actor(retired,1).stats.be,0)
 assert.equal(superHits(last).length,0)
 assert.equal(enemy(last).delay,125)
}
{
 // 手动指定自己，两个强化普攻后换给丹恒，重放保留两次目标。
 const c=lab.axisConfig({stage:'三目标训练',team:[{id:'1225',rank:1,tech:false,energy:0},{id:'1002',tech:false,energy:0}],limit:270,globalSkills:none,seed:'fugue-1225',shared:{joy:0}})
 let count=0
 const r=lab.simulate(c,false,null,({type})=>type==='ally'?(count++?'p1':'p0'):type==='ult'?'wait':undefined)
 const rows=r.rows.filter(t=>t.id==='1225')
 assert.deepEqual(rows.map(t=>[actor(t).state.blaze,actor(t).state.target]),[[3,'p0'],[2,'p0'],[1,'p0'],[3,'p1']])
 assert.deepEqual(rows[0].choices.find(q=>q.type==='ally').options.map(o=>o.id),['p0','p1'])
 close(actor(rows[0]).stats.be-actor(rows[3]).stats.be,30)
 close(actor(rows[3],1).stats.be-actor(rows[0],1).stats.be,30)
 assert.deepEqual(direct(rows[1]).map(h=>h.n),[1,.5,.5])
 assert.equal(rows[1].rolls.filter(t=>t.label==='狐祈减防').length,3)
 const file=lab.exportAxis(c,r)
 const replay=lab.replayAxis(JSON.parse(JSON.stringify(file)))
 close(replay.result.total,r.total)
 assert.deepEqual(replay.result.rows.filter(t=>t.id==='1225').map(t=>actor(t).state.target),['p0','p0','p0','p1'])
}
console.log('通过 · 忘归人三行迹、白条与虚韧、攻击末超击破、锁韧、星魂、手动重选与重放')
