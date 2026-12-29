// Monster_W5_AsatPramad_00_AI 的下标为 AIFlag，值为 [技能编号, 下一个 AIFlag]。
;(()=>{
 const ai=[
  null,
  {20:[2,21],21:[1,1],1:[1,2],2:[5,3],3:[6,4],4:[2,1]},
  {1:[2,2],2:[5,3],3:[2,4],4:[7,5],5:[6,6],6:[1,7],7:[1,8],8:[7,1]},
  {1:[3,2],2:[8,3],3:[4,4],4:[8,1]}
 ]
 const names=['','存在的闹剧','讥讽的目光','虚无的愉悦','三重的蔑视','埋梗时刻','爆梗狂欢','收束命运的博弈','清除存在的球戏','愿此行终抵毁灭','令欢愉终归死寂']
 const split={1:Array(3).fill(1/3),3:Array(6).fill(1/6),4:Array(3).fill(1/3),8:[.17,...Array(9).fill(.07),.2]}
 const ratios=[0,2.5,3.5,2.5,3.5,0,5.6,0,3.3,6.5,6.5]
 function clear(b,e,tag){
  for(const u of b.party)u.buffs=u.buffs.filter(v=>v.by!==e.uid||v.name!==tag)
 }
 function blast(b,e,n,manual=false){
  if(!n)return
  // Skill04 applies all DirtyBlood layers before the first damage packet.
  for(const u of b.living()){
    if(u.shield>0||b.world.sharedShield>0||u.buffs.some(v=>v.name==='屏障'))continue
    let f=u.buffs.find(v=>v.name==='噬命'&&v.by===e.uid)
    if(!f)f=b.buff(u,'噬命',999,{},e)
    f.layers=Math.min(5,(f.layers||0)+n);f.mods.dirtyHp=12*f.layers
    u.hp=Math.min(u.hp,b.stat(u).hp*(1-f.mods.dirtyHp/100))
  }
  const victims=b.enemyAttack(e,{label:manual?'主动引爆 · 爆梗':names[6],aoe:true,mult:manual?3:ratios[6],segments:n,energy:10})
  if(manual)for(const u of victims)if(u.hp>0)b.control(e,u,{name:'强烈震荡',turns:1,chance:.6,skip:true})
 }
 // PeakBattle in Skill05 alternates two fixed sets. Each light ID is paired with ID+1.
 const cards={
  23:['阿哈额外回合 20 笑点 / 好戏开场立即行动',10],
  25:['屏障',11],
  27:['护盾 50% / 5%',7],
  29:['火伤与强烈震荡',13],
  31:['虚弱 30% · 2 回合',9]
 }
 function roll(b,e){
  const team=b.living(),foes=b.targets(),s=e.state
  const pool=s.diceCount%2?[31,27,29]:[23,25,29]
  const weight=id=>id===23&&team.some(u=>u.role?.path==='欢愉')?20:cards[id][1]
  const chosen=['first','second','third'].indexOf(e.dicePolicy)
  const best=pool.reduce((a,c)=>weight(c)>weight(a)?c:a)
  const id=b.environment?b.environment({kind:'dice',locked:chosen<0?undefined:pool[chosen],recommended:best,
    reason:'当前骰池权重最高',options:pool.map(v=>({id:v,label:cards[v][0]}))}):chosen<0?best:pool[chosen]
  s.diceCount=(s.diceCount||0)+1
  s.dice=700000+id
  b.note('掷骰 #'+s.diceCount+' · '+pool.map((v,i)=>(i+1)+' '+cards[v][0]+'（权重 '+weight(v)+'）').join(' ｜ '))
  const rest=pool.filter(v=>v!==id)
  const source=b.action?.choices?.find(c=>c.type==='dice')?.source
  b.note((source==='manual'?'手动':source==='plan'?'推演':chosen<0?'自动':'指定')+'选择第 '+(pool.indexOf(id)+1)+' 项 · 我方 '+s.dice+' · 敌方 '+rest.map(v=>700001+v).join(' / '))
  for(const v of [id,...rest]){
   const light=v===id,targets=light?team:foes
   if(v===23){
    if(!light){e.ultra.gauge=0;b.note('好戏开场立即行动')}
    else if(b.aha&&!b.aha.paused)performance(b,20,names[7])
    else b.note('无参演角色，跳过阿哈时刻')
   }else if(v===25){
    for(const u of targets)b.buff(u,'屏障',999,{},e)
   }else if(v===27){
    for(const u of targets){
     const amount=light?b.stat(u).hp*.5:u.base.hp*.05
     if(light)b.grantShield(u,e,'收束命运的博弈 · 护盾',999,amount,undefined,'max')
     else u.shield=Math.max(u.shield||0,amount)
     b.note(u.name+' · 护盾 '+Math.round(amount))
    }
   }else if(v===31){
    if(light){
     for(const u of foes)b.buff(u,'虚弱',2,{fatigue:30},e).debuff=true
    }else{
     for(const u of team)b.debuff(e,u,{name:'虚弱',turns:2,mods:{fatigue:30}})
    }
   }else if(light){
    // Buff_13 is nonlethal and cannot be credited to a party member.
    for(const v of foes){
     const damage=Math.min(Math.max(0,v.hp-1),v.base.hp*.025)
     if(v.buffs.some(f=>f.name==='屏障')){
      v.buffs=v.buffs.filter(f=>f.name!=='屏障')
      b.note(v.name+' · 屏障抵挡骰子伤害')
      continue
     }
     const absorbed=b.absorbShield(v,damage)
     v.hp-=damage-absorbed
     b.note(v.name+' · 骰子火伤 −'+Math.round(damage-absorbed))
    }
    // The same custom tag as Shell's Skill01Check. Buff_13 selects at most two.
    const guests=clowns(b,e)
    for(let i=0;i<2&&guests.length;i++){
     const guest=b.pick(guests,'收束命运的博弈 · 喜剧学家震荡')
     guests.splice(guests.indexOf(guest),1)
     b.buff(guest,'强烈震荡',1,{},e).control=true
    }
   }else{
    const victims=b.enemyAttack(e,{aoe:true,mult:3})
    for(const u of victims)if(u.hp>0)b.control(e,u,{name:'强烈震荡',turns:1,chance:.9,skip:true})
   }
  }
 }
 const clowns=(b,e)=>b.targets().filter(v=>v.summoner===e.uid)
 function show(b,e){
   const s=e.state
   const speed=e.base.spd*167/140
   const event=(name,speed,gauge,fn)=>{
     const unit={name,uid:e.uid+name,speed,gauge,hp:1,ownerEnemy:e.uid}
     b.addClock(unit,()=>({unit,kind:'敌方机制',label:name,fn(){unit.gauge=10000;if(e.hp>0)fn()}}))
     return unit
   }
   e.curtain=event('粉墨登场',115,0,()=>{
     const occupied=new Set(clowns(b,e).map(v=>v.side))
     let count=0
     for(const side of [-1,1,-2,2]){
       if(occupied.has(side)||b.targets().length>=5)continue
       const v=b.summonEnemy(e,{name:'喜剧学家',level:e.level,hp:e.level>=120?7933418.39036003:1537099.84484525,
         speed,tough:40,weak:['物理','火','虚数'],res:{all:20,物理:0,火:0,虚数:0},atk:e.atk,passive:true,pollution:e.pollution,
         hitEnergy:e.hitEnergy,killEnergy:e.killEnergy},side)
       v.paused=true;count++
     }
     b.note('粉墨登场 · 召唤 '+count+' 名喜剧学家')
     if(!e.ensemble?.hp)e.ensemble=event('谐星荟萃',speed,10000,()=>{
       for(const guest of clowns(b,e)){
         if(!guest.frozen&&!guest.buffs.some(v=>v.control)&&guest.tough>0&&b.living().length)b.enemyAttack(guest,{mult:2,energy:5,targets:[b.pick(b.living(),'谐星荟萃 · 随机目标')]})
         // Shell Skill01 / Skill01Multi / Restart sweep the whole group after the attack.
         if(guest.tough<=0||guest.frozen||guest.buffs.some(v=>v.control)){
           guest.tough=guest.maxTough;guest.exo=guest.maxExo||0
           guest.speed=guest.base.spd;guest.frozen=false;guest.freezeHit=guest.iceBreak=null
           b.note('喜剧学家 · 谐星荟萃结束，恢复韧性并解除控制')
         }
         guest.buffs=guest.buffs.filter(v=>!v.control&&(v.name!=='虚弱'||--v.turns>0))
       }
       b.note('谐星荟萃 · 在场 '+clowns(b,e).length+' 名')
     })
   })
 }
 function cast(b,e,id){
  const label=names[id]
  b.action.label=label
  if(id===5){
   const team=b.living()
   const assigned=[]
   for(let i=0;i<4&&team.length;i++){
    const u=team.find(v=>!v.buffs.some(f=>f.by===e.uid&&f.name==='爆梗'))||b.pick(team,'埋梗时刻 · 追加层')
    assigned.push(u)
    const old=u.buffs.find(v=>v.by===e.uid&&v.name==='爆梗')
    if(old)old.layers++
    else b.buff(u,'爆梗',999,{},e).layers=1
   }
   b.note('埋梗时刻 · 蓄力，合计 4 层')
   if(e.disarm)for(let i=0;i<4&&team.length;i++){
     const owner=assigned[i],phase=e.phase
     b.enqueue(owner,'特殊行动','主动引爆 · 爆梗',()=>{
       const f=owner.buffs.find(t=>t.by===e.uid&&t.name==='爆梗')
       if(!f||!e.hp||phase!==e.phase||owner.buffs.some(v=>v.control&&v.skip))return
       if(!--f.layers)owner.buffs.splice(owner.buffs.indexOf(f),1)
       blast(b,e,1,true)
     },10)
   }
   return
  }
  if(id===7)return roll(b,e)
  if(id===6){
   const n=b.living().reduce((a,u)=>a+(u.buffs.find(v=>v.by===e.uid&&v.name==='爆梗')?.layers||0),0)
   clear(b,e,'爆梗')
   b.note('爆梗狂欢 · 引爆 '+n+' 层，每层独立受击')
   return blast(b,e,n)
  }
  const victims=b.enemyAttack(e,{label,aoe:id!==2,mult:ratios[id],split:split[id],energy:id===9||id===10?20:10})
  const live=victims.filter(u=>u.hp>0)
  if(id===8&&live.length)b.control(e,b.pick(live,'清除存在的球戏'),{name:'强烈震荡',turns:1,chance:.6,skip:true})
 }
 function enter(b,e){
  const phase=e.phase,s=e.state
  s.flag=phase===1?20:1
  if(phase===1)show(b,e)
  e.curtain.speed=115*[0,1,1.15,1.3][phase]
  clear(b,e,'爆梗')
  function clock(name,speed,gauge,fn){
   const timer={name,uid:e.uid+name,speed,gauge,get hp(){return e.phase===phase&&b.foes.includes(e)?e.hp:0}}
   b.addClock(timer,()=>({unit:timer,kind:'敌方机制',label:name,fn(){
    timer.gauge=10000
    if(name!=='好戏开场'&&(e.frozen||(e.maxTough&&e.tough<=0))){b.note('控制或击破，跳过连携');return}
    fn()
   }}))
   return timer
  }
  if(phase>=2)e.ultra=clock('好戏开场',phase===2?95:95*1.35,10000,()=>{
   e.frozen=false;e.freezeHit=e.iceBreak=null;e.tough=e.maxTough;e.exo=e.maxExo||0;e.speed=e.base.spd
   b.note('好戏开场 · 解除冻结与弱点击破')
   cast(b,e,phase===2?9:10)
  })
  if(phase===3){
   let plant=true
   clock('归寂·成',120,10000,()=>{cast(b,e,plant?5:6);plant=!plant})
   clock('归寂·住',140,5000,()=>cast(b,e,7))
  }
 }
 defineEnemy({
  id:'801503006',name:'万色返空主，归寂',
  setup:enter,
  on(b,e,event,x){
   if(event==='phaseStart'&&x.enemies.includes(e))enter(b,e)
   if(event==='break'&&x.enemy===e){
    e.state.flag=1
    if(e.phase!==3)clear(b,e,'爆梗')
   }
   if(event==='kill'&&x.enemy.summoner===e.uid){
    const amount=x.enemy.atk*1.2
    b.world.sharedShield=(b.world.sharedShield||0)+amount
    b.note('谢幕 · 悲剧内核，队伍共享护盾 +'+Math.round(amount))
    if(!clowns(b,e).length&&e.ensemble)e.ensemble.hp=0
   }
   if(event==='kill'&&x.enemy===e){
    e.curtain.hp=0
    if(e.ensemble)e.ensemble.hp=0
    for(const v of b.foes)if(v.summoner===e.uid){v.hp=0;v.pollution=0}
    clear(b,e,'爆梗')
   }
   if(event==='beforeHurt'&&x.amount>0){
    const u=x.unit,i=u.buffs.findIndex(v=>v.by===e.uid&&v.name==='屏障')
    if(x.packet?.blocked)x.amount=0
    else if(i>=0){
      u.buffs.splice(i,1);x.amount=0
      if(x.packet)x.packet.blocked=true
      b.note(u.name+' · 屏障抵挡伤害')
    }
   }
  },
  act(b,e){
   const phase=e.phase
   function next(){
    const [id,flag]=ai[phase][e.state.flag]
    e.state.flag=flag
    cast(b,e,id)
   }
   next()
   b.enqueue(e,'敌方追加行动','三面化身',()=>{
    if(e.phase===phase&&e.hp>0&&!e.frozen&&(!e.maxTough||e.tough>0)&&b.living().length)next()
   })
  }
 })
})()
