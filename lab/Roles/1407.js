defineRole({
 globalSkill:{
   triggered(b,s){return s.used!=null},
   status(b,s){return (s.used?'本场已触发。':'本场还可触发 1 次。')+this.desc},
   name:'月茧之庇',desc:'每场一次。同一行动中遭到致命攻击的角色保留 1 点生命，可行动一次。获得治疗使生命提高或获得护盾可解除月茧，否则下个回合开始时退场。',
   on(b,event,x,s){
     const u=x.unit
     if(event==='fatalAttack'&&!x.prevent&&(!s.used||s.used===b.action)){
       s.used=b.action;x.prevent=true
       Object.assign(b.buff(u,'月茧',999),{cocoonUntil:u.turn+2,source:'遐蝶 · 仓库技'})
       return
     }
     if(!['healed','shield','beforeTurn','death'].includes(event)||!u?.buffs)return
     const cocoon=u.buffs.find(f=>f.cocoonUntil)
     if(!cocoon)return
     const expired=event==='beforeTurn'&&u.turn>=cocoon.cocoonUntil
     if(expired||event==='death'||(event==='healed'&&x.amount>0)||(event==='shield'&&u.shield>0)){
       u.buffs=u.buffs.filter(f=>f!==cocoon)
       if(expired){b.note(u.name+' · 月茧到期');b.defeat(u)}
       else if(event!=='death')b.note(u.name+' · 解除月茧')
     }
   }
 },
 id:'1407',name:'遐蝶',path:'记忆',element:'量子',rank:0,maxRank:6,kit:kits['1407'],
 traces:{basic:6,skill:10,ultimate:10,talent:10,memoSkill:6,memoTalent:6},
 energy:0,start:0,stats:{hp:8050,atk:1490,def:1090,spd:94,cr:63,cd:174},
 techName:'悲鸣，赐死之先声',
 coverage:'按四名80级角色新蕊上限34000。死龙自动连续吐息至自爆，不走留场普攻路线。二魂拉条按插入强化战技模拟，不推进本体增益计时。召唤至自爆间不插入敌方行动，未模拟后援分摊、转阶段与忆灵单独承伤。全体减抗以等值穿透结算。',
 state:{bud:0,dragon:0,ember:0,overflow:0},
 fields:{bud:['新蕊',68000]},
 setup(b,u){
  if(u.tech)b.enqueue(u,'秘技',u.role.techName,()=>{
   u.role.call(b,u,.5)
   u.role.spend(b,u,.4)
  },0)
  else u.state.bud=Math.min(34000,u.state.bud+10200)
 },
 modifiers(b,u,v,p){
  if(u.rank>=4)p.incomingHeal=(p.incomingHeal||0)+20
  if(u.state.dragon)p.pen+=100*u.param('ultimate','03',3)
  if(u===v){
   if(u.hp>=p.hp*.5)p.spd+=.4*u.white.spd
   if(u.rank>=6)p.pen+=20
  }
 },
 spend(b,u,ratio){
  for(const v of b.living()){
   b.drain(v,v.hp*ratio,u)
   for(const key of ['night','ika']){
    const hp=v.state[key]
    if(!(hp>1))continue
    const loss=Math.min(hp-1,hp*ratio)
    v.state[key]-=loss
    b.emit('memoLoss',{unit:v,loss})
   }
  }
 },
 gain(u,n){
  const s=u.state
  if(s.dragon)s.dragon=Math.min(34000,s.dragon+n)
  else s.bud=Math.min(s.lifePoem?68000:34000,s.bud+n)
 },
 on(b,u,event,x){
  if((event==='hurt'||event==='hpLoss'||event==='memoLoss')&&x.loss>0){
   u.role.gain(u,x.loss)
   const n=Math.min(u.param('talent','04',2),(u.buffs.find(f=>f.name==='掌心淌过的荒芜')?.mods.budStacks||0)+1)
   b.buff(u,'掌心淌过的荒芜',u.param('talent','04',3),{budStacks:n,dmg:n*100*u.param('talent','04',1)})
  }
  if(event==='healed'||event==='memoHeal'){
   if(u.healAction!==b.action){u.healAction=b.action;u.converted=new Map()}
   const k=event+x.unit.uid,used=u.converted.get(k)||0,n=Math.min(4080-used,x.raw)
   u.converted.set(k,n+used)
   u.role.gain(u,n)
  }
 },
 call(b,u,ratio){
  const s=u.state
  s.overflow=Math.max(0,s.bud/34000-1)*100*(b.targets().length<=2?.0072:.0024)
  s.bud=0;s.dragon=34000*ratio
  b.emit('summon',{unit:u})
  for(const v of b.living())b.buff(v,'震彻寂壤的怒啸',3,{dmg:u.param('memoTalent','m05')*100},u)
  if(u.rank>=2){
   s.ember=2;b.advance(u,100)
   b.enqueue(u,'战技','骸爪，冥龙之环拥',()=>{
    if(!s.dragon)return
    u.gauge=10000
    const p=i=>u.param('skill','09',i)
    u.role.spend(b,u,p(0))
    s.bud+=10200
    b.strike(u,'战技',()=>{for(const i of [1,2])for(const e of b.targets())u.role.hit(b,u,e,p(i),'骸爪，冥龙之环拥',0,i===2)})
    b.emit('memoAction',{unit:u})
    b.emit('moveEnd',{unit:u,move:u.role.skill})
   },3)
  }
  b.enqueue(u,'忆灵技','燎尽黯泽的焰息',()=>u.role.act(b,u),4)
 },
 hit(b,u,e,n,label,dmg=0,memo=true){
  const mult=u.rank<1?1:e.hp<=e.base.hp*.5?1.4:e.hp<=e.base.hp*.8?1.2:1
  b.deal(u,e,n,{base:b.stat(u).hp,label,mult,dmg,memo,ignoreWeakness:memo&&u.rank>=6,breakPower:10})
 },
 act(b,u){
  const s=u.state,p=i=>u.param('memoSkill','m02',i),q=i=>u.param('memoTalent','m06',i)
  let fire=0
  b.strike(u,'忆灵技',()=>{
   while((s.ember||s.dragon>34000*p(4))&&b.targets().length){
    if(s.ember)s.ember--
    else s.dragon=Math.max(1,s.dragon-34000*p(0))
    fire++
    for(const e of b.targets())u.role.hit(b,u,e,p(Math.min(3,fire)),'燎尽黯泽的焰息',30*Math.min(6,fire))
   }
   for(let i=0;i<q(1)+(u.rank>=6?3:0)&&b.targets().length;i++)
    u.role.hit(b,u,b.pick(b.targets(),'晦翼弹射'),q(0)+s.overflow,'灼掠幽墟的晦翼',30*Math.min(6,fire))
  })
  s.dragon=0;b.emit('dismiss',{unit:u})
  for(const v of b.living())b.heal(v,b.stat(u).hp*q(2)+q(3),u)
 },
 basic:{kind:'普攻',name:'哀悼，死海之涟漪',run(b,u){
  b.strike(u,'普攻',()=>b.deal(u,b.main(),u.param('basic','01'),{base:b.stat(u).hp,label:'哀悼，死海之涟漪',breakPower:10}))
  b.sp(1)
 }},
 skill:{kind:'战技',name:'缄默，幽蝶之轻抚',ready:()=>true,run(b,u){
  const p=i=>u.param('skill','02',i),t=b.main()
  u.role.spend(b,u,p(0))
  b.strike(u,'战技',()=>{for(const e of b.targets())if(Math.abs(e.slot-t.slot)<=1)
   b.deal(u,e,p(e===t?1:2),{base:b.stat(u).hp,label:'缄默，幽蝶之轻抚',breakPower:e===t?20:10})})
 }},
 ultimate:{name:'亡喉怒哮，苏生之颂铃',ready:(b,u)=>!u.state.dragon&&u.state.bud>=34000,run(b,u){u.role.call(b,u,1)}}
})
