// Editable choices are guarded by replay position, prior state and legal options.
function battleOrders(b,rows,probe,driver){
 const requested=b.cfg.orders||[]
 if(!Array.isArray(requested)||requested.length>5000||requested.some((v,i)=>!Number.isInteger(v?.pos)||v.pos<0||i&&v.pos<=requested[i-1].pos||typeof v.key!=='string'||typeof v.value!=='string'))
   throw Error('手动指令格式错误')
 const scope=[b.cfg.stageId,b.cfg.seed,b.party.map(u=>u.id)]
 const log=[],waiting=[],used=[]
 let stale=false
 const search=!probe&&b.cfg.auto?.mode==='plan'?battlePlanner(b):null
 function ask(type,title,options,defaultId,hint='',allowPlan=true){
   const live=options.filter(o=>o.enabled!==false)
   if(live.length<2)return defaultId
   const current=b.action,pos=log.length
   const key=JSON.stringify([scope,rows.length,b.wave,+b.time.toFixed(5),type,current?.uid,current?.label,live.map(o=>o.id)])
   let value=String(defaultId),why=hint,source='auto',report
   const ok=id=>live.some(o=>String(o.id)===id)
   if(!ok(value))throw Error('缺少合法的默认选择 · '+title)
   if(probe){
     if(pos<probe.pos){
       const v=probe.prefix[pos]
       if(v?.key!==key||!ok(v.value))throw Error('推演前缀发生了变化')
       value=v.value
     }else if(pos===probe.pos){
       if(key!==probe.key||!ok(probe.value))throw Error('无法重放候选操作')
       value=probe.value
       probe.start(b,rows.length)
     }else if(pos===probe.pos+1&&probe.pair&&rows.length===probe.first&&allowPlan&&['ally','enemy'].includes(type)){
       probe.targetMenu={key,value,ids:live.map(o=>String(o.id))}
       if(probe.target!=null&&ok(probe.target))value=probe.target
     }
   }else{
     const instruction=driver?.({pos,key,type,live,value,rows,b,current,log})
     const order=instruction==null?requested[used.length]:{pos,key,value:String(instruction)}
     if(instruction!=null&&!ok(order.value))throw Error('无法执行第 '+(rows.length+1)+' 步的 '+type)
     if(!stale&&order?.pos<=pos){
       if(order.pos===pos&&order.key===key&&ok(order.value)){
         value=order.value;source='manual';used.push(order)
         why='手动指定，仅作用于这次选择'
       }else stale=true
     }
     if(source==='auto'&&allowPlan&&search){
       report=search({pos,key,type,live,value,log,row:rows.length})
       if(report){value=report.value;source='plan';why=report.why}
     }
   }
   const choice={pos,key,type,title,source,value,defaultId:String(defaultId),why,options:options.map(o=>({id:String(o.id),label:o.label,enabled:o.enabled!==false,detail:o.detail})),report}
   log.push(choice)
   if(!probe){
     if(current)(current.choices??=[]).push(choice)
     else waiting.push(choice)
   }
   return live.find(o=>String(o.id)===value).id
 }
 function attach(row){if(waiting.length)row.choices=waiting.splice(0)}
 function result(){return {applied:used,ignored:driver?0:requested.length-used.length}}
 return {ask,attach,result,waiting}
}
function moveMenu(b,u,selected){
 const r=u.role
 if(r.actions)return r.actions(b,u).map(k=>[k,r[k]]).filter(([,m])=>m)
 if(r.choose||!selected||![r.basic,r.skill,r.enhanced].includes(selected))return []
 const enhanced=r.enhanced?.ready?.(b,u)
 if(enhanced&&!r.enhanced.alternate)return []
 const list=[]
 if(enhanced&&r.enhanced.alternate==='basic')list.push(['enhanced',r.enhanced])
 else if(r.basic&&(!r.basic.ready||r.basic.ready(b,u)))list.push(['basic',r.basic])
 if(enhanced&&r.enhanced.alternate==='skill')list.push(['enhanced',r.enhanced])
 else if(r.skill&&(r.skill.ready?r.skill.ready(b,u):b.world.sp>=1))list.push(['skill',r.skill])
 return list
}
