// Stage traits use the same events as gear and roles. Changes in phases do not emit a kill.
function enemySlots(group){
 return group.flatMap(d=>{
   if(d.script==='503501202'){
     const pool={value:d.hp}
     return [skullPalm(d,pool,-1),{...d,pool},skullPalm(d,pool,1)]
   }
   if(d.group==='theater'){
     const pool={value:d.hp}
     return d.members.map(a=>({...d,monsterId:a.monsterId,name:a.name,weak:a.weak,res:a.res,tough:a.tough,speed:a.speed,pool}))
   }
   if(d.group!=='banana')return [d]
   const pool={value:d.hp}
   const slot=(name,speed,tough,weak,main=false)=>({...d,name:'蕉研组的'+name,speed,tough,weak,pool,
     res:{all:20,...Object.fromEntries(weak.map(k=>[k,0]))},atk:main?d.atk:0,passive:!main})
   const assistant=()=>slot('助蕉',145.2,60,['冰','雷','虚数'])
   return [slot('财富蕉师',158.4,60,['火','雷','虚数']),assistant(),slot('谐乐蕉师',171.6,140,['火','冰','虚数'],true),assistant(),slot('筑梦蕉师',132,60,['火','冰','雷'])]
 })
}
defineSystem({
 order:-300,
 init(b){b.stage={used:new Set(),first:false}},
 name:'关卡 · 刚毅',
 stats(b,u,p){if(b.cfg.rule==='iron')p.healing-=70;if(b.cfg.quadrant==='laugh')p.el+=50},
 hit(b,{e,o,tag,type,family,s,u}){
   const c=b.cfg
   if(type==='真实')return
   if(c.rule==='aa1202'&&(tag==='忆灵技'||o.memo))s.cd-=150
   if(c.rule==='steady')o.mult=(o.mult??1)*.9
   if(c.quadrant==='cleanup'&&['普攻','强化普攻'].includes(tag)){s.pen+=60;o.feastAsElation=true}
   if(c.quadrant==='lead'&&u===b.party[0]&&['战技','强化战技','终结技'].includes(tag))s.pen+=50
   if(c.rule==='armor'||c.rule==='balanceHard')o.mult=(o.mult??1)*(1-(e.scales||0)*(c.rule==='balanceHard'?.03:.02))
   if(c.rule==='iron'&&['击破','超击破'].includes(family))o.mult=(o.mult??1)*.5
   if(c.quadrant==='ult'&&['战技','强化战技','终结技'].includes(tag))o.dmg=(o.dmg||0)+40
   const mid=midBonus(c,b.round)
   if(mid){o.mid=mid;o.mult=(o.mult??1)*(1+mid/100)}
 },
 on(b,event,x){
   const {rule,quadrant:q}=b.cfg,unit=x.unit
   if(event==='boot'&&['balance','balanceHard','steady'].includes(rule)){
     const team=b.living().sort((a,z)=>b.stat(z).spd-b.stat(a).spd)
     const hard=rule==='balanceHard',label=hard?'均衡+':'均衡'
     for(const u of team)b.drain(u,b.stat(u).hp*(hard?.7:.5),null)
     if(rule!=='steady'&&team.length){
       const slow=team.at(-1)
       for(const fast of team.slice(0,hard?2:1))b.buff(fast,label+' · 减速',999,{spd:-.2*fast.white.spd}).ownerOnly=true
       b.buff(slow,label+' · 加速',999,{spd:.15*slow.white.spd}).ownerOnly=true
     }
   }
   if(rule==='steady'&&event==='beforeHurt')x.amount*=.9
   if(q==='laugh'){
     if(event==='showStart'&&!b.stage.laugh){b.stage.laugh=true;b.joy(10)}
     if(event==='showEnd')b.stage.laugh=false
   }
   if(rule==='armor'||rule==='balanceHard'){
     if(event==='boot'||event==='waveStart')for(const e of b.targets())e.scales=20
     if(event==='phaseStart'||event==='enemyEnter')for(const e of x.enemies)e.scales=20
     if(event==='attackEnd')for(const e of x.enemies)if(e.scales>0)e.scales--
   }
   if(rule==='king'||rule==='hard'){
     if(event==='boot')for(const u of b.living())b.drain(u,b.stat(u).hp*(rule==='hard'?.7:.5),null)
     if(event==='enemyAttackEnd')for(const u of x.victims)if(u.hp>0)b.advance(u,-b.pick([5,rule==='hard'?20:10],'滋扰 · '+u.name))
   }
   if(event==='turnStart'&&rule==='blood'){
     b.note('血嗜 · 回合开始时损失 500 生命')
     b.loseLife(unit,500)
     if(!unit.hp)return
   }
   if(q==='joy'){
     if(event==='ultimate'&&!b.stage.used.has(unit.uid)){b.stage.used.add(unit.uid);b.joy(30);b.note('无上喜悦 · 首次终结技 +30 笑点')}
     if(event==='attackEnd'&&unit.role?.path==='欢愉'){
       b.world.bladeCharge=Math.min(100,(b.world.bladeCharge||0)+2)
       b.note('破空斩 · 充能 '+b.world.bladeCharge+'%（仅记录）')
     }
   }
   if(q==='ult'&&event==='turnStart'&&!b.stage.first){
     b.stage.first=true
     for(const u of b.living())b.energy(u,.25*u.maxEnergy,true)
     b.note('终结之吻 · 全队固定恢复 25% 能量')
   }
   if(q==='anvil'&&(event==='shield'||event==='healed')&&x.from&&unit!==x.from)
     b.buff(unit,'锤砧战术',2,{pen:20},unit)
   if(q==='anvil'&&event==='beforeHurt'&&unit.buffs.some(s=>s.name==='锤砧战术'))x.amount*=.75
 }
})

