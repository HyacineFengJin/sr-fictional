// Editing uses an isolated preview. Cancel never mutates the live configuration.
let editSession=null
const priorOrders=[]
const manualRow=r=>r?.choices?.some(c=>c.source==='manual')
function editTrigger(r){
 return r.choices?.length?btn('orderEdit','调整这一步',icon('Pencil',13)+(manualRow(r)?'已改':'改这步'),'editTurn'+(manualRow(r)?' edited':'')):''
}
function planText(c,id){
 const report=c.report,trial=report?.candidates.find(t=>t.id===id)
 if(!trial)return ''
 if(report.clear&&trial.wins)return n(trial.av,2)+' AV 清场'+(trial.wins<1?' · 部分样本':'')
 return (report.clear?'有效伤害 ':'伤害 ')+n(trial.score)+(report.clear&&trial.down>0?' · 平均减员 '+n(trial.down,1):'')+(report.clear&&trial.wipe>0?' · 有团灭风险':'')
}
function orderNotes(r){
 return (r.choices||[]).filter(c=>c.source!=='auto').map(c=>{
   const name=c.options.find(o=>o.id===c.value)?.label
   return '<details class="gainList tacticReason"><summary>'+icon('ChevronRight',14)+
    '<i class="'+(c.source==='manual'?'gold':'lav')+'">'+(c.source==='manual'?'手动':'推演')+'</i> '+esc(c.title)+' · '+esc(name)+'</summary><div class="effectBody"><p>'+esc(c.why)+'</p>'+
    (c.report?c.options.filter(o=>o.enabled).map(o=>'<div class="diff"><span>'+esc(o.label)+'</span><b>'+esc(planText(c,o.id))+'</b></div>').join(''):'')+'</div></details>'
 }).join('')
}
function applyOrders(orders,result,index){
 const scroll=$('.rows')?.scrollTop||0,wasOpen=$('.detail.open')
 if(orders.length)cfg.orders=orders
 else delete cfg.orders
 runCfg=structuredClone(cfg);sim=result;sel=Math.min(index,sim.rows.length-1);tab=0
 if(!sim.rows[sel]||!matches(sim.rows[sel]))actor=filter='全部'
 render()
 if($('.rows'))$('.rows').scrollTop=scroll
 if(sel>=0)select(sel,!(innerWidth<860&&wasOpen))
 toast('已重新结算'+(orders.length?' · '+orders.length+' 处手动操作':' · 全自动'))
}
function orderScore(old,r){
 const metric=(name,x,y,d=0,reverse=false)=>{
   const diff=y-x
   return '<div><small>'+name+'</small><strong>'+n(y,d)+'</strong><span class="'+(diff?((diff>0)!==reverse?'up':'down'):'')+'">'+
     (diff?(diff>0?'+':'')+n(diff,d):'未变化')+'</span></div>'
 }
 const av=old.cleared&&r.cleared
 return '<div class="editScore">'+metric('总伤害',old.total,r.total)+
  (av?metric('清场 AV',old.av,r.av,2,true):'<div><small>战斗结果</small><strong>'+(r.cleared?'已清场':'未清场')+'</strong><span>'+n(r.av,2)+' AV</span></div>')+
  metric('本步后战技点',old.rows[editSession.index]?.after.shared.sp??0,r.rows[editSession.index]?.after.shared.sp??r.final?.shared.sp??0)+'</div>'
}
function orderMenu(){
 const s=editSession,r=s.result.rows[s.index],changed=JSON.stringify(s.orders)!==JSON.stringify(s.original)
 const lost=s.original.filter(x=>x.pos>(s.lastPos??Infinity)&&!s.orders.some(y=>y.key===x.key)).length
 const next=s.result.rows.slice(s.index,s.index+4)
 const items=(r?.choices||[]).map(c=>{
   const options=c.options.map((o,i)=>{
     const selected=c.value===o.id
     return '<button type="button" class="orderOpt" data-do="orderPick:'+c.pos+':'+i+'" aria-pressed="'+selected+'" '+(!o.enabled?'disabled':'')+'>'+
     '<span>'+esc(o.label)+'</span>'+(selected?icon('Check',15):'')+(o.detail?'<small>'+esc(o.detail)+'</small>':'')+(c.report?'<em>'+esc(planText(c,o.id))+'</em>':'')+'</button>'
   }).join('')
   return '<div class="orderBlock"><div><b>'+esc(c.title)+'</b>'+
    (c.source==='manual'?btn('orderDrop:'+c.pos,'恢复自动选择',icon('RotateCcw',12)+'恢复自动','link end'):'<small class="end">'+(c.source==='plan'?'推演推荐':'自动选择')+'</small>')+'</div>'+
    '<div class="orderGrid">'+options+'</div>'+(c.why?'<p>'+esc(c.why)+'</p>':'')+'</div>'
 }).join('')
 const el=$('#dialog .mbody'),offset=el.scrollTop
 el.innerHTML='<div class="editHeader">'+(r?actionFace(r):'')+'<div><b>'+esc(r?.label||'已结束')+'</b><small>'+esc(r?.actor)+'　'+n(r?.av,2)+' AV</small></div><span class="end">'+(changed?'预览':'当前方案')+'</span></div>'+
   orderScore(sim,s.result)+items+'<div class="orderStrip">'+next.map((t,i)=>'<span title="'+esc(t.label)+'">'+(i?icon('ChevronRight',13):'')+esc(t.label)+'</span>').join('')+'</div>'+
   '<p class="orderHint">'+(lost?'后续 '+lost+' 处手动指令将重置。':'')+'之前的行动保持不变，后续由自动战斗接管。相同种子下，操作改变也可能改变后续随机结果。</p>'+
   '<div class="orderLinks">'+(changed?btn('orderReset','还原本次预览','还原预览','link'):'')+(s.orders.length?btn('orderClear','清除整场手动操作','整场恢复自动','link end'):'')+'</div>'
 el.scrollTop=offset
 $('#dialog .modalfoot .primary').disabled=!changed
 $('#dialog #errors').textContent=''
}
function editOrder(){
 if(dirty)return toast('配置已变动，请先运行模拟')
 if(worker||!sim.rows[sel]?.choices?.length)return
 const original=sim.orders?.applied||[]
 const session=editSession={index:sel,original,orders:original,result:sim}
 modal('调整行动 · 第 '+(sel+1)+' 步','',()=>{
   if(session.loading)throw Error('正在重算后续行动')
   priorOrders.push({orders:original,index:sel})
   if(priorOrders.length>20)priorOrders.shift()
   applyOrders(session.orders,session.result,sel)
 },'应用调整',false)
 orderMenu()
 dlog.addEventListener('close',()=>{if(editSession===session)editSession=null},{once:true})
}
function orderAction(op,i,arg){
 if(op==='orderEdit')return editOrder()
 if(op==='orderUndo'){
   if(dirty||worker||!priorOrders.length)return
   const prev=priorOrders.at(-1)
   exec('simulate',{cfg:{...runCfg,orders:prev.orders}},sources,({result})=>{
     priorOrders.pop();applyOrders(result.orders.applied,result,prev.index)
   })
   return
 }
 const s=editSession
 if(!s||s.loading)return
 if(op==='orderReset'){
   Object.assign(s,{orders:s.original,result:sim,lastPos:undefined});return orderMenu()
 }
 const c=s.result.rows[s.index]?.choices?.find(t=>t.pos===i)
 const orders=op==='orderClear'?[]:s.orders.filter(v=>v.pos<i)
 if(op==='orderPick'){
   const opt=c.options[Number(arg)]
   if(!opt.enabled||opt.id===c.value)return
   orders.push({pos:i,key:c.key,value:opt.id})
 }
 s.loading=true
 $('#dialog .modalfoot .primary').disabled=true
 $('#dialog #errors').textContent='正在重算…'
 $('#dialog .mbody').inert=true
 const done=()=>{s.loading=false;if(editSession===s)$('#dialog .mbody').inert=false}
 exec('simulate',{cfg:{...runCfg,orders}},sources,({result})=>{
   done()
   if(editSession!==s)return
   if(result.orders.ignored){orderMenu();$('#dialog #errors').textContent='该操作已失效';return}
   Object.assign(s,{orders,result,lastPos:op==='orderClear'?-1:Math.min(s.lastPos??Infinity,i)})
   orderMenu()
 },message=>{done();if(editSession===s){orderMenu();$('#dialog #errors').textContent=message}})
}
