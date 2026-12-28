// Open palms share the skull's life. Closed hands are destructible and have their own HP.
function skullPalm(d,pool,side){
 const weak=[side<0?'冰':'火','量子','虚数']
 return {...stageFoe('命运的大手 · '+(side<0?'左':'右'),d.level,d.hp,d.speed,60,weak,d.palmEffectRes??(d.level===120?30:20)),
   elite:false,bars:d.bars,passive:true,atk:0,palm:true,pool}
}
;(()=>{
 const hands=b=>b.foes.filter(f=>f.hand)
 const palms=b=>b.foes.filter(f=>f.palm)
 // PassiveSkill_BGM OnAllowAction / OnEndBreak. Only broken units
 // recover toughness. Partial bars survive both recovery and Skill08.
 function recover(f){
   if(f.tough<=0&&f.maxTough){
     f.tough=f.maxTough
     f.exo=f.maxExo||0
     f.speed=f.base.spd
   }
   f.frozen=false
   f.freezeHit=null
   f.buffs=f.buffs.filter(v=>!v.control)
 }
 function clear(b,e,restore){
   for(const h of hands(b))b.dismiss(h)
   if(restore&&!palms(b).length)for(const sign of [-1,1]){
     const h=b.summon(skullPalm({...e,hp:e.base.hp},e.pool,sign),sign)
     h.phase=e.phase
   }
 }
 function rescue(b,e){
   clear(b,e,true)
   b.joy(20)
   for(const u of b.living())b.buff(u,'魔术助理的提示',2,{pen:20}).teamAura=true
 }
 function grab(b,e){
   const team=b.available()
   if(team.length<2)return
   for(const p of palms(b))b.dismiss(p)
   const n=e.state.grabs++?4:2
   const who=b.enemyTarget(e)
   for(const [hand,side,label] of [['left',-1,'左'],['right',1,'右'],['outerLeft',-2,'外左'],['outerRight',2,'外右']].slice(0,n)){
     const d=skullPalm(e,null,side)
     // Skill03 SummonMonster.InheritSummonerWeakness applies to closed
     // hands. The summon template still supplies elemental resistances.
     b.summon({...d,weak:[...e.weak],palm:false,hand,name:'紧握 · '+label,hp:e.palmHp??1627.5*.371429*(e.level===120?1938.7634*8:484.69086*6.2),bars:[]},side)
   }
   b.capture(who,b.pick(hands(b),'藏身位置'))
   b.action.label='大手发力咯！'
 }
 // Skill06 and Skill07 form one exchange. The target of Skill06 holds the gun.
 function roulette(b,e){
   // EnemySelect, AllowEnemyServant=Forbidden. Skill07 links to Skill06.
   const u=b.enemyTarget(e)
   if(!u)return
   // Skill07 marks a single target only in Part2_FirstGame.
   const single=!e.state.playedRoulette
   e.state.playedRoulette=true
   b.note('命运，轮盘豪赌 · '+u.name)
   for(let i=0;i<5&&u.hp>0&&e.hp>0;i++){
     const mult=2**i
     if(i&&b.random('敌方炸膛')<Math.min(1,.33*i)){
       b.note('敌方炸膛 · '+mult+' 倍')
       b.environmentDamage(e,e.base.hp*.01*mult,'敌方炸膛 · '+mult+' 倍')
       b.joy(20)
       break
     }
     b.enemyAttack(e,{targets:[u],mult,energy:5})
   }
   if(u.hp<=0||!e.hp)return
   b.note('轮到你了！ · '+u.name)
   for(let i=0;i<10&&e.hp>0;i++){
     const mult=2**i,risk=Math.min(1,Math.max(0,.33*i-Math.min(.4,b.world.joy*.005)))
     const reason=mult+' 倍，炸膛率 '+Math.round(risk*100)+'%'
     const choice=i===0?'fire':b.environment({kind:'gun',risk,shooter:u,lethal:e.hp<=e.base.hp*.025*mult,options:[{id:'fire',label:'开枪'},{id:'stop',label:'放弃'}],recommended:risk<.5?'fire':'stop',reason})
     if(choice==='stop')break
     if(risk&&b.random('我方炸膛')<risk){
       // OverrideSkillParams 503501207. LoseHPByRatio consumes shields before ModifySPNew.
       const victims=single?[u]:b.available()
       for(const v of victims){
         const amount=b.stat(v).hp*.25*mult
         const shared=Math.min(b.world.sharedShield||0,amount)
         if(shared)b.world.sharedShield-=shared
         const blocked=Math.min(v.shield,amount-shared)
         v.shield-=blocked
         const loss=amount-shared-blocked
         b.note('炸膛 · '+v.name+' 护盾吸收 '+Math.round(shared+blocked)+'，损失生命 '+Math.round(Math.min(loss,v.hp)))
         if(loss>0)b.loseLife(v,loss)
       }
       for(const v of victims){v.energy=0;b.note(v.name+' 能量清空')}
       break
     }
     // Skill07 deals fixed Quantum damage based on defender max HP. It
     // counts toward suppression, but isn't a normal attack by the shooter.
     b.environmentDamage(e,e.base.hp*.025*mult,'轮到你了！ · '+mult+' 倍')
   }
 }
 // Gluttony_01 Passive01 / Growth: silent initial comparison, strict overtakes.
 // Gluttony_02_Config 2073478658 -> PassiveSkill03[9] -> CriticalChanceBase.
 function laughter(b,e,active){
   for(const u of b.party){
     if(active)b.buff(u,'欢笑',999,{cr:100},e)
     else u.buffs=u.buffs.filter(f=>f.by!==e.uid||f.name!=='欢笑')
   }
 }
 function compare(b,e){
   const s=e.state,lead=Math.sign(b.world.joy-s.mad)
   if(!lead||lead===s.lead)return
   s.lead=lead
   laughter(b,e,lead>0)
   if(lead>0)for(const u of b.available()){b.advance(u,50,e);if(u.memosprite?.active&&!u.memosprite.unit.paused)b.advance(u.memosprite.unit,50,e)}
   else b.advance(e,50,e)
   b.note(lead>0?'欢笑 · 我方行动提前 50%':'疯狂 · 敌方行动提前 50%')
 }
 function gainMad(b,e,n){
   const s=e.state
   s.mad=Math.min(9999,s.mad+n*(s.lead>0?2:1))
   b.note('疯狂点 '+s.mad+' · 笑点 '+b.world.joy)
   compare(b,e)
 }
 function cry(b,e){
   gainMad(b,e,50)
   e.state.power=Math.min(2,e.state.power+1)
   e.state.step=e.state.power===2?4:2
   b.note('为死而生的啼哭 · '+(e.state.power===2?'混沌狂乱':'无常之力'))
 }
 // Skill09/092: five hits, each applies one fifth of the Skill14 override.
 // Skill11 applies the full amount once. Only this boss's status is reversible.
 function dirty(b,e,u,delta){
   let f=u.buffs.find(v=>v.name==='疯狂'&&v.by===e.uid)
   if(!f&&delta<=0)return
   if(!f)f=b.buff(u,'疯狂',999,{dirtyHp:0},e)
   const n=Math.round((f.mods.dirtyHp+delta)*10)/10
   if(n<=0)u.buffs=u.buffs.filter(v=>v!==f)
   else{
     f.mods.dirtyHp=n
     if(delta>0){
       const p=b.stat(u)
       u.hp=Math.min(u.hp,Math.max(1,p.hp*(1-p.dirtyHp/100)))
     }
   }
 }
 function madnessAttack(b,e,label,mult,energy,parts){
   const empowered=e.state.lead<0
   b.enemyAttack(e,{label,mult:mult*(empowered?1.1:1),energy,
     aoe:true,targets:b.available(),split:Array(parts).fill(1/parts),
     afterHit(u){if(empowered&&u.hp>0)dirty(b,e,u,3/parts)}})
 }
 function finale(b,e){
   gainMad(b,e,20)
   madnessAttack(b,e,'谵妄痴愚，寰宇笑剧',5.5,0,1)
   for(const u of b.available())b.energy(u,-u.maxEnergy*.1,true,'寰宇笑剧 · 扣能')
   // AIFlag 5 → 4. Skill11 only removes Charge02.
   e.state.power=1
   e.state.step=3
 }
 // BattleEvent 60051, skill 6005101. Listen to skills, never individual hits.
 function assist(b,e){
   const s=e.state
   if(s.pendingAssist)return
   s.assist=Math.min(100,s.assist+8)
   if(s.assist<100)return
   const label='超银河欢愉魔术秀'
   const opt=b.environment({kind:'ahaAssist',recommended:'use',reason:'星神★阿哈充能已满',options:[
     {id:'use',label},{id:'hold',label:'暂缓至下次技能后'}]})
   if(opt!=='use')return
   s.pendingAssist=true
   b.enqueue({name:'星神★阿哈',uid:'assist60051',hp:1},'环境终结技',label,()=>{
     s.pendingAssist=false
     if(e.hp<=0||!b.foes.includes(e))return
     s.assist=0
     // ShowStanceList is in internal units (30 = 10 displayed).
     const toughness=15/3
     for(let i=0;i<8&&e.hp>0;i++)b.environmentDamage(e,e.base.hp*.04/8,label,'量子',toughness/8)
     b.joy(66)
     b.note('超银河欢愉魔术秀 · 获得 66 笑点')
   },4)
 }
 defineEnemy({
  id:'503501202',name:'贪欢的神颅',
  setup(b,e){Object.assign(e.state,{grabs:0,step:0,mad:0,lead:0,power:0})},
  routeHit(b,e,{type}){
    // MMonster_W5_Gluttony_01_BE_Buff writes the multiplier on OnStack.
    // Entering phase 3 with saved points only establishes the comparison.
    if(e.phase===3&&type!=='真实')return {factor:1+(e.state.damageJoy||0)*.002}
  },
  on(b,e,event,x){
   const s=e.state
   if(event==='phaseStart'&&x.enemies.includes(e)){
     clear(b,e,e.phase===2)
     // Shared HP may be depleted before the last hit of the current skill.
     if(e.pool)e.pool.holdUntilAttackEnd=e.phase===2
     s.step=0
     if(e.phase===2){
       // BattleEvent 20043: BaseSpeed 100, HardLevelGroup 3, Lv.100/120.
       const timer=e.feastClock={name:'贪欢时刻',uid:e.uid+'-feast',ownerEnemy:e,
         get hp(){return e.phase===2?e.hp:0},speed:e.level===120?150:132,gauge:10000}
       b.addClock(timer,()=>({unit:timer,kind:'贪欢时刻',label:'神的餐前甜点',fn(){
         timer.gauge=10000
         // ElationUltra_Phase02 exits breaks and dispels STAT_CTRL before inserting Skill08.
         for(const f of b.targets())recover(f)
         b.note('敌方解除控制与弱点击破 · 量子欢愉伤害')
         b.enemyAttack(e,{mult:5,energy:10,aoe:true,targets:b.available()})
       }}))
       b.note('贪欢时刻 · 速度 '+timer.speed)
       // ChangePhase resets AIFlag to 1 and sets action delay to zero.
       e.gauge=0
     }
     if(e.phase===3){
       for(const h of palms(b))b.dismiss(h)
       e.name='「哲学的胎儿」疯狂'
       e.speed=e.base.spd=e.base.spd*200/160
       e.gauge=0
       b.world.noJoyCost=true
       Object.assign(s,{mad:50,damageJoy:0,lead:b.world.joy>=50?1:-1,assist:0,lastTrigger:e.hp})
       laughter(b,e,s.lead>0)
       b.note('幻乐主的庇佑 · 阿哈时刻不消耗笑点，笑点提高伤害')
     }
   }
   if(event==='pollutionRefill'&&e.phase===2&&x.enemy.pool===e.pool){
     for(const f of b.foes)if(f.pool===e.pool)f.corrosion=x.enemy.corrosion
     for(const h of palms(b))recover(h)
     // Stagger_Recover sets the event delay to zero. It does not cast Skill08 itself.
     e.feastClock.gauge=0
     b.note('贪欢时刻 · 行动值归零')
   }
   if(event==='damage'&&x.enemy.captive&&x.hit.attack&&x.enemy.state.gripHit!==x.hit.attack){
     x.enemy.state.gripHit=x.hit.attack
     const v=b.party.find(t=>t.uid===x.enemy.captive)
     if(v)b.drain(v,.01*b.stat(v).hp,e)
   }
   // OnDeathrattle queues Skill03_Insert. Its reward cannot buff the
   // remaining targets of the attack that killed the occupied hand.
   if(event==='damage'&&x.enemy.captive&&x.enemy.hp<=0&&x.hit.attack)
     s.rescueAttack=x.hit.attack
   if(event==='attackEnd'&&s.rescueAttack===x.id){
     delete s.rescueAttack
     if(hands(b).some(h=>h.captive&&h.killed))rescue(b,e)
   }
   if(event==='kill'&&x.enemy.hand){
     if(x.enemy.captive){
       if(!s.rescueAttack)rescue(b,e)
     }else{
       b.dismiss(x.enemy)
       b.enemyAttack(e,{aoe:true,targets:b.available(),mult:3,energy:10})
     }
   }
   if(event==='showEnd'&&hands(b).length){
     const options=hands(b).map(h=>({id:h.hand,label:h.name,captive:h.captive}))
     const id=b.environment({kind:'hand',options,recommended:options.find(o=>o.captive)?.id,reason:'解救被抓角色'})
     const h=hands(b).find(h=>h.hand===id)
     if(h){
       const miss=!h.captive
       b.enemyLoseHP(h,h.hp)
       // PassiveSkill02 P1, ByDefenderMaxHP, ByBaseDamage.
       if(miss)for(const other of hands(b))b.enemyLoseHP(other,other.base.hp*.25)
     }
   }
   if(e.phase!==3)return
   if(event==='kill'&&x.enemy===e){
     b.world.noJoyCost=false
     laughter(b,e,false)
     for(const u of b.party)u.buffs=u.buffs.filter(f=>f.by!==e.uid||f.name!=='疯狂')
   }
   if(event==='joy'){
     s.damageJoy=b.world.joy
     compare(b,e)
     b.note('幻乐主的庇佑 · '+s.damageJoy+' 笑点，最终伤害提高 '+Number((s.damageJoy*.2).toFixed(2))+'%')
   }
   // ElationPointLead.OnAfterAttack: -765098926 -> PassiveSkill03[8].
   if(event==='attackEnd'&&s.lead>0&&x.unit.role&&x.enemies.has(e))
     for(const u of b.living())dirty(b,e,u,-2)
   if(event==='actionResolved'&&x.unit.role&&
      (b.action.moveKind||b.action.attacks.length||['终结技','欢愉技','助战技','忆灵技'].includes(x.kind)))assist(b,e)
   // Growth.OnHPChange excludes all loss while ExtraTurnPause is present,
   // including hits and follow-ups queued before the inserted skill resolves.
   if((event==='damage'||event==='enemyHpLoss'||event==='actionResolved')&&
      !s.inserting&&e.hp>0&&s.lastTrigger-e.hp>=e.base.hp*.35-1e-6){
     s.inserting=true
     e.frozen=false
     e.freezeHit=null
     e.buffs=e.buffs.filter(f=>!f.control)
     const large=s.power===2
     b.enqueue(e,'插入行动',large?'谵妄痴愚，寰宇笑剧':'为死而生的啼哭',()=>{
       if(large)finale(b,e);else cry(b,e)
       s.lastTrigger=e.hp
       s.inserting=false
     },6)
   }
  },
  act(b,e){
   const s=e.state,i=s.step++
   for(const h of [...palms(b),...hands(b)])recover(h)
   const all=(label,mult,energy)=>b.enemyAttack(e,{label,mult,energy,aoe:true,targets:b.available()})
   if(e.phase===1){
     const h=hands(b).find(x=>x.captive)
     if(h){
       const u=b.party.find(u=>u.uid===h.captive)
       clear(b,e,true)
       b.enemyAttack(e,{label:'死亡，妙手空空',mult:9,targets:[u],energy:10})
     }else{
       all(i%2?'咀嚼圣餐仪式':'命运手偶演出',i%2?3:2.5,5)
       if(e.hp>0)grab(b,e)
     }
   }else if(e.phase===2){
     // OneMorePerTurn pairs AIFlag 1→2 (06,07), then 3→4 (05,01).
     if(i%2===1){
       all('惊喜，礼赠众生',3,10)
       if(e.hp>0&&b.available().length)all('惊喜，礼赠众生 · 命运手偶演出',2.5,5)
     }else{
       b.action.label='命运，轮盘豪赌 · 轮到你了！'
       roulette(b,e)
     }
   }else if(s.power===2)finale(b,e)
   else if(i===1||i===3){b.action.label='为死而生的啼哭';cry(b,e)}
   else{gainMad(b,e,20);madnessAttack(b,e,'乐园坠落的嗤笑',s.power?4.5:3,10,5)}
  }
 })
})()
