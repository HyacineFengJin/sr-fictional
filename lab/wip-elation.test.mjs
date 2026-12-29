import assert from 'node:assert/strict'
import {fixture,run,close,actor} from './nihility-actors.fixture.mjs'

const trial=(l,{team=[1217],rank=0,ahaRank=0,tech=false,choice,configure,seed='Aha'}={})=>run(l,8010,{team,rank,tech,configure(c){
 c.seed=seed
 for(const u of c.team)u.state.good=0
 for(const u of c.team)u.gear={cone:null,inner:null,outer:null,pairs:[]}
 if(choice)c.ruleOptions={'Trailblazer/technique':choice}
 if(team[0]===1511)c.team[1].rank=ahaRank
 for(const e of c.enemies)Object.assign(e,{hp:1e8,tough:400,weak:[]})
 configure?.(c)
}})
const buff=(r,name,i=0)=>r.after.units[i].buffs.find(e=>e.name===name)
const hits=(r,name)=>r.hits.filter(h=>h.name===name)
const attacks=fixture('cast("skill");cast("skill")')
for(const [tech,choice,name,el] of [[true,'big','开怀大笑',30],[true,'small','忍俊不禁',20],[false,'big','开怀大笑',0]]){
 const [first,second]=trial(attacks,{tech,choice})
 for(const i of [0,1]){
  const f=buff(first,name,i)
  if(el){close(f.mods.el,el);assert.equal(f.turns,3)}
  else assert.equal(f,undefined)
 }
 assert.equal(hits(first,'英雄一笑，生死难料').length,0)
 assert.equal(actor(first).state.good,20)
 assert.equal(actor(second).state.good,40)
 assert.deepEqual(hits(second,'英雄一笑，生死难料').map(h=>h.points),[20,20,20])
}
const results=new Set()
for(let seed=0;seed<16;seed++){
 const [r]=trial(attacks,{tech:true,seed:'抽取'+seed})
 const f=buff(r,'开怀大笑')||buff(r,'忍俊不禁')
 assert.ok(f)
 results.add(f.mods.el)
}
assert.deepEqual([...results].sort(),[20,30])

// “抽取0”前两次均为小档，“抽取4”第二次为大档。保底参数只是假设输入。
function technique(seed,uses=1,pity=0,misses=0,choice='roll'){
 const [r]=trial(attacks,{tech:true,seed:'抽取'+seed,choice,configure(c){
  Object.assign(c.ruleOptions,{'Trailblazer/uses':uses,'Trailblazer/pity':pity,'Trailblazer/misses':misses})
 }})
 for(const i of [0,1])assert.notEqual(!!buff(r,'开怀大笑',i),!!buff(r,'忍俊不禁',i))
 return (buff(r,'开怀大笑')||buff(r,'忍俊不禁')).mods.el
}
assert.equal(technique(4),20)
assert.equal(technique(4,2),30)
assert.equal(technique(0,2,0,99),20)
assert.equal(technique(0,2,3),20)
assert.equal(technique(0,2,3,1),30)
assert.equal(technique(0,1,3,2),30)
assert.equal(technique(0,2,2),30)
assert.equal(technique(0,2,1,0,'small'),20)
assert.equal(technique(0,1,0,0,'big'),30)

const extra=fixture(`
 place("标记",()=>{b.strike(v,"欢愉技",()=>{});b.strike(v,"欢愉技",()=>{})})
 cast("skill")
`)
{
 const [before,after]=trial(extra,{team:[1501]})
 assert.equal(actor(before).state.bonus,2)
 assert.equal(actor(after).state.good,22)
 assert.deepEqual(hits(after,'英雄一笑，生死难料').map(h=>h.points),[2,2,2])
}
const combo=fixture(`
 place("升格条件",()=>{
   b.world.asc=b.cfg.on?3:0
   u.state.good=34
   v.state.good=31
   u.state.stack=2
   b.party[2].state.field=1
 })
 cast("ultimate")
 place("改变好活",()=>{v.state.good=97})
`)
for(const on of [true,false])for(const ahaRank of [0,2,4]){
 const rows=trial(combo,{rank:1,team:[1511,1415],ahaRank,configure(c){c.on=on}})
 const ult=rows.find(r=>r.label==='ultimate'),halo=rows.find(r=>r.label==='主角光环')
 const moon=rows.find(r=>r.label==='满月，是神在的时间')
 assert.equal(ult.after.units[1].state.good,45)
 assert.equal(actor(ult).state.stack,0)
 assert.ok(moon)
 assert.equal(!!halo,on)
 if(!on){
   assert.equal(buff(ult,'放心飞，开拓永相随！',0),undefined)
   close(buff(ult,'放心飞，开拓永相随！',1).mods.cd,50)
   continue
 }
 for(const i of [0,1,2])close(buff(ult,'放心飞，开拓永相随！',i).mods.cd,ahaRank>=2?80:70)
 const part=hits(halo,'我说欢愉，你耳朵聋吗？')
 assert.equal(part.length,11)
 for(const h of part){
   assert.equal(h.points,45)
   close(h.n,.2*(ahaRank>=2?4:3))
 }
 assert.ok(halo.hits.some(h=>h.converted))
 const total=part.reduce((n,h)=>n+h.value,0)
 const shared=hits(moon,'满月 · 全队非真实伤害结算')
 assert.equal(shared.length,3)
 for(const h of shared)close(h.value,total*.2/3)
}

// 开拓者战技会比较在场忆灵的好活，主角光环的角色比较排除它。
const sprite=fixture(`
 place("好活条件",()=>{
  b.world.asc=3
  u.state.good=12
  v.state.good=34
  const healer=b.party[2]
  healer.state.ika=100
  healer.memosprite.unit.state={good:80}
 })
 cast("skill")
 cast("ultimate")
`)
{
 const rows=trial(sprite,{team:[1511,1409]})
 const skill=rows.find(r=>r.label==='skill'),halo=rows.find(r=>r.label==='主角光环')
 assert.deepEqual(hits(skill,'英雄一笑，生死难料').map(h=>h.points),[80,80,80])
 assert.equal(hits(halo,'我说欢愉，你耳朵聋吗？')[0].points,44)
}
console.log('通过 · 欢愉开拓者秘技、战技时序、绝活共赏快照、升格倍率和满月均分')
