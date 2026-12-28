import assert from 'node:assert/strict'
import {create} from './simulator.mjs'

// Nanoka 4.7.55 character/1102, enhanced[1]. Keep damage/equipment changes
// out of the fixture. Execute the native attacks and their actual event queue.
function setup(b){
 const [u,v]=b.party,[e,f,g]=b.foes
 const add=(who,label,fn,p=1)=>b.enqueue(who,'测试',label,fn,p)
 const cast=k=>add(u,k,()=>u.role[k].run(b,u))
 const shot=(target,damage=0,p=1)=>add(v,'队友攻击',()=>b.strike(v,'普攻',()=>{
   b.deal(v,target,1,{label:'队友',base:damage,type:'真实'})
 }),p)
 switch(b.cfg.scenario){
  case 'abilities':
   e.hp=e.base.hp*.8+1
   cast('basic');cast('skill');cast('skill');cast('ultimate');break
  case 'threshold': case 'above':
   e.hp=e.base.hp*.5+(b.cfg.scenario==='above'?1:0)
   shot(e);shot(e);break
  case 'reset':
   e.hp=e.base.hp*.5
   shot(e);shot(e,0,21)
   add(u,'下回合',()=>b.emit('turnStart',{unit:u,extra:false}),22)
   shot(e,0,23);break
  case 'fallback':
   e.hp=1;f.hp=9e4;g.hp=8e4
   shot(e,2);break
  case 'execute':
   e.hp=1;shot(e);break
  case 'record':case 'remove':case 'marked':
   cast('ultimate')
   if(b.cfg.scenario==='remove')add(v,'希儿离场',()=>b.defeat(u))
   else add(v,'修改面板',()=>b.buff(u,'测试增伤',3,{dmg:90}))
   shot(b.cfg.scenario==="marked"?b.main():e,b.cfg.scenario==="marked"?1e6:1)
   break
  case 'stacks':
   for(let i=0;i<4;i++)add(u,'消灭目标',()=>b.enemyLoseHP(b.foes[i],1e7,u))
   break
 }
}
const lab=create(['defineSystem({ready:'+setup.toString()+'})'])
const near=(v,w)=>assert.ok(Math.abs(v-w)<1e-6,v+' vs '+w)
const unit=r=>r.after.units[0]
const buff=(r,k)=>unit(r).buffs.find(z=>z.name===k)
const auto=r=>r.label==='归刃 · 自动'
const sum=r=>r.hits.reduce((n,h)=>n+h.n,0)
function run(scenario,rank=0,overrides={}){
 const cfg=lab.fresh()
 const build=id=>({id,rank:0,tech:false,energy:0,hp:100,gear:{cone:'',outer:'',inner:'',pairs:[]},
  stats:{hp:5000,atk:2000,def:1500,spd:100,cr:0,cd:100,err:100,dmg:0,be:0,pen:0}})
 Object.assign(cfg,{scenario,seed:'seele',meanCrit:true,limit:1,sp:4,killEnergy:0,globalSkills:{1407:false,1506:false,1511:false}})
 cfg.team=[{...build('1102'),rank,...overrides},build('1002')]
 cfg.enemies=Array.from({length:scenario==='stacks'?5:['abilities','record','remove'].includes(scenario)?1:3},(_,i)=>({...cfg.enemies[0],name:'敌'+i,hp:1e6,weak:['量子'],tough:500,speed:50,spd:50,atk:0,killEnergy:0}))
 return lab.simulate(cfg).rows
}
for(let rank=0;rank<=6;rank++){
 const [basic,skill,again,ult]=run('abilities',rank)
 near(sum(basic),rank>=5?1.1:1)
 near(sum(skill),rank>=3?3.96:3.6)
 near(sum(ult),rank>=5?7.92:7.2)
 assert.deepEqual(basic.hits.map(h=>h.ign),[0,rank>=1?20:0])
 assert.deepEqual(basic.hits.map(h=>h.cr),[0,rank>=1?15:0])
 near(unit(basic).next,80)
 near(unit(again).stats.spd,100+115*(rank>=2?.5:.25))
 assert.equal(buff(again,'归刃').turns,3)
 assert.equal(buff(ult,'增幅').turns,3)
 near(ult.hits[0].bonus,rank>=3?1.88:1.8)
 near(ult.hits[0].res-run('abilities',rank,{disabledTraces:['割裂']})[3].hits[0].res,-25)
}
{
 const [tech,...rest]=run('tech',3,{tech:true})
 assert.equal(tech.label,'幻身')
 near(tech.hits[0].n,3.96)
 near(tech.hits[0].factor,2)
 assert.equal(rest.length,0)
 assert.equal(run('tech',0,{tech:true,state:{original:1}}).length,0)
}
{
 const a=run('threshold').filter(auto)
 assert.equal(a.length,1)
 assert.equal(a[0].hits.length,4)
 near(sum(a[0]),3.6)
 assert.equal(unit(a[0]).energy,0)
 assert.equal(a[0].after.shared.sp,4)
 assert.equal(run('above').filter(auto).length,0)
 assert.equal(run('reset').filter(auto).length,2)
 assert.equal(run('threshold',6,{state:{original:1}}).filter(auto).length,0)
 assert.equal(run('fallback').find(auto).hits[0].target,'敌2')
 const r=run('execute',4)
 assert.equal(unit(r.find(auto)).energy,15)
 assert.equal(r.filter(t=>t.cause==='再现').length,1)
}
{
 const a=run('stacks',4)
 assert.deepEqual(a.map(r=>unit(r).stats.dmg),[50,100,150,150])
 assert.deepEqual(a.map(r=>unit(r).energy),[15,30,45,60])
 assert.equal(buff(a[3],'夜行').turns,3)
 assert.ok(!buff(run('stacks',0,{disabledTraces:['夜行']})[0],'夜行'))
}
{
 const [ult,,ally]=run('record',6)
 assert.equal(ult.after.foes[0].effects.find(f=>f.name==='乱蝶').turns,3)
 const hit=ally.hits.at(-1)
 assert.equal(hit.type,'真实')
 assert.equal(hit.name,'离析')
 near(hit.value,ult.hits[0].value*.3)
 assert.equal(run('remove',6).at(-1).hits.length,1)
 assert.equal(run('record',5).at(-1).hits.length,1)
 assert.equal(run('marked',6).filter(r=>r.cause==='再现').length,1)
 assert.equal(run('marked',5).filter(r=>r.cause==='再现').length,0)
}
// Axis payload preserves the per-instance version switch independently of gear.
for(const original of [0,1])for(const rank of [0,6]){
 const input={team:[{id:'1102',tech:true,rank,state:{original}},'1217'],stage:'三目标训练',limit:170,seed:'seele-replay'}
 const {cfg,result}=lab.replayAxis(input)
 const wire=JSON.parse(JSON.stringify(lab.exportAxis(cfg,result)))
 const replay=lab.replayAxis(wire)
 assert.equal(replay.cfg.team[0].state.original,original)
 assert.equal(replay.result.rows.some(t=>t.label==='幻身'),!original)
 assert.equal(result.total,replay.result.total)
}
console.log('通过 · 希儿两版切换、自动战技与再现、夜行上限、全星魂和乱蝶快照')
