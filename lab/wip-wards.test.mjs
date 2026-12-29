import assert from 'node:assert/strict'
import {fixture,run,actor,state,close,lab} from './nihility-actors.fixture.mjs'

function scene(lab,id,{rank=0,team=[],disabledTraces=[],limit=1,...flags}={}){
 return run(lab,id,{rank,team,disabledTraces,limit,sp:5,configure(c){
  Object.assign(c,flags)
  c.seed='ward'
  c.shared={...c.shared,joy:0}
  for(const t of c.team){
   t.gear={cone:'0',inner:'0',outer:'0',pairs:[]}
   Object.assign(t.stats,{hp:10000,atk:1000,cr:0,dmg:0,err:100,healing:0,spd:100,effectRes:0})
  }
  for(const e of c.enemies)Object.assign(e,{hp:1e8,atk:0,tough:999,weak:[],spd:10,effectHit:0})
 }})
}
const has=(t,name)=>t.buffs.some(f=>f.name===name)
const arlan=fixture(`
 u.hp=b.cfg.startHP
 cast('basic')
 cast('skill')
 place('治疗',()=>b.heal(u,2000,u))
`)
for(const startHP of [10000,6500,5000,1200]){
 const [a,b,c]=scene(arlan,1008,{startHP,rank:1})
 const hp=Math.max(1,startHP-1500)
 close(a.hits[0].stats.dmg,72*(1-startHP/10000))
 close(actor(b).hp,hp)
 close(b.hits[0].stats.dmg,72*(1-hp/10000))
 close(b.hits[0].bonus-scene(arlan,1008,{startHP})[1].hits[0].bonus,hp<=5000 ? .1 : 0)
 close(actor(c).stats.dmg,72*(1-Math.min(10000,hp+2000)/10000))
}

const resist=fixture(`
 place('命中测试',()=>{
   for(let i=0;i<40;i++){
    const f=b.buff(u,'测试'+i,2,{},l)
    if(u.id==='1008')f.dot={kind:'裂伤'}
    else f.control=true
   }
   b.debuff(l,u,{name:'减速',mods:{spd:-5}})
 })
`)
for(const [id,trace,rate] of [[1008,'坚忍',.5],[1110,'探险技术',.65]]){
 for(const disabled of [false,true]){
  const [a]=scene(resist,id,{disabledTraces:disabled?[trace]:[]})
  const rolls=a.rolls.filter(t=>t.label.startsWith('测试'))
  assert.equal(rolls.length,disabled?0:40)
  assert.equal(actor(a).buffs.filter(f=>f.name.startsWith('测试')).length,40-rolls.filter(t=>t.n>=rate).length)
  assert.ok(has(actor(a),'减速'))
 }
}

const ward=fixture(`
 b.chooseAlly=()=>v
 v.hp=2000
 cast('skill')
 place('未命中',()=>b.debuff(l,v,{name:'未命中',chance:0}))
 place('减防',()=>{b.buff(v,'减防',2,{},l).debuff=true})
 place('裂伤',()=>{b.buff(v,'裂伤',2,{},l).dot={kind:'裂伤'}})
 cast('skill')
 place('冻结',()=>b.control(l,v,{name:'冻结'}))
`)
for(const rank of [0,2]){
 const [a,b,c,d,e,f]=scene(ward,1110,{rank,team:[1008]})
 const t=r=>r.after.units[1]
 close(t(a).stats.hp,10950)
 close(t(a).hp,2190+1520*(rank?1.2:1))
 close(t(e).stats.hp,10950)
 assert.equal(has(t(b),'未命中'),false)
 assert.equal(has(t(c),'减防'),rank===0)
 assert.equal(has(t(d),'裂伤'),true)
 assert.equal(has(t(f),'冻结'),rank===0)
}
const yukong=fixture(`
 place('首次抵挡',()=>b.debuff(l,u,{name:'减速'}))
 place('额外回合',()=>{b.emit('turnStart',{unit:u,extra:true});b.buff(u,'冻结',2,{},l).control=true})
 place('一回合',()=>{b.emit('turnStart',{unit:u});b.debuff(l,u,{name:'灼烧',dot:{kind:'灼烧'}})})
 place('二回合',()=>{b.emit('turnStart',{unit:u});b.buff(u,'风化',2,{},l).dot={kind:'风化'}})
`)
for(const disabled of [false,true]){
 const rows=scene(yukong,1207,{disabledTraces:disabled?['襄尺']:[]})
 assert.deepEqual(rows.map(r=>state(r).guard),disabled?[0,0,0,0]:[2,2,1,2])
 assert.deepEqual(['减速','冻结','灼烧','风化'].map(k=>has(actor(rows.at(-1)),k)),[disabled,true,true,disabled])
}

