import assert from 'node:assert/strict'
import {fixture, run, actor, state, close} from './nihility-actors.fixture.mjs'

function scene(lab,id,rank=0,flags={}){
 return run(lab,id,{team:[1002],rank,configure(c){
  Object.assign(c,flags)
  for(const t of c.team){
   t.gear={cone:'0',inner:'0',outer:'0',pairs:[]}
   Object.assign(t.stats,{hp:10000,atk:1000,cr:0,cd:100,dmg:0,err:100})
  }
  c.enemies=Array.from({length:3},(_,i)=>({...c.enemies[0],name:'敌'+i,hp:1e6,atk:0,tough:999,killEnergy:0,weak:[]}))
 }})
}

const seele=fixture(`
 l.hp=250000;m.hp=100000;r.hp=50000;u.state.original=b.cfg.old
 const shot=()=>b.strike(v,'战技',()=>{for(const e of [l,m])b.deal(v,e,0)},{primary:l})
 place('群攻',shot)
 b.enqueue(u,'测试','再现',()=>{b.emit('turnStart',{unit:u,extra:true,cause:'再现'});shot()},21)
 b.enqueue(u,'测试','普通回合',()=>{b.emit('turnStart',{unit:u,extra:false});shot()},22)
`)
for(const old of [0,1]){
 const rows=scene(seele,1102,0,{old})
 const autos=rows.filter(r=>r.label==='归刃 · 自动')
 assert.deepEqual(autos.map(r=>r.hits[0].target),old?[]:['敌1','敌1'])
 if(!old)assert.equal(rows[2].label,'再现')
 for(const r of autos){assert.equal(actor(r).energy,0);assert.equal(r.after.shared.sp,3)}
}

// 3 万 + 1 筒，摸条后筒条等量。第一次抽齐仍有第二次回能。
const tiles=fixture(`
 Object.assign(u.state,{a:3,b:1,c:0})
 b.random=()=>b.cfg.draw
 b.pick=(list,label)=>label==='弃牌'?list[b.cfg.discard]??list[0]:list.at(-1)
 cast('skill')
 place('额外行动',()=>b.emit('turnStart',{unit:v,extra:true}))
 place('队友回合',()=>b.emit('turnStart',{unit:v,extra:false}))
`)
for(const rank of [0,2])for(const draw of [.329,.33])for(const discard of [0,1]){
 const [a,b,c]=scene(tiles,1201,rank,{draw,discard})
 const s=state(a)
 assert.deepEqual([s.a,s.b,s.c,s.kong],draw<.33?[0,0,0,true]:discard?[3,1,0,false]:[3,0,1,false])
 assert.deepEqual([a,b,c].map(o=>actor(o).energy),rank?[2,2,3]:[0,0,0])
}
const echo=fixture(`
 Object.assign(u.state,{a:3,b:1})
 b.random=()=>0
 cast('skill');cast('enhanced')
`)
for(const rank of [3,4]){
 const [,a,f]=scene(echo,1201,rank)
 assert.equal(!!f,rank===4)
 if(f){
  assert.equal(f.label,'不求人')
  close(f.hits[0].stats.atk,a.hits[0].stats.atk)
  close(f.hits[0].stats.dmg,a.hits[0].stats.dmg)
 }
}

// 在同一段之后直接读取，不能延迟到治疗前或下一段。
const losses=fixture(`
 place('三段',()=>{
  u.shield=200
  b.enemyAttack(l,{targets:[u],fixedDamage:8000,split:[.025,.65,.325],afterHit(t){
    b.note('段尾 '+[t.state.lost,t.state.charge,t.state.growth].join('/'))
  }})
 })
`)
const [part]=scene(losses,1205,4)
assert.deepEqual(part.trace.map(t=>t.text).filter(t=>t?.includes('段尾')),['段尾 0/0/0','段尾 5200/1/1','段尾 7800/1/1'])
const held=fixture(`
 u.state.charge=4
 place('冻结',()=>{b.buff(u,'冻结',1).control=true;b.enemyAttack(l,{targets:[u],fixedDamage:100})})
 place('移除',()=>{if(b.cfg.dead)b.defeat(u);u.buffs=[]})
`)
for(const dead of [false,true]){
 const rows=scene(held,1205,0,{dead})
 assert.equal(state(rows[0]).charge,5)
 assert.deepEqual(rows.map(r=>r.label),dead?['冻结','移除']:['冻结','移除','倏忽恩赐'])
 if(!dead)assert.equal(state(rows.at(-1)).charge,0)
}

