// Decisions only see the live battle state. Scripts provide legal interactions and
// their defaults. A policy can rank the options, but cannot invent extra actions.
function battlePolicy(b){
 const cfg=b.cfg.auto||{},smart=cfg.mode!=='simple'
 const explain=(kind,label,why,options=[])=>{
   const action=b.action
   if(!action)return
   ;(action.decisions??=[]).push({kind,label,why,options})
   b.note(kind+' · '+label+'　'+why)
 }
 function environment({kind,options,recommended,reason='',locked, ...ctx}){
   if(!Array.isArray(options)||!options.length)throw Error('环境交互缺少选项')
   const live=options.filter(x=>x.enabled!==false)
   if(!live.length)throw Error('环境交互没有可用选项')
   const find=id=>live.find(o=>String(o.id)===String(id))
   const policy=cfg[kind]||'auto'
   let pick=find(locked),why=pick?'使用关卡指定策略':''
   if(!pick&&policy!=='auto'){
     if(kind==='dice'&&['first','second','third'].includes(policy))pick=live[['first','second','third'].indexOf(policy)]
     else pick=find(policy)
     if(pick)why='使用指定策略'
   }
   if(!pick&&kind==='dice'&&smart){
     const danger=b.available().some(t=>t.hp/b.stat(t).hp<.35)
     const aha=b.aha&&!b.aha.paused&&b.available().some(t=>t.role.path==='欢愉')
     if(danger&&find(25)){pick=find(25);why='有队员生命低于 35%，优先屏障抵挡敌方行动'}
     else if(aha&&find(23)){pick=find(23);why='我方有参演角色，触发额外阿哈时刻'}
     else if(find(29)){pick=find(29);why='避免敌方获得全体火伤与强烈震荡'}
   }
   if(!pick&&kind==='gun'&&smart&&ctx.shooter&&ctx.risk>0){
     const u=ctx.shooter,critical=u.hp<=b.stat(u).hp*.3
     const costly=u.maxEnergy>0&&u.energy>=u.maxEnergy*(ctx.risk>.3?.35:.7)
     if((critical||costly)&&!ctx.lethal){
       pick=find('stop')
       why=reason+'，'+(critical?'保留生命':'保留'+u.name+'的 '+Math.floor(u.energy)+' 点能量')
     }
   }
   if(!pick&&kind==='hand'&&smart){
     const hostage=x=>b.party.find(t=>t.uid===(x.captive||b.targets().find(f=>f.hand===x.id)?.captive))
     const captive=live.filter(hostage).sort((x,y)=>hostage(x).slot-hostage(y).slot)[0]
     if(captive){pick=captive;why='优先救援'+hostage(pick).name}
   }
   if(!pick){pick=find(recommended)||live[0];why=reason||'使用关卡建议'}
   if(policy!=='auto'&&!locked&&why!=='使用指定策略')why='指定选项不可用，'+why
   if(!find(locked)&&b.command&&live.length>1){
     const id=b.command(kind,({hand:'阿哈救援 · 选择一只手',dice:'收束命运的博弈',ahaAssist:'额外阿哈',gun:'轮盘 · 第 '+(1+(b.action?.choices?.filter(d=>d.type==='gun').length||0))+' 次追加'})[kind]||'环境交互',
       kind==='gun'?options.map(o=>o.id==='fire'?{...o,risk:ctx.risk,detail:reason}:o):options,pick.id,why,policy==='auto')
     if(id!==pick.id){pick=find(id);why=b.action?.choices?.at(-1)?.why||'本次选择'}
   }
   const title=({ahaAssist:'额外阿哈',hand:'选手',gun:'轮盘',dice:'收束命运的博弈'})[kind]||'环境互动'
   explain(title,pick.label||String(pick.id),why,options.map(o=>({id:o.id,label:o.label,enabled:o.enabled!==false})))
   return pick.id
 }
 function target(defaultTarget,select=t=>t){
   const list=b.targets()
   if(!list.some(e=>e.hand))return select(defaultTarget)
   const linked=e=>b.party.find(v=>v.uid===e.captive)
   const rescue=list.filter(linked).sort((a,c)=>linked(a).slot-linked(c).slot)[0]
   const chosen=list.find(e=>e.hand&&(e.hand===cfg.hand))
   const pick=select(chosen||rescue||defaultTarget)
   const changed=pick!==(chosen||rescue||defaultTarget)
   if((pick?.hand||changed)&&b.action&&!b.action.decisions?.some(d=>d.kind==='选敌'))
     explain('选敌',pick.name,changed?b.action.choices?.find(d=>d.type==='enemy')?.why||'本次选择':chosen?'指定优先攻击该手':linked(pick)?'救援'+linked(pick).name:'当前主目标',list.map(e=>({id:e.hand||e.uid,label:e.name,enabled:true})))
   return pick
 }
 const able=v=>v.hp>0&&!v.form&&!v.capturedBy
 const next=u=>u.gauge/b.stat(u).spd
 function support(u){
   const list=b.party.filter(v=>v!==u&&able(v))
   if((cfg.ally==='auto'||cfg.mode==='plan'&&!cfg.ally)&&smart&&u?.role.auto?.support&&list.length)return u.role.auto.support(b,u,list)
   const slot=Number(cfg.ally)-1
   return list.find(v=>v.slot===slot)||list[0]
 }
 function move(u,fallback){
   if(!smart||!u.role.auto?.move)return fallback
   const plan=u.role.auto.move(b,u,{fallback,available:b.available(),next})
   if(!plan?.move)return fallback
   const m=u.role[plan.move]
   if(!m||!['basic','skill','enhanced'].includes(plan.move))return fallback
   if(plan.move==='skill'&&(m.ready?!m.ready(b,u):b.world.sp<1))return fallback
   if(plan.move==='enhanced'&&!m.ready?.(b,u))return fallback
   if(plan.reason)explain('行动选择',m.name,plan.reason)
   return m
 }
 function ultimate(ready){
   if(!ready.length)return
   if(!smart)return {u:ready[0]}
   const plans=ready.map(u=>{
     const plan=u.role.auto?.ultimate?.(b,u,{ready,next,target:support(u)})||{}
     return {u,order:plan.order??0,reason:plan.reason,hold:!!plan.hold}
   })
   // A held support can wait for a real turn, but not forever if the target is paused.
   const best=plans.filter(p=>!p.hold).sort((a,c)=>c.order-a.order)[0]
   if(!best)return
   return best
 }
 return {smart,environment,target,move,ultimate,support,explain}
}
