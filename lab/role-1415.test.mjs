import assert from 'node:assert/strict'
import {create} from './simulator.mjs'
import {srNative} from './sre/files.mjs'

// Exercise the actual manual menu and the receiver scripts with normal builds.
// A name in the skill book alone cannot satisfy these assertions.
const lab=create()
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`)
const actor=(id,opts={})=>({id:String(id),tech:false,...opts})
const track=(spec={},other=[],limit=1)=>({
 stage:'单目标训练',seed:'cyrene-verses',meanCrit:true,limit,
 globalSkills:{1407:false,1506:false,1511:false},
 team:[actor(1415,{state:{memory:24},...spec}),...other]
})
const poet=(t)=>t.after.units[0].state
const options=({type,live})=>{
 if(type==='memoSkill'&&live.some(o=>o.id==='poem'))return 'poem'
 if(type==='ult'&&live.some(o=>o.id==='p0'))return 'p0'
}
const pose=(v,lab,extra={})=>{
 const c=lab.axisConfig(track({},[actor(v,extra)],1))
 const r=lab.simulate(c,false,null,options)
 const p=r.rows.find(t=>t.label.startsWith('此诗'))
 assert.ok(p&&!JSON.stringify(p.trace).includes('未响应'),String(v))
 const n=p.after.units[1]
 assert.equal(poet(p).poems,2)
 return {p,n,origin:p.before.units[1],rows:r.rows}
}
const has=(v,name)=>v.effects.some(f=>f.name.includes(name))
const dance='献予「真我」之诗'
const songs=r=>r.rows.filter(t=>t.label===dance)
const bolts=t=>t.hits.filter(h=>h.name===dance)
const summoning='诗的「◦」誓约的「∞」'
const first=lab.replayAxis(track()).result
assert.deepEqual(first.rows.filter(t=>t.kind==='终结技').map(t=>[t.label,poet(t).memory,poet(t).story]),[
 [summoning,12,2],['一如初见的重逢',0,0]
])
assert.equal(songs(first).length,1)
assert.equal(bolts(songs(first)[0]).length,0)
assert.equal(first.rows[0].after.units[0].memo.name,'德谬歌')
assert.equal(first.rows[0].after.units[0].memo.targetable,false)
assert.equal(first.rows[0].after.units[0].memo.hp,first.rows[0].after.units[0].hp)
assert.equal(lab.replayAxis(track({state:{memory:23}})).result.rows.filter(t=>t.kind==='终结技').length,0)
for(const rank of [1,2,3,4,5,6]){
 const r=lab.replayAxis(track({rank})).result
 const t=songs(r)[0]
 assert.equal(bolts(t).length,12)
 assert.equal(poet(t).memory,rank>=2?9:6)
 assert.equal(r.initial.units[0].state.memory,rank>=2?27:24)
 assert.equal(r.rows.filter(v=>v.label===summoning).length,1)
 const n=rank>=3?.66:.60
 near(bolts(t)[0].n,n+(rank>=4?.12:0))
 assert.equal(t.after.foes[0].effects.some(f=>f.name==='涟漪片片'&&f.mods.defDown===20&&f.undispellable),rank===6)
 const next=r.rows.find(x=>x.kind==='强化普攻')
 if(rank===6){
   assert.equal(next.av,0)
   assert.equal(next.after.shared.sp,next.before.shared.sp)
   assert.deepEqual(next.hits.filter(h=>h.name==='向着爱与明天♪').map(h=>+h.n.toFixed(4)),[.33,.099,.231])
 }
}
for(const [ids,count] of [[[],0],[[1402],2],[[1402,8008],3],[[1402,8008,1406],6],[[1101,1217],0]]){
 const team=ids.map(id=>actor(id))
 for(const disabled of [false,true]){
   const r=lab.replayAxis(track({state:{memory:0},disabledTraces:disabled?['岁月的旅人']:[]},team)).result
   assert.equal(r.initial.units[0].state.memory,disabled?0:count)
 }
}

// m13–m25. Check recipient state, numerical attributes and action order.
{
 const {p,n,origin}=pose(8008,lab)
 near(n.stats.atk-origin.stats.atk,p.after.units[0].stats.hp*.16)
 near(n.stats.cr-origin.stats.cr,p.after.units[0].stats.cr*.72)
 const cfg=lab.axisConfig(track({},[actor(8008)],128)),result=lab.simulate(cfg,false,null,options)
 const i=result.rows.findIndex(t=>t.label==='明天，一同写下！')
 assert.ok(i>0)
 assert.equal(result.rows[i+1].label,'献予「创世」之诗')
 assert.equal(poet(result.rows[i+1]).songs,poet(result.rows[i]).songs)
 assert.ok(poet(result.rows[i+1]).voices>=2)
 const wire=JSON.parse(JSON.stringify(lab.exportAxis(cfg,result)))
 assert.deepEqual(lab.exportAxis(cfg,lab.replayAxis(wire).result),wire)
}
{
 const {n,rows}=pose(1402,lab)
 assert.equal(n.state.tailor,false)
 assert.equal(n.state.layers,0)
 const present=pose(1402,lab,{tech:true}).n
 assert.equal(present.state.tailor,true)
 assert.equal(present.state.layers,6)
 assert.equal(n.state.romantic,true)
 assert.ok(has(n,'浪漫'))
 assert.ok(rows.some(t=>t.gains.some(g=>g.source==='献予「浪漫」之诗'&&g.base===70&&!g.fixed)))
}
{
 const {n,origin}=pose(1403,lab)
 near(n.stats.ignore-origin.stats.ignore,12)
}
assert.equal(pose(1404,lab).n.next,0)
assert.equal(pose(1407,lab).n.state.lifePoem,true)
{
 const {p,n}=pose(1405,lab)
 assert.equal(n.next,0)
 assert.equal(p.after.shared.sp,p.before.shared.sp+1)
 assert.equal(n.state.reason,true)
}
{
 const {p,n}=pose(1409,lab)
 assert.equal(n.state.sky,2)
 assert.ok(p.gains.some(g=>g.unit==='p1'&&g.fixed&&g.base===24))
}
assert.ok(has(pose(1406,lab).n,'诡计'))
{
 const {n,origin}=pose(1408,lab)
 assert.equal(n.state.everburn,true)
 assert.equal(origin.state.coreflame,12)
 assert.equal(n.state.coreflame,15)
 const e6=pose(1408,lab,{rank:6})
 assert.equal(e6.n.state.coreflame-e6.origin.state.coreflame,7)
}
{
 const {n,origin}=pose(1410,lab)
 assert.equal(n.state.current,1)
 near(n.stats.dmg-origin.stats.dmg,120)
 const cfg=lab.axisConfig(track({},[actor(1410)],128))
 const gains=lab.simulate(cfg,false,null,options).rows.flatMap(t=>t.gains.filter(g=>g.source==='暖流'))
 assert.deepEqual(gains.map(g=>[g.unit,g.base,g.fixed]),[['p1',60,false]])
}
{
 const {p}=pose(1412,lab,{tech:true})
 const holder=p.after.units[0]
 assert.ok(has(holder,'律法'))
 near(holder.stats.cd-p.before.units[0].stats.cd,30)
}
assert.equal(pose(1413,lab).n.state.years,true)
{
 const {n}=pose(1414,lab,{tech:true})
 assert.ok(n.state.freeDragon)
 assert.equal(n.state.earthHits,3)
}
{
 const {n}=pose(1101,lab)
 assert.ok(n.buffs.some(f=>f.name==='此诗，献予一切生命'))
}
{
 const r=lab.replayAxis(track({rank:2},[actor(1409),actor(1414,{tech:true}),actor(1407)])).result
 const t=r.rows.find(t=>t.label.startsWith('此诗'))
 assert.equal(poet(t).poems,4)
 assert.equal(t.after.units[1].state.sky,2)
 assert.equal(t.after.units[2].state.earthHits,3)
 assert.ok(!t.after.units[2].state.freeDragon)
 assert.ok(t.after.units[3].state.lifePoem)
 near(songs(r)[0].hits.find(h=>h.name==='来世的乐土').n,.48)
 assert.ok(r.rows.every(t=>poet(t).poems<=4))
}

{
 // Spend and restore Future at the individual contributor boundary.
 const test=create([`defineSystem({ready(b){
 const a=b.party.find(v=>v.id==='1415'), v=b.party.find(v=>v!==a)
 b.enqueue(a,'校验','未来',()=>{
 const gain=k=>{a.role.on(b,a,k,{unit:v,memo:v?.memosprite?.unit});return a.state.memory}
 const vals=['moveStart','ultimate','summon','memoAction','memoAction'].map(gain)
 a.role.on(b,a,'moveEnd',{unit:a})
 vals.push(...['memoAction','memoAction','moveStart','ultimate','dismiss','memoAction'].map(gain))
 b.note(vals.join('/'))
 })
}})`])
 for(const off of [true,false]){
  const c=track({state:{memory:0},disabledTraces:off?['记忆的净子']:[]},[actor(8008,{energy:0})])
  const t=test.replayAxis(c).result.rows[0]
  assert.equal(t.trace.at(-1).text,off?'3/3/3/3/3/4/4/5/5/5/5':'3/3/3/4/5/6/7/8/8/8/8')
  assert.equal(poet(t).voices,2)
 }
}
{
 const test=create([`defineSystem({on(b,event,x){
   if(event==='ultimateEnd'&&x.unit.id==='1415'&&x.unit.state.dances<26)x.unit.state.memory=27
 }})`])
 const t=songs(test.replayAxis(track({rank:6})).result)
 assert.deepEqual(t.map(v=>poet(v).dances),[3,7,11,15,19,23,27])
 for(let i=0;i<t.length;i++){
   near(bolts(t[i])[0].n,.66+Math.min(24,poet(t[i]).dances-1)*.06)
   assert.equal(t[i].trace.some(x=>x.text?.includes('行动提前24%')),i>=1)
   assert.equal(t[i].after.foes[0].effects.filter(f=>f.name==='涟漪片片').length,1)
 }
}
{
 // Change one coefficient in the writer's file. It must reach the queued
 // attack and its replay without JS edits.
 const modified=srNative['1415.sre'].replace(/(skillColumn "m26" 0 \{[^}]*?)0\.54, 0\.6,/, '$10.54, 0.75,')
 const test=create([],{'Rewritten.sre':modified})
 const one=test.replayAxis(track({rank:1}))
 const two=test.replayAxis(JSON.parse(JSON.stringify(test.exportAxis(one.cfg,one.result))))
 near(bolts(songs(one.result)[0])[0].n,.75)
 assert.deepEqual(one.result.rows,two.result.rows)
}
console.log('昔涟 · 14 首诗、手动赋诗、独立来源、追忆、故事循环、0 至 6 魂及源码重放通过')