// 生灭系缚先伤害再标记，对原目标再施放保留奇数进度。
const burden=fixture(`
 b.main=()=>m
 cast('skill')
 place('再施放',()=>{if(b.cfg.change)b.main=()=>l;u.role.skill.run(b,u)})
 place('追击',()=>b.strike(v,'追加攻击',()=>b.deal(v,b.main(),1)))
 place('扩散',()=>b.strike(v,'战技',()=>{for(const e of [r,b.main(),b.main()])b.deal(v,e,1)},{primary:r,targets:[r,b.main()]}))
 place('击杀',()=>b.strike(v,'普攻',()=>b.deal(v,b.main(),1,{type:'真实',base:2e6})))
`)
for(const change of [true,false]){
 const [a,b,c,d,e]=scene(burden,1215,0,{change})
 assert.equal(a.hits[0].stats.dmg,0)
 assert.equal(b.hits[0].stats.dmg,change?0:30)
 assert.deepEqual([a,b,c,d].map(r=>state(r).hits),change?[1,1,1,0]:[1,0,0,1])
 assert.deepEqual([a,b,c,d,e].map(r=>r.after.shared.sp),change?[2,1,1,2,3]:[2,2,2,2,3])
 close(actor(e).energy,62)
 assert.equal(c.hits[0].stats.dmg,0)
 assert.deepEqual(d.hits.map(h=>h.stats.dmg),[30,30,30])
}

// 用实际群攻和扩散脚本验证承负在最后一位时的首段增伤。扩散没选中标记者则不加成。
const scope=fixture(`
 b.main=()=>r
 cast('skill')
 place('检查选区',()=>{b.main=()=>b.cfg.outside?l:m;v.role.skill.run(b,v)})
`)
for(const [role,outside,expected] of [[1204,true,30],[1214,false,30],[1214,true,0]]){
 const [,a]=run(scope,1215,{team:[role],configure(c){
  c.outside=outside
  for(const t of c.team){
   t.gear={cone:'0',inner:'0',outer:'0',pairs:[]}
   Object.assign(t.stats,{dmg:0,be:0})
  }
  for(const e of c.enemies)Object.assign(e,{hp:1e7,weak:[]})
 }})
 assert.ok(a.hits.length>=2)
 assert.equal(a.hits[0].stats.dmg,expected)
 assert.equal(state(a).hits,expected?0:1)
}

// 同目标多次命中不增加随机权重，致死时只回能，环境攻击不触发。
const chorus=fixture(`
 cast('ultimate')
 b.pick=(targets,label)=>{
   if(label==='协奏'&&(targets.length!==2||targets[0]!==m||targets[1]!==r))throw Error('协奏选取列表错误')
   return targets.at(-1)
 }
 place('群攻',()=>b.strike(v,'战技',()=>{
  for(const e of [l,m,m,r])b.deal(v,e,1,{type:'真实',base:e===l?2e6:1})
 }))
 place('环境',()=>{v.environment=true;b.strike(v,'战技',()=>b.deal(v,m,1));v.environment=false})
 place('击杀',()=>b.strike(v,'普攻',()=>b.deal(v,m,1,{type:'真实',base:2e6})))
`)
for(const rank of [0,6]){
 const [a,b,c,d]=scene(chorus,1309,rank)
 assert.deepEqual(b.hits.filter(h=>h.name==='协奏').map(h=>[h.target,h.cd]),[['敌2',rank?600:150]])
 assert.deepEqual([a,b,c,d].map(r=>state(r).solo),rank?[8,7,7,7]:[0,0,0,0])
 assert.deepEqual([a,b,c,d].map(r=>actor(r).energy),rank?[5,8,8,11]:[5,7,7,9])
}
const retry=fixture(`
 l.hp=250000;m.hp=100000
 place('冻结攻击',()=>{
  b.buff(u,'冻结',1).control=true
  b.strike(v,'战技',()=>b.deal(v,l,1))
 })
 place('解除控制',()=>{u.buffs=[]})
`)
{
 const rows=scene(retry,1102)
 assert.deepEqual(rows.map(r=>r.label),['冻结攻击','解除控制','归刃 · 自动'])
 assert.equal(rows.at(-1).hits[0].target,'敌1')
}
const [hu]=scene(fixture('cast("ultimate")'),1201,2)
assert.equal(state(hu).kong,true)
assert.equal(actor(hu).energy,5)
console.log('通过 · 希儿再现、青雀摸牌与不求人、刃段尾与受控、寒鸦承负、知更鸟协奏')
