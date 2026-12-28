import assert from 'node:assert/strict'
import {create} from './simulator.mjs'

// Nanoka 4.7.55 and Servant/Servant_CastoriceServant_00_Ability.json
const lab=create()
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b)
const wing='灼掠幽墟的晦翼',fire='燎尽黯泽的焰息',claw='擘裂冥茫的爪痕'
const make=(spec={},opts={})=>({stage:'单目标训练',team:[{id:'1407',rank:0,tech:false,state:{bud:34000},...spec}],
 limit:1,globalSkills:{1407:false,1506:false,1511:false},seed:'pollux',meanCrit:true,...opts})
const first=spec=>lab.replayAxis(make(spec)).result
const shots=t=>t.hits.filter(h=>h.name===fire)
const finish=t=>t.hits.filter(h=>h.name===wing)
const only=t=>t.after.units[0]
{
 // BySummonerMaxHP uses Castorice's current HP cap, but single-target
 // CRIT DMG buffs stay on their respective owner. Pollux locks HPDelta.
 const test=create([`defineSystem({on(b,event,x){
   if(event!=='summon'||x.unit.id!=='1407')return
   b.buff(x.unit,'仅遐蝶',2,{hp:350,cd:70},x.unit)
   b.buff(x.memo,'仅死龙',2,{hp:500,cd:30},x.unit)
 }})`])
 const r=test.replayAxis(make({}, {stage:'三目标训练'})).result
 const t=r.rows.find(t=>t.label===fire),v=t.before.units[0]
 near(v.memo.maxHp,34000)
 near(v.stats.hp-r.initial.units[0].stats.hp,350)
 const ref=only(lab.replayAxis(make({}, {stage:'三目标训练'})).result.rows[0])
 near(v.memo.stats.cd-ref.memo.stats.cd,30)
 near(v.stats.cd-ref.stats.cd,70)
 assert.equal(shots(t).length,120)
 assert.equal(finish(t).length,6)
 for(const h of [...shots(t),...finish(t)]){
   near(h.base,v.stats.hp)
   near(h.cd,v.memo.stats.cd)
 }
}
{
 const r=first({state:{bud:0}})
 near(r.initial.units[0].state.bud,10200)
 assert.equal(r.rows.length,0)
 const t=first({tech:true,state:{bud:0}}).rows[0]
 near(only(t).hp,t.before.units[0].hp*.6)
 near(only(t).memo.hp,17000+t.before.units[0].hp*.4)
}
for(let rank=0;rank<=6;rank++){
 const r=first({rank}),t=r.rows.find(t=>t.label===fire)
 const summoned=only(r.rows[0]),end=only(t)
 assert.equal(summoned.state.bud,0)
 assert.equal(summoned.memo.hp,34000)
 assert.equal(summoned.memo.targetable,false)
 assert.equal(summoned.state.ember,rank>=2?2:0)
 assert.equal(summoned.state.dragonTurns,3)
 assert.equal(shots(t).length,rank>=2?60:40)
 assert.equal(finish(t).length,rank>=6?9:6)
 assert.equal(end.state.dragon,0)
 assert.ok(!end.memo)
 assert.equal(end.state.bud,rank>=2?10200:0)
 assert.equal(end.state.newbudGift,false)
 for(const [i,h] of shots(t).entries()){
   near(h.n,[.24,.28,.34][Math.min(2,Math.floor(i/10))]*(rank>=5?1.1:1)/10)
   assert.equal(h.src,'死龙')
   near(h.base,t.before.units[0].stats.hp)
 }
 for(const h of finish(t))near(h.n,rank>=5?.44:.4)
 const off=first({rank,disabledTraces:['倒置的火炬','西风的驻足']})
 near(r.initial.units[0].stats.spd-off.initial.units[0].stats.spd,38)
 const other=off.rows.find(t=>t.label===fire)
 for(let i=0;i<t.hits.length;i++)near(t.hits[i].bonus-other.hits[i].bonus,.3*(1+Math.min(Math.floor(i/10),shots(t).length/10-1)))
}
{
 const cfg=lab.axisConfig(make({}, {limit:125}))
 const r=lab.simulate(cfg,false,null,({type})=>type==='memoSkill'?'claw':undefined)
 const turns=r.rows.filter(t=>t.kind==='忆灵技')
 assert.deepEqual(turns.map(t=>t.label),[claw,claw,fire])
 assert.deepEqual(turns.map(t=>only(t).state.dragonTurns),[2,1,0])
 for(const [i,t]of turns.entries())near(t.av,i*10000/165)
 assert.equal(finish(turns[2]).length,6)
 const wire=JSON.parse(JSON.stringify(lab.exportAxis(cfg,r)))
 assert.deepEqual(lab.exportAxis(cfg,lab.replayAxis(wire).result),wire)
}
{
 // Switching to a claw after one breath leaves the next breath on tier 2.
 const cfg=lab.axisConfig(make({}, {limit:65}))
 let calls=0
 const r=lab.simulate(cfg,false,null,({type})=>type==='memoSkill'&&++calls===2?'claw':undefined)
 const [one,two]=r.rows.filter(t=>t.kind==='忆灵技')
 near(shots(one)[0].n,.024)
 assert.equal(one.hits.at(-1).name,claw)
 near(only(one).state.dragon,25500)
 near(shots(two)[0].n,.028)
 near(only(two).state.dragon,0)
}
{
 // Grant the poem via the actual menu. Each of the three healing actions
 // overheals each target twice. Only 12% per recipient converts per action.
 const test=create([`defineSystem({on(b,event,x){
    if(event==='verse'&&x.code==='m17')for(let i=0;i<3;i++){
      b.enqueue(x.unit,'固有','治疗',()=>{for(const t of b.party){b.heal(t,2500,x.unit);b.heal(t,5000,x.unit)}},4)
    }
 }})`])
 for(const [stage,amp]of [['单目标训练',.72],['三目标训练',.24]])for(const off of [true,false]){
   const team=[{id:'1415',tech:false,state:{memory:24}}, {id:'1407',rank:0,tech:false,disabledTraces:off?['收容的暗潮']:[]}, {id:'1001',tech:false}]
   const cfg=test.axisConfig(make({},{team,stage}))
   const r=test.simulate(cfg,false,null,({type,live})=>type==='memoSkill'&&live.some(v=>v.id==='poem')?'poem':
       type==='ult'&&live.some(v=>v.id==='p0')?'p0':undefined)
   const buds=r.rows.filter(t=>t.label==='治疗').map(t=>t.after.units[1].state.bud)
   assert.deepEqual(buds,off?[34000,34000,34000]:[46240,58480,68000])
   const summoned=r.rows.find(t=>t.kind==='终结技'&&t.id==='1407').after.units[1].state
   near(summoned.overflow,off?0:amp)
   near(summoned.bud,0)
   const atk=r.rows.find(t=>t.label===fire)
   assert.equal(finish(atk).length,6)
   for(const h of finish(atk))near(h.n,.40+(off?0:amp))
   near(atk.after.units[1].state.bud,0)
 }
}
{
 const guard=create([`defineSystem({on(b,event,x){
   if(event!=='summon'||x.unit.id!=='1407')return
   const u=x.unit
   b.enqueue(u,'固有','触及后援',()=>{
     b.drain(u,u.hp-1,u)
     b.drain(u,100,u)
   },1)
   b.enqueue(u,'固有','再受击',()=>b.enemyAttack(b.foes[0],{targets:[u],fixedDamage:50,energy:0}),2)
   b.enqueue(u,'固有','后援耗尽',()=>b.drain(u,6800,u),3)
 }})`])
 const r=guard.replayAxis(make()).result
 const one=r.rows.find(t=>t.label==='触及后援')
 assert.equal(only(one).state.dragon,33500)
 assert.equal(only(one).hp,1)
 const two=r.rows.find(t=>t.label==='再受击')
 assert.equal(only(two).state.dragon,33250)
 assert.equal(only(two).hp,1)
 const end=r.rows.find(t=>t.label===wing)
 assert.equal(finish(end).length,6)
 assert.ok(only(end).hp>1)
 assert.equal(only(end).state.bud,0)
 assert.equal(only(end).state.dragon,0)
}
console.log('遐蝶 · 焰息分段、留场、替伤、行动内治疗上限、溢出倍率、0 至 6 魂与手动轴通过')