// Lv.4. Only damage is scored. Suppression consumes HP separately, limited by the current refill.
function takeEnemyHit(e,value,type,feastAsElation=false){
 if(!e.corrosion){e.hp=Math.max(0,e.hp-value);return 0}
 const c=e.corrosion,rate=type==='欢愉'||feastAsElation?3:1
 const taken=Math.min(value,e.hp/(1+rate)),loss=taken*rate
 c.suppressed+=loss
 e.hp=Math.max(0,e.hp-taken-loss)
 if(e.hp<1e-6)e.hp=0
 return loss
}
function pressure(e){return Math.min(1,(e.corrosion.suppressed+(e.debt||0))/e.corrosion.max)}
function needsRefill(e){
 if(e.phase===2&&(e.script==='503501202'||e.palm))return !e.corrosion||pressure(e)<.77-1e-10
 return e.pollution===4&&e.phase>e.bars.length&&(!e.corrosion||pressure(e)<.77-1e-10)
}
function refill(e){
 const c=e.corrosion??={max:e.base.hp*(e.script==='503501202'||e.palm?1:e.bars.length?1.8:1.2),suppressed:0,count:0}
 c.count++
 e.debt=(e.debt||0)/e.base.hp*c.max
 e.base.hp=c.max
 e.hp=c.max-c.suppressed-e.debt
 return c
}
function midBonus(cfg,round){
 return cfg.mode==='aa'&&!isExtreme(cfg)?Math.min(4,Math.max(0,round-2))*50:0
}

defineSystem({
 order:-300,
 name:'逐光捡金 · 4.7',
 hit(b,{tag,type,o}){
   if(type==='真实')return
   if(b.cfg.rule==='moc1037'&&['普攻','强化普攻'].includes(tag))o.dmg=(o.dmg||0)+50
   if(b.cfg.rule==='as3022')o.vul=(o.vul||0)+(['战技','强化战技'].includes(tag)?25:0)+(type==='欢愉'?15:0)
 },
 on(b,event,x){
   const rule=b.cfg.rule
   if(rule==='as3022'&&event==='break'){
     for(const u of b.living()){
       u.buffs=u.buffs.filter(f=>!f.control)
       if(u.energy<u.maxEnergy)b.energy(u,u.maxEnergy-u.energy,true,'坚防守备')
     }
   }
   if(rule==='pf2028'){
     if(event==='kill')b.joy(1)
     if(event==='joy')b.world.stageMorale=(b.world.stageMorale||0)+2
     // Approximation: use the first surviving performer as the stage skill's stat source.
     if(event==='showEnd'){
       const u=x.players.find(a=>a.hp>0)??b.living()[0]
       for(let i=0;u&&i<15&&b.targets().length;i++)
         elHit(b,u,b.pick(b.targets(),'战熄潮平'),3.5,'战熄潮平',{element:'虚数',points:x.n,additional:true})
     }
   }
   if(rule!=='moc1037')return
   if(event==='attackEnd'&&['普攻','强化普攻'].includes(x.tag)){
     b.stage.segments=Math.min(15,(b.stage.segments||0)+1)
     b.note('记忆紊流 · '+b.stage.segments+' 段')
   }
   if(event==='waveStart')b.stage.segments=0
   if(event==='roundStart'&&b.stage.segments){
     const u=b.living()[0]
     for(let i=0;i<b.stage.segments&&b.targets().length;i++){
       const e=b.pick(b.targets(),'记忆紊流')
       b.deal(u,e,e.seasonRate??.012,{type:'真实',label:'记忆紊流',base:e.base.hp,additional:true})
     }
     b.stage.segments=0
   }
 }
})
