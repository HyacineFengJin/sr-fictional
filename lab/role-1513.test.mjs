import assert from 'node:assert/strict'
import {create} from './simulator.mjs'

// Nanoka 4.7.55 · character/1513
// https://raw.githubusercontent.com/DimbreathBot/TurnBasedGameData/252855699b4c177e7b249cfd92e57781ec455a67/Config/ConfigAbility/Avatar/Avatar_AventurineW_00_Ability.json
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b)
const lab=create(['defineSystem({ready:'+fixture.toString()+'})'])
function scene({rank=0,tech=false,sp=4,n=3,state={},stats={},disabledTraces=[],mates=[],energy=0,seed='AventurineW',shared={}}={}){
  const team=['1513',...mates.map(String)].map(id=>({id,rank:0,tech:false,energy:0}))
  Object.assign(team[0],{rank,tech,energy,state,disabledTraces})
  const c=lab.axisConfig({team,stage:'三目标训练',limit:1,meanCrit:true,seed})
  Object.assign(c,{limit:1,sp,spMax:7,meanCrit:true,globalSkills:{1407:false,1506:false,1511:false},shared:{joy:0,...shared}})
  c.team[0].state={...c.team[0].state,good:0,...state}
  c.enemies=c.enemies.slice(0,n)
  for(const e of c.enemies)Object.assign(e,{atk:0,speed:1,tough:10000,weak:['量子']})
  for(const u of c.team){
    u.gear={outer:'',inner:'',pairs:[],cone:''}
    u.stats={hp:6000,atk:2500,def:1000,spd:150,cr:40,cd:100,err:100,el:0}
  }
  Object.assign(c.team[0].stats,stats)
  return c
}
const test=(name,opts={})=>{
  const c=scene(opts)
  c.shared.test=name
  return lab.simulate(c).rows.find(r=>r.kind==='验证')
}
function fixture(b){
  const [u,v]=b.party,g=b.world
  if(!g.test)return
  b.enqueue(u,'验证','验证',()=>{
    const s=u.state,e=b.foes[0]
    const strike=tag=>b.strike(v,tag,()=>b.deal(v,e,.01))
    const save=(...args)=>b.note(JSON.stringify(args))
    if(g.test==='speed'){
      const initial=b.stat(u).el
      b.buff(u,'转化速度',2,{spd:40},u,['spd'])
      save(initial,b.stat(u).spd,b.stat(u).el)
      return
    }
    if(g.test==='asc'){
      g.asc=1
      strike('普攻')
      save(g.ascTier,s.heat,s.good,g.ahaExtraSpeed,g.joy,b.stat(u).spd,b.stat(u).el)
      return
    }
    if(g.test==='gold'){
      const move={kind:'战技'}
      b.emit('moveStart',{unit:v,move})
      b.emit('moveEnd',{unit:v,move})
      const empty=[s.heat,s.gold,s.good]
      b.emit('moveStart',{unit:v,move})
      strike('战技')
      strike('战技')
      b.emit('moveEnd',{unit:v,move})
      const multiple=[s.heat,s.gold,s.good]
      strike('追加攻击')
      save(empty,multiple,[s.heat,s.gold,s.good])
      return
    }
    if(g.test==='rank2'){
      b.emit('ultimate',{unit:v})
      strike('终结技')
      b.emit('ultimateEnd',{unit:v})
      save(s.heat,s.gold)
      return
    }
    if(g.test==='control'){
      b.control(e,u,{name:'晕眩'})
      strike('普攻')
      return
    }
    if(g.test==='follow'){
      strike('普攻')
      return
    }
    u.role[g.test].run(b,u,20)
  },1)
}
const saved=r=>JSON.parse(r.trace.at(-1).text)
const cut=r=>r.after.foes.reduce((sum,e)=>sum+10000-e.tough,0)
{
  const r=test('basic')
  assert.equal(r.hits.length,4)
  for(const h of r.hits)near(h.n,.25)
  near(cut(r),10)
  const tech=lab.simulate(scene({tech:true})).rows[0]
  assert.equal(tech.hits.length,3)
  near(cut(tech),0)
  assert.equal(tech.after.units[0].state.good,20)
  assert.equal(tech.after.units[0].state.heat,2)
}
{
  const r=test('show',{n:1})
  const h=r.hits
  assert.equal(h.length,12)
  near(h[0].n,.30)
  for(const hit of h.slice(1,-1))near(hit.n,.18)
  near(h.at(-1).n,.30)
  near(cut(r),10+100/3)
  assert.equal(r.after.units[0].energy,5)
  assert.ok(h.every(hit=>hit.tag==='欢愉追击'&&hit.points===20))
}
{
  // 强化群攻 5 段，热意额外弹射均不削韧，二魂在消耗完毕后返还 4 点。
  const r=test('show',{rank:2,state:{upgrade:1,heat:17}})
  const h=r.hits
  assert.equal(h.length,3*5+10+17)
  for(const hit of h.slice(0,3))near(hit.n,.12)
  for(const hit of h.slice(3,13))near(hit.n,.18)
  for(const hit of h.slice(13,30))near(hit.n,.21)
  for(const hit of h.slice(30))near(hit.n,.12)
  near(cut(r),20*3+5*10)
  assert.equal(r.after.units[0].state.heat,4)
  assert.equal(r.after.units[0].state.upgrade,0)
}
{
  const c=scene({rank:6,mates:[1002],n:1,state:{heat:8,shows:2},shared:{test:'follow'}})
  const r=lab.simulate(c).rows.find(row=>row.label==='All in！敬炽烈一夏')
  assert.ok(r)
  near(cut(r),70)
  assert.equal(r.hits.filter(hit=>hit.name.endsWith('热意')).length,11)
  assert.equal(r.after.units[0].state.heat,15)
  assert.ok(r.hits.every(h=>h.points===20))
}
{
  // 终结技加速是后置效果，不能抬高当次追加的欢愉伤害。
  const r=test('ultimate',{stats:{spd:140},state:{good:20}})
  assert.equal(r.hits.length,6)
  for(const hit of r.hits)near(hit.el,30)
  near(cut(r),60)
  near(r.after.units[0].stats.spd,140+107*.3)
  near(r.after.units[0].stats.el,62)
  assert.deepEqual(saved(test('speed',{stats:{spd:135}})),[0,175,30])
  assert.deepEqual(saved(test('speed',{stats:{spd:155.5}})),[45,195.5,45])
}
assert.deepEqual(saved(test('gold',{mates:[1002]})),[[2,1,0],[6,2,4],[9,3,6]])
for(const rank of [0,2]){
  const c=scene({mates:[1507],shared:{test:'rank2'}})
  c.team[1].rank=rank
  const r=lab.simulate(c).rows.find(t=>t.label==='验证')
  assert.deepEqual(saved(r),rank?[5,2]:[3,1])
}
for(const rank of [0,2]){
  const c=scene({mates:[1511],shared:{test:'asc'}})
  c.team[1].rank=rank
  const r=lab.simulate(c).rows.find(t=>t.label==='验证')
  const [tier,heat,good,speed,joy,spd,el]=saved(r)
  assert.deepEqual([tier,heat,good,speed,joy],rank?[2,5,2,25,4]:[1,4,2,25,3])
  near(spd,150+107*(rank?.25:.15))
  near(el,100+30+Math.floor(spd-140))
}
{
  const c=scene({mates:[1002],state:{heat:9},shared:{test:'control'}})
  const r=lab.simulate(c)
  assert.equal(r.rows[0].after.units[0].state.heat,12)
  assert.ok(!r.rows.some(row=>row.label==='举杯！敬炽烈一夏'))
}
console.log('砂金•戏浪 · 分段、削韧、热意、速度转换、升格与旧梦淘金联动通过')
