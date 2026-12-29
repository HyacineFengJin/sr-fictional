import assert from 'node:assert/strict'
import {fixture,run,actor,state,close} from './nihility-actors.fixture.mjs'

function scene(lab,id,team=[],flags={}){
 return run(lab,id,{team,rank:flags.rank??0,tech:!!flags.tech,limit:flags.limit??1,sp:5,configure(c){
  Object.assign(c,flags)
  for(const t of c.team){
   t.gear={cone:'0',inner:'0',outer:'0',pairs:[]}
   Object.assign(t.stats,{hp:10000,atk:1000,cr:0,cd:100,dmg:0,err:100,healing:0,spd:100})
  }
  for(const e of c.enemies)Object.assign(e,{hp:1e7,atk:0,tough:999,weak:[],spd:10})
 }})
}

// 同一只忆灵一次入场，达到阈值只改变伙伴个数。
const music=fixture(`
 u.state.atmosphere=b.cfg.starting
 cast('skill')
`)
for(const [starting,members] of [[0,1],[6,2],[12,3]]){
 const [a]=scene(music,1512,[],{starting})
 assert.equal(actor(a).energy,50)
 const [compare]=scene(music,1512,[],{starting,ruleOptions:{'RobinS/partnerEnergy':true}})
 assert.equal(actor(compare).energy,30+20*members)
 assert.equal(state(a).members,members)
 assert.equal(state(a).fever,Number(members===3))
}
const encore=fixture(`
 cast('skill')
 place('再召',()=>{
  const m=u.memosprite.unit
  b.buff(m,'冻结',1).control=true
  m.hp=1
  u.role.skill.run(b,u)
 })
`)
{
 const [,a]=scene(encore,1512)
 assert.equal(actor(a).energy,80)
 assert.equal(actor(a).memo.buffs.some(f=>f.name==='冻结'),false)
 close(actor(a).memo.hp,actor(a).memo.maxHp)
}
for(const starting of [14,24]){
 const tick=scene(music,1512,[],{starting,limit:72}).find(r=>r.label==='Fever 倒计时')
 const before=tick.before.units[0].state.atmosphere
 assert.equal(before,starting+1)
 close(state(tick).atmosphere,before-Math.max(12,before/2))
}

// 后援独立于横排，直接治疗的主目标可以是死龙，横排扩散不能选它。
const aid=fixture(`
 place('布场',()=>{
   v.role.call(b,v,.5)
   u.hp=v.hp=b.party[2].hp=5000
 })
 place('治疗',()=>{
   b.chooseAlly=list=>{
     if(!list.includes(v.wing))throw Error('后援未进入友方选区')
     return b.cfg.back?v.wing:v
   }
   u.role.skill.run(b,u)
 })
 place('群攻',()=>b.enemyAttack(l,{aoe:true,fixedDamage:10}))
`)
for(const back of [true,false]){
 const [a,b,c]=scene(aid,1217,[1407,1002],{back})
 const owner=r=>r.after.units[1]
 assert.equal(owner(a).memo.targetable,false)
 assert.equal(owner(a).memo.allyTargetable,true)
 assert.deepEqual(b.after.units.map(t=>t.hp>5000),Array(3).fill(!back))
 const heals=b.trace.map(t=>t.text).filter(t=>t?.startsWith('死龙 治疗'))
 assert.equal(heals.length,Number(back))
 if(back)assert.ok(owner(b).memo.hp>17000)
 assert.ok(!c.incoming.includes(owner(a).memo.uid))
}

// 同一段联合攻击由两个单位分别结算，增益与解控同步到在场忆灵。
const duet=fixture(`
 place('召唤',()=>{
  v.role.call(b,v,.5)
  for(const t of [v,v.wing])for(const k of ['甲','乙'])b.buff(t,k,2).debuff=true
 })
 cast('skill')
 place('联合',()=>v.role.enhanced.run(b,v))
`)
for(const rank of [0,1]){
 const [,a,b]=scene(duet,1313,[1407],{rank,tech:true})
 const v=a.after.units[1]
 for(const t of [v,v.memo]){
  assert.equal(t.buffs.some(f=>f.name==='甲'),true)
  assert.equal(t.buffs.some(f=>f.name==='乙'),false)
  close(t.buffs.find(f=>f.name==='荣光之秘').mods.dmg,50)
  close(t.buffs.find(f=>f.name==='倾诉之肉身').mods.cr,20)
 }
 assert.ok(b.hits.some(h=>h.memo)&&b.hits.some(h=>!h.memo))
 for(const h of b.hits)close(h.ign,rank?h.memo?40:16:0)
}

// 追击名称不是伤害标签，附伤不会仅因插在召唤物攻击内获得额外穿防。
const fake=fixture(`
 cast('skill')
 place('同名追击',()=>b.strike(v,'追加攻击',()=>b.deal(v,m,1,{label:'浮元'})))
 place('实际召唤',()=>b.strike(v,'追加攻击',()=>{
  b.deal(v,m,1,{label:'测试'})
  b.deal(v,m,1,{label:'无召唤标签附伤',additional:true})
 },{summon:true}))
`)
{
 const [,a,b]=scene(fake,1313,[1222],{rank:1})
 close(a.hits[0].ign,16)
 assert.deepEqual(b.hits.map(h=>h.ign),[40,16])
}

const dragon=fixture(`
 const d=b.party[2]
 place('结契',()=>{d.role.skill.run(b,d);d.partner=v;d.state.enh=1})
 cast('skill')
`)
{
 const rows=scene(dragon,1313,[1002,1414],{rank:1})
 const strike=rows.find(r=>r.label==='强化龙灵')
 for(const [name,expected] of [['强化龙灵',0],['同袍 · 龙灵',40],['峥嵘',40]]){
  close(strike.hits.find(h=>h.name===name).ign,expected)
 }
}
console.log('通过 · 晴空乐手登台与奇数倒计时、死龙后援选区、星期日联合攻击与龙灵归属')
