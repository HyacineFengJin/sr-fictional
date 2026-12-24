// Normal 5034010 used by AA 011, not 503401002 (king variant).
;(()=>{
 const buds=(b,e)=>b.targets().filter(a=>a.summoner===e.uid)
 function clock(b,e,name,speed,first,fn){
  const unit={name,uid:e.uid+name,hp:1,speed,gauge:first,ownerEnemy:e.uid}
  b.addClock(unit,()=>({unit,kind:'关卡机制',label:name,fn(){
    unit.gauge=10000
    if(e.hp>0)fn()
    else unit.hp=0
  }}))
  return unit
 }
 function phase(e){
  Object.assign(e.state,{barrier:0,barrierMax:0,unbalanced:0,charges:0,eyes:0,step:0,shieldStage:'ready',toughLocked:false,trigger:.7,floor:.3})
  e.paused=e.phase===1
  if(e.phase===2){e.gauge=0;e.division.gauge=0}
 }
 function loseBarrier(b,e,amount,byClock=false){
  const s=e.state,removed=Math.min(amount,s.barrier)
  if(byClock)s.unbalanced=Math.min(1,s.unbalanced+removed/s.barrierMax)
  s.barrier-=removed
  if(s.barrier>1e-6)return {shieldTaken:removed,direct:0}
  s.shieldStage='spent';s.toughLocked=false;s.barrier=0
  if(e.imbalance)e.imbalance.hp=0
  const loss=Math.min(Math.max(0,e.hp-1),.35*e.base.hp*(1-s.unbalanced))
  e.hp-=loss
  if(e.phase===2){e.speed=e.base.spd;e.gauge+=10000}
  b.note('血脑屏障解除 · 韧性解锁，额外流失 '+Math.round(loss)+' 生命'+(e.phase===2?'，移除加速并延后 100%':''))
  return {direct:0,shieldTaken:removed,mechanicLoss:loss}
 }
 function check(b,e){
  const s=e.state
  if(s.shieldStage!=='ready'||e.hp>e.base.hp*s.trigger+1e-6)return
  s.shieldStage='pending'
  b.note('亚婆离 · 生命触及 70% 开盾线，本次行动最低保留 30% 生命')
  b.enqueue(e,'敌方机制','血脑屏障',()=>{
   if(e.state.shieldStage!=='pending')return
   s.shieldStage='active';s.barrier=s.barrierMax=e.base.hp*.65;s.toughLocked=true
   if(e.phase===2)e.speed=e.base.spd*1.5
   const speed=e.phase===1?66:40
   b.note('获得 '+Math.round(s.barrier)+' 点血脑屏障 · 锁韧，非欢愉伤害降低 75%'+(e.phase===2?'，速度提高 50%':''))
   b.note('稳态失衡 · 速度 '+speed+'，首次行动在 '+(10000/speed).toFixed(2)+' AV 后')
   e.imbalance=clock(b,e,'稳态失衡',speed,10000,()=>{
    const rate=(e.phase===1?.05:.025)*(1+2*s.charges)
    const hit=loseBarrier(b,e,s.barrierMax*rate,true)
    b.note('消耗 '+s.charges+' 层充能，扣除 '+Math.round(hit.shieldTaken)+' 点屏障，累计削去 '+(s.unbalanced*100).toFixed(2)+'%')
    s.charges=0
   })
  },-10)
 }
 function spawn(b,e){
  let count=0
  for(const side of [-1,1]){
   if(b.targets().length>=5)break
   const v=b.summonEnemy(e,{name:'狂兽的胚芽',script:'503201002',level:e.level,hp:e.firstHP*558/2092.5,atk:e.atk,tough:40,speed:e.base.spd*.8,weak:['火','风','虚数'],res:{all:20,火:0,风:0,虚数:0},killEnergy:e.killEnergy,hitEnergy:e.hitEnergy},side)
   if(e.phase===2)v.gauge=5000
   count++
  }
  b.note('破胞分生 · 召唤 '+count+' 只狂兽的胚芽')
 }
 const effect=(u,name)=>u.buffs.find(f=>f.name===name)
 function stack(b,u,name,turns,max,e){
  const n=Math.min(max,1+(effect(u,name)?.layers||0))
  const f=b.buff(u,name,turns,{},e)
  f.layers=n
  b.note(u.name+' · '+name+' ×'+n)
  return f
 }
 function dirty(b,u,e){
  const f=stack(b,u,'源质吞噬',999,5,e)
  f.mods.dirtyHp=f.layers*10
  u.hp=Math.min(u.hp,b.stat(u).hp*Math.max(0,1-b.stat(u).dirtyHp/100))
 }
 function empower(b,e,name,source,turns=2,max=5){
  const f=stack(b,e,name,turns,max,source)
  f.mods.fatigue=-10*f.layers
 }
 function avatar(e){
  const friend=b=>b.living().find(v=>!v.form)
  return {name:'狂兽的胚芽',element:'量子',turns:2,
   stats:{hp:917.28,def:418.95,atk:564.48,spd:107,cr:100,cd:50},
   basic:{kind:'普攻',name:'狂躁的铃音',run(b,u){
    const t=buds(b,e)[0]||e
    b.sp(1)
    if(t.hp<=0)return
    const amount=t.base.hp*(t===e ? .03 : .5)
    if(t.state.barrier>0)loseBarrier(b,t,amount)
    else b.enemyLoseHP(t,amount,u)
    if(t.hp>0)empower(b,t,'狂躁的铃音',e)
   }},
   skill:{kind:'战技',name:'郁结的铃音',ready:b=>!!e.fallenSupport&&!!friend(b),run(b){
    const t=friend(b)
    dirty(b,t,e)
    empower(b,t,'郁结的铃音',e,3,3)
   }}
  }
 }
 function corrode(b,u,e,bud=false){
  if(!u||u.form||u.hp<=0||!e.hp)return
  if(bud){
   const f=stack(b,u,'衰腐',3,5,e)
   f.mods.spd=-u.base.spd*.1*f.layers
   dirty(b,u,e)
  }
  const c=stack(b,u,'堕神衰腐',3,3,e)
  if(c.layers===3)b.enqueue(e,'敌方机制','幻身',()=>{
   if(!e.hp||!u.buffs.includes(c)||c.layers<3)return
   u.buffs.splice(u.buffs.indexOf(c),1)
   b.transform(u,avatar(e))
  },-5)
 }
 function select(b,e,uid){
  const arr=b.living().filter(u=>!u.form)
  const marked=arr.find(u=>u.uid===uid)
  if(marked)return marked
  const candidate=b.enemyTarget(e)
  return candidate&&!candidate.form?candidate:b.pick(arr)
 }
 function feed(b,e,ratio,label){
  const old=e.hp
  e.hp=Math.max(old,Math.min(e.base.hp-(e.debt||0),old+ratio*e.base.hp))
  empower(b,e,label,e)
  b.note(label+' · 回复 '+Math.round(e.hp-old)+' 生命')
 }
 function cast(b,e,n){
  const s=e.state,a=buds(b,e)
  if(n===3&&a.length){
    b.action.label='宏观生态系统'
    b.pick(a,'宏观生态系统 · 吞噬').hp=0
    feed(b,e,.04,'宏观生态系统')
  }else if(n===4){
    const victims=b.enemyAttack(e,{label:'万物于我之中',mult:5,energy:20,aoe:true,split:[...Array(8).fill(.05),.6]})
    for(const u of victims)if(u.hp>0)dirty(b,u,e)
  }else if(n===1){
    const target=select(b,e)
    b.enemyAttack(e,{label:'猎食标记',mult:5,energy:10,targets:[target]})
    corrode(b,target,e)
  }else b.enemyAttack(e,{label:'饥饿的鸣响',mult:1.8,energy:10,aoe:true})
  if(n===4)s.step=0
  s.eyes=n===4?0:s.eyes+1
  b.note('贪饕之眼 '+s.eyes+'/6')
 }
 defineEnemy({id:'503201002',name:'狂兽的胚芽',act(b,v){
  const e=b.targets().find(a=>a.uid===v.summoner)
  if(e&&(!v.state.attack||!b.living().some(u=>!u.form))){
   v.state.attack=true
   b.action.label='前馈控制操纵'
   feed(b,e,.02,'前馈控制操纵')
   return
  }
  const target=select(b,v,e?.state.target)
  b.enemyAttack(v,{label:'拔芽击仔',mult:2,energy:10,targets:[target]})
  if(e){
   v.state.attack=e.phase===2&&b.random('胚芽 · 维持进攻')>=.5
   corrode(b,target,e,true)
  }
 }})
 defineEnemy({id:'5034010',name:'堕神之血•亚婆离',passiveMechanics:true,immuneAdvance:true,
  setup(b,e){
   e.firstHP=e.base.hp
   e.division=clock(b,e,'破胞分生',100,0,()=>spawn(b,e))
   phase(e)
  },
  routeHit(b,e,{type}){
   const s=e.state
   if(s.shieldStage==='active')return {factor:type==='欢愉'?1:.25,absorb:value=>loseBarrier(b,e,value)}
   if(['ready','pending'].includes(s.shieldStage))return {absorb(value){
    const direct=Math.min(value,Math.max(0,e.hp-s.floor*e.base.hp))
    return {direct,locked:value-direct}
   }}
  },
  on(b,e,event,x){
   const s=e.state
   if(event==='phaseStart'&&x.enemies.includes(e))phase(e)
   if((event==='damage'||event==='enemyHpLoss')&&x.enemy===e)check(b,e)
   if(event==='moveEnd'||event==='ultimateEnd'||event==='attackEnd'&&['反击','追加攻击','欢愉追击'].includes(x.tag)&&b.party.includes(x.unit)){
    const u=x.unit,c=effect(u,'堕神衰腐')
    if(c&&c.by===e.uid){
     if(!--c.layers)u.buffs.splice(u.buffs.indexOf(c),1)
     b.note(u.name+' · 堕神衰腐剩余 '+c.layers+' 层')
    }
   }
   if(event==='attackEnd'&&x.enemies.has(e)&&!x.unit.form&&b.party.includes(x.unit))s.target=x.unit.uid
   if(event==='attackEnd'&&x.enemies.has(e))for(const v of buds(b,e)){
     v.state.target=s.target
     if(e.phase===1)b.advance(v,8,e)
   }
   if(event==='kill'&&x.enemy.summoner===e.uid){
    const amount=e.base.hp*.02
    if(s.barrier>0){s.charges++;loseBarrier(b,e,amount);b.note('胚芽被击杀 · 失衡充能 +1，屏障扣除生命上限的 2%')}
    else{
     const floor=['ready','pending'].includes(s.shieldStage)?s.floor*e.base.hp:1
     e.hp=Math.max(floor,e.hp-amount);check(b,e)
     b.note('胚芽被击杀 · 亚婆离流失生命上限的 2%')
    }
   }
   if(event==='kill'&&x.enemy===e){
     for(const u of b.party)if(u.form)b.restore(u,'亚婆离退场')
     e.division.hp=0
     if(e.imbalance)e.imbalance.hp=0
     for(const v of buds(b,e))v.hp=0
   }
  },
  act(b,e){
   const s=e.state
   if(s.eyes>=6)return cast(b,e,4)
   function next(extra){
    const step=s.step++%3
    return step===0?1:step===1?2:buds(b,e).length?3:extra?2:1
   }
   cast(b,e,next(false))
   b.enqueue(e,'敌方追加行动','兽瞳百相',()=>{
    if(e.frozen||e.maxTough&&e.tough<=0&&!s.toughLocked)return
    cast(b,e,next(true))
    if(s.eyes>=6)b.enqueue(e,'敌方追加行动','万物于我之中',()=>{
     if(!e.frozen&&(e.tough>0||!e.maxTough||s.toughLocked))cast(b,e,4)
    })
   })
  }
 })
})()
