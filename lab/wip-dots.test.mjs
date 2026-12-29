import assert from 'node:assert/strict'
import {run,fixture,lab,actor,close} from './nihility-actors.fixture.mjs'
const scene=(l,id,{configure,...opt}={})=>run(l,id,{...opt,configure(c){
 for(const u of c.team){
  u.gear={cone:null,outer:null,inner:null,pairs:[]}
  Object.assign(u.stats,{hp:10000,healing:0,err:100,cr:0,ehr:200})
 }
 for(const e of c.enemies)Object.assign(e,{hp:1e8,tough:100,weak:[],effectRes:0,killEnergy:0})
 configure?.(c)
}})
const hits=(r,name)=>r.hits.filter(h=>h.name===name)
const layers=(r,name,i=1)=>r.after.foes[i].effects.find(f=>f.name===name)?.count??0

// 同一发强化战技同时击杀主目标和左邻。四魂不能令右邻插入本批。
const hook=fixture(`
 place("强化",()=>{
   u.state.boost=true
   l.hp=m.hp=1
   for(const e of b.cfg.lit?[l,m]:[])b.buff(e,"火",2,{},u).dot={kind:"灼烧",element:"火",multiplier:.1,stacks:1}
   const pick=b.pick
   b.pick=(pool,label)=>label==="火上浇油"?pool.at(-1):pick(pool,label)
   u.role.skill.run(b,u)
 })
`)
for(const lit of [true,false]){
 const [row]=scene(hook,1109,{rank:4,configure(c){c.team[0].hp=50;c.lit=lit}})
 const extra=hits(row,'哈！火上浇油')
 assert.deepEqual(extra.map(h=>h.targetId),lit?['e1','e0']:[])
 assert.ok(extra.every(h=>h.taken===0))
 assert.equal(row.after.foes[2].effects.some(f=>f.name==='虎克 · 灼烧'),lit)
 close(actor(row).hp-row.before.units[0].hp,lit?1000:0)
 close(actor(row).energy,lit?40:30)
}

// 六魂循环后还有最后一次引爆。
const luka=fixture(`
 place("强化",()=>{
   u.state.spirit=2
   let i=0
   const random=b.random
   b.random=label=>label==="粉碎斗志"?((b.cfg.mask&(1<<i++)) ? .1 : .9):random(label)
   for(const kind of ["裂伤","灼烧"])b.buff(m,kind,2,{},u).dot={kind,element:"物理",multiplier:.1,stacks:1}
   u.role.enhanced.run(b,u)
 })
`)
for(const rank of [5,6])for(let mask=0;mask<8;mask++){
 const [row]=scene(luka,1111,{rank,configure(c){c.mask=mask}})
 const punches=3+mask.toString(2).replaceAll('0','').length
 assert.equal(hits(row,'直冲拳').length+hits(row,'粉碎斗志').length,punches)
 assert.deepEqual(hits(row,'裂伤').map(h=>h.n),[.884,...Array(rank===6?punches:0).fill(.08)])
 assert.equal(hits(row,'灼烧').length,0)
}

// 交换队伍站位，检查开战削韧、桂乃芬四次命中、黑天鹅与阮梅入场行动。
for(const team of [[1303,1307,1210],[1210,1303,1307]]){
 const rows=scene(lab,team[0],{team:team.slice(1),configure(c){
  c.team.forEach(u=>u.tech=true)
  c.enemies.forEach((e,i)=>Object.assign(e,{tough:20,weak:i===2?[]:['火']}))
 }})
 const row=rows.find(r=>r.label==='耍耍把式卖卖艺')
 assert.deepEqual(row.hits.map(h=>h.name),['弱点击破','弱点击破',...Array(4).fill(row.label),'分型的螺旋','分型的螺旋'])
 assert.deepEqual(row.after.foes.map(e=>e.tough),[0,0,20])
 for(const label of ['取此真相，弃舍表征','拭琴抚罗袂'])assert.ok(rows.findIndex(r=>r.label===label)>rows.indexOf(row))
}

