import assert from 'node:assert/strict'
import {create} from './simulator.mjs'
import {readFileSync} from 'node:fs'
import {srFiles,srNative} from './sre/files.mjs'
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b)
const team=(...ids)=>ids.map(id=>({id:String(id),tech:false}))
const scene={stage:'单目标训练',seed:'linked-effects',meanCrit:true,limit:1,globalSkills:{1407:false,1506:false,1511:false}}
// An author can manage an effect with two possible sources. Reapplying
// from A refreshes its callback. Replacing it by B detaches A completely.
const own=create([],{'links.sre':`use Battle
library Links {
  battle {
    system "test/links" {
      events: ["boot"],
      on: fn(b, event, x) {
        let [a, v, c] = b.party
        let s = v.state
        s.cleanups = 0
        let old = {source: a, unit: v}
        bindEffect(old, "attack", fn(why) { fail("旧回调不可触发") })
        bindEffect(old, "attack", fn(why) { s.first = why s.cleanups += 1 })
        bindEffect({source: c, unit: v}, "attack", fn(why) { s.second = why s.cleanups += 1 })
        bindEffect({source: c, unit: v}, "once", fn(why) { s.third = why s.cleanups += 1 })
        unbindEffect(v, "once")
        unbindEffect(v, "once")
        b.defeat(a)
        s.afterOldSource = s.cleanups
        b.defeat(c)
      }
    }
  }
}`})
const standalone=own.replayAxis({...scene,team:team(1002,1001,1102)}).result
const state=standalone.initial.units[1].state
assert.equal(state.first,'replace')
assert.equal(state.second,'sourceDeath')
assert.equal(state.third,'remove')
assert.equal(state.afterOldSource,2)
assert.equal(state.cleanups,3)
// Check the complete assembly. No direct creation of the effects under test.
const lab=create([`defineSystem({on(b,event,x){
 if(event!=='memoAction'||x.unit.id!=='1415'||x.unit.probed)return
 const a=x.unit,v=x.target
 a.probed=true
 if(v.id==='8008'){
   const before=b.stat(v)
   b.buff(a,'单体增益',2,{cr:10,hp:1000},a)
   v.state.deltaCR=b.stat(v).cr-before.cr
   v.state.deltaAtk=b.stat(v).atk-before.atk
 }else if(v.id==='1414'){
   const before=b.stat(v.partner).dmg
   v.state.earthHits=0
   v.state.delta=b.stat(v.partner).dmg-before
 }else if(v.id==='1407'){
   v.state.bud=34000+340*12.5
   v.role.call(b,v,1)
 }else if(v.id==='1512'){
   const before=b.stat(v.memosprite.unit).dmg
   v.buffs=v.buffs.filter(f=>f.name!=='此诗，献予一切生命')
   v.state.delta=before-b.stat(v.memosprite.unit).dmg
 }else{
   // The receiver can keep actions that already fired but no live aura.
   v.state.hadLink=v.effectLinks?.has('poem')
   b.defeat(a)
   const flags={1402:v.state.poem,1403:v.portalVerse,1405:v.state.reason,
     1406:b.targets().some(e=>e.buffs.some(f=>f.name.includes('诡计'))),
     1408:v.state.everburn,1409:v.state.sky,1410:v.state.current,
     1412:v.lawVerse,1413:v.state.years,1101:v.buffs.some(f=>f.name==='此诗，献予一切生命')}
   v.state.retained=!!flags[v.id]||v.effectLinks.has('poem')
 }
}})`])
const decide=({type,live})=>type==='memoSkill'&&live.some(o=>o.id==='poem')?'poem':
  type==='ult'&&live.some(o=>o.id==='p0')?'p0':undefined
