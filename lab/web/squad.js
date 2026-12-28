// One draft for all four slots. Browsing never mutates the saved team.
let squad
function teamModal(){
 const roles=roleOrder().map(r=>({...r,builds:getBuilds(r.id)}))
 squad={team:structuredClone(cfg.team),slot:0,id:cfg.team[0]?.id,view:'teams',roles,training:false,term:''}
 modal('快速编队','<section class="squad"><div id="sqTop"></div><div class="sqBar"><div id="sqTabs"></div>'+
   '<label class="libSearch">'+icon('Search',16)+'<input type="search" id="sqQuery" placeholder="搜队伍、角色或实例" aria-label="搜索队伍、角色或实例"></label></div>'+
   '<div id="sqBody"></div><div id="sqLoadout"></div></section>',()=>{
   if(!squad.team.length)throw Error('至少需要一名角色')
   if(squad.training&&squad.team.some(u=>u.id==='1310'))loadStage(cfg,stageBy('break'))
   commitLineup(squad.team)
 },'出战并试算',false)
 $('#sqQuery').oninput=e=>{squad.term=e.target.value.trim().toLowerCase();squadBrowse()}
 $('#sqQuery').onkeydown=e=>{if(e.key==='Enter')e.preventDefault()}
 const top=$('#sqTop')
 top.ondragstart=e=>{
   const slot=e.target.closest('[data-seat]')
   if(!slot)return
   squad.drag=+slot.dataset.seat;e.dataTransfer.setData('text/plain',slot.dataset.seat)
   e.dataTransfer.effectAllowed='move'
 }
 top.ondragover=e=>{if(squad.drag!=null&&e.target.closest('[data-seat]'))e.preventDefault()}
 top.ondragend=()=>{squad.drag=null}
 top.ondrop=e=>{
   e.preventDefault()
   const to=e.target.closest('[data-seat]')
   if(to&&squad.drag!=null)squadSwap(squad.drag,+to.dataset.seat)
   squad.drag=null
 }
 squadDraw()
}
function sqName(id){return id==='1224'?'三月七·巡猎':catalog[id].name.replace(' LV.999','')}
function squadDraw(){
 const {team,slot,view}=squad
 const head=$('#dialog .modalhead')
 if(!head.querySelector('.sqGold'))head.querySelector('.end').insertAdjacentHTML('beforebegin','<span class="sqGold" title="仅统计所选队员和光锥，场外仓库技按试算结果另计"></span>')
 head.querySelector('.sqGold').textContent=squadGold(team)
 const selected=view==='roles'
 $('#sqTop').innerHTML=Array.from({length:4},(_,i)=>{
   const u=team[i],active=selected&&slot===i?' isCurrent':''
   if(!u)return btn('squadSeat:'+i,'添加成员',icon('Plus',22)+'<small>添加成员</small>','sqVacant'+active)
   const label='第 '+(i+1)+' 位 '+catalog[u.id].name+' · '+u.instance
   return '<div data-seat="'+i+'" class="sqMember'+active+'" style="--c:'+color(u.id)+'" draggable="true">'+
     btn('squadSeat:'+i,label,portrait(u.id)+'<span class="sqOrdinal">0'+(i+1)+'</span><strong>'+esc(sqName(u.id))+'</strong><small>'+u.rank+' 魂 · '+icon('Gauge',12)+n(u.stats.spd,1)+'</small>','sqHero')+
     '<div class="sqBase">'+btn('squadSeat:'+i,'更换实例 · '+u.instance,esc(u.instance),'sqInstance')+
     (i?btn('squadLeft:'+i,'向左换位',icon('ChevronLeft',15)):'')+(i<team.length-1?btn('squadRight:'+i,'向右换位',icon('ChevronRight',15)):'')+
     btn('squadRemove:'+i,'移出'+sqName(u.id),icon('X',14))+'</div></div>'
 }).join('')
 $('#sqTabs').innerHTML=[['teams','预设队伍','UsersRound'],['roles','实例仓库','FolderOpen']].map(([key,name,symbol])=>
   btn('squadTab:'+key,name,icon(symbol,16)+name,'sqTab'+(view===key?' on':''))).join('')
 $('#sqLoadout').innerHTML='<div class="sqBatch"><small>全队配装</small>'+[['base','默认'],['e2','2 + 1'],['full','满魂']].map(([key,text])=>btn('squadBatch:'+key,'全队'+text,text,'sqChip')).join('')+'</div>'+
   (team.some(u=>u.id==='1310')?checkbox('breakTraining','换用击破训练靶',squad.training):'')+
   btn('squadUndo','恢复打开时的编队',icon('RotateCcw',14)+'重置','link')
 const check=$('#sqLoadout input')
 if(check)check.onchange=()=>{squad.training=check.checked}
 $('#dialog .modalfoot .primary').disabled=!team.length
 $('#errors').textContent=''
 squadBrowse()
}
function squadBrowse(){
 const {team,roles,term,view}=squad
 const body=$('#sqBody')
 const scroll=body.querySelector('.sqRoster')?.scrollTop||0
 const match=(...list)=>list.join(' ').toLowerCase().includes(term)
 const empty='<p class="sqEmpty">没有匹配的结果</p>'
 const matches=roles.filter(r=>(squad.slot<team.length||!team.some(t=>t.id===r.id))&&match(r.name,r.element,r.path,...r.builds.flatMap(v=>[v.instance,coneName(v)])))
 if(view==='teams'){
   const items=lineups.map(([name,ids],index)=>{
     if(!ids.every(id=>catalog[id])||!match(name,...ids.map(sqName)))return ''
     const active=ids.join()===team.map(u=>u.id).join()
     return btn('squadTeam:'+index,name+' · '+ids.map(sqName).join('、'),
       '<span class="sqFaces">'+ids.map(face).join('')+'</span><b>'+esc(name)+'</b>'+(active?icon('Check',16):icon('ChevronRight',15)),
       'sqPreset'+(active?' on':''))
   }).join('')
   body.innerHTML='<div class="sqChoices">'+(items||empty)+'</div>'
   if(term&&matches.length)body.insertAdjacentHTML('beforeend',btn('squadFind','查看匹配实例','查看 '+matches.length+' 位匹配角色'+icon('ArrowRight',14),'link sqFind'))
   return
 }
 if(!matches.some(r=>r.id===squad.id))squad.id=matches[0]?.id
 const order=r=>team.findIndex(v=>v.id===r.id)<0?4:team.findIndex(v=>v.id===r.id)
 const list=matches.sort((a,b)=>order(a)-order(b)).map(r=>{
   const pos=team.findIndex(v=>v.id===r.id)
   return btn('squadRole:'+r.id,r.name,face(r.id)+'<span>'+esc(sqName(r.id))+'</span>'+(pos>=0?'<i>0'+(pos+1)+'</i>':''),'sqRole'+(squad.id===r.id?' on':''))
 }).join('')
 body.innerHTML='<div class="sqRoster">'+(list||empty)+'</div><div class="sqBuilds"></div>'
 const grid=$('.sqRoster'),chosen=grid.querySelector('.on')
 grid.scrollTop=scroll
 if(chosen&&(chosen.offsetTop<scroll||chosen.offsetTop+chosen.offsetHeight>scroll+grid.clientHeight))grid.scrollTop=chosen.offsetTop
 squadInstances()
}
function squadInstances(){
 const {team,slot,id,roles}=squad
 const r=roles.find(r=>r.id===id)
 const pos=team.findIndex(u=>u.id===id)
 if(!r)return
 $('.sqBuilds').scrollTop=0
 const swap=pos>=0&&pos!==slot
 let list=r.builds.map((u,i)=>({u,i}))
 const current=team[slot]
 if(pos===slot&&current&&!r.builds.some(u=>sameBuild(u,current)&&!snapshotOutdated(current)&&JSON.stringify(axisBuild(u))===JSON.stringify(axisBuild(current))))
   list.unshift({u:current,i:-1})
 $('.sqBuilds').innerHTML='<div class="sqHeading"><strong>'+esc(r.name)+'</strong><small>'+(swap?'与第 '+(pos+1)+' 位交换':'放入第 '+(slot+1)+' 位')+'</small></div>'+
   list.map(({u,i})=>{
     const same=pos===slot&&(i===-1||list[0].i!==-1&&sameBuild(u,current))
     return btn('squadEquip:'+i,(swap?'换位并使用':'使用')+u.instance,'<b>'+esc(u.instance)+'</b><em>'+u.rank+' 魂</em>'+
       '<small>'+esc(coneName(u))+(u.gear.cone?' · 叠 '+u.gear.super:'')+'</small>'+
       '<small>速度 '+n(u.stats.spd,1)+'　暴击 '+n(u.stats.cr,1)+'%　暴伤 '+n(u.stats.cd,1)+'%</small>'+
       (same?icon('Check',17):icon('ArrowRight',16)),'sqBuild'+(same?' on':''))
   }).join('')
}
function squadSwap(a,b){
 const team=squad.team
 if(a===b||!team[a]||!team[b])return
 ;[team[a],team[b]]=[team[b],team[a]]
 squad.slot=b;squad.id=team[b].id;squadDraw()
}
function squadAction(op,arg){
 const s=squad,i=+arg
 if(op==='squadLeft'||op==='squadRight')return squadSwap(i,i+(op==='squadLeft'?-1:1))
 if(op==='squadRole'){
   s.id=arg
   for(const b of $$('.sqRole'))b.classList.toggle('on',b.dataset.do===op+':'+arg)
   squadInstances();return
 }
 if(op==='squadTeam'){
   s.team=lineups[i][1].map(id=>teamSpec(id))
   s.training=s.team.some(u=>u.id==='1310')&&cfg.stageId==='training-3'
   s.slot=0
 }else if(op==='squadBatch'){
   s.team=s.team.map(u=>{
     const r=catalog[u.id]
     if(!r.gear)return u
     return battleCopy(arg==='full'?fullBuild(r):arg==='e2'?e2build(r):defaultBuild(r),u)
   })
 }else if(op==='squadSeat'){
   s.slot=Math.min(i,s.team.length);s.view='roles'
 }else if(op==='squadTab')s.view=arg
 else if(op==='squadFind'){s.view='roles';squadDraw();return}
 else if(op==='squadUndo'){s.team=structuredClone(cfg.team);s.slot=0;s.training=false}
 else if(op==='squadRemove'){
   s.team.splice(i,1);s.slot=Math.min(i,s.team.length);s.view='roles'
   if(!s.team.some(v=>v.id==='1310'))s.training=false
 }else if(op==='squadEquip'){
   if(i<0)return
   const old=s.team.findIndex(t=>t.id===s.id),u=s.roles.find(t=>t.id===s.id).builds[i]
   const prev=s.team[old]
   if(old>=0&&old!==s.slot){
     if(s.slot===s.team.length)return
     s.team[old]=s.team[s.slot]
   }
   s.team[s.slot]=battleCopy(u,prev)
   if(s.team.length<4)s.slot=s.team.length
   if(!s.team.some(v=>v.id==='1310'))s.training=false
 }
 if(op!=='squadBatch'){
   s.term='';$('#sqQuery').value=''
   s.id=s.team[s.slot]?.id||s.roles.find(r=>!s.team.some(t=>t.id===r.id))?.id
 }
 squadDraw()
}