// 峰值目标的状态消失后，新增实体、换波仍继承，原敌人换血条不触发炙香。
const jiao=fixture(`
 cast("ultimate");cast("skill")
 place("入场",()=>{
   for(const e of b.foes)e.buffs=[]
   b.emit("enemyEnter",{enemies:[r]})
   b.emit("phaseStart",{enemies:[m]})
 })
 place("换波",()=>{for(const e of b.foes)e.buffs=[];b.emit("waveStart",{enemies:b.foes})})
 place("重开",()=>{for(const e of b.foes)e.buffs=[];u.role.ultimate.run(b,u)})
 place("结束",()=>{for(let i=0;i<3;i++)b.emit("turnStart",{unit:u});r.buffs=[];b.emit("enemyEnter",{enemies:[r]})})
`)
for(const enabled of [true,false]){
 const [,peak,enter,wave,recast,end]=scene(jiao,1218,{disabledTraces:enabled?[]:['炙香']})
 assert.equal(actor(peak).state.peak,3)
 assert.equal(layers(enter,'烬煨',2),enabled?3:0)
 assert.equal(layers(enter,'烬煨'),0)
 for(const i of [0,1,2])assert.equal(layers(wave,'烬煨',i),enabled?3:0)
 assert.equal(actor(recast).state.peak,1)
 assert.equal(actor(end).state.peak,0)
 assert.equal(layers(end,'烬煨',2),0)
}

// 先登记奥迹，再登记普通 DOT，前者仍须读取后者新叠的层数。
const swan=fixture(`
 place("跳伤",()=>{
  const f=m.buffs.find(t=>t.name==="奥迹")
  f.count=f.dot.stacks=b.cfg.count
  f.dot.multiplier=u.param("talent","04")/f.count+u.param("talent","04",2)
  if(b.cfg.burn)b.buff(m,"火",2,{},u).dot={kind:"灼烧",element:"火",multiplier:.1,stacks:1}
  if(b.cfg.reveal)b.buff(m,"揭露",2,{},u)
  if(b.cfg.resist)m.effectRes=100
  b.random=()=>.99
  b.emit("enemyTurnStart",{unit:m})
 })
`)
for(const [opts,before,after] of [
 [{count:4},4,2],[{count:5},5,3],[{count:4,burn:true},5,3],
 [{count:1,resist:true},1,0],[{count:4,reveal:true},4,5],
 [{count:61},61,25],[{count:61,reveal:true},61,50],[{count:93,rank:6},93,40]
]){
 const [row]=scene(swan,1307,{rank:opts.rank,configure(c){Object.assign(c,opts)}})
 assert.equal(hits(row,'奥迹')[0].n,before)
 assert.equal(layers(row,'奥迹'),after)
 assert.equal(hits(row,'奥迹扩散').length,2)
 if(opts.burn)assert.deepEqual(row.hits.slice(0,2).map(h=>h.name),['火','奥迹'])
}

// 海洋之诗不要求昔涟是行动者。停云在 attackEnd 造成归属于昔涟的附伤。
const poet=fixture(`
 const fox=b.party[2]
 const hit=()=>fox.role.basic.run(b,fox)
 place("无诗",()=>{b.buff(v,"赐福",3,{},fox);hit()})
 place("持诗",()=>{verse("m22",[1.2,.6,.8,60]);hit()})
 place("撤赐福",()=>{v.buffs=[];hit()})
 place("龙灵",()=>b.strike(fox,"追加攻击",()=>b.deal(v,m,.8,{additional:true,label:"同袍 · 龙灵"})))
 place("自身",()=>v.role.enhanced.run(b,v))
 place("忆灵",()=>b.strike(v,"忆灵技",()=>b.deal(v,m,.2,{memo:true})))
`)
const echoes=row=>row.hits.filter(h=>h.dotEcho)
for(const field of [false,true])for(const extra of [false,true]){
 const scale=field&&extra?2:1
 const [plain,blessed,normal,dragon,self,memo]=scene(poet,1410,{team:[1415,1202],configure(c){c.team[1].tech=field;c.ruleOptions={"Hysilens/countConverted":extra}}})
 assert.equal(echoes(plain).length,0)
 assert.equal(hits(blessed,'紫电扶摇').length,1)
 assert.equal(echoes(blessed).length,scale)
 assert.equal(echoes(normal).length,0)
 assert.equal(echoes(dragon).length,scale)
 assert.equal(echoes(memo).length,0)
 assert.equal(self.hits.some(h=>h.converted),field)
 assert.deepEqual(['e0','e1','e2'].map(id=>echoes(self).filter(h=>h.targetId===id).length),[2,3,2].map(n=>n*scale))
}
console.log('通过 · 致死追伤、六魂拳数、入场先后、炙香换波、奥迹层数和海洋之诗附伤')