for(const id of [8008,1414,1407,1512,1402,1403,1405,1406,1408,1409,1410,1412,1413,1101]){
 const group=team(1415,id)
 group[0].state={memory:24}
 if(id===1414)group[1].tech=true
 if(id===1512)group[1].state={members:1}
 const r=lab.simulate(lab.axisConfig({...scene,team:group}),false,null,decide)
 const s=r.rows.find(row=>row.label.startsWith('此诗')).after.units[1].state
 if(id===8008){near(s.deltaCR,7.2);near(s.deltaAtk,160)}
 else if(id===1414)near(s.delta,0)
 else if(id===1407)near(s.overflow,.0864)
 else if(id===1512)near(s.delta,40)
 else{
   assert.equal(s.hadLink,true,String(id))
   assert.equal(s.retained,false,String(id))
 }
}
{
 const group=team(1415,1409,1414)
 group[0]={...group[0],rank:2,state:{memory:24}}
 const r=lab.simulate(lab.axisConfig({...scene,team:group}),false,null,
    ({type,live})=>type==='memoSkill'?'attack':decide({type,live}))
 const hits=r.rows.filter(row=>row.label==='花与箭的舞曲')
 near(hits[0].hits.find(h=>h.name==='来世的乐土').n,.30)
 near(hits[1].hits.find(h=>h.name==='来世的乐土').n,.42)
}
// The poem threshold can change independently of the recipient's ult cost.
{
 const code=readFileSync(new URL('sre/roster/1415.sre',import.meta.url),'utf8')
 const change=code.replace(/skillColumn "m21" 4 \{[^}]+\}/,'skillColumn "m21" 4 {13,13,13,13,13,13,13,13,13,13}')
 assert.notEqual(code,change)
 const first=lab=>{
   const group=team(1415,1408)
   group[0].state={memory:24}
   const r=lab.simulate(lab.axisConfig({...scene,team:group}),false,null,decide)
   return r.rows.find(row=>row.id==='1408'&&row.kind==='终结技').after.units[1]
 }
 const a=first(create()),c=first(create([],{'1415.sre':change}))
 assert.equal(a.state.overfire,c.state.overfire)
 near(a.stats.cd-c.stats.cd,12)
}
console.log('通过 · 同源刷新、换源、死亡清理、诗篇传值、转化来源与结算顺序')

// A receiver may only assign a flag, or may acknowledge and immediately act.
// Its location is meaningful in both cases. Test the same worker used by the UI.
{
 const bridge='const self={}, postMessage=msg=>{self.reply=msg}\n'+readFileSync(new URL('./worker.js',import.meta.url),'utf8')+'\n;roles.testWorker=self'
 const plain=create(),worker=create([bridge]).roles.testWorker,srLib=srFiles('lib')
 const trace=(ids,rank=0)=>{
   const group=team(1415,...ids)
   group[0].rank=rank
   group[0].state={memory:24}
   const cfg=plain.axisConfig({...scene,team:group})
   const result=plain.simulate(cfg,false,null,decide)
   const axis=plain.exportAxis(cfg,result)
   worker.onmessage({data:{type:'axis',cfg,axis,srLib,srNative,traceSource:true}})
   assert.equal(worker.reply.error,undefined)
   const traced=worker.reply.result
   const sites=traced.rows.find(row=>row.label.startsWith('此诗')).srSources
   assert.ok(!/srSources|srTruncated/.test(JSON.stringify(plain.exportAxis(cfg,traced))))
   for(const row of traced.rows){delete row.srSources;delete row.srTruncated}
   assert.deepEqual(traced,result)
   return sites.filter(t=>t.op==='send'||t.op==='receive')
 }
 const targets=[1402,1403,1404,1407,1405,1409,1406,1408,1410,1412,1413,1414]
 for(const [i,id] of targets.entries()){
   const sites=trace([id]),code='m'+(14+i)
   assert.ok(sites.some(t=>t.op==='send'&&t.id==='1415'&&t.label.startsWith(code+' → ')),code+' sender')
   assert.ok(sites.some(t=>t.op==='receive'&&t.id===String(id)&&t.label===code+' ← 昔涟'),code+' recipient')
   for(const t of sites){
     assert.equal(t.file,t.id+'.sre')
     assert.match(srNative[t.file].split('\n')[t.line-1],t.op==='send'?/deliverEffect\(/:/\.handled\s*=\s*true/)
   }
 }
 const both=trace([1409,1414,1407],2).filter(t=>t.op==='send')
 const refresh=both.find(t=>t.label.startsWith('m19 '))
 assert.ok(refresh&&both.some(t=>t.line===refresh.line&&t.label.startsWith('m25 ')))
 assert.deepEqual(trace([1101]),[])
 console.log('通过 · 十二组诗篇的发送与接收源码定位、同一行多目标、无调试信息的行动轴')
}
