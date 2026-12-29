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
 // Optional SRE subscriptions are evaluated once per battle. The global
 // registry stays intact when a different team is loaded into the same worker.
 let activeSystems=systems
 const listeners=new Map(),unitHooks=new Map(),equippers=new Map()
 const families=new Map(),channels=new Map(),extraClocks=new Map(),tracked=new Set()
 // Only battle setup may publish controls. Nothing from the DOM or another
 // battle is captured. The selected scalar values are the only part on wire.
 let acceptingRules=true
 const ruleSettings=new Map(),overrides=cfg.ruleOptions
 const validRuleText=(s,n)=>typeof s==='string'&&s.length>0&&s.length<=n&&s.trim()===s&&!/[\x00-\x1F]/u.test(s)
 const validKey=k=>validRuleText(k,128)&&!Object.hasOwn(Object.prototype,k)
 if(overrides!==undefined&&(!overrides||typeof overrides!=='object'||Array.isArray(overrides)||
   Object.keys(overrides).length>256||Object.entries(overrides).some(([k,v])=>!validKey(k)||
     !(typeof v==='boolean'||Number.isFinite(v)||validRuleText(v,128)))))throw Error('本场规则选项格式无效')
 function option(key,fallback,spec={}){
   if(!acceptingRules)throw Error('只能在开战准备期间声明规则选项')
   if(!validKey(key))throw Error('规则选项名称无效')
   const reject=msg=>{throw Error('规则选项 '+key+' · '+msg)}
   if(!spec||typeof spec!=='object'||Array.isArray(spec)||
      Object.keys(spec).some(k=>!['label','group','min','max','choices'].includes(k)))reject('只接受 label、group、min、max 和 choices')
   const {label=key,group='作者规则',min,max,choices}=spec,type=typeof fallback
   if(!validRuleText(label,128)||!validRuleText(group,48))reject('名称或分组无效')
   const info={label,group,fallback}
   if(type==='number'){
     if(choices!==undefined||!Number.isFinite(fallback)||min!==undefined&&(!Number.isFinite(min)||fallback<min)||
         max!==undefined&&(!Number.isFinite(max)||fallback>max))reject('数值默认值或范围无效')
     if(min!==undefined)info.min=min
     if(max!==undefined)info.max=max
   }else{
     if(min!==undefined||max!==undefined)reject('仅数值可声明 min 或 max')
     if(type==='string'){
       if(!choices||typeof choices!=='object'||Array.isArray(choices)||
          Object.keys(choices).length>64||!Object.hasOwn(choices,fallback)||
          Object.entries(choices).some(([k,v])=>!validKey(k)||!validRuleText(v,128)))reject('choices 应为选项名与显示名称的映射，并包含默认值')
       info.choices=Object.fromEntries(Object.entries(choices))
     }else if(type!=='boolean'||choices!==undefined)reject('默认值需为数值、开关或有 choices 的字符串')
   }
   const value=overrides&&Object.hasOwn(overrides,key)?overrides[key]:fallback
   // A team switch may remove a selectable member. Surface that change rather
   // than silently applying the previous team's choice to an unrelated target.
   if(typeof value!==type||value<min||value>max||info.choices&&!Object.hasOwn(info.choices,value)){
     info.value=fallback
     info.stale=true
   }else info.value=value
   if(ruleSettings.has(key)){
     if(JSON.stringify(ruleSettings.get(key))!==JSON.stringify(info))reject('同名规则选项声明冲突')
   }else{
     if(ruleSettings.size>=256)reject('同场规则选项不超过 256 项')
     ruleSettings.set(key,info)
   }
   return info.value
 }
 const trackedInfo=new Map()
 function trackResource(name,options){
   if(typeof name!=='string'||!name||name.trim()!==name||name.length>128||['energy','sp','joy'].includes(name)||Object.hasOwn(Object.prototype,name))
     throw Error('资源名为空、过长或与内置名称冲突')
   if(options!==undefined){
     if(!options||typeof options!=='object'||Array.isArray(options)||Object.keys(options).some(k=>!['label','start','cap','timeline'].includes(k)))
       throw Error('共享资源只接受 label、start、cap 和 timeline')
     const {label=name,start,cap,timeline=false}=options
     if(typeof label!=='string'||!label.trim()||label.length>48||typeof timeline!=='boolean')throw Error('共享资源显示设置无效 · '+name)
     if(cap!==undefined&&(!Number.isFinite(cap)||cap<=0))throw Error('共享资源上限无效 · '+name)
     if(start!==undefined){
       if(!(cap>0)||!Number.isFinite(start)||start<0||start>cap)throw Error('可调共享资源需要有效初始值与上限 · '+name)
       world[name]??=start
       if(!Number.isFinite(world[name])||world[name]<0||world[name]>cap)throw Error('初始共享资源超出范围 · '+name)
     }
     const meta={label,timeline,...(cap!=null?{cap}:{}),...(start!=null?{start}: {})}
     if(trackedInfo.has(name)&&JSON.stringify(trackedInfo.get(name))!==JSON.stringify(meta))throw Error('共享资源显示设置冲突 · '+name)
     trackedInfo.set(name,meta)
   }
   if(!Number.isFinite(world[name]))throw Error('请先将资源 '+name+' 初始化为数值')
   tracked.add(name)
 }
 function hitResources(u){
   const values={sp:world.sp,joy:world.joy,energy:u.energy}
   for(const key of tracked){
     if(!Number.isFinite(world[key]))throw Error('共享资源 '+key+' 应为有限数值')
     if(Object.hasOwn(u.state,key))throw Error('共享资源 '+key+' 与角色状态同名')
     values[key]=world[key]
   }
   return {...values,...u.state}
 }
 let cutSystems=[],windows=[]
 // Store state for one battle without putting live unit references, closures
 // or maps in the serialized world. Registered modules can share a channel.
 function channel(name){
   if(typeof name!=='string'||!name.trim()||name.trim()!==name||name.length>128)throw Error('共享频道需要 1 至 128 字的名称')
   if(!channels.has(name))channels.set(name,{})
   return channels.get(name)
 }
 function tryWindow(menu=null){
   for(const sys of windows){
     const before=queue.length
     const claimed=sys.window(b,menu)
     if(queue.length>before)return true
     if(claimed)throw Error('插入行动前需要使用 b.enqueue 安排行动')
   }
   return false
 }
 function hooksFor(u){
   const key=u.isMemo&&u.owner?.memosprite?.unit||u
   let found=unitHooks.get(key)
   if(found)return found
   const g=u.gear||{},ids=new Set([g.cone,g.outer,g.inner,...(g.pairs||[])])
   const available=activeSystems.filter(s=>!s.wearer||s.wearer.some(id=>ids.has(id)))
   found={stats:[],sharedStats:[],finishStats:[],convert:[],hit:[]}
   for(const s of available)for(const k of Object.keys(found))if(s[k])found[k].push(s)
   unitHooks.set(key,found)
   return found
 }
 // Sub-hit crits have their own deterministic stream. Refining the
 // weights never consumes the next main roll (enemy, bounce, draw…).
 const frameRand=seedStream('hit-frame\0'+cfg.seed)
 let frame=null
 function registerDamage(type,run,family=type){
   if(typeof type!=='string'||!type.trim()||type.trim()!==type||typeof run!=='function')throw Error('伤害公式需要非空名称和函数')
   if(['直伤','击破','超击破','真实'].includes(type)||formulas.has(type))throw Error('不能覆盖已有伤害形式 '+type)
   if(typeof family!=='string'||!family||family.trim()!==family||family.length>128)throw Error('伤害分类需要非空名称')
   families.set(type,family)
   formulas.set(type,(battle,hit)=>{
     const out=run(battle,hit)
     if(!Number.isFinite(out?.base)||out.base<0||out.bonus!==undefined&&(!Number.isFinite(out.bonus)||out.bonus<0))
       throw Error(type+' 需要非负、有限的 base 和 bonus')
     if(out.extra!=null){
       if(typeof out.extra!=='object'||Array.isArray(out.extra))throw Error(type+' 的 extra 应为记录')
       for(const key of Object.keys(out.extra)){
         if(['actor','converted','stats','resources','owner','name','src','from','targetId','target','element','type','base','n','bonus','crit','roll','cr','cd','el','factor','ign','vul','res','def','tough','mult','value','attack','tag','memo','frame','firstHit','taken','suppression','debtAdded','mid','srCustom','direct','originalType'].includes(key))
           throw Error(type+' 的 extra 不能覆盖伤害记录字段 '+key)
         const v=out.extra[key]
         if(typeof v!=='boolean'&&typeof v!=='string'&&!Number.isFinite(v))throw Error(type+' 的 extra 只接受文本、布尔和有限数值')
       }
     }
     return out
   })
 }
 function hitFrame(index,run){
   if(!Number.isInteger(index)||index<0||index>=512||typeof run!=='function')throw Error('伤害分段需要 0 到 511 的整数和结算函数')
   const previous=frame
   frame={index,attack}
   try{return run()}finally{frame=previous}
 }
 let turns=0,current=null, av=0,seq=0,ticks=0,depth=0,total=0,attackId=0,attack=null
 const waves=stageWaves(cfg),finish=cfg.finish||'av',useCycles=cfg.mode!=='as'&&(cfg.mode!=='free'||finish!=='av')
 let wave=1,round=1,roundEnd=firstRound(cfg.mode),endReason='',down=0
 const progress=()=>({wave,round,mid:midBonus(cfg,round),remaining:Math.max(0,roundEnd-av)})
 const ppBench=false
 let choosing=null
 const world={sp:cfg.sp,spMax:cfg.spMax,...cfg.shared}, alive=u=>u.hp>0, living=()=>party.filter(alive)
 // Keep the rest of a multi-hit attack on the old shared bar. Actual HP
 // loss and suppression stay capped. The next action sees the refill.
 const targetable=e=>!e.dismissed&&!e.environment&&!e.hidden&&(alive(e)||!!(attack&&e.pool?.holdUntilAttackEnd))
 const targets=()=>foes.filter(targetable)
 const globalSkills=[...roles.values()].filter(r=>r.globalSkill&&globalEnabled(cfg,r.id,roles))
   .map(r=>{
     const owner=globalOwner(cfg.team,r.id,roles)
     const variant=owner&&roles.get(owner.id)
     const skill=variant?.globalSkillId===r.id?variant.variantGlobal:null
     return {skill:skill??r.globalSkill,role:r,state:{}}
   })
 // Departure prevents targeting but leaves the actor eligible for ultimates and auras.
 const activeAllies=()=>living().filter(v=>!v.capturedBy&&!v.form&&!v.away)
 const available=()=>activeAllies().filter(v=>!v.departed)
 let directing=false
 const chosen={}
 function targetChoice(type,title,list,auto,explicit=false,segment=false){
   if(type==='ally'){
     list=list.filter(v=>!v.departed)
     if(auto?.departed)auto=list[0]
   }
   if((!directing||depth)&&!explicit||!auto||list.length<2)return auto
   if(!segment&&chosen[type])return list.find(t=>t.uid===chosen[type])||auto
   const ally=type==='ally'
   const options=list.map(t=>({id:t.uid,label:((t.slot??t.owner?.slot??0)+1)+' · '+t.name,
     detail:ally?(t.maxEnergy?'能量 '+Math.floor(t.energy)+' / '+t.maxEnergy:'特殊资源')+'　生命 '+Math.floor(t.hp):
      '生命 '+Math.ceil(t.hp)+'　韧性 '+Math.ceil(t.tough)}))
   const canPlan=ally?(!cfg.auto?.ally||cfg.auto.ally==='auto'):!cfg.auto?.hand||cfg.auto.hand==='auto'||!list.some(t=>t.hand)
   const uid=orders.ask(type,title,options,auto.uid,'',canPlan)
   if(!segment)chosen[type]=uid
   return list.find(t=>t.uid===uid)
 }
 const first=except=>targetChoice('ally','选择队友',available().filter(v=>v!==except),policy.support(except))
 const centralEnemy=list=>list.slice().sort((a,b)=>Math.abs(a.slot-(foes.length-1)/2)-Math.abs(b.slot-(foes.length-1)/2))[0]
 const main=()=>{
   const list=targets()
   return policy.target(centralEnemy(list),t=>targetChoice('enemy','选择攻击目标',list,t))
 }
 // A player may aim again during a single attack. This does not replace the
 // cast's primary target or begin another attack, turn or ultimate window.
 function segmentTarget(title,preferred){
   const list=targets()
   if(!list.length)return
   if(typeof title!=='string'||!title.trim())throw Error('分段选敌需要操作名称')
   const select=t=>targetChoice('enemy',title,list,t,false,true)
   return list.includes(preferred)?select(preferred):policy.target(centralEnemy(list),select)
 }
 const note=t=>{if(current&&!probe) current.trace.push({type:'text',text:String(t)})}
 function random(label,next=rand){const n=probe?.active?probe.random(label):next();if(probe?.active&&!label?.startsWith('暴击 · '))probe.varies=true;if(current&&!probe)current.rolls.push({label,n});return n}
 function pick(arr,label='随机目标'){return arr.length>1?arr[Math.floor(random(label)*arr.length)]:arr[0]}
 function emit(event,payload={}){
   if(event==='summon'&&companion(payload.memo))prepareSprite(payload.memo)
   if(event==='shield'&&payload.unit&&!payload.effect?.srShield)payload.unit.shieldSource=payload.from?.uid
   if(++depth>48) throw Error('触发递归超过 48 层，请检查脚本条件')
   for(const e of foes)if((e.atk>0||e.ai?.passiveMechanics)&&(alive(e)||payload.enemy===e))e.ai?.on?.(b,e,event,payload)
   let subscribers=listeners.get(event)
   if(!subscribers){
     subscribers=activeSystems.filter(s=>s.on&&(!s.events||s.events.includes(event)))
     listeners.set(event,subscribers)
   }
   for(const system of subscribers)system.on(b,event,payload)
   for(const g of globalSkills)g.skill.on?.(b,event,payload,g.state)
   for(const u of party) if(alive(u)&&!u.form) u.role.on?.(b,u,event,payload)
   depth--
   return payload
 }
 // A registered, targetable sprite has its own HP, shield and effect list.
 // Its author provides inherited stats without registering a fifth teammate.
 const companion=m=>m?.isMemo&&m.owner?.memosprite?.unit===m?m.owner.memosprite:null
 const spriteOf=owner=>{
   const model=owner.memosprite,unit=model?.unit
   return model?.targetable&&model.active&&unit&&alive(unit)&&companion(unit)?unit:null
 }
 function prepareSprite(mem){
   const owner=mem.owner
   mem.slot??=owner.slot
   mem.element??=owner.element
   // Percentage speed and flat speed are distinct. A 35% inheritance
   // copies both the base and the entry speed at 35%, whereas a fixed
   // initial speed replaces both. A stationary sprite has no speed clock.
   const model=owner.memosprite
   const preset=Number.isFinite(mem.speed)&&mem.speed>0?mem.speed:undefined
   mem.white??={...owner.white,spd:model.baseSpeed??preset??owner.white.spd}
   mem.base??={...owner.base,spd:model.entrySpeed??preset??owner.base.spd}
   mem.state??={}
   mem.turn??=0
 }
 // Entry stats and team auras may be inherited. Recompute aura hooks for
 // the sprite as recipient, without the owner's single-target buffs, live
 // equipment procs, resource stacks or debuffs. Each sprite script then
 // supplies its own HP/speed rule. Its direct buffs are applied exactly once.
 function spritePanel(owner,local=false){
   const m=owner.memosprite?.unit
   if(!companion(m))throw Error('请先登记该角色的忆灵')
   prepareSprite(m)
   const view={isMemo:true,owner,role:owner.role,uid:m.uid,name:m.name,element:owner.element,slot:owner.slot,
     rank:owner.rank,hp:m.hp,shield:m.shield,turn:m.turn,base:m.base,white:m.white,whiteSpeed:m.white.spd,
     maxEnergy:0,energy:0,state:m.state,gear:{outer:'0',inner:'0',cone:'0',pairs:[]},lc:[],eq:{},
     buffs:owner.buffs.filter(f=>f.teamAura&&!f.ownerOnly&&!m.buffs.some(g=>g.name===f.name&&g.by===f.by))}
   return stat(view,local)
 }
 function stat(u,local=false,log=null){
   const model=companion(u)
   if(model)prepareSprite(u)
   const p=model?{...defaults,...(model.stats?.(b,u.owner,local)??stat(u.owner,local))}:{...u.base}
   if(u.environment)return p
   for(const s of u.buffs)for(const [k,v] of Object.entries(s.mods)){
     if(model?.fixedHp&&k==='hp')continue
     if(!local||!s.converted?.includes(k))p[k]=(p[k]||0)+v
   }
   if(model){
     // Apply flat grants to the receiving sprite after the author's HP
     // inheritance formula. A fixed HP pool ignores both kinds of grants.
     if(!model.fixedHp&&p.memoFlatHp)p.hp+=p.memoFlatHp
     delete p.memoFlatHp
     if(u.speed===0)p.spd=0
     else if(!Number.isFinite(p.spd)||p.spd<=0)throw Error(u.name+' 的行动速度必须为正')
     return p
   }
   // Only row snapshots collect attribution. Hooks run exactly once, in normal battle order.
   const hooks=hooksFor(u)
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
   for(const sys of hooks.stats){sys.stats(b,u,p,mark,equippers.get(sys)?.slice());mark?.(sys.name||'战斗效果')}
   for(const a of party)if(alive(a)&&!a.form&&a.role.modifiers){
     a.role.modifiers(b,a,u,p,mark,local);mark?.(a.name+' · 被动',a)
   }
   if(!local){
     for(const sys of hooks.sharedStats){sys.sharedStats(b,u,p,mark,equippers.get(sys)?.slice());mark?.(sys.name||'队伍加成')}
     for(const a of party)if(alive(a)&&!a.form&&a.role.share){
       a.role.share(b,a,u,p,mark);mark?.(a.name+' · 属性转化',a)
     }
   }
   for(const sys of hooks.finishStats){sys.finishStats(b,u,p,mark,equippers.get(sys)?.slice());mark?.(sys.name||'装备加成')}
   if(!Number.isFinite(p.spd)||p.spd<=0)throw Error('速度必须是正数')
   return p
 }
 function buff(u,name,turns,mods={},owner=u,converted=[],checked=false){
   const prev=u.buffs.findIndex(s=>s.name===name&&s.by===owner.uid)
   const val={name,by:owner.uid,source:owner.name,turns,mods,converted,born:u.turn}
   if(!checked&&foes.includes(owner)&&(party.includes(u)||companion(u)))observeNegative(u,owner,val,u.buffs[prev])
   if(prev<0)u.buffs.push(val);else u.buffs[prev]=val
   if(enemyEffects&&foes.includes(u))enemyEffects.push({unit:owner,enemy:u,effect:val,attack})
   note(u.name+' · '+name+(turns>900?'':' '+turns+' 回合'))
   if(mods.defDown>0)emit('defDown',{unit:owner,enemy:u})
   return val
 }
 // Each shield is a timed effect keyed by (recipient, source, name). The
 // visible value is the strongest surviving layer, never their sum.
 function refreshShield(u){
   let best=0,source
   for(const f of u.buffs)if(f.srShield&&f.remaining>best){best=f.remaining;source=f.by}
   u.shield=best;u.shieldSource=source
 }
 function shieldOf(u,from,name){
   if(u.isMemo&&u.owner?.memosprite?.unit)u=u.owner.memosprite.unit
   if(!u.shield)return 0
   let amount=0,tracked=false
   for(const f of u.buffs)if(f.srShield){
     tracked=true
     if((!from||f.by===from.uid)&&(!name||name===f.name))amount=Math.max(amount,f.remaining)
   }
   return tracked||name||from&&u.shieldSource!==from.uid?amount:u.shield
 }
 function grantShield(u,from,name,turns,amount,limit,mode='replace'){
   if(!Number.isFinite(amount)||amount<0||!Number.isInteger(turns)||turns<1||
      !['replace','max','add'].includes(mode)||limit!==undefined&&(!Number.isFinite(limit)||limit<0))
     throw Error('护盾需要非负有限数值、正整数持续回合与可用叠加规则')
   const old=shieldOf(u,from,name)
   const value=Math.min(limit??Infinity,mode==='add'?old+amount:mode==='max'?Math.max(old,amount):amount)
   const effect=buff(u,name,turns,{},from)
   effect.srShield=true;effect.remaining=value
   if(!value)u.buffs.splice(u.buffs.indexOf(effect),1)
   refreshShield(u)
   emit('shield',{unit:u,from,effect,amount:mode==='replace'?value:Math.max(0,value-old),before:old,after:value})
   return effect
 }
 function absorbShield(u,amount){
   const blocked=Math.min(Math.max(0,amount),u.shield||0)
   if(!blocked)return 0
   let tracked=false,spent=false
   for(const f of u.buffs)if(f.srShield){
     tracked=true;f.remaining=Math.max(0,f.remaining-blocked)
     if(!f.remaining)spent=true
   }
   if(spent)u.buffs=u.buffs.filter(f=>!f.srShield||f.remaining>0)
   if(tracked)refreshShield(u)
   else u.shield-=blocked
   return blocked
 }
 function tick(u){
   const expires=u.buffs.filter(s=>s.born!==u.turn&&--s.turns<=0)
   u.buffs=u.buffs.filter(s=>!expires.includes(s))
   if(expires.some(z=>z.srShield))refreshShield(u)
   for(const z of expires)if(z.mods.weakness&&!u.natural.includes(z.mods.weakness)&&!u.buffs.some(f=>f.mods.weakness===z.mods.weakness))u.weak=u.weak.filter(v=>v!==z.mods.weakness)
   // Timed SR states see the updated list, so a handler may safely reapply one.
   for(const f of expires)if(f.srStatus)emit('srStatusChange',{
     unit:party.find(x=>x.uid===f.by),target:u,name:f.name,before:f.layers,after:0,reason:'expire',turns:0
   })
 }
 // A simultaneous advance may put multiple units on zero. Retain their
 // previous AV order inside this group, without reordering other clocks.
 const tied=new WeakMap(),immediate=new Map()
 // 同一行动不按遍历顺序分先后。群拉沿用原 AV，立即行动仍有独立优先级。
 function earlierZero(u,v){
   const a=tied.get(u),b=tied.get(v)
   // A later simultaneous pull includes units already at zero. Preserve
   // pre-pull AV within that group, then the stable clock order on a tie.
   // Outside that group an explicit immediate action still has priority.
   if(a?.group&&a.group===b?.group)return a.before<b.before
   const au=immediate.get(u),av=immediate.get(v)
   if(au!==undefined||av!==undefined)return (au??Infinity)<(av??Infinity)
   if(!a||!b)return false
   return a.arrival!==undefined&&b.arrival!==undefined&&a.arrival>b.arrival
 }
 function actNow(u){
   if(!u||!alive(u)||u.capturedBy||u.away||u.departed)return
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
   if(!u||u.away||u.capturedBy||u.departed&&source!==u||u.paused&&u.ai?.immuneAdvance&&percent>0)return
   // The advance lock includes set and cone triggers sourced by the wearer.
   if(percent>0&&party.includes(source)&&u.state?.blockAllyAdvance){note(u.name+' · 远航期间不受友方行动提前影响');return}
   if(source!==u&&percent>0&&source?.buffs?.some(t=>t.name==='特邀嘉宾')){note('特邀嘉宾 · 对其他目标的行动提前无效');return}
   // A normal turn has been reserved while a pre-move ultimate is playing.
   // Its preview shows the *next* gauge, not another turn available to pull.
   // A teammate's direct ultimate advance is lost even below 100%.
   // A separate reaction can still advance the next turn (e.g. 共舞).
   const selecting=choosing===u&&(percent>=100||percent>0&&current?.kind==='终结技')&&source!==u
   const before=u.gauge
   if(!selecting)u.gauge=Math.max(0,before-percent*100)
   if(current&&percent>0&&party.includes(u)&&party.includes(source)){
     const saved=(before-u.gauge)/speed(u)
     ;(current.advances??=[]).push({source:source.uid,target:u.uid,before,after:u.gauge,saved,selecting})
   }
   if(selecting){note(u.name+' 正在普通回合选招，拉条节省 0 AV');return}
   note(u.name+' 行动'+(percent>=0?'提前':'延后')+Math.abs(percent)+'%')
 }
 function energyCap(u){
   if(companion(u))u=u.owner
   const extra=u.role.energyCap
   return (typeof extra==='function'?extra(b,u):extra)??u.maxEnergy
 }
 function energy(u,amount,fixed=false,source=''){
   if(companion(u))u=u.owner
   if(u.form||u.away||!alive(u))return 0
   if(!u.maxEnergy){
     if(amount>0)emit('energyAttempt',{unit:u,amount,fixed,source:source||current?.label||'进战'})
     return 0
   }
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
 function sp(amount,source=party.find(v=>v.uid===current?.uid)){
   const before=world.sp
   world.sp=cap(world.sp+amount,0,world.spMax)
   const actual=world.sp-before
   if(actual>0)emit('spGain',{unit:source,amount:actual})
   if(amount>0)emit('spRestore',{unit:source,amount,actual,overflow:amount-actual})
 }
 function pay(u,alternative){
   const used=alternative&&u.state[alternative]>0?alternative:'sp'
   if(used!=='sp')u.state[alternative]--
   else if(world.sp>=1)sp(-1)
   else throw Error(u.name+' 战技点不足')
   if(current)current.paidBy[u.uid]=(current.paidBy[u.uid]||0)+1
   emit('spent',{unit:u,used})
 }
 // Last interception point, after shields, before death prevention. A backup
 // can pay the excess of a cost as well as the excess of an incoming hit.
 function interceptLoss(u,x,from,kind){
   if(x<=Math.max(0,u.hp-1)||!alive(u))return x
   const loss=emit('beforeHpLoss',{unit:u,from,kind,amount:x})
   return cap(loss.amount,0,x)
 }
 function drain(u,x,from){
   x=interceptLoss(u,x,from,'cost')
   const loss=Math.max(0,Math.min(x,u.hp-1))
   if(loss>0){
     u.hp-=loss;note(u.name+' 消耗生命 '+Math.round(loss))
     if(companion(u))emit('memoLoss',{unit:u.owner,memo:u,from,loss})
     else emit('hpLoss',{unit:u,from,loss})
   }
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
   u.hp=Math.max(0,u.hp-interceptLoss(u,x,null,'loss'))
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
   if(u.form||u.away||u.capturedBy||u.departed&&from!==u)return 0
   const incoming=emit('beforeHeal',{unit:u,from,raw:x})
   const sheet=stat(u)
   x=incoming.raw*(1+(sheet.incomingHeal||0)/100)
   if(!Number.isFinite(x)||x<0)throw Error('治疗量应为非负有限数')
   const n=Math.max(0,Math.min(x,sheet.hp*(1-(sheet.dirtyHp||0)/100)-u.hp));u.hp+=n
   note(u.name+' 治疗 +'+Math.round(n))
   if(companion(u))emit('memoHeal',{unit:u.owner,memo:u,from,amount:n,raw:x})
   else emit('healed',{unit:u,from,amount:n,raw:x})
   return n
 }
 function snapshot(detailed=true){
   if(brief)return null
   const units=party.map(u=>{
     const effects=detailed?[]:null,stats=stat(u,false,effects)
     const model=u.memosprite,mem=model?.unit
     let memo
     if(alive(u)&&!u.form&&model?.active&&companion(mem)){
       const panel=stat(mem)
       const ticking=!u.away&&!u.capturedBy&&!mem.paused&&clock.some(c=>c.unit===mem)
       const pace=ticking?speed(mem):0
       memo={uid:mem.uid,name:mem.name,hp:mem.hp,maxHp:panel.hp,turn:mem.turn||0,
         isMemo:true,slot:u.slot,owner:u.uid,targetable:!!model.targetable,allyTargetable:!!(model.allyTargetable||model.targetable),inField:!!(model.inField||model.targetable),
         next:pace>0&&Number.isFinite(mem.gauge)?mem.gauge/pace:null,
         ...(detailed?{stats:panel}:{}),shield:mem.shield||0,shieldSource:mem.shieldSource,
         buffs:mem.buffs.map(f=>({...f,mods:{...f.mods}}))}
     }
     return {uid:u.uid,...(memo?{memo}:{}),turn:u.turn,...(u.away?{away:true}:{}),...(u.departed?{departed:true}:{}),capturedBy:u.capturedBy,effects,form:u.form?{name:u.form.name,turns:u.form.turns,original:originals.get(u).name}:undefined,goodParts:detailed?u.goodParts?.map(t=>({...t})):undefined,name:u.name,id:u.id,instance:u.instance,rank:u.rank,slot:u.slot,hp:u.hp,energy:u.energy,
     maxEnergy:u.maxEnergy,shield:u.shield,shieldSource:u.shieldSource,state:{...u.state},stats,buffs:u.buffs.map(s=>({...s,mods:{...s.mods}})),
     next:u.gauge/stats.spd}})
   const globalEffects=detailed?globalSkills.map(g=>({name:g.skill.name,by:'global-'+g.role.id,triggered:g.skill.triggered?.(b,g.state),source:g.role.name+' · 仓库技',info:g.skill.status?.(b,g.state)||g.skill.desc})):undefined
   return {...progress(),...(tracked.size?{tracked:[...tracked]}:{}),reserves:reserve.length,shared:{...world,...(ppBench&&b.aha&&!b.aha.paused?{ahaRemaining:b.aha.gauge/speed(b.aha)}:{}),...clockValues()},globalEffects,units,foes:foes.map(e=>({uid:e.uid,hand:e.hand,captive:e.captive,script:e.script,shield:e.shield||0,state:{...e.state},effects:detailed?e.buffs.map(f=>({...f,mods:{...f.mods}})):undefined,hp:e.hp,maxHp:e.base.hp,phase:e.phase,phases:e.bars.length+1,scales:e.scales,pool:!!e.pool,pollution:e.pollution,corrosion:e.corrosion&&{...e.corrosion,ratio:pressure(e)},name:e.name,tough:e.tough,exo:e.exo||0,debt:e.debt||0,weak:[...e.weak],res:{...e.res},frozen:!!e.frozen,delay:e.gauge/speed(e),paused:!!e.paused,speed:speed(e),buffs:[...(e.scales?['鳞甲 ×'+e.scales]:[]),...e.buffs.map(s=>s.name),...(e.frozen?['冻结']:[])]}))}
 }
 function environmentDamage(e,amount,label,element='量子',breakPower=0){
   const u={uid:'environment',environment:true,name:'关卡',element,base:{...defaults,atk:0,def:0,cr:0},state:{},buffs:[],energy:0,role:{},gear:{}}
   return deal(u,e,1,{base:amount,type:'真实',additional:true,label,element,breakPower,fixed:true})
 }
 function deal(u,e,n,o={}){
   if(!e||e.dismissed||(!targetable(e)&&!o.finishHit))return 0
   if(!current) throw Error('伤害必须在动作中结算')
   o={...o}
   const src=o.source||u,s=stat(src),p=src===u||companion(src)?{...s}:stat(u),element=o.element||u.element,originalType=o.type||'直伤'
   const tag=o.damageTag||(o.additional?'附加伤害':attack?.tag)
   const direct=!o.additional&&!['持续伤害','附加伤害','秘技'].includes(tag)
   // Replacement changes a hit, never the action that triggered it.
   // Each converter sees the result of earlier converters and the original type.
   const hooks=u.environment?null:hooksFor(u)
   const ctx={u,e,src,s,p,n,type:originalType,element,o,attack,tag,originalType,direct}
   let type=originalType
   if(hooks)for(const sys of hooks.convert){
     const next=sys.convert(b,ctx)
     if(next!=null){
       if(typeof next!=='string'||!next.trim())throw Error('伤害转换需要返回名称或留空')
       type=next
     }
     ctx.type=type
   }
   ctx.family=families.get(type)??type
   s.cr+=o.cr||0
   const form=formulas.get(type)
   if(!u.environment){
     for(const v of party)if(alive(v)&&!v.form)v.role.modifyHit?.(b,v,ctx)
     for(const sys of hooks.hit)sys.hit(b,ctx)
   }
   let base=o.base??s.atk,crit=false,factor=1,ign=0,vul=0,res=0,def=1,tough=1,bonus=1,roll=null
   let extra={}
   if(o.srBonus!==undefined){
     if(form||['直伤','击破','超击破','真实'].includes(type))throw Error('不能覆盖已有伤害形式 '+type)
     bonus=o.srBonus;extra.srCustom=true
   }else if(form){const val=form(b,ctx);base=val.base;bonus=val.bonus??1;extra=val.extra||{}}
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
     def=100/(100+(e.defenceScale??(20+e.level))*(1-ign/100))
     res=(e.res[element]??e.res.all??0)-s.pen-(s[element+"穿透"]||0)-e.buffs.reduce((sum,z)=>sum+(z.mods[element+"ResDown"]||0),0)
     tough=e.tough>0?.9:1
     if(o.crit!==false&&!['击破','超击破'].includes(type)){
       roll=random('暴击 · '+o.label,frame?.index>0&&frame.attack===attack?frameRand:rand);crit=roll*100<cap(s.cr,0,100)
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
   const h={...impact,firstHit:!!(attack&&!o.additional&&!attack.enemies.has(e)),...(frame&&frame.attack===attack?{frame:frame.index}:{}),...(o.memo||companion(src)?{memo:true}:{}),...(o.dotEcho?{dotEcho:true}:{}),...(o.converted?{converted:true}:{}),...(type!==originalType?{originalType}:{}),debtAdded,taken,suppression,mid:o.mid||0,actor:attack?.unit.name||u.name,stats:s,resources:hitResources(u),owner:u.uid,name:o.label||type,src:src.name,from:u.name,targetId:e.uid,target:e.name,element,type,base,n,bonus,crit,roll,cr:s.cr,cd:s.cd,el:s.el,
     factor,ign,vul,res,def,tough,mult,value,attack:o.additional?null:(attack?.id||null),tag:o.damageTag||(o.additional?'附加伤害':attack?.tag||''),...extra}
   current.hits.push(h);current.damage+=value;total+=value
   if(attack&&!o.additional)attack.enemies.add(e)
   emit('damage',{unit:u,enemy:e,old,hit:h,attack,family:ctx.family,natural:o.natural})
   // A lethal packet still completes its own cuts. Never offer the dead unit to a new bounce.
   const finishHit=!!(attack?.finishLethalCut&&!u.environment)
   if(finishHit&&old>0&&!alive(e))(attack.casualties??=new Map()).set(e,{old,u})
   else checkDeath(e,old,u.environment?null:u)
   if((targetable(e)||finishHit)&&o.breakPower>0)shave(u,e,o.breakPower,{...o,element,finishHit,type,blockedStance:protectedHit||impact.absorbed!=null||impact.shieldTaken!=null})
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
   if(!e||e.dismissed||(!targetable(e)&&!o.finishHit)||o.blockedStance||e.shield>0||attack?.barriers?.has(e)||e.buffs.some(f=>f.name==='屏障'))return
   // Break packets inherit the striking sprite's panel, but damage credit
   // and party triggers stay on its owner. Only a registered sprite qualifies.
   const src=companion(o.source)?o.source:u
   const element=o.element||u.element
   let p=stat(src)
   const amount=o.fixed?n:n*(1+((p.efficiency||0)+(o.efficiency||0))/100)
   // Weakness matching only limits damage to the unbroken white bar.
   // Exo-toughness and super break both use the full toughness reduction.
   const match=e.tough<=0||o.ignoreWeakness||e.weak.includes(element)
   let cut=amount*(match?1:Math.max(p.rainbow||0,o.rainbow||0))
   const locked=!!e.state.toughLocked||cfg.rule==='iron'
   if(!locked&&cut&&!o.transfer&&(e.ai?.consumeCut||e.summoner))
     cut=emit('incomingCut',{unit:u,enemy:e,cut,opts:o}).cut
   if(e.dismissed)return
   // Optional secondary toughness rules observe even an unmatched or locked hit.
   const step=cutSystems.length?{unit:u,source:src,enemy:e,amount,cut:locked?0:cut,locked,fixed:!!o.fixed,options:o}:null
   if(step)for(const sys of cutSystems)sys.toughness(b,'cut',step)
   if(locked||!cut)return
   const broken=e.tough<=0,exo=broken&&e.exo>0,key=exo?'exo':'tough'
   const credited=cut
   if(!broken&&e.ai?.consumeCut)cut=e.ai.consumeCut(b,e,cut)
   const prior=e[key]||0
   let spill=cut-prior
   if(step&&!broken&&spill>0&&!(e.exo>0)){
     step.spill=spill
     for(const sys of cutSystems)sys.toughness(b,'spill',step)
     if(!Number.isFinite(step.spill)||step.spill<0||step.spill>spill)throw Error('剩余削韧量超出本次溢出范围')
     spill=step.spill
   }
   function removeBar(key,amount){
     const exo=key==='exo'
     const before=e[key],remaining=amount-before
     e[key]=remaining>=-1e-6?0:-remaining
     if(before>e[key])emit('stanceDamage',{unit:u,source:src,enemy:e,amount:before-e[key],exo,attack,transfer:!!o.transfer})
     if(e[key]<1e-6){
       e[key]=0;note(e.name+(exo?' 云火昭击破':' 弱点击破'))
       emit('beforeBreak',{unit:u,enemy:e,exo,source:src})
       p=stat(src)
       // Breaking always delays by 25%. Only the extra status is resistible.
       const kind={冰:'冻结',虚数:'禁锢',量子:'纠缠',火:'灼烧',物理:'裂伤',风:'风化',雷:'触电'}[element]
       const rate=kind?statusChance(src,e,1.5,kind):0
       const applied=rate>=1||rate>0&&b.random('击破 · '+kind+' · '+e.name)<rate
       const delay=!applied?0:element==='虚数'?30:element==='量子'?20:0
       advance(e,-25-delay*(1+p.be/100))
       if(applied&&element==='虚数')e.speed=e.base.spd*.9
       if(applied&&element==='冰'){
         e.frozen=true
         e.iceBreak={unit:u,source:src}
       }
       if(!applied&&kind)note(e.name+' · 抵抗击破附加的'+kind)
       const coef=({火:2,物理:2,风:1.5,雷:1,冰:1,量子:.5,虚数:.5})[element]||1
       if(!exo)emit('weaknessBroken',{unit:u,enemy:e,source:src})
       let basisTough=e.maxTough
       if(step){
         Object.assign(step,{p,exo,basisTough})
         for(const sys of cutSystems)sys.toughness(b,'break',step)
         if(!Number.isFinite(step.basisTough)||step.basisTough<0)throw Error('击破伤害基准韧性无效')
         basisTough=step.basisTough
       }
       deal(u,e,coef,{source:src,type:'击破',label:exo?'云火昭击破':'弱点击破',element,basisTough,finishHit:o.finishHit,base:3767.5533*(.5+basisTough/40)*(1+p.be/100),mult:exo?1:.9,additional:true})
       emit('break',{unit:u,enemy:e,exo,source:src,element,basisTough,applied})
     }
     return Math.max(0,remaining)
   }
   if(prior>0){
     removeBar(key,cut)
     // An overflowing white-bar hit may break the second bar too. Keep a
     // single credit for this cut and only pass the remainder downstream.
     if(!broken&&spill>0&&e.exo>0&&(targetable(e)||o.finishHit))spill=removeBar('exo',spill)
   }
   if(step&&(targetable(e)||o.finishHit)){
     Object.assign(step,{broken,exo,spill:Math.max(0,spill),remaining:broken&&!exo?cut:Math.max(0,spill)})
     for(const sys of cutSystems)sys.toughness(b,'after',step)
   }
   if(o.noSuperBreak||(o.fixed&&!o.allowSB)||!(world.preBreak||e.tough<=0)||!targetable(e))return
   const q=stat(src),effective=world.preBreak||broken?credited:Math.max(0,cut-prior)
   if(!effective)return
   const baseCut=o.fixed?effective:effective/(1+((p.efficiency||0)+(o.efficiency||0))/100)
   // A shared talent settles once per target. A skill's own super break is separate.
   const deferred=attack?(q.afterAttackSuperBreak||0)+(attack.settleAfterAttack?q.endSuperBreak||0:0):0
   const immediate=(q.superBreak||0)-deferred+(o.superBreak||0)
   if(immediate>0)superHit(u,e,element,immediate,effective,baseCut,'超击破',src)
   if(deferred){
     attack.superHits??=new Map()
     const row=attack.superHits.get(e)||{u,e,element,rate:deferred,groups:new Map()}
     const key=JSON.stringify([src.uid,element,deferred,o.superGroup||'main'])
     const group=row.groups.get(key)||{u,src,element,rate:deferred,cut:0,base:0}
     group.cut+=effective
     group.base+=baseCut
     row.groups.set(key,group)
     attack.superHits.set(e,row)
   }
 }
 function superHit(u,e,element,rate,effectiveCut,baseCut,label='超击破',src=u){
   if(!alive(e))return
   deal(u,e,rate/100,{source:src,type:'超击破',label:label+' · '+Number(effectiveCut.toFixed(2))+' 削韧',
     element,effectiveCut,baseCut,base:3767.5533*effectiveCut/10*(1+stat(src).be/100),additional:true,crit:false})
 }
 function strike(unit,tag,fn,flags={}){
   // Repeat the attack payload only. Costs, turns and the original skill's
   // one-time bookkeeping remain with its caller. Copies cannot chain here.
   if(!flags.copy)emit('beforeStrike',{unit,tag,flags,repeat:()=>strike(unit,tag,fn,{...flags,copy:true})})
   const save=attack,act={...flags,unit,tag,id:++attackId,enemies:new Set()}
   const item={id:act.id,tag,actor:unit.name,before:snapshot(false)}
   current.attacks.push(item)
   attack=act
   emit('attackStart',act)
   fn()
   if(act.settleAfterAttack||act.superHits||act.casualties){
     act.superHits??=new Map()
     emit('attackPayloadEnd',act)
     emit('beforeSuperBreak',act)
     for(const {e,groups} of act.superHits.values())for(const g of groups.values()){
       superHit(g.u,e,g.element,g.rate,g.cut,g.base,'超击破',g.src)
       if(act.techSuper)superHit(g.u,e,g.element,act.techSuper,g.cut,g.base,'秘技超击破',g.src)
     }
     emit('afterSuperBreak',act)
     if(act.casualties)for(const [e,{old,u}] of act.casualties)checkDeath(e,old,u)
   }
   if(!act.primary&&chosen.enemy)act.primary=[...act.enemies].find(e=>e.uid===chosen.enemy)
   emit('attackEnd',act)
   emit('attackResolved',act)
   item.after=snapshot(false)
   attack=save
 }
 function hurt(from,u,x,hitEnergy,packet,last){
   const z={unit:u,from,amount:x,shielded:u.shield>0,packet,redirected:!!packet.redirected}
   const model=companion(u)
   if(model)emit('beforeMemoHurt',z)
   else emit('beforeHurt',z)
   const sharedBlock=Math.min(z.amount,world.sharedShield||0)
   if(sharedBlock){world.sharedShield-=sharedBlock;z.amount-=sharedBlock;note('悲剧内核 · 共同抵挡 '+Math.round(sharedBlock))}
   const blocked=absorbShield(u,z.amount)
   let n=interceptLoss(u,Math.max(0,z.amount-blocked),from,'hit')
   if(model){
     n=Math.min(n,u.hp);u.hp-=n;packet.loss+=n
     note(u.name+' 生命 −'+Math.round(n)+(blocked?' · 护盾吸收 '+Math.round(blocked):''))
     if(!last&&alive(u))return
     energy(u.owner,hitEnergy,false,'忆灵受击 · '+current.label)
     const event={...z,unit:u.owner,memo:u,shielded:packet.shielded,loss:packet.loss}
     emit('memoHurt',event)
     if(packet.loss)emit('memoLoss',event)
     if(!alive(u))emit('memoDefeat',event)
     return
   }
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
   // Resolve HP-loss effects on the actual hit frame. Energy and counters
   // continue to use the final, aggregated hurt event for the whole attack.
   if(n>0)emit('hurtPart',{...z,loss:n})
   if(!last&&alive(u))return
   if(packet.redirected){
     emit('sharedDamage',{...z,loss:packet.loss})
     if(!alive(u))defeat(u)
     return
   }
   energy(u,hitEnergy,false,'受击 · '+current.label)
   emit('hurt',{...z,shielded:packet.shielded,loss:packet.loss})
   if(!alive(u))defeat(u)
 }
 // Monster status hit chance. Effect resistance, category resistance and
 // the particular status have distinct multipliers; a true immunity holds.
 function statusChance(unit,enemy,chance,kind='',specificRes=0){
   const extra=enemy.statusRes||{}
   const control=kind==='冻结'||kind==='禁锢'||kind==='纠缠'
   const dot=kind==='灼烧'||kind==='风化'||kind==='触电'||kind==='裂伤'
   let resist=enemy.effectRes||0
   if(resist>=100)return 0
   for(const f of enemy.buffs||[])resist-=f.mods?.effectResDown||0
   const category=control?extra.control:dot?extra.dot:0
   const rate=chance*(1+(stat(unit).ehr||0)/100)*(1-resist/100)*
     (1-(category||0)/100)*(1-(Object.hasOwn(extra,kind)?extra[kind]:0)/100)*(1-specificRes/100)
   return cap(rate,0,1)
 }
 // A failed refresh leaves the previous instance and its countdown intact.
 // Callers that already resolved accuracy omit chance. Specific category
 // resistance and one-use wards still apply to hostile effects.
 function acceptsDebuff(from,unit,{name,turns=1,chance,control=false,dot},specificOnly=false){
   if(!alive(unit))return false
   const panel=stat(unit)
   const hit=chance===undefined?1:chance*(1+(from.effectHit||0)/100)
   const base=chance===undefined?1:hit*(1-panel.effectRes/100)
   const specific=control?panel.controlRes:dot?panel.dotRes:0
   const rate=cap(base*(1-cap(specific||0,0,100)/100),0,1)
   // A miss cannot spend a ward. A successful attempt spends immunity
   // before RES. Reuse the same draw for the product so rates above 100%
   // still offset resistance and do not introduce an extra random event.
   const draw=()=>random(name+' · '+unit.name+' 命中率 '+(rate*100).toFixed(1)+'%')
   const roll=hit>0&&hit<1?draw():undefined
   if(hit<=0||roll>=hit){note(unit.name+' · 未命中 '+name);return false}
   const attempt={from,unit,name,turns,control:!!control,dot,kind:dot?.kind,prevent:false}
   if(control)emit('beforeControl',attempt)
   if(dot&&!attempt.prevent)emit('beforeAllyDot',attempt)
   if(!specificOnly&&!attempt.prevent)emit('beforeSelfDebuff',attempt)
   if(!specificOnly&&!attempt.prevent)emit('beforeDebuff',attempt)
   if(attempt.prevent){note(unit.name+' · 免疫 '+name);return false}
   if(rate<=0||rate<1&&(roll??draw())>=rate){
     note(unit.name+' · 抵抗 '+name);return false
   }
   return true
 }
 function debuff(from,unit,{name,turns=1,chance,control=false,skip=true,dot,mods={}}){
   if(!from||!unit||!name||!Number.isInteger(turns)||turns<=0||chance!==undefined&&(!Number.isFinite(chance)||chance<0))
     throw Error('负面状态需要来源、目标、名称、正整数回合及非负基础概率')
   if(!acceptsDebuff(from,unit,{name,turns,chance,control,dot}))return null
   const f=buff(unit,name,turns,mods,from,[],true)
   f.debuff=true
   if(control)Object.assign(f,{control:true,skip})
   if(dot)f.dot=dot
   return f
 }
 function control(from,u,options){
   return !!debuff(from,u,{chance:1,...options,control:true})
 }

 // A direct b.buff(...).dot = ... or .control = true is still an
 // application. Hooks must see the old state, even if this is a refresh.
 function observeNegative(unit,from,f,previous){
   let checked=false,rejected=false
   for(const key of ['debuff','dot','control']){
     Object.defineProperty(f,key,{configurable:true,set(value){
       Object.defineProperty(f,key,{value,writable:true,configurable:true,enumerable:true})
       if(!value||rejected||checked&&key==='debuff')return
       const index=unit.buffs.indexOf(f)
       if(index<0)return
       if(previous)unit.buffs[index]=previous
       else unit.buffs.splice(index,1)
       const accepted=acceptsDebuff(from,unit,f,checked)
       checked=true
       if(!accepted){rejected=true;return}
       if(previous&&unit.buffs.includes(previous))unit.buffs[unit.buffs.indexOf(previous)]=f
       else unit.buffs.splice(index,0,f)
       if(key!=='debuff')f.debuff=true
     }})
   }
 }

 function enqueue(unit,kind,label,fn,priority=20){
   queue.push({unit,kind,label,fn,priority,seq:++seq})
 }
 let settingUp
 function addClock(unit,act){
   if(unit.remainingKey!==undefined){
     const key=unit.remainingKey
     if(typeof key!=='string'||!key.trim()||key.length>128||Object.hasOwn(Object.prototype,key)||Object.hasOwn(world,key)||extraClocks.has(key))
       throw Error('时钟剩余行动值字段无效或重名')
     extraClocks.set(key,unit)
   }
   clock.push({unit,act,owner:settingUp})
 }
 function clockValues(){
   const result={}
   for(const [key,unit] of extraClocks)if(!unit.paused&&unit.hp>0){
     const spd=speed(unit)
     if(!(spd>0)||!Number.isFinite(spd))throw Error('行动时钟的速度应大于零')
     if(Object.hasOwn(world,key))throw Error('时钟剩余行动值字段与世界状态重名')
     result[key]=unit.gauge/spd
   }
   return result
 }
 function memoTurn(mem,run){
   if(!companion(mem)?.active||!alive(mem.owner))return
   prepareSprite(mem)
   turns++
   mem.turn++
   const event={unit:mem.owner,memo:mem}
   emit('memoTurnStart',event)
   const control=mem.buffs.find(f=>f.control&&f.skip)
   if(control){
     mem.gauge=10000
     current.kind='受控';current.label=mem.name+' · '+control.name
   }else if(companion(mem)?.active&&alive(mem.owner))run()
   emit('memoTurnEnd',event)
   tick(mem)
 }
 function speed(u){return u.role||companion(u)?stat(u).spd:typeof u.speed==='function'?u.speed():u.speed*Math.max(.01,1-(u.buffs||[]).reduce((v,a)=>v+(a.mods.slow||0),0)/100)}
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
   return activeAllies().filter(u=>(!insert||insert.unit===u)&&!u.buffs.some(f=>f.control&&f.skip)&&u.role.ultimate&&(u.role.ultimate.ready?u.role.ultimate.ready(b,u):u.maxEnergy>0&&u.energy>=u.maxEnergy))
 }
 function turn(u,extra=false,cause=null,resume=false){
   current.cause=cause
   const activeForm=u.form
   if(resume&&u.endEarly){
     delete u.endEarly
     current.kind='回合结束';current.label=u.name+' · 提前结束本回合'
     emit('turnEnd',{unit:u,extra,cause});endNormal();return
   }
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
     function suspend(){
       current.kind='回合开始';current.label=u.name+' · 选招'
       choosing=u
       enqueue(u,'通常回合','继续选招',()=>{choosing=null;turn(u,false,cause,true)},1000)
     }
     // Resuming the menu must not reopen its interrupt window.
     if(!resume&&tryWindow(u))return suspend()
     const opts=readyUltimates()
     if(opts.length){
       const selected=orders.ask('preUlt',u.name+'选招时 · 插入终结技',[
         ...opts.map(v=>({id:v.uid,label:v.name,detail:v.role.ultimate.name})),
         {id:'wait',label:'直接出招',detail:'已结算回合开始，本次不插入终结技'}
       ],'wait','',false)
       const caster=opts.find(v=>v.uid===selected)
       if(caster){
         const cast=ult(caster,{reason:'在'+u.name+'选招时插入'})
         enqueue(cast.unit,cast.kind,cast.label,cast.fn,-1)
         return suspend()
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
   emit('moveStart',{unit:u,move,extra});directing=!u.form;move.run(b,u);directing=false
   const done=emit('moveEnd',{unit:u,move,extra})
   // A chained move can depend on the SP returned by a queued reaction.
   // Keep the original turn open. Recheck eligibility after those reactions.
   if(done.continueTurn&&!activeForm&&alive(u)&&targets().length){
     const currentWave=wave
     choosing=u
     enqueue(u,'通常回合','继续选招',()=>{
       choosing=null
       if(wave===currentWave&&targets().length&&
          (typeof done.continueTurn==='function'?done.continueTurn():done.continueTurn)){
         turn(u,extra,cause,true);return
       }
       current.kind='回合结束';current.label=u.name+' · 连续行动结束'
       emit('turnEnd',{unit:u,extra,cause});endNormal()
     },1000)
     return
   }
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
 // A normal enemy skill may make several calls to enemyAttack. Only another
 // caster (or an attack outside the normal skill) opens an inserted skill.
 let enemyCaster=null
 function enemyMove(e){
   turns++;e.turn++;e.gauge=10000;emit('enemyTurnStart',{unit:e})
   if(!alive(e)||e.dismissed){current.label='回合开始时退场';return}
   // Thaw consumes this action before recovery. Skill freeze and break
   // freeze have independent extra damage but skip only one enemy action.
   if(e.frozen){
     const f=e.freezeHit,ice=e.iceBreak
     if(f&&alive(f.unit))deal(f.unit,e,f.n,{label:'冻结附加伤害',element:'冰',additional:true})
     if(ice&&alive(e))deal(ice.unit,e,1,{source:ice.source,type:'击破',label:'击破 · 冻结',element:'冰',
       base:3767.5533*(1+(stat(ice.source).be||0)/100),additional:true,crit:false})
     e.freezeHit=e.iceBreak=null;e.frozen=false;advance(e,50);current.label='解除冻结'
     tick(e);emit('thaw',{unit:e,freeze:f});return
   }
   if(e.maxTough&&e.tough<=0&&!e.state.toughLocked){
     const recovery=emit('beforeToughnessRecovery',{unit:e,prevent:false,label:''})
     if(!alive(e)||e.dismissed){current.label='韧性恢复前退场';return}
     if(recovery.prevent){current.label=recovery.label||'韧性恢复延后';tick(e);return}
     const fill={enemy:e,amount:e.maxTough}
     for(const sys of cutSystems)sys.toughness(b,'recover',fill)
     if(!Number.isFinite(fill.amount)||fill.amount<0)throw Error('恢复韧性上限无效')
     e.tough=fill.amount
     e.exo=e.maxExo||0;e.speed=e.base.spd;note('韧性恢复')
     emit('toughnessRecovered',{unit:e})
   }
   if(e.atk<=0)note('目标跳过行动')
   else {
     const previous=enemyCaster
     enemyCaster=e
     try{
       emit('enemySkillStart',{unit:e,inserted:false})
       if(e.ai)e.ai.act(b,e)
       else enemyAttack(e,{aoe:e.aoe,energy:e.skillEnergy})
     }finally{enemyCaster=previous}
   }
   tick(e)
 }
 function enemyTarget(e,withSprites=false){
   // Special scripted interactions usually target characters only.
   const candidates=available().filter(u=>!u.untargetable)
   const list=withSprites?candidates.flatMap(u=>spriteOf(u)?[u,spriteOf(u)]:[u]):candidates
   if(list.length<=1)return list[0]
   const weights=list.map(u=>({存护:150,毁灭:125,巡猎:75,智识:75}[u.role?.path??u.owner?.role.path]||100)*Math.max(0,1+stat(u).aggro/100))
   let roll=random('敌方选定目标')*weights.reduce((x,y)=>x+y,0)
   const forced=e.buffs.find(f=>f.mods.taunt)?.mods.taunt
   return list.find(u=>u.uid===forced)||list.find((u,i)=>(roll-=weights[i])<0)||list[0]
 }
 function enemyAttack(e,{label,targets,aoe=false,mult=1,fixedDamage,energy:base,segments=1,split=[1],afterHit,noCounter=false}={}){
   if(label)current.label=label
   if(e!==enemyCaster)emit('enemySkillStart',{unit:e,inserted:true})
   const selected=targets||(aoe?living():[enemyTarget(e,true)])
   const recipients=aoe?selected.flatMap(u=>spriteOf(u)?[u,spriteOf(u)]:[u]):selected
   const list=[...new Set(recipients)].filter(u=>u&&alive(u)&&!u.capturedBy&&!u.away&&!u.untargetable&&(!u.isMemo||spriteOf(u.owner)===u&&!u.owner.away&&!u.owner.capturedBy&&!u.owner.untargetable))
   if(!brief)(current.incoming??=[]).push(...list.map(t=>t.uid))
   const amount=e.hitEnergy??(cfg.useSkillEnergy===false?undefined:base)??cfg.hitEnergy??5
   const k=e.level*10+200
   const scale=Math.max(0,1-(e.buffs||[]).reduce((sum,f)=>sum+(f.mods.fatigue||0),0)/100)
   // A split hit can consume shields and cross an HP threshold mid-attack.
   // Each independent attack still awards energy and triggers counters once per target.
   for(let step=0;step<segments;step++){
     const victims=list.filter(alive)
     if(victims.length&&split.length)emit('enemyAttackStepStart',{unit:e,victims,step,segments,noCounter})
     const packets=victims.map(u=>({loss:0,shielded:u.shield>0,form:u.form}))
     const protectedBy=victims.flatMap(unit=>unit.shield?unit.buffs.filter(f=>f.srShield&&f.remaining>0)
       .map(f=>({unit,by:f.by,name:f.name})):[])
     for(let j=0;j<split.length;j++)for(const [i,u] of victims.entries()){
       if(!alive(u)||packets[i].form!==u.form)continue
       const attackScale=Math.max(0,1-e.buffs.reduce((sum,f)=>sum+(f.mods.atkDown||0),0)/100)
       // Split after source-side modifiers. Each recipient has its own DEF,
       // reductions, shields and lethal interceptors. Only the direct victim is hit.
       const part=emit('shareIncoming',{from:e,unit:u,ratio:0,to:null})
       const recipient=part.to
       const ratio=recipient&&recipient!==u&&party.includes(recipient)&&alive(recipient)&&!recipient.away&&
         !recipient.capturedBy&&Number.isFinite(part.ratio)?cap(part.ratio,0,1):0
       const damage=t=>(fixedDamage??e.atk*attackScale*mult*scale*k/(k+stat(t).def))*split[j]
       const own=damage(u)*(1-ratio)
       if(ratio)hurt(e,recipient,damage(recipient)*ratio,0,{loss:0,shielded:recipient.shield>0,redirected:true},true)
       hurt(e,u,own,typeof amount==='function'?amount(u):amount,packets[i],j===split.length-1)
       afterHit?.(u,j)
     }
     // One attack may have multiple hit frames and targets. A counter
     // tied to that attack rolls once, even when several allies had shields.
     if(victims.length&&split.length)emit('enemyAttackStepEnd',{unit:e,victims,step,segments,noCounter,protectedBy,shielded:victims.filter((_,i)=>packets[i].shielded)})
   }
   // Team-wide energy grants apply once. A separate enemy hit on a
   // memosprite also produces its own hit energy for the memomaster.
   if(aoe)for(const owner of list)if(owner.memosprite?.active&&owner.memosprite.targetable===undefined&&alive(owner)){
     const hit=typeof amount==='function'?amount(owner):amount
     for(let j=0;j<segments;j++)energy(owner,hit,false,'忆灵受击 · '+current.label)
   }
   emit('enemyAttackEnd',{unit:e,victims:list})
   return list
 }
 const b={cfg,channel,option,trackResource,omitSource:!!(brief||probe),ppBench,get choosing(){return choosing},get pendingExtra(){return queue[0]?.allowUltimate?queue[0].unit:null},chooseAlly:(list,t)=>targetChoice('ally','选择队友',list,t,true),chooseEnemy:(list,t)=>targetChoice('enemy','选择攻击目标',list,t,true),segmentTarget,command:(...args)=>orders.ask(...args),environmentDamage,available,summon,dismiss,capture,release,environment:req=>policy.environment(req),decide:(...args)=>policy.explain(...args),transform,restore,enemyLoseHP,loseLife,defeat,control,debuff,statusChance,enemyAttack,enemyTarget,get wave(){return wave},get round(){return round},party,foes,world,formulas,registerDamage,stat,spritePanel,targets,targetable,living,first,main,shave,implant,actNow,advance,advanceGroup,energy,energyCap,drain,isFollow:tag=>['反击','追加攻击','欢愉追击'].includes(tag)||(tag==='终结技'&&!!(world.ultFollow||attack?.follow)),sp,pay,buff,grantShield,shieldOf,absorbShield,heal,pick,random,emit,deal,strike,note,
   enqueue,extraTurn,addClock,memoTurn,summonEnemy,get turnIndex(){return turns},get time(){return av},get action(){return current},hitFrame,get total(){return total}}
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
 const paths=new Set(party.map(u=>u.role.path))
 const equipped=new Set(party.flatMap(({gear:g})=>[g.cone,g.inner,g.outer,...(g.pairs||[])]).filter(Boolean))
 activeSystems=systems.filter(s=>(!s.equipped||s.equipped.some(id=>equipped.has(id)))&&
   (!s.paths||s.paths.some(path=>paths.has(path))))
   .sort((a,b)=>(a.order??0)-(b.order??0))
 cutSystems=activeSystems.filter(s=>s.toughness)
 windows=activeSystems.filter(s=>s.window)
 listeners.clear()
 unitHooks.clear()
 // Resolve equipped allies in slot order once. The receiving script gets
 // a shallow copy, so sorting it cannot affect a different action.
 for(const sys of activeSystems)if(sys.equipped){
   equippers.set(sys,party.filter(({gear:g})=>[g.cone,g.outer,g.inner,...(g.pairs||[])].some(id=>sys.equipped.includes(id))))
 }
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
 function dismiss(e,cancelHits=false){
   if(!e||!foes.includes(e))return
   for(const u of party)if(u.capturedBy===e.uid)release(u)
   for(let i=clock.length-1;i>=0;i--)if(clock[i].unit===e||clock[i].unit.ownerEnemy===e)clock.splice(i,1)
   for(let i=queue.length-1;i>=0;i--)if(queue[i].unit===e)queue.splice(i,1)
   e.dismissed=cancelHits;foes.splice(foes.indexOf(e),1);foes.forEach((t,i)=>t.slot=i)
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
     const e={...d,ai,statusRes:enemyStatusRes(d),state:{},bars:d.bars||[],phase:1,weak:[...d.weak],natural:[...d.weak],slot:i,uid:(wave===1?'':'w'+wave)+'e'+i+suffix,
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
 // Hold only the current action's applications, including effects consumed
 // before its end. Never retain live target references in a saved row.
 let enemyEffects=null
 function record(u,kind,label,fn,prior=null){
   current={av,...progress(),gains:[],paidBy:{},uid:u.uid,id:u.id||'',actor:u.name,kind,label,damage:0,attacks:[],hits:[],trace:[],rolls:[],
     before:prior||snapshot(),stats:u.role?stat(u):null}
   delete chosen.ally;delete chosen.enemy
   orders.attach(current)
   enemyEffects=[]
   fn()
   emit('actionResolved',{unit:u,kind:current.kind,enemyEffects})
   enemyEffects=null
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
     if(reset){
       immediate.clear()
       for(const {unit} of clock){
         if(foes.includes(unit)||unit.preserveWaveGauge)continue
         tied.delete(unit)
         unit.gauge=10000
       }
     }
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
       f.tough=f.maxTough;f.exo=f.maxExo||0;f.debt=0;f.frozen=false;f.freezeHit=f.iceBreak=null;f.speed=f.base.spd
     }
     note('上一阶段溢出伤害不带入新血条，未结算击杀')
     emit('phaseStart',{enemies:group,phase:e.phase,carriedDebt})
   })
 }
 function setupEnemies(){for(const e of [...foes])if(e.atk>0||e.ai?.passiveMechanics)e.ai?.setup?.(b,e)}
 spawn(waves[0])
 for(const system of activeSystems)system.init?.(b)
 for(const g of globalSkills)g.skill.setup?.(b,globalOwner(party,g.role.id,roles),g.state)
 for(const u of party){settingUp=u;u.role.setup?.(b,u)}
 settingUp=null
 setupEnemies()
 for(const system of activeSystems)system.ready?.(b)
 acceptingRules=false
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
   tryWindow()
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
     const available=clock.filter(x=>alive(x.unit)&&!x.unit.away&&!x.owner?.away&&!x.unit.capturedBy&&!x.unit.paused&&!x.owner?.form&&!x.owner?.capturedBy)
     let next,dt=Infinity
     for(const c of available){
       const v=c.unit.gauge/speed(c.unit)
       if(v<dt||(v===0&&dt===0&&earlierZero(c.unit,next.unit))){next=c;dt=v}
     }
     // A clock can name another clock whose simultaneous expiry it precedes.
     // Compare the two deadlines with a tolerance for accumulated FP error.
     // Never change the AV of the event, or jump over a distinct deadline.
     if(next&&Number.isFinite(dt)&&!immediate.has(next.unit)){
       const prior=available.find(c=>c.unit.settleBefore===next.unit&&
          Math.abs(c.unit.gauge/speed(c.unit)-dt)<=1e-8)
       if(prior)next=prior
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
     emit('clockStart',{unit:next.unit})
     const mem=companion(next.unit)?next.unit:null
     if(mem&&mem.buffs.some(f=>f.control&&f.skip)){
       record(mem.owner,'受控',mem.name,()=>memoTurn(mem,()=>{}))
       continue
     }
     a=next.act();if(!a)continue
     if(mem){
       const act=a.fn
       a.fn=()=>memoTurn(mem,act)
     }
   }
   if(!alive(a.unit)||a.unit.capturedBy||a.unit.away&&!(a.unit.endEarly&&a.unit===choosing&&a.kind==='通常回合')){
     if(a.unit===choosing&&a.kind==='通常回合')choosing=null
     continue
   }
   if(['敌方追加行动','插入行动'].includes(a.kind)&&foes.includes(a.unit)&&a.unit.buffs.some(f=>f.mods.blockExtra)){
     record(a.unit,'受控',a.label+' · 行动被阻止',()=>note('无法施放额外行动'))
     continue
   }
   record(a.unit,a.kind,a.label,a.fn)
 }
 closeTurn()
 if(!probe&&orders.waiting.some(c=>c.source==='manual'))record(marker,'指令','暂不施放终结技',()=>{})
 const cleared=wave===waves.length&&!targets().length&&!foes.some(e=>e.phase<=e.bars.length)&&living().length>0
 const overtime=cfg.mode==='as'?av>cfg.limit:cfg.mode!=='free'&&round>cfg.rounds
 const resultTime=cleared&&useCycles?{cycles:round-1,medal:clearMedal(round-1),spent:av,left:progress().remaining,low:round===1&&av<=50+1e-7}:null
 if(probe)return probe.finish(b,rows,cleared)
 return {orders:orders.result(),...(ruleSettings.size?{ruleOptions:Object.fromEntries(ruleSettings)}:{}),...(trackedInfo.size?{trackedInfo:Object.fromEntries(trackedInfo)}:{}),initial,openingGains,rows,total,av,...progress(),waveCount:waves.length,down,cleared,overtime,resultTime,
   reason:cleared?'已击败全部目标':!living().length?'我方全员退场':endReason,final:snapshot()}
}
