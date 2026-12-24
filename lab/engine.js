// The runner has no character ids or character-specific decisions. All combat callbacks are synchronous.
'use strict'
const roles = new Map(), systems = [], enemies = new Map()
function defineEnemy(d){
 if(!d.id||enemies.has(d.id)||typeof d.act!=='function')throw Error('敌人脚本需要唯一编号和 act')
 enemies.set(d.id,d)
}
function defineRole(d) {
  if (['__proto__','prototype','constructor'].includes(d.id)||!/^[a-zA-Z0-9_-]{1,48}$/.test(d.id) || !d.name || !d.stats || !d.basic || roles.has(d.id))
    throw Error('角色需要唯一的 id、名称、基础面板和普攻')
  roles.set(d.id,d)
}
function defineSystem(system){systems.push(system)}
const cap=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
function seedStream(input) {
  let h=2166136261
  for(const ch of String(input)) h=Math.imul(h^ch.codePointAt(0),16777619)
  return ()=>{let z=h=(h+0x6D2B79F5)|0;z=Math.imul(z^z>>>15,z|1);z^=z+Math.imul(z^z>>>7,z|61);return ((z^z>>>14)>>>0)/4294967296}
}
const defaults={hp:3000,atk:2000,def:1000,spd:100,cr:5,cd:50,el:0,dmg:0,pen:0,ignore:0,eIgnore:0,amplify:0,err:100,be:0,ehr:0,effectRes:0,healing:0,shieldBonus:0,aggro:0,vul:0}
function basicAttack(name,label=name){
 return {name,kind:'普攻',run(b,u){
   b.strike(u,'普攻',()=>b.deal(u,b.main(),u.param('basic','01',0,1),{label,breakPower:10}))
   b.energy(u,20);b.sp(1)
 }}
}
function simulate(cfg,brief=false,probe=null,driver=null){
 const rand=seedStream(cfg.seed), openingGains=[], rows=[], queue=[], clock=[], formulas=new Map(), party=[], foes=[]
 let turns=0,current=null, av=0,seq=0,ticks=0,depth=0,total=0,attackId=0,attack=null
 const waves=stageWaves(cfg),finish=cfg.finish||'av',useCycles=cfg.mode!=='as'&&(cfg.mode!=='free'||finish!=='av')
 let wave=1,round=1,roundEnd=firstRound(cfg.mode),endReason='',down=0
 const progress=()=>({wave,round,mid:midBonus(cfg,round),remaining:Math.max(0,roundEnd-av)})
 const world={sp:cfg.sp,spMax:cfg.spMax,...cfg.shared}, alive=u=>u.hp>0, living=()=>party.filter(alive)
 // Keep the rest of a multi-hit attack on the old shared bar. Actual HP
 // loss and suppression stay capped. The next action sees the refill.
 const targetable=e=>!e.environment&&(alive(e)||!!(attack&&e.pool?.holdUntilAttackEnd))
 const targets=()=>foes.filter(targetable)
 const globalSkills=[...roles.values()].filter(r=>r.globalSkill&&globalEnabled(cfg,r.id))
   .map(r=>({skill:r.globalSkill,role:r,state:{}}))
 const available=()=>living().filter(v=>!v.capturedBy&&!v.form)
 let directing=false
 const chosen={}
 function targetChoice(type,title,list,auto,explicit=false){
   if((!directing||depth)&&!explicit||!auto||list.length<2)return auto
   if(chosen[type])return list.find(t=>t.uid===chosen[type])||auto
   const ally=type==='ally'
   const options=list.map(t=>({id:t.uid,label:(t.slot+1)+' · '+t.name,
     detail:ally?(t.maxEnergy?'能量 '+Math.floor(t.energy)+' / '+t.maxEnergy:'特殊资源')+'　生命 '+Math.floor(t.hp):
      '生命 '+Math.ceil(t.hp)+'　韧性 '+Math.ceil(t.tough)}))
   const canPlan=ally?(!cfg.auto?.ally||cfg.auto.ally==='auto'):!cfg.auto?.hand||cfg.auto.hand==='auto'||!list.some(t=>t.hand)
   const uid=chosen[type]=orders.ask(type,title,options,auto.uid,'',canPlan)
   return list.find(t=>t.uid===uid)
 }
 const first=except=>targetChoice('ally','选择队友',available().filter(v=>v!==except),policy.support(except))
 const main=()=>{
   const list=targets()
   const preferred=list.slice().sort((a,b)=>Math.abs(a.slot-(foes.length-1)/2)-Math.abs(b.slot-(foes.length-1)/2))[0]
   return policy.target(preferred,t=>targetChoice('enemy','选择攻击目标',list,t))
 }
 const note=t=>{if(current&&!probe) current.trace.push({type:'text',text:String(t)})}
 function random(label){const n=probe?.active?probe.random(label):rand();if(probe?.active&&!label?.startsWith('暴击 · '))probe.varies=true;if(current&&!probe)current.rolls.push({label,n});return n}
 function pick(arr,label='随机目标'){return arr.length>1?arr[Math.floor(random(label)*arr.length)]:arr[0]}
 function emit(event,payload={}){
   if(event==='shield'&&payload.unit){
     payload.unit.shieldSource=payload.from?.uid
     for(const buff of payload.unit.buffs||[])if(buff.srShield&&buff!==payload.effect)delete buff.srShield
   }
   if(++depth>48) throw Error('触发递归超过 48 层，请检查脚本条件')
   for(const e of foes)if((e.atk>0||e.ai?.passiveMechanics)&&(alive(e)||payload.enemy===e))e.ai?.on?.(b,e,event,payload)
   for(const system of systems) system.on?.(b,event,payload)
   for(const g of globalSkills)g.skill.on?.(b,event,payload,g.state)
   for(const u of party) if(alive(u)&&!u.form) u.role.on?.(b,u,event,payload)
   depth--
   return payload
 }
 function stat(u,local=false,log=null){
   const p={...u.base}
   if(u.environment)return p
   for(const s of u.buffs)for(const [k,v] of Object.entries(s.mods))if(!local||!s.converted?.includes(k))p[k]=(p[k]||0)+v
   // Only row snapshots collect attribution. Hooks run exactly once, in normal battle order.
   let previous=log&&{...p}
   const mark=log?(name,owner=u,turns,info,count)=>{
     const mods={}
     for(const k in p)if(p[k]!==previous[k]){
       const delta=p[k]-(previous[k]??0)
       if(Math.abs(delta)>1e-9)mods[k]=delta
       previous[k]=p[k]
     }
     if(Object.keys(mods).length||info)log.push({name,by:owner.uid,mods,turns,info,count})
   }:undefined
   for(const sys of systems)if(sys.stats){sys.stats(b,u,p,mark);mark?.(sys.name||'战斗效果')}
   for(const a of party)if(alive(a)&&!a.form&&a.role.modifiers){
     a.role.modifiers(b,a,u,p,mark);mark?.(a.name+' · 被动',a)
   }
   if(!local){
     for(const sys of systems)if(sys.sharedStats){sys.sharedStats(b,u,p,mark);mark?.(sys.name||'队伍加成')}
     for(const a of party)if(alive(a)&&!a.form&&a.role.share){
       a.role.share(b,a,u,p,mark);mark?.(a.name+' · 属性转化',a)
     }
   }
   for(const sys of systems)if(sys.finishStats){sys.finishStats(b,u,p,mark);mark?.(sys.name||'装备加成')}
   if(!Number.isFinite(p.spd)||p.spd<=0)throw Error('速度必须是正数')
   return p
 }
 function buff(u,name,turns,mods={},owner=u,converted=[]){
   const prev=u.buffs.findIndex(s=>s.name===name&&s.by===owner.uid)
   const val={name,by:owner.uid,source:owner.name,turns,mods,converted,born:u.turn}
   if(prev<0)u.buffs.push(val);else u.buffs[prev]=val
   note(u.name+' · '+name+(turns>900?'':' '+turns+' 回合'))
   if(mods.defDown>0)emit('defDown',{unit:owner,enemy:u})
   return val
 }
 function tick(u){
   const expires=u.buffs.filter(s=>s.born!==u.turn&&--s.turns<=0)
   u.buffs=u.buffs.filter(s=>!expires.includes(s))
   if(expires.some(z=>z.srShield))u.shield=0
   for(const z of expires)if(z.mods.weakness&&!u.natural.includes(z.mods.weakness)&&!u.buffs.some(f=>f.mods.weakness===z.mods.weakness))u.weak=u.weak.filter(v=>v!==z.mods.weakness)
 }
 // A simultaneous advance may put multiple units on zero. Retain their
 // previous AV order inside this group, without reordering other clocks.
 const tied=new WeakMap(),immediate=new Map()
 function actNow(u){
   if(!u||!alive(u)||u.capturedBy)return
   u.gauge=0;tied.delete(u);immediate.set(u,++seq)
   note(u.name+' 立即行动')
 }
 function advanceGroup(units,percent,source){
   const group={}
   for(const u of units){
     const before=u.gauge/speed(u)
     advance(u,percent,source)
     if(u.gauge===0)tied.set(u,{group,before})
   }
 }
 function advance(u,percent,source=party.find(a=>a.uid===current?.uid)){
   if(!u||u.capturedBy||u.paused&&u.ai?.immuneAdvance&&percent>0)return
   if(source!==u&&percent>0&&source?.buffs?.some(t=>t.name==='特邀嘉宾')){note('特邀嘉宾 · 对其他目标的行动提前无效');return}
   u.gauge=Math.max(0,u.gauge-percent*100)
   note(u.name+' 行动'+(percent>=0?'提前':'延后')+Math.abs(percent)+'%')
 }
 function energyCap(u){
   const extra=u.role.energyCap
   return (typeof extra==='function'?extra(b,u):extra)??u.maxEnergy
 }
 function energy(u,amount,fixed=false,source=''){
   if(u.form||!u.maxEnergy||!alive(u))return 0
   const before=u.energy,rate=fixed?1:stat(u).err/100,x=amount*rate
   u.energy=cap(before+x,0,energyCap(u))
   const actual=u.energy-before
   const label=source||current?.label||'进战'
   if(!brief){
     const fmt=n=>+n.toFixed(4)
     const gains=current?.gains||openingGains
     gains.push({unit:u.uid,source:label,base:amount,rate,before,actual,fixed:!!fixed,after:u.energy})
     if(source||fixed)note(u.name+' · '+label+'　+'+fmt(actual)+' 能量（'+fmt(amount)+(fixed?' 固定':' × '+fmt(rate*100)+'%')+(x-actual>1e-7?'，溢出 '+fmt(x-actual):'')+'）')
   }
   if(x>0)emit('energized',{unit:u,amount:x,actual,fixed:!!fixed,source:label})
   return actual
 }
 function sp(amount){
   const before=world.sp
   world.sp=cap(world.sp+amount,0,world.spMax)
   if(world.sp>before)emit('spGain',{unit:party.find(v=>v.uid===current?.uid),amount:world.sp-before})
 }
 function pay(u,alternative){
   const used=alternative&&u.state[alternative]>0?alternative:'sp'
   if(used!=='sp')u.state[alternative]--
   else if(world.sp>=1)sp(-1)
   else throw Error(u.name+' 战技点不足')
   if(current)current.paidBy[u.uid]=(current.paidBy[u.uid]||0)+1
   emit('spent',{unit:u,used})
 }
 function drain(u,x,from){
   const loss=Math.max(0,Math.min(x,u.hp-1))
   if(loss>0){u.hp-=loss;note(u.name+' 消耗生命 '+Math.round(loss));emit('hpLoss',{unit:u,from,loss})}
   return loss
 }
 // An alternate form occupies the same party position. Keep the original
 // combat state private so the timeline never serializes executable moves.
 const originals=new WeakMap()
 function transform(u,form){
   if(u.form||!alive(u)||!form?.basic||!(form.turns>0))return false
   const held={};for(const key of ['base','hp','energy','maxEnergy','gear','shield','shieldSource','buffs','name','element','state','goodParts'])held[key]=u[key]
   originals.set(u,held)
   u.form={...form}
   u.base={...u.base,...form.stats};u.hp=form.hp??u.base.hp
   u.name=form.name||'幻身';u.element=form.element||u.element
   u.energy=u.maxEnergy=u.shield=0;u.shieldSource=null
   u.buffs=[];u.gear={outer:'0',inner:'0',cone:'0',pairs:[]}
   u.state={good:0};u.goodParts=[]
   for(let i=queue.length-1;i>=0;i--)if(queue[i].unit===u)queue.splice(i,1)
   note(held.name+' · 幻身变为'+u.name+'，持续 '+u.form.turns+' 回合')
   return true
 }
 function restore(u,reason='效果结束'){
   const original=originals.get(u)
   if(!original)return false
   const form=u.form
   Object.assign(u,original);delete u.form;originals.delete(u)
   note(u.name+' · '+reason+'，解除幻身')
   form.onRestore?.(b,u,reason)
   return true
 }
 function loseLife(u,x){
   const prev=u.hp
   if(prev<=0)return
   u.hp=Math.max(0,u.hp-x)
   if(u.hp<=0&&restore(u,'承受致命伤害'))return
   if(u.hp<=0){
     const d=emit('lethal',{unit:u,from:null,prevent:false})
     if(d.prevent)heal(u,d.restore,d.source)
   }
   if(prev>u.hp)emit('hpLoss',{unit:u,from:null,loss:prev-u.hp})
   if(!alive(u))defeat(u)
 }
 function defeat(u){
   if(u.defeated)return
   u.hp=0;u.defeated=true
   u.role.onDefeat?.(b,u);emit('death',{unit:u});down++
 }
 function heal(u,x,from){
   if(u.form||u.capturedBy)return 0
   x*=1+(stat(u).incomingHeal||0)/100
   const sheet=stat(u),n=Math.max(0,Math.min(x,sheet.hp*(1-(sheet.dirtyHp||0)/100)-u.hp));u.hp+=n
   note(u.name+' 治疗 +'+Math.round(n))
   emit('healed',{unit:u,from,amount:n,raw:x});return n
 }
 function snapshot(detailed=true){
   if(brief)return null
   const units=party.map(u=>{
     const effects=detailed?[]:null,stats=stat(u,false,effects)
     return {uid:u.uid,turn:u.turn,capturedBy:u.capturedBy,effects,form:u.form?{name:u.form.name,turns:u.form.turns,original:originals.get(u).name}:undefined,goodParts:detailed?u.goodParts?.map(t=>({...t})):undefined,name:u.name,id:u.id,instance:u.instance,rank:u.rank,slot:u.slot,hp:u.hp,energy:u.energy,
     maxEnergy:u.maxEnergy,shield:u.shield,shieldSource:u.shieldSource,state:{...u.state},stats,buffs:u.buffs.map(s=>({...s,mods:{...s.mods}})),
     next:u.gauge/stats.spd}})
   const globalEffects=detailed?globalSkills.map(g=>({name:g.skill.name,by:'global-'+g.role.id,source:g.role.name+' · 仓库技',info:g.skill.status?.(b,g.state)||g.skill.desc})):undefined
   return {...progress(),reserves:reserve.length,shared:{...world},globalEffects,units,foes:foes.map(e=>({uid:e.uid,hand:e.hand,captive:e.captive,script:e.script,shield:e.shield||0,state:{...e.state},effects:detailed?e.buffs.map(f=>({...f,mods:{...f.mods}})):undefined,hp:e.hp,maxHp:e.base.hp,phase:e.phase,phases:e.bars.length+1,scales:e.scales,pool:!!e.pool,pollution:e.pollution,corrosion:e.corrosion&&{...e.corrosion,ratio:pressure(e)},name:e.name,tough:e.tough,exo:e.exo||0,debt:e.debt||0,weak:[...e.weak],res:{...e.res},frozen:!!e.frozen,delay:e.gauge/speed(e),paused:!!e.paused,speed:speed(e),buffs:[...(e.scales?['鳞甲 ×'+e.scales]:[]),...e.buffs.map(s=>s.name),...(e.frozen?['冻结']:[])]}))}
 }
 function environmentDamage(e,amount,label,element='量子',breakPower=0){
   const u={uid:'environment',environment:true,name:'关卡',element,base:{...defaults,atk:0,def:0,cr:0},state:{},buffs:[],energy:0,role:{},gear:{}}
   return deal(u,e,1,{base:amount,type:'真实',additional:true,label,element,breakPower,fixed:true})
 }
 function deal(u,e,n,o={}){
   if(!e||!targetable(e))return 0
   if(!current) throw Error('伤害必须在动作中结算')
   o={...o}
   const src=o.source||u,s=stat(src),p=stat(u),element=o.element||u.element,type=o.type||'直伤'
   s.cr+=o.cr||0
   const ctx={u,e,src,s,p,n,type,element,o,attack,tag:o.damageTag||(o.additional?'附加伤害':attack?.tag)},form=formulas.get(type)
   if(!u.environment){
     for(const v of party)if(alive(v)&&!v.form)v.role.modifyHit?.(b,v,ctx)
     for(const sys of systems)sys.hit?.(b,ctx)
   }
   let base=o.base??s.atk,crit=false,factor=1,ign=0,vul=0,res=0,def=1,tough=1,bonus=1,roll=null
   let extra={}
   if(form){const val=form(b,ctx);base=val.base;bonus=val.bonus??1;extra=val.extra||{}}
   else if(type==='直伤')bonus=1+((s.dmg||0)+(s[element]||0)+(o.dmg||0))/100
   else if(['击破','超击破'].includes(type))bonus=1+(p.breakBonus||0)/100
   else if(type!=='真实') throw Error('没有注册伤害类型 '+type)
   // Neutral event skills retain the original damage type for listeners
   // and suppression but do not use a party member's offensive stats.
   if(type!=='真实'&&!(u.environment&&o.neutralBase)){
     for(const f of e.buffs)vul+=(f.mods.vul||0)+(f.mods[type+'易伤']??(type==='超击破'?f.mods.击破易伤:0)??0)
     vul+=(p.vul||0)+(o.vul||0)
     const defDown=e.buffs.reduce((a,x)=>a+(x.mods.defDown||0),0)
     ign=cap(defDown+p.ignore+(o.ignore||0)+(extra.ignore||0),0,100)
     def=100/(100+(20+e.level)*(1-ign/100))
     res=(e.res[element]??e.res.all??0)-s.pen-(s[element+"穿透"]||0)-e.buffs.reduce((sum,z)=>sum+(z.mods[element+"ResDown"]||0),0)
     tough=e.tough>0?.9:1
     if(o.crit!==false&&!['击破','超击破'].includes(type)){
       roll=random('暴击 · '+o.label);crit=roll*100<cap(s.cr,0,100)
       if(cfg.meanCrit||probe?.active){crit=false;factor+=cap(s.cr,0,100)*s.cd/10000}
       else if(crit)factor+=s.cd/100
     }
   }
   const route=e.ai?.routeHit?.(b,e,{type,u,o})||{}
   const fatigue=type==='真实'?0:p.fatigue||0
   const mult=(o.mult??1)*(route.factor??1)*Math.max(0,1-fatigue/100)
   const raw=Math.max(0,base*n*bonus*factor*def*(1-res/100)*(1+vul/100)*tough*mult)
   if(!Number.isFinite(raw))throw Error('伤害公式返回非数值')
   const old=e.hp
   const wall=e.buffs.find(f=>f.name==='屏障')
   const protectedHit=!!wall||attack?.barriers?.has(e)
   const value=protectedHit?0:raw
   let impact
   if(protectedHit){
     if(wall){
       e.buffs.splice(e.buffs.indexOf(wall),1)
       if(attack)(attack.barriers??=new Set()).add(e)
       note(e.name+' · 屏障抵挡本次攻击')
     }
     impact={direct:0,negated:raw}
   }else if(e.shield>0){
     const absorbed=Math.min(e.shield,value)
     e.shield-=absorbed
     impact={direct:value-absorbed,absorbed}
   }else impact=route.absorb?.(value)||{}
   const suppression=takeEnemyHit(e,impact.direct??value,type,o.feastAsElation)
   const taken=Math.max(0,old-e.hp-suppression-(impact.mechanicLoss||0))
   if(probe?.active)probe.progress+=taken+suppression+(impact.absorbed||0)+(impact.shieldTaken||0)+(impact.mechanicLoss||0)
   const {debtAdded=0}=emit('damagedHP',{enemy:e,unit:u,taken})
   const h={...impact,debtAdded,taken,suppression,mid:o.mid||0,actor:attack?.unit.name||u.name,stats:s,resources:{sp:world.sp,joy:world.joy,energy:u.energy,...u.state},owner:u.uid,name:o.label||type,src:src.name,from:u.name,targetId:e.uid,target:e.name,element,type,base,n,bonus,crit,roll,cr:s.cr,cd:s.cd,el:s.el,
     factor,ign,vul,res,def,tough,mult,value,attack:o.additional?null:(attack?.id||null),tag:o.damageTag||(o.additional?'附加伤害':attack?.tag||''),...extra}
   current.hits.push(h);current.damage+=value;total+=value
   if(attack&&!o.additional)attack.enemies.add(e)
   emit('damage',{unit:u,enemy:e,old,hit:h})
   checkDeath(e,old,u.environment?null:u)
   if(targetable(e)&&o.breakPower>0)shave(u,e,o.breakPower,{...o,element,blockedStance:protectedHit||impact.absorbed!=null||impact.shieldTaken!=null})
   return value
 }
 function checkDeath(e,old,u){
   const defeated=old>0&&!alive(e)&&e.phase>e.bars.length&&!needsRefill(e)
   if(defeated&&!e.killed){
     e.killed=true;note(e.name+' 被击败')
     if(u)energy(u,e.killEnergy??cfg.killEnergy??modeKillEnergy(cfg.mode),false,'击杀 · '+e.name)
     emit('kill',{unit:u,enemy:e})
   }
 }
 function enemyLoseHP(e,amount,u){
   if(!e||!alive(e)||!Number.isFinite(amount)||amount<=0)return 0
   const old=e.hp
   const floor=['ready','pending'].includes(e.state.shieldStage)?e.base.hp*e.state.floor:0
   const loss=Math.max(0,Math.min(old-floor,amount))
   if(probe?.active)probe.progress+=loss
   e.hp-=loss
   if(e.hp<1e-6)e.hp=0
   note(e.name+' · 流失 '+Math.round(loss)+' 生命')
   emit('enemyHpLoss',{enemy:e,unit:u,old,loss})
   checkDeath(e,old,u)
   return loss
 }
 function implant(u,e,element,turns,name='弱点植入'){
   if(!e||!alive(e))return
   if(!e.weak.includes(element))e.weak.push(element)
   buff(e,name+' · '+element,turns,{weakness:element},u)
   emit('weakness',{unit:u,enemy:e,element})
 }
 function shave(u,e,n,o={}){
   if(cfg.rule==='iron'||!e||!targetable(e)||e.state.toughLocked||o.blockedStance||e.shield>0||attack?.barriers?.has(e)||e.buffs.some(f=>f.name==='屏障'))return
   const p=stat(u),element=o.element||u.element
   const amount=o.fixed?n:n*(1+((p.efficiency||0)+(o.efficiency||0))/100)
   const match=o.ignoreWeakness||e.weak.includes(element)
   const cut=amount*(match?1:Math.max(p.rainbow||0,o.rainbow||0))
   if(!cut)return
   const broken=e.tough<=0,exo=broken&&e.exo>0,key=exo?'exo':'tough'
   const prior=e[key]||0
   if(prior>0){
     e[key]=Math.max(0,prior-cut)
     if(e[key]<1e-6){
       e[key]=0;note(e.name+(exo?' 云火昭击破':' 弱点击破'))
       const delay=element==='虚数'?30:element==='量子'?20:0
       advance(e,-25-delay*(1+p.be/100))
       if(element==='虚数')e.speed=e.base.spd*.9
       if(element==='冰')e.frozen=true
       const coef=({火:2,物理:2,风:1.5,雷:1,冰:1,量子:.5,虚数:.5})[element]||1
       deal(u,e,coef,{type:'击破',label:exo?'云火昭击破':'弱点击破',element,base:3767.5533*(.5+e.maxTough/40)*(1+p.be/100),mult:exo?1:.9,additional:true})
       emit('break',{unit:u,enemy:e,exo})
     }
   }
   const q=stat(u),rate=(q.superBreak||0)+(o.superBreak||0)
   if(!o.fixed&&rate>0&&(world.preBreak||e.tough<=0)&&targetable(e)){
     const effective=world.preBreak||broken?cut:Math.max(0,cut-prior)
     if(effective>0)deal(u,e,rate/100,{type:'超击破',label:'超击破 · '+Number(effective.toFixed(2))+' 削韧',element,base:3767.5533*effective/10*(1+q.be/100),additional:true,crit:false})
   }
 }
 function strike(unit,tag,fn,flags={}){
   // Repeat the attack payload only. Costs, turns and the original skill's
   // one-time bookkeeping remain with its caller. Copies cannot chain here.
   if(!flags.copy)emit('beforeStrike',{unit,tag,flags,repeat:()=>strike(unit,tag,fn,{...flags,copy:true})})
   const save=attack,act={...flags,unit,tag,id:++attackId,enemies:new Set()}
   const item={id:act.id,tag,actor:unit.name,before:snapshot(false)}
   current.attacks.push(item)
   attack=act
   emit('attackStart',act); fn(); emit('attackEnd',act);item.after=snapshot(false)
   attack=save
 }
 function hurt(from,u,x,hitEnergy,packet,last){
   const z={unit:u,from,amount:x,shielded:u.shield>0,packet}
   emit('beforeHurt',z)
   const sharedBlock=Math.min(z.amount,world.sharedShield||0)
   if(sharedBlock){world.sharedShield-=sharedBlock;z.amount-=sharedBlock;note('悲剧内核 · 共同抵挡 '+Math.round(sharedBlock))}
   const blocked=Math.min(z.amount,u.shield);u.shield-=blocked
   let n=Math.max(0,z.amount-blocked)
   if(n>=u.hp&&restore(u,'承受致命攻击'))return
   if(n>=u.hp){
     const d=emit('lethal',{unit:u,from,prevent:false})
     if(d.prevent){n=0;u.hp=0;heal(u,d.restore,d.source)}
     else if(emit('fatalAttack',{unit:u,from,prevent:false}).prevent)n=Math.max(0,u.hp-1)
     else n=u.hp
   }
   u.hp=Math.max(0,u.hp-n)
   note(u.name+' 生命 −'+Math.round(n)+(blocked?' · 护盾吸收 '+Math.round(blocked):''))
   packet.loss+=n
   if(!last&&alive(u))return
   energy(u,hitEnergy,false,'受击 · '+current.label)
   emit('hurt',{...z,shielded:packet.shielded,loss:packet.loss})
   if(!alive(u))defeat(u)
 }
 function control(from,u,{name,turns=1,chance=1,skip=true}){
   if(!alive(u))return false
   const rate=cap(chance*(1+(from.effectHit||0)/100)*(1-stat(u).effectRes/100),0,1)
   if(rate<=0||rate<1&&random(name+' · '+u.name+' 命中率 '+(rate*100).toFixed(1)+'%')>=rate){
     note(u.name+' · 未命中 '+name);return false
   }
   const result=emit('beforeControl',{from,unit:u,name,turns,prevent:false})
   if(result.prevent){note(u.name+' · 免疫 '+name);return false}
   Object.assign(buff(u,name,turns,{},from),{control:true,skip})
   return true
 }
 function enqueue(unit,kind,label,fn,priority=20){
   queue.push({unit,kind,label,fn,priority,seq:++seq})
 }
 let settingUp
 function addClock(unit,act){clock.push({unit,act,owner:settingUp})}
 function speed(u){return u.role?stat(u).spd:typeof u.speed==='function'?u.speed():u.speed*Math.max(.01,1-(u.buffs||[]).reduce((v,a)=>v+(a.mods.slow||0),0)/100)}
 function choose(u){
   const r=u.form||u.role
   if(r.choose)return r.choose(b,u)
   if(r.enhanced&&r.enhanced.ready(b,u))return r.enhanced
   if(r.skill&&(r.skill.ready?r.skill.ready(b,u):world.sp>=1)&&(!r.skill.prefer||r.skill.prefer(b,u)))return r.skill
   return r.basic
 }
 // A queued follow-up and an immediate ultimate by the acting character can
 // still use their last turn of buffs. A new clock or another actor's ult
 // closes that window, even when both actions have exactly the same AV.
 let pendingTurn=null
 function closeTurn(){
   if(!pendingTurn)return
   const u=pendingTurn
   pendingTurn=null
   tick(u)
   u.role.afterTurn?.(b,u)
   if(rows.length&&!brief)rows.at(-1).after=snapshot()
 }
 function readyUltimates(insert=null){
   return available().filter(u=>(!insert||insert.unit===u)&&!u.buffs.some(f=>f.control&&f.skip)&&u.role.ultimate&&(u.role.ultimate.ready?u.role.ultimate.ready(b,u):u.maxEnergy>0&&u.energy>=u.maxEnergy))
 }
 function turn(u,extra=false,cause=null,resume=false){
   current.cause=cause
   const activeForm=u.form
   if(!resume)turns++
   if(!extra&&!resume){
     u.turn++;u.gauge=10000;emit('beforeTurn',{unit:u,extra,cause})
     if(!alive(u)){current.kind='退场';current.label='回合开始时退场';return}
   }
   if(!resume)emit('turnStart',{unit:u,extra,cause})
   if(!alive(u)){current.kind='退场';current.label='回合开始时退场';return}
   const blocked=u.buffs.find(f=>f.control&&f.skip)
   if(blocked){
     current.label=blocked.name+' · 无法行动';current.kind='受控'
     emit('turnEnd',{unit:u,extra,cause});endNormal();return
   }
   // A natural turn has already started when the player sees the move menu.
   // Resolve any pre-action ultimate and its reactions before resuming this
   // same turn. Never increment the clock or apply turnStart effects twice.
   if(!extra&&!activeForm){
     const opts=readyUltimates()
     if(opts.length){
       const selected=orders.ask('preUlt',u.name+'选招时 · 插入终结技',[
         ...opts.map(v=>({id:v.uid,label:v.name,detail:v.role.ultimate.name})),
         {id:'wait',label:'直接出招',detail:'已结算回合开始，本次不插入终结技'}
       ],'wait','',false)
       const caster=opts.find(v=>v.uid===selected)
       if(caster){
         current.kind='回合开始';current.label=u.name+' · 选招'
         const cast=ult(caster,{reason:'在'+u.name+'选招时插入'})
         enqueue(cast.unit,cast.kind,cast.label,cast.fn,-1)
         enqueue(u,'通常回合','继续选招',()=>turn(u,false,cause,true),1000)
         return
       }
     }
   }
   const normal=u.form?choose(u):policy.move(u,choose(u))
   const choice=u.form?null:emit('chooseMove',{unit:u,extra,cause,move:normal})
   let move=choice?choice.move:normal
   if(!u.form){
     const offer=choice.offer
     const menu=moveMenu(b,u,offer?normal:move)
     if(offer){
       // An optional action supplied by a teammate may replace even a fixed move.
       if(!menu.length)menu.push([['basic','skill','enhanced'].find(k=>u.role[k]===normal)||'normal',normal])
       menu.push([offer.id,offer.move])
     }
     const primary=menu.find(([,m])=>m===move)
     if(primary&&menu.length>1){
       const pick=orders.ask('move','本次行动',menu.map(([id,m])=>({id,label:m.kind+' · '+m.name})),primary[0])
       move=menu.find(([id])=>id===pick)[1]
       if(move!==primary[1]){
         current.decisions=(current.decisions||[]).filter(d=>d.kind!=='行动选择')
         policy.explain('行动选择',move.name,current.choices?.at(-1)?.why||'推演')
       }
     }
   }
   current.kind=extra?'额外回合':move.kind
   current.moveKind=move.kind;current.label=move.name
   current.stats=stat(u)
   emit('moveStart',{unit:u,move,extra});directing=!u.form;move.run(b,u);directing=false;emit('moveEnd',{unit:u,move,extra})
   emit('turnEnd',{unit:u,extra,cause})
   endNormal()
   function endNormal(){
     if(extra||u.form!==activeForm)return
     if(!activeForm){pendingTurn=u;return}
     tick(u)
     if(--activeForm.turns<=0)restore(u,'持续时间结束')
   }
 }
 function extraTurn(u,cause='额外回合',{allowUltimate=false}={}){
   enqueue(u,'额外回合',cause,()=>{note('来源 · '+cause);turn(u,true,cause)},10)
   queue.at(-1).allowUltimate=allowUltimate
 }
 function ult(u,plan){
   const a=u.role.ultimate
   return {unit:u,label:a.name,kind:'终结技',fn(){
     if(plan.reason)policy.explain('终结技',a.name,plan.reason)
     u.energyPaid=u.role.ultCost?.(b,u)??u.energy
     if(u.maxEnergy)u.energy=Math.max(0,u.energy-u.energyPaid)
     emit('ultimate',{unit:u})
     directing=true;a.run(b,u);directing=false
     emit('ultimateEnd',{unit:u})
   }}
 }
 function enemyMove(e){
   turns++;e.turn++;e.gauge=10000;emit('enemyTurnStart',{unit:e})
   if(e.maxTough&&e.tough<=0&&!e.state.toughLocked){e.tough=e.maxTough;e.exo=e.maxExo||0;e.speed=e.base.spd;note('韧性恢复')}
   if(e.frozen){
     const f=e.freezeHit
     if(f&&alive(f.unit))deal(f.unit,e,f.n,{label:'冻结附加伤害',element:'冰',crit:false})
     e.freezeHit=null;e.frozen=false;advance(e,50);current.label='解除冻结';tick(e);emit('thaw',{unit:e,freeze:f});return}
   if(e.atk<=0)note('目标跳过行动')
   else if(e.ai)e.ai.act(b,e)
   else enemyAttack(e,{aoe:e.aoe,energy:e.skillEnergy})
   tick(e)
 }
 function enemyTarget(e){
   const list=available()
   if(list.length<=1)return list[0]
   const weights=list.map(u=>({存护:150,毁灭:125,巡猎:75,智识:75}[u.role.path]||100)*Math.max(0,1+stat(u).aggro/100))
   let roll=random('敌方选定目标')*weights.reduce((x,y)=>x+y,0)
   const forced=e.buffs.find(f=>f.mods.taunt)?.mods.taunt
   return list.find(u=>u.uid===forced)||list.find((u,i)=>(roll-=weights[i])<0)||list[0]
 }
 function enemyAttack(e,{label,targets,aoe=false,mult=1,fixedDamage,energy:base,segments=1,split=[1],afterHit}={}){
   if(label)current.label=label
   const list=[...new Set(targets||(aoe?living():[enemyTarget(e)]))].filter(u=>u&&alive(u)&&!u.capturedBy)
   if(!brief)(current.incoming??=[]).push(...list.map(t=>t.uid))
   const amount=e.hitEnergy??(cfg.useSkillEnergy===false?undefined:base)??cfg.hitEnergy??5
   const k=e.level*10+200
   const scale=Math.max(0,1-(e.buffs||[]).reduce((sum,f)=>sum+(f.mods.fatigue||0),0)/100)
   // A split hit can consume shields and cross an HP threshold mid-attack.
   // Each independent attack still awards energy and triggers counters once per target.
   for(let step=0;step<segments;step++){
     const packets=list.map(u=>({loss:0,shielded:u.shield>0,form:u.form}))
     for(let j=0;j<split.length;j++)for(const [i,u] of list.entries()){
       if(!alive(u)||packets[i].form!==u.form)continue
       hurt(e,u,(fixedDamage??e.atk*mult*scale*k/(k+stat(u).def))*split[j],typeof amount==='function'?amount(u):amount,packets[i],j===split.length-1)
       afterHit?.(u,j)
     }
   }
   // Team-wide energy grants apply once. A separate enemy hit on a
   // memosprite also produces its own hit energy for the memomaster.
   if(aoe)for(const owner of list)if(owner.memosprite?.active&&alive(owner)){
     const hit=typeof amount==='function'?amount(owner):amount
     for(let j=0;j<segments;j++)energy(owner,hit,false,'忆灵受击 · '+current.label)
   }
   emit('enemyAttackEnd',{unit:e,victims:list})
   return list
 }
 const b={cfg,chooseAlly:(list,t)=>targetChoice('ally','选择队友',list,t,true),chooseEnemy:(list,t)=>targetChoice('enemy','选择攻击目标',list,t,true),command:(...args)=>orders.ask(...args),environmentDamage,available,summon,dismiss,capture,release,environment:req=>policy.environment(req),decide:(...args)=>policy.explain(...args),transform,restore,enemyLoseHP,loseLife,defeat,control,enemyAttack,enemyTarget,get wave(){return wave},get round(){return round},party,foes,world,formulas,stat,targets,targetable,living,first,main,shave,implant,actNow,advance,advanceGroup,energy,energyCap,drain,isFollow:tag=>['反击','追加攻击','欢愉追击'].includes(tag)||(!!world.ultFollow&&tag==='终结技'),sp,pay,buff,heal,pick,random,emit,deal,strike,note,
   enqueue,extraTurn,addClock,summonEnemy,get turnIndex(){return turns},get time(){return av},get action(){return current},get total(){return total}}
 const policy=b.auto=battlePolicy(b)
 cfg.team.forEach((spec,i)=>{
   const role=roles.get(spec.id)
   if(!role)throw Error('缺少角色脚本 '+spec.id)
   const base={...defaults,...role.stats,...spec.stats},maxEnergy=role.energy||0
   const kit=role.kit||{},traces={...role.traces,...spec.traces},gear={...kit.gear,...spec.gear}
   const u={role,base,pieces:spec.pieces||[],tech:spec.tech??cfg.tech??!!role.techName,rank:spec.rank??role.rank??0,gear,traces,
     instance:spec.instance||'默认',param:(key,code,i=0,fallback)=>{const x=kit.params?.[code]?.[traceLevel(kit,u.rank,traces,key)-1]?.[i]??fallback
       if(x===undefined)throw Error(role.name+' 缺少行迹参数 '+key+' / '+code);return x},id:role.id,element:role.element,name:role.name,uid:'p'+i,slot:i,hp:base.hp*(spec.hp??100)/100,
     energy:cap(spec.energy??role.start??0,0,maxEnergy),maxEnergy,disabledTraces:spec.disabledTraces||[],state:{...role.state,...spec.state},buffs:[],gauge:10000,shield:0,turn:0}
   party.push(u)
   addClock(u,()=>({unit:u,kind:'通常回合',label:'行动',fn:()=>turn(u)}))
 })
 const orders=battleOrders(b,rows,probe,driver)
 let reserve=[],replacement=0
 function summon(d,i=1){
   const owner=targets().find(e=>!e.hand&&!e.passive)||foes.find(e=>!e.hand)||foes[0]
   if(!owner)throw Error('召唤需要场上的敌人')
   return summonEnemy(owner,d,i)
 }
 function release(u){
   if(!u?.capturedBy)return
   const e=foes.find(t=>t.uid===u.capturedBy)
   if(e&&e.captive===u.uid)delete e.captive
   delete u.capturedBy
   note('解救 · '+u.name)
   emit('release',{unit:u})
 }
 function capture(u,e){
   if(!u||!e||!alive(u)||!alive(e)||u.capturedBy||e.captive)return false
   u.capturedBy=e.uid;e.captive=u.uid
   note(e.name+' · 抓走'+u.name)
   return true
 }
 function dismiss(e){
   if(!e||!foes.includes(e))return
   for(const u of party)if(u.capturedBy===e.uid)release(u)
   for(let i=clock.length-1;i>=0;i--)if(clock[i].unit===e||clock[i].unit.ownerEnemy===e)clock.splice(i,1)
   for(let i=queue.length-1;i>=0;i--)if(queue[i].unit===e)queue.splice(i,1)
   foes.splice(foes.indexOf(e),1);foes.forEach((t,i)=>t.slot=i)
   if(!e.killed)emit('enemyLeave',{enemy:e})
 }
 function summonEnemy(owner,data,side){
   const old=foes.find(f=>!alive(f)&&f.summoner===owner.uid&&f.side===side)
   if(old)for(let i=clock.length-1;i>=0;i--)if(clock[i].unit===old)clock.splice(i,1)
   const unit=putEnemy(data,old?old.slot:foes.length,'s'+(++replacement))
   unit.summoner=owner.uid;unit.side=side
   if(!old&&side<0){foes.pop();foes.unshift(unit)}
   foes.forEach((f,i)=>f.slot=i)
   emit('enemyEnter',{enemies:[unit]})
   return unit
 }
 function spawn(specs){
   for(let i=clock.length-1;i>=0;i--)if(foes.includes(clock[i].unit)||clock[i].unit.ownerEnemy)clock.splice(i,1)
   for(const u of party)release(u)
   foes.length=0
   reserve=specs.flatMap(d=>d.reserve||[])
   enemySlots(specs).forEach((d,i)=>putEnemy(d,i))
 }
 function putEnemy(d,i,suffix=''){
     const ai=d.script?enemies.get(d.script):null
     if(d.script&&!ai)throw Error('缺少敌人脚本 '+d.script)
     const e={...d,ai,state:{},bars:d.bars||[],phase:1,weak:[...d.weak],natural:[...d.weak],slot:i,uid:(wave===1?'':'w'+wave)+'e'+i+suffix,
       maxTough:d.tough,base:{hp:d.hp,spd:d.speed},gauge:10000,buffs:[],turn:0}
     if(d.pool)Object.defineProperties(e,{
       hp:{get:()=>d.pool.value,set:x=>{d.pool.value=x}},
       debt:{get:()=>d.pool.debt||0,set:x=>{d.pool.debt=x}}
     })
     foes[i]=e
     if(!e.passive)addClock(e,()=>({unit:e,kind:'敌方行动',label:e.atk?(e.aoe?'群体攻击':'单体攻击'):'待机',fn:()=>enemyMove(e)}))
     return e
 }
 function refillSlots(){
   const dead=foes.filter(e=>!alive(e)&&e.killed)
   if(!dead.length)return
   if(dead.some(e=>e.anchor)){
     if(targets().length||reserve.length)record(marker,'撤离','首领已击败',()=>{
       reserve=[]
       for(const f of foes)if(alive(f))f.hp=0
       note('本波剩余敌人撤离，不结算额外击杀')
     })
     return
   }
   if(!reserve.length)return
   record(marker,'敌方增援','后备敌人补位',()=>{
     const incoming=[]
     for(const old of dead){
       if(!reserve.length)break
       for(let i=clock.length-1;i>=0;i--)if(clock[i].unit===old)clock.splice(i,1)
       const e=putEnemy(reserve.shift(),old.slot,'r'+(++replacement))
       if(e.atk>0||e.ai?.passiveMechanics)e.ai?.setup?.(b,e)
       incoming.push(e);note(e.name+' 补入 '+(e.slot+1)+' 号位')
     }
     emit('enemyEnter',{enemies:incoming})
   })
 }
 function record(u,kind,label,fn,prior=null){
   current={av,...progress(),gains:[],paidBy:{},uid:u.uid,id:u.id||'',actor:u.name,kind,label,damage:0,attacks:[],hits:[],trace:[],rolls:[],
     before:prior||snapshot(),stats:u.role?stat(u):null}
   delete chosen.ally;delete chosen.enemy
   orders.attach(current)
   fn()
   emit('actionResolved',{unit:u,kind:current.kind})
   current.after=snapshot();current.total=total
   rows.push(current);current=null
 }
 const marker={uid:'stage',name:'关卡'}
 function nextWave(){
   const prior=snapshot()
   wave++
   const reset=cfg.mode==='moc'
   if(reset)roundEnd=av+150
   record(marker,'换波','第 '+wave+' 波入场',()=>{
     if(reset)immediate.clear()
     if(reset)for(const c of clock)if(!foes.includes(c.unit))c.unit.gauge=10000
     for(let i=queue.length-1;i>=0;i--)if(queue[i].kind==='额外回合')queue.splice(i,1)
     for(const u of party)if(u.form)restore(u,'进入下一波')
     spawn(waves[wave-1]);setupEnemies()
     note(reset?'混沌回忆 · 当前轮重新从 150 AV 开始，轮数不变':'换波保留行动进度和当前轮剩余行动值')
     emit('waveStart',{wave,enemies:targets()})
   },prior)
 }
 function nextPhase(e){
   const carriedDebt=(e.debt||0)/e.base.hp
   const group=e.pool?foes.filter(f=>f.pool===e.pool):[e]
   record(marker,'转阶段',(e.group==='banana'?'蕉研组':e.name)+' · 阶段 '+(e.phase+1),()=>{
     for(const f of group){
       f.hp=f.base.hp=f.bars[f.phase-1];f.phase++;delete f.corrosion
       f.tough=f.maxTough;f.exo=f.maxExo||0;f.debt=0;f.frozen=false;f.freezeHit=null;f.speed=f.base.spd
     }
     note('上一阶段溢出伤害不带入新血条，未结算击杀')
     emit('phaseStart',{enemies:group,phase:e.phase,carriedDebt})
   })
 }
 function setupEnemies(){for(const e of foes)if(e.atk>0||e.ai?.passiveMechanics)e.ai?.setup?.(b,e)}
 spawn(waves[0])
 for(const system of systems)system.init?.(b)
 for(const g of globalSkills)g.skill.setup?.(b,party.find(u=>u.id===g.role.id),g.state)
 for(const u of party){settingUp=u;u.role.setup?.(b,u)}
 settingUp=null
 setupEnemies()
 for(const system of systems)system.ready?.(b)
 emit('boot')
 if(world.sp>world.spMax)world.sp=world.spMax
 const initial=snapshot()
 const advanceTime=(dt,available)=>{
   av+=dt
   for(const c of available)c.unit.gauge=Math.max(0,c.unit.gauge-speed(c.unit)*dt)
 }
 while(living().length){
   if(probe?.active&&rows.length-probe.first>=100)break
   const pending=foes.find(e=>!alive(e)&&(!e.pool||!e.passive)&&e.phase<=e.bars.length&&!needsRefill(e))
   if(pending){nextPhase(pending);continue}
   const reviving=foes.find(e=>!alive(e)&&(!e.pool||!e.passive)&&needsRefill(e))
   if(reviving){
     record(marker,'贪饕污染',reviving.name+' · '+(reviving.corrosion?'再次回复':'污染血条'),()=>{
       refill(reviving);emit('pollutionRefill',{enemy:reviving})
       note('4 级贪饕污染 · 压制 '+(100*pressure(reviving)).toFixed(2)+'% / 77% · 不触发击杀')
       note('压制流失不计伤害，达到门槛后仍需打空当前血条')
     })
     continue
   }
   if(reserve.length||foes.some(e=>e.anchor&&e.killed))refillSlots()
   if(!targets().length){
     if(wave===waves.length)break
     closeTurn();nextWave();continue
   }
   if(living().every(u=>u.form)){endReason='我方全员陷入幻身';break}
   if(++ticks>(finish==='clear'?5000:1200)){endReason='事件保护中止 · 未通关';break}
   queue.sort((x,y)=>x.priority-y.priority||x.seq-y.seq)
   let a
   const insert=queue[0]?.allowUltimate?queue[0]:null
   if(!queue.length||insert){
     const options=readyUltimates(insert)
     if(options.length){
       const ready=insert&&!policy.smart?null:policy.ultimate(options)
       const choice=orders.ask('ult','行动前 · 终结技',[
         ...options.map(u=>({id:u.uid,label:u.name,detail:u.role.ultimate.name})),
         {id:'wait',label:'暂不开大',detail:'到下一个可插入时点再判断'}
       ],ready?.u.uid||'wait',ready?.reason||'')
       const u=options.find(t=>t.uid===choice)
       if(u)a=ult(u,{reason:orders.waiting.at(-1)?.why||''})
     }
   }
   if(!queue.length&&a?.unit!==pendingTurn)closeTurn()
   a??=queue.shift()
   if(!a){
     const available=clock.filter(x=>alive(x.unit)&&!x.unit.capturedBy&&!x.unit.paused&&!x.owner?.form&&!x.owner?.capturedBy)
     let next,dt=Infinity
     for(const c of available){
       const v=c.unit.gauge/speed(c.unit)
       const a=v===0&&dt===0&&tied.get(c.unit),t=a&&tied.get(next.unit)
       const first=v===0&&dt===0?(immediate.get(c.unit)??Infinity)-(immediate.get(next.unit)??Infinity):NaN
       if(v<dt||first<0||Number.isNaN(first)&&a&&t&&a.group===t.group&&a.before<t.before){next=c;dt=v}
     }
     if(!next||!Number.isFinite(dt)){endReason='无可行动单位';break}
     if(probe?.active&&Math.min(av+dt,useCycles?roundEnd:Infinity)>probe.end+1e-7)break
     if(finish==='av'&&av+dt>cfg.limit+1e-7&&(!useCycles||cfg.limit<=roundEnd)){
       advanceTime(Math.max(0,cfg.limit-av),available)
       endReason='到达行动值上限';break
     }
     if(useCycles&&av+dt>roundEnd+1e-7){
       advanceTime(Math.max(0,roundEnd-av),available)
       if(finish==='rounds'&&round>=cfg.rounds){endReason='到达轮次上限';break}
       const prior=snapshot()
       round++;roundEnd=av+100
       if(round>1500){endReason='轮次保护中止 · 未通关';break}
       record(marker,'轮次','第 '+round+' 轮开始',()=>{
         note('本轮 100 AV · 保留单位行动进度')
         if(midBonus(cfg,round))note('中盘 · 我方最终伤害提高 '+midBonus(cfg,round)+'%')
         emit('roundStart',{round})
       },prior)
       continue
     }
     advanceTime(dt,available)
     tied.delete(next.unit);immediate.delete(next.unit)
     a=next.act();if(!a)continue
   }
   if(!alive(a.unit)||a.unit.capturedBy)continue
   record(a.unit,a.kind,a.label,a.fn)
 }
 closeTurn()
 if(!probe&&orders.waiting.some(c=>c.source==='manual'))record(marker,'指令','暂不施放终结技',()=>{})
 const cleared=wave===waves.length&&!targets().length&&!foes.some(e=>e.phase<=e.bars.length)&&living().length>0
 const overtime=cfg.mode==='as'?av>cfg.limit:cfg.mode!=='free'&&round>cfg.rounds
 const resultTime=cleared&&useCycles?{cycles:round-1,medal:clearMedal(round-1),spent:av,left:progress().remaining,low:round===1&&av<=50+1e-7}:null
 if(probe)return probe.finish(b,rows,cleared)
 return {orders:orders.result(),initial,openingGains,rows,total,av,...progress(),waveCount:waves.length,down,cleared,overtime,resultTime,
   reason:cleared?'已击败全部目标':!living().length?'我方全员退场':endReason,final:snapshot()}
}