// 只让受术者走两次自然回合，移除持续治疗以隔离生命上限的改动。
const expiry=fixture(`
 u.base.spd=10
 v.hp=b.cfg.startHP
 b.chooseAlly=()=>v
 cast('skill')
 place('移除持续治疗',()=>{v.buffs=v.buffs.filter(f=>f.name!=='户外生存经验')})
`)
for(const mode of ['ratio','current'])for(const startHP of [2000,9800]){
 const preserveCurrent=mode==='current'
 const rows=scene(expiry,1110,{team:[1002],limit:205,ruleOptions:{'Lynx/maxHP':mode},startHP})
 const healed=Math.min(10950,startHP*(preserveCurrent?1:1.095)+1520)
 close(rows[0].after.units[1].hp,healed)
 const target=rows.at(-1).after.units[1]
 assert.equal(has(target,'求生反应'),false)
 close(target.stats.hp,10000)
 close(target.hp,preserveCurrent?Math.min(10000,healed):healed/10950*10000)
}
// 本场规则只在玲可入队时登记。旧键值回退到比例模型，合法选择随行动轴往返。
{
 const key='Lynx/maxHP'
 const setup={stage:'单目标训练',team:[{id:'1110',tech:false},'1002'],limit:1,seed:'lynx-ward'}
 const setupWith=mode=>lab.replayAxis({...setup,ruleOptions:{[key]:mode}})
 const normal=lab.replayAxis(setup).result.ruleOptions[key]
 assert.deepEqual(Object.keys(normal.choices),['ratio','current'])
 assert.equal(normal.value,'ratio')
 const stale=setupWith('unknown').result.ruleOptions[key]
 assert.ok(stale.stale)
 assert.equal(stale.value,'ratio')
 const {cfg,result}=setupWith('current')
 const saved=JSON.parse(JSON.stringify(lab.exportAxis(cfg,result)))
 assert.equal(saved.config.ruleOptions[key],'current')
 assert.equal(lab.replayAxis(saved).result.ruleOptions[key].value,'current')
 assert.equal(lab.replayAxis({...setup,team:['1002']}).result.ruleOptions?.[key],undefined)
}
const memo=fixture(`
 place('死龙',()=>{v.role.call(b,v,.5);b.chooseAlly=()=>v.wing})
 cast('skill')
 place('负面',()=>b.debuff(l,v.wing,{name:'虚弱'}))
`)
{
 const [,a,b]=scene(memo,1110,{rank:2,team:[1407]})
 const t=a.after.units[1]
 close(t.memo.maxHp,34000)
 close(t.memo.hp,17000+1520*1.2)
 assert.equal(t.memo.state?.lynxExtra??0,0)
 assert.equal(has(b.after.units[1].memo,'虚弱'),false)
}
// 基础未命中与命中后被效果抵抗分开。满抵抗不会替角色省下一次免疫。
const immunity=fixture(`
 b.chooseAlly=()=>v
 v.base.effectRes=100
 cast('skill')
 for(const [name,chance] of [['未命中',0],['命中',1],['再次命中',1]]){
  place(name,()=>b.debuff(l,v,{name,chance,mods:{spd:-5}}))
 }
`)
for(const id of [1002,1207]){
 const rows=scene(immunity,1110,{rank:id===1207?0:2,team:[id]})
 const targets=rows.map(row=>row.after.units[1])
 const charges=targets.map(t=>id===1207?t.state.guard:t.buffs.find(f=>f.name==='求生反应').count)
 assert.deepEqual(charges,id===1207?[0,0,2,2]:[1,1,0,0])
 assert.ok(targets.every(t=>t.stats.spd===100))
}
const both=fixture(`
 b.chooseAlly=()=>v
 cast('skill')
 for(const name of ['减速','虚弱','禁锢'])place(name,()=>b.debuff(l,v,{name}))
`)
{
 const [,a,b,c]=scene(both,1110,{rank:2,team:[1207]})
 const target=r=>r.after.units[1]
 assert.equal(target(a).state.guard,2)
 assert.equal(target(a).buffs.find(f=>f.name==='求生反应').count,1)
 assert.equal(target(b).buffs.find(f=>f.name==='求生反应').count,0)
 assert.equal(has(target(c),'禁锢'),true)
}
console.log('通过 · 阿兰损血增伤、分类抵抗、求生反应、襄尺冷却与直接写入负面')
