import assert from 'node:assert/strict'
import {create} from './simulator.mjs'

// TurnBasedGameData 252855699b4c177e7b249cfd92e57781ec455a67
// Avatar_Hyacine_00_Ability, Servant_HyacineServant_00_Ability, AvatarServantConfig 11409.
const lab=create()
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b)
const actor=(id,opts={})=>({id:String(id),tech:false,...opts})
const make=(team,opts={})=>({stage:'三目标训练',team,limit:1,seed:'ica',meanCrit:true,
 globalSkills:{1407:false,1506:false,1511:false},...opts})
const song='乌云乌云快走开！'
for(const rank of [0,1,3,5,6]){
 const cfg=make([actor(1409,{energy:140,rank})])
 const r=lab.replayAxis(cfg).result
 const t=r.rows.find(t=>t.label===song),v=t.before.units[0]
 const flat=rank>=3?667.5:600
 near(v.memo.maxHp,(v.stats.hp-flat)*.5+flat)
 near(v.memo.hp,v.memo.maxHp)
 assert.equal(v.memo.stats.spd,0)
 assert.equal(v.memo.next,null)
 const hits=t.hits.filter(h=>h.name===song)
 assert.equal(hits.length,3)
 assert.equal(new Set(hits.map(h=>h.targetId)).size,3)
 for(const h of hits){
   assert.equal(h.src,'小伊卡')
   near(h.base,v.state.heals*(rank>=3?.22:.20))
 }
 const e1=rank>=1?v.stats.hp*.08*(1+v.stats.healing/100):0
 near(t.after.units[0].state.heals,v.state.heals*(rank===6?.88:.50)+e1)
}
{
 // Opening heal reads the same pre-buff max HP regardless of slot. Expiration
 // must not leave current HP above the new maximum.
 for(const i of [0,1]){
   const team=[actor(1409,{tech:true,energy:0}),actor(1001)]
   if(i)team.reverse()
   const cfg=lab.axisConfig(make(team,{limit:110,stage:'单目标训练'}))
   cfg.team[i].gear={cone:'0',outer:'0',inner:'0',pairs:[]}
   const r=lab.simulate(cfg)
   const start=r.initial.units[i].stats
   const t=r.rows.find(t=>t.label==='天气正好，万物可爱！')
   near(t.after.units[i].state.heals,2*(start.hp*.30+600)*(1+start.healing/100))
   assert.ok(t.after.units[i].stats.hp>start.hp)
   const end=r.rows.at(-1).after.units[i]
   assert.ok(!end.buffs.some(f=>f.name==='天气正好'))
   assert.ok(end.hp<=end.stats.hp+1e-6)
 }
}
{
 // Toggle the aura on partly injured targets. A direct owner-only buff
 // must not leak into Ica's panel or receive the flat grant twice.
 const test=create([`defineSystem({on(b,event,x){
   if(event!=='summon'||x.unit.id!=='1409')return
   const u=x.unit, m=x.memo
   b.enqueue(u,'固有','核对生命',()=>{
     u.hp=b.stat(u).hp*.61;m.hp=b.stat(m).hp*.38
     u.role.weather(b,u,3)
     u.role.weather(b,u,0)
     b.buff(u,'仅本体',2,{cd:75},u)
   },1)
 }})`])
 const r=test.replayAxis(make([actor(1409,{energy:140})])).result
 const t=r.rows.find(t=>t.label==='核对生命'),v=t.after.units[0]
 near(v.hp/v.stats.hp,.61)
 near(v.memo.hp/v.memo.maxHp,.38)
 near(v.memo.maxHp,r.initial.units[0].stats.hp*.5)
 near(v.memo.stats.cd,t.before.units[0].memo.stats.cd)
 near(v.stats.cd-t.before.units[0].stats.cd,75)
}
{
 // The poem boosts only Hyacine's tally. Ica's talent still counts raw
 // healing and uses Hyacine's HP plus Ica's outgoing healing ratio.
 const test=create([`defineSystem({on(b,event,x){
   if(event!=='summon'||x.unit.id!=='1409')return
   const u=x.unit
   b.enqueue(u,'固有','受伤',()=>{
     b.buff(u.ika,'忆灵治疗',2,{healing:30},u)
     b.drain(u,100,u)
   },1)
 }})`])
 const cfg=make([actor(1415,{state:{memory:24}}),actor(1409,{energy:0})])
 const setup=test.axisConfig(cfg)
 setup.team[1].gear={cone:'0',outer:'0',inner:'0',pairs:[]}
 const r=test.simulate(setup)
 const t=r.rows.find(t=>t.label==='牵起晴空的手')
 const v=t.before.units[1],after=t.after.units[1]
 assert.ok(v.state.sky>0)
 const heal=(v.stats.hp*.02+20)*(1+v.memo.stats.healing/100)
 near(after.state.heals-v.state.heals,4*heal)
 assert.equal(after.state.stacks,3)
 assert.equal(after.state.sky,v.state.sky)
 const ult=r.rows.find(t=>t.id==='1409'&&t.kind==='终结技')
 const p=ult.before.units[1]
 near(ult.after.units[1].state.heals-p.state.heals,(p.stats.hp*.32+640)*(1+p.stats.healing/100)*1.72)
}
{
 // A teammate's independent sprite attack heals the attacker, not the owner.
 const test=create([`defineSystem({on(b,event,x){
   if((event==='memoHeal'||event==='healed')&&x.from.id==='1409')b.note('受治者 '+(x.memo||x.unit).name)
 }})`])
 for(const rank of [0,1]){
   const cfg=make([actor(1409,{rank,energy:140}),actor(1402,{tech:true})],{stage:'单目标训练',limit:30})
   const r=test.replayAxis(cfg).result
   const t=r.rows.find(t=>t.label==='刺纹之陷')
   assert.deepEqual(t.trace.map(x=>x.text).filter(s=>s?.startsWith('受治者 ')),rank?['受治者 衣匠']:[])
 }
}
console.log('风堇 · 秘技顺序、生命比例、忆灵独立面板、治疗来源、天空之诗与分段通过')
