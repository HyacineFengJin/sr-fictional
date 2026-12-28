'use strict'
const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)]
const esc=v=>String(v??'').replace(/[&<>"']/g,t=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[t]))
const n=(x,d=0)=>Number(x??0).toLocaleString('en-US',{maximumFractionDigits:d}), fmt=x=>Number(x.toFixed(3)).toString()
const icon=(name,size=17)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(DATA.icons[name]||DATA.icons.Star)+'</svg>'
const btn=(op,label,inner,cls='icon')=>'<button type="button" class="'+cls+'" data-do="'+esc(op)+'" aria-label="'+esc(label)+'" title="'+esc(label)+'">'+inner+'</button>'
const srProjects=[
 {name:'大黑塔 · 奇缘',files:['奇缘.srz','大黑塔.srz','战斗.srz'],},
 {name:'大黑塔 · 原版',files:['大黑塔.srz','战斗.srz']},
 {name:'黑塔 · 半血追击',files:['黑塔.srz','战斗.srz'],},
 {name:'银枝 · 两档终结技',files:['Argenti.sre','Combat.sre'],},
 {name:'回响 · 自定义命途',files:['回响.srz','观测员.srz','战斗.srz'],},
 {name:'新角色 · 入门模板',files:['入门.srz','战斗.srz']}
]
const srDrafts={...DATA.srLib,...DATA.srExamples,...DATA.srNative}
if(srDrafts['大黑塔·校订.srz'])srProjects.push({name:'双人联动 · 共校',roleId:'herta-editor',files:['大黑塔·校订.srz','黑塔·批注.srz','共校.srz']})
if(srDrafts['弧光.srz'])srProjects.push({name:'弧光 · 从白值配装',roleId:'arc-light',files:['弧光.srz','战斗.srz']})
if(srDrafts['观星者.srz'])srProjects.push({name:'观星者 · 自定义伤害',roleId:'eclipse-demo',files:['观星者.srz','星蚀.srz']})
if(srDrafts['Stargazer.sre'])srProjects.push({name:'Stargazer · Custom damage',roleId:'eclipse-demo',files:['Stargazer.sre','Eclipse.sre']})
if(srDrafts['刻度.srz'])srProjects.push({name:'刻度 · 小数资源与溢出',roleId:'meter-demo',files:['刻度.srz']})
if(srDrafts['Pulse.sre']&&srDrafts['PulseAuthor.sre'])srProjects.push({name:'脉冲 · 新命途与行动条',roleId:'demo-pulse',files:['PulseAuthor.sre','Pulse.sre']})
if(srDrafts['Prism.sre']&&srDrafts['Lens.sre'])srProjects.push({name:'折光 · 溢出削韧与伤害转换',roleId:'demo-lens',files:['Lens.sre','Prism.sre']})
if(srDrafts['Afterimage.sre'])srProjects.push({name:'丹恒 · 派生与追击',roleId:'example-afterimage',files:['Afterimage.sre','Battle.sre']})
if(srDrafts['Echo.sre'])srProjects.push({name:'回响观测员 · 单人叠层',roleId:'echo',files:['Echo.sre']})
const showcaseCount=srProjects.length
for(const [i,id] of ['1401','1401','1013','1302','echo','draft'].entries())srProjects[i].roleId=id
// The catalog opens the actual definition even when a shorter, teaching
// version of the same role also appears in the list of example projects.
const srLibraryFiles=new Map(Object.entries(DATA.srLib).map(([file,source])=>[srParse(file,source).name,file]))
for(const r of DATA.roster){
 const file=DATA.nativeRoles?.[r.id]
 if(!file||!Object.hasOwn(srDrafts,file))continue
 const uses=srReadback.parse(file,srDrafts[file]).uses.map(x=>srLibraryFiles.get(x.name)).filter(Boolean)
 srProjects.push({name:r.name+' · '+r.path,roleId:r.id,files:[...new Set([file,...uses])],native:true})
}
for(const [id,src] of Object.entries(DATA.layers||{})){
 if(srProjects.some(g=>g.native&&g.roleId===id))continue
 const r=DATA.roster.find(x=>x.id===id),file=r.name+'.srz'
 const key=Object.hasOwn(srDrafts,file)?r.name+' · '+r.path+'.srz':file
 srDrafts[key]=src
 srProjects.push({name:r.name+' · '+r.path,roleId:id,files:[key,'战斗.srz'],native:true,layer:true})
}
const srProject=()=>srProjects[srIndex]
const srDraft=()=>srProject().draft??srDrafts
const srName=()=>srProject().files[srTab]
function modal(title,content,confirm,label='确认还原'){
  dlog.innerHTML='<div class="modalhead">'+esc(title)+btn('close','关闭',icon('X'),'icon end')+'</div><div class="mbody">'+content+'</div>'+(confirm?'<div class="modalfoot">'+btn('close','取消','取消','secondary')+btn('confirm',label,esc(label),'primary')+'</div>':'')
  if(confirm)dlog.querySelector('[data-do=confirm]').onclick=()=>{dlog.close();confirm()}
  dlog.showModal()
}
function info(msg){$('#srStatus').textContent=msg}
const projectFiles=()=>Object.fromEntries(srProject().files.map(k=>[k,srDraft()[k]]))
function options(){
 const entry=(x,i)=>'<option value="'+i+'" '+(srIndex===i?'selected':'')+'>'+esc(x.name)+'</option>'
 const saved=srProjects.map((g,i)=>g.record&&!srPublished(g.record)?entry(g,i):'').join('')
 const group=(name,match)=>{
   const items=srProjects.map((g,i)=>match(g,i)?entry(g,i):'').join('')
   return items?'<optgroup label="'+name+'">'+items+'</optgroup>':''
 }
 return (saved?'<optgroup label="我的角色">'+saved+'</optgroup>':'')+
   group('我的规则与装备',g=>srPublished(g.record))+group('创作草稿',g=>!g.record&&!g.initial)+group('内置角色',g=>g.native)+
   group('示例项目',g=>!g.native&&g.initial)
}

const dlog=$('#dialog'),incoming=srVault.take('ide')
const traceOrigin=incoming?.source&&incoming.step?incoming:null
let traceNotice=''
const localKey='star-lab:studio:0.4',originals=Object.freeze({...srDrafts}),defaultGroupCount=srProjects.length
let srIndex=1,srTab=0,pending,worker,revision=0,latest=null,srIssue=null,saved=true,srEditor=null
const offsets=new Map(),recordDraft=r=>'star-lab:draft:'+r.key
const draftSeen=new Map()
let syncingLibrary=false
const studioAccept=()=>'.srz,.sre,.json'+(typeof LittleicaPNG!=='undefined'?',.png':'')
for(const g of srProjects){
 g.uid='f:'+g.files[0]
 g.initial=Object.fromEntries(g.files.map(f=>[f,originals[f]]))
 g.draft={...g.initial}
}
function validProject(files){
 if(!files||typeof files!=='object'||Array.isArray(files))throw Error('未找到项目文件')
 const keys=Object.keys(files)
 if(keys.length<1||keys.length>78||keys.some(k=>!/^([^/\\\x00-\x1f:]{1,128})\.sr[ez]$/iu.test(k)||typeof files[k]!=='string'||files[k].length>200000))throw Error('项目需要 1 至 78 份 SRZ / SRE，单份文件上限 20 万字符')
 if(new Set(keys.map(f=>f.toLowerCase())).size!==keys.length)throw Error('项目内文件名不能重名')
 return keys
}
function addProject(files,uid){
 const names=validProject(files),at=srProjects.findIndex(g=>g.record),index=at<0?srProjects.length:at
 srProjects.splice(index,0,{uid:uid||'d:'+srVault.rev(),name:'草稿 · '+names[0].replace(/\.sr[ez]$/i,''),files:names,draft:{...files}})
 return index
}
function modified(g=srProject()){
 const base=g.record?.files||g.initial
 return !base||Object.keys(base).length!==g.files.length||g.files.some(f=>g.draft[f]!==base[f])
}
function refreshLibrary(){
 const active=srProject(),was=active?.record?.key
 const records=srVault.read(),old=srProjects.filter(g=>g.record)
 if(old.length)srProjects.splice(srProjects.length-old.length)
 let recovered=-1
 const keep=files=>{
   const i=srProjects.findIndex(g=>!g.record&&!g.initial&&JSON.stringify(g.draft)===JSON.stringify(files))
   return i===-1?addProject(files):i
 }
 const updated=[]
 for(const r of records){
   const current=old.find(g=>g.record.key===r.key)
   const draft=JSON.parse(localStorage.getItem(recordDraft(r))||'null')
   const collision=current&&modified(current)&&current.record.version!==r.version
   const other=collision?current.draft:draft&&draft.version!==r.version?draft.files:null
   if(other&&JSON.stringify(other)!==JSON.stringify(r.files)){
     const copy=keep(other)
     if(collision&&r.key===was)recovered=copy
   }
   const files=current&&current.record.version===r.version&&modified(current)?current.draft:
     draft?.version===r.version?draft.files:r.files
   updated.push({name:r.title,files:validProject(files),draft:{...files},record:r})
 }
 if(was&&!records.some(r=>r.key===was)&&modified(active))recovered=keep(active.draft)
 srProjects.push(...updated)
 if(was){
   const i=srProjects.findIndex(p=>p.record?.key===was)
   srIndex=recovered>=0?recovered:i>=0?i:1
 }
 if(!srProject()?.files[srTab])srTab=0
 return recovered
}
function restore(){
 try{
   const data=localStorage.getItem(localKey)
   const v=JSON.parse(data||localStorage.getItem('star-lab:studio:0.2')||'{}')
   for(const g of srProjects){
     const f=v.templates?.[g.uid]
     if(f){g.files=validProject(f);g.draft={...f}}
     else if(!data)for(const k of g.files)if(typeof v.drafts?.[k]==='string')g.draft[k]=v.drafts[k]
   }
   // A 0.4 prototype sheet used the localized name as its storage key.
   // Preserve an edited sheet as its own draft; don't paste it over a new
   // executable definition and don't discard it on a passive page reload.
   if(data)for(const [id,files] of Object.entries(v.templates||{})){
     if(!id.startsWith('f:')||srProjects.some(g=>g.uid===id))continue
     try{
       const g=srProjects[addProject(files,id)]
       g.recoveredTemplate=true
     }catch{ /* An unreadable draft must not hide the rest of the vault. */ }
   }
   for(const f of v.imports||[])addProject(data?f.files:f,data?f.uid:undefined)
   if(data)for(const g of srProjects)draftSeen.set(g.uid,modified(g)?JSON.stringify(g.draft):null)
   refreshLibrary()
   for(const g of srProjects)if(g.record)draftSeen.set(projectKey(g),modified(g)?JSON.stringify(g.draft):null)
   const target=incoming?.edit
   const i=srProjects.findIndex(g=>traceOrigin?(traceOrigin.source.key?g.record?.key===traceOrigin.source.key:g.initial&&g.roleId===target&&g.files[0]===traceOrigin.source.file):target?g.record?.ids.includes(target):data?projectKey(g)===v.key:v.key&&g.record?.key===v.key)
   if(i>=0)srIndex=i
   else if(target&&nativeRole(target))srIndex=templateIndex(target)
   else if(!target&&srProjects[v.project]&&!srProjects[v.project].record)srIndex=v.project
   if(!target&&srProject().files[v.tab])srTab=v.tab
   if(target){srTab=roleTab(srProject(),target);rememberProject()}
   if(traceOrigin){
     const spot=traceOrigin.source,g=srProject()
     if(i<0||!g.files.includes(spot.file)||spot.version&&(g.record?.version!==spot.version))traceNotice='源文件已更新或找不到，已保留当前版本。'
     else{
       srTab=g.files.indexOf(spot.file)
       if(fileChanged(spot.file))traceNotice='当前文件有未同步的修改，原位置可能已移动。'
     }
   }
 }catch{saved=false}
}
// The same browser can have multiple projects open in different tabs.
// Only persist changes made here. Never replace the other tab's draft list.
function persistDrafts(g){
 const data=JSON.parse(localStorage.getItem(localKey)||'{}')
 const templates=new Map(Object.entries(data.templates||{}))
 const imports=new Map((data.imports||[]).map(p=>[p.uid,p.files]))
 const next=new Map(),changed=[]
 for(const p of srProjects){
   const id=projectKey(p),own=modified(p)?JSON.stringify(p.draft):null
   next.set(id,own)
   if((draftSeen.get(id)??null)===own)continue
   if(p.record&&p!==g)continue
   const map=p.initial||p.recoveredTemplate?templates:imports
   const external=p.record?JSON.parse(localStorage.getItem(recordDraft(p.record))||'null')?.files:map.get(id)
   if(external){
     const other=JSON.stringify(external)
     if(other!==own&&other!==draftSeen.get(id)){
       srHistory.store(id,'另一个窗口的草稿',external)
       toast('另一个窗口也修改了这份草稿，已将它保留到项目历史。')
     }
   }
   if(p.record){
     if(own)localStorage.setItem(recordDraft(p.record),JSON.stringify({files:p.draft,version:p.record.version}))
     else localStorage.removeItem(recordDraft(p.record))
   }else if(own)map.set(id,p.draft)
   else map.delete(id)
   changed.push(id)
 }
 for(const [id,old] of draftSeen){
   const map=id.startsWith('f:')?templates:imports
   if(!next.has(id)&&map.has(id)&&JSON.stringify(map.get(id))===old){
     map.delete(id);changed.push(id)
   }
 }
 // A remote save can arrive just before that window turns its draft into a
 // record. A passive redraw must not write the previous draft list back.
 if(changed.length||!syncingLibrary&&(data.key!==projectKey(g)||data.tab!==srTab)){
   localStorage.setItem(localKey,JSON.stringify({tab:srTab,key:projectKey(g),
     templates:Object.fromEntries(templates),imports:[...imports].map(([uid,files])=>({uid,files}))}))
 }
 draftSeen.clear()
 for(const [key,value] of next)draftSeen.set(key,value)
}
function storeDraft(){
 const g=srProject()
 try{
   persistDrafts(g)
   saved=true
 }catch{saved=false}
 const hint=$('#saveHint')
 if(hint){
   hint.textContent=!saved?'草稿未保存 · 检查空间':!modified(g)?(g.record?(srPublished(g.record)?'已同步至规则与装备':'已同步至角色仓库'):g.native?'内置角色':'内置范例'):'草稿已存本机'
   hint.classList.toggle('warning',!saved)
 }
}
function offsetKey(){return projectKey(srProject())+'|'+srName()}
function keepPosition(){
 const ed=$('#src')
 if(ed)offsets.set(offsetKey(),ed.selectionStart)
}
function unmountEditor(){
 srLayout.leave()
 srEditor?.destroy();srEditor=null
 worker?.terminate();worker=null;clearTimeout(pending);revision++
 srAssistant.leave()
}
// A receiver is an editor location, never an import or an extra subscription.
// Only active project files and native definitions are eligible. A local copy
// of a receiver wins over the stock template with the same role id.
const srReceiverTrail=[]
function srReceiverSites(sender){
 const out=new Map(),local=new Set(),g=srProject()
 function include(group,file){
   const source=(group.draft??srDrafts)[file]
   if(typeof source!=='string'||!source.includes('@receives'))return
   let role
   try{role=srReadback.parse(file,source)}catch{return}
   if(role.kind!=='role')return
   const label=role.members.find(d=>d.k==='prop'&&d.name==='name')?.value||nativeRole(role.key)?.name||role.name
   const lines=source.split(/\r?\n/)
   for(let i=0;i<lines.length;i++){
     const m=/^\s*\/\/\s*@receives\s+(\S+)\s+(\S+)\s*$/.exec(lines[i])
     if(m?.[1]!==sender)continue
     let j=i+1
     while(j<lines.length&&/^\s*(?:\/\/|$)/.test(lines[j]))j++
     if(j>=lines.length)continue
     const code=m[2],key=role.key+'|'+code
     if(group!==g&&local.has(key))continue
     if(group===g)local.add(key)
     if(!out.has(code))out.set(code,[])
     out.get(code).push({file,project:projectKey(group),line:j+1,col:lines[j].search(/\S/)+1,label})
   }
 }
 for(const f of g.files)include(g,f)
 for(const group of srProjects)if(group.native&&group!==g)include(group,group.files[0])
 return out
}
function srGoSite(dest,origin){
 const index=srProjects.findIndex(g=>projectKey(g)===dest.project)
 const tab=srProjects[index]?.files.indexOf(dest.file)??-1
 if(tab<0){toast('目标文件已关闭');return}
 keepPosition();storeDraft()
 if(origin){
   srReceiverTrail.push({...origin,project:projectKey(srProject()),file:srName(),destination:dest.project})
   if(srReceiverTrail.length>16)srReceiverTrail.shift()
 }
 srIndex=index;srTab=tab;goEditor();jump(dest.line,dest.col,dest.file,dest.code)
}
function srReceiverBack(g){
 const from=srReceiverTrail.at(-1)
 if(!from||from.destination!==projectKey(g))return ''
 return btn('sender','返回 '+from.file+' · '+from.code,icon('ArrowLeft',14)+'返回 '+esc(from.code),'link receiverBack')
}
function srCursorLine(){
 const ed=$('#src')
 return ed?ed.value.slice(0,ed.selectionStart).split('\n').length:1
}
function jump(line,col=1,file=srName(),code){
 const tab=srProject().files.indexOf(file)
 if(tab<0)return
 if(tab!==srTab){keepPosition();srTab=tab;draw()}
 srEditor?.jump(line,col);followDescription(line,true,code);markOutline(line,code,true);$('#main')?.classList.remove('showSide')
 if(window.innerWidth<981)$('#skillText')?.classList.remove('shown')
}

const groupNames={rank:'星魂',trace:'行迹',talent:'天赋',tech:'秘技',basic:'普攻',enhanced:'强化',ultimate:'终结',skill:'战技'}
const symbolLabels={clock:'时钟',resource:'资源',status:'状态',signal:'信号',fn:'函数',on:'事件',setup:'入场',passive:'被动',base:'基础',stats:'面板'}
const srBattleTitles={
 state:'初始状态',fields:'状态上限与名称',auto:'自动战斗',traceNodes:'额外能力',init:'战前初始化'
}
function srBattleLabel(d){
 if(d.k==='move')return [d.category||groupNames[d.slot]||(d.slot==='show'?'欢愉技':'招式'),d.name]
 if(d.k==='let'&&d.dest?.name)return ['变量',d.dest.name]
 if(d.k==='system')return ['系统',d.name||'战斗事件']
 if(d.k==='routine'&&d.kind==='fn')return ['函数',d.name]
 if(d.k==='routine')return Object.hasOwn(srBattleHooks,d.name)?['回调',srBattleHooks[d.name]+' · '+d.name]:['方法',d.name]
 if(d.k==='data'){
   const title=Object.hasOwn(srBattleTitles,d.name)?srBattleTitles[d.name]+' · '+d.name:d.name
   return [d.name==='state'?'状态':'数据',title]
 }
}
let symbolLines=[],activeSymbol
function outline(){
 const container=$('#outline')
 if(!container)return
 try{
   const ast=srReadback.parse(srName(),srDraft()[srName()])
   const origin=ast.builtinId||srReadback.original(ast.parent)?.key||ast.key
   const guide=srReadback.battleGuide(origin,ast.members,projectFiles())
   const minors=ast.members.filter(d=>d.k==='minor')
   const book=DATA.book[origin]||[]
   const rows=(ast.gear||[]).map(d=>[d.k==='lightcone'?'光锥':'套装',d.name,d.at.line,{caption:d.id}])
   const inline=new Set()
   const columns=new Set(ast.members.filter(d=>d.k==='column'&&d.index===0).map(d=>d.code))
   if(ast.kind==='role'&&guide.blocks.length)for(const entry of book){
     const code=entry.code,site=guide.sources.get(code)?.[0]
     if(!code||guide.matched.has(entry))continue
     if(!site){
       if(!columns.has(code)&&entry.kind!=='攻击')rows.push([entry.kind,entry.title,0,{code,caption:code+' · 仅图鉴'}])
       continue
     }
     const member=site.member
     const what=site.relation==='reference'?'引用':srBattleLabel(member)?.[0]||'规则'
     const meta={code,col:site.at.col,caption:code+' · '+what+' '+site.name}
     if(member.k==='routine'&&member.at.line===site.at.line&&guide.related.get(member)?.size===1)
       inline.add(member)
     rows.push([entry.kind,entry.title,site.at.line,meta])
   }
   for(const d of ast.members){
     if(d.section)continue
     if(d.k==='battle'){
       for(const item of d.members){
         if(inline.has(item))continue
         const label=srBattleLabel(guide.specials.get(item)||item)
         const peers=Array.from(guide.related.get(item)||[],s=>s.code+' '+s.title)
         if(label)rows.push([...label,item.at.line,{also:peers.join(' / ')}])
       }
       continue
     }
     let type=symbolLabels[d.k],name=d.label||d.name
     if(guide.blocks.length&&d===minors[0]){type='小行迹';name='属性合计 · '+minors.length+' 项'}
     if(d.k==='column'&&d.index===0){
       const ref=book.find(s=>s.code===d.code)
       if(guide.matched.has(ref)||guide.sources.has(d.code)){type='参数';name=d.code+' · '+ref.title}
       else{type=ref?.kind||'参数';name=ref?.title||d.code}
     }
     if(d.k==='move')type=groupNames[d.slot]
     if(d.k==='passive'||d.k==='setup')name=d.k==='setup'?'入场效果':'被动效果'
     if(d.k==='stats'||d.k==='base')name='角色属性'
     if(type)rows.push([type,name,d.at.line])
   }
   for(const s of ast.sections)rows.push([s.index?'E'+s.index:groupNames[s.category],s.title,s.at.line])
   activeSymbol=null
   symbolLines=rows.map(r=>r[2]).filter(Boolean).sort((a,b)=>a-b)
   const index=k=>({'普攻':1,'强化普攻':1.5,'战技':2,'强化':3,'强化战技':3,'终结':4,'终结技':4,'欢愉技':4.5,'特殊技能':4.5,'忆灵技':4.6,'忆灵天赋':4.7,'秘技':5,'天赋':6,'行迹':7,'事件':9,'回调':9,'光锥':0,'套装':0,'系统':10,'方法':11,'函数':11,'状态':12,'资源':12,'参数':13}[k]??(/^E\d/.test(k)?8:20))
   rows.sort((a,b)=>index(a[0])-index(b[0])||(a[3]?.code&&b[3]?.code?a[3].code.localeCompare(b[3].code):a[2]-b[2]))
   container.innerHTML=rows.map(([kind,name,line,meta={}])=>{
     const attrs=meta.code?' data-read-code="'+esc(meta.code)+'" data-read-col="'+(meta.col||1)+'"':''
     const title=[line?'第 '+line+' 行':'查看原型资料',name,meta.caption,meta.also].filter(Boolean).join(' · ')
     const body='<small data-skill="'+esc(kind)+'"'+attrs+'>'+esc(kind)+'</small><span>'+esc(name)+
       (meta.caption?'<i class="srSymbolSource">'+esc(meta.caption)+'</i>':'')+'</span>'
     return btn(line?'go:'+line:'readSkill',title,body,'symbol '+(index(kind)<5?'moveDef':index(kind)===8?'rankDef':index(kind)===12?'stateDef':''))
   }).join('')||'<p>添加规则后会在这里列出</p>'
   filterSymbols();cursor(srCursorLine())
 }catch(e){
   if(!symbolLines.length)container.innerHTML='<p>等待语法补齐</p>'
 }
}
function filterSymbols(){
 const q=$('#filterSymbols')?.value.trim().toLowerCase()||''
 for(const el of $$('#outline .symbol'))el.hidden=!!q&&!(el.textContent+' '+el.title).toLowerCase().includes(q)
}
function markOutline(line,code,scroll=false){
 const row=symbolLines.findLast(x=>x<=line)
 const matches=$$('#outline [data-do="go:'+row+'"]')
 const current=matches.find(x=>code&&x.querySelector('[data-read-code]')?.dataset.readCode===code)
   ||(matches.includes(activeSymbol)?activeSymbol:matches[0])
 if(current!==activeSymbol){
   activeSymbol?.classList.remove('current')
   current?.classList.add('current')
   activeSymbol=current
 }
 if(scroll&&current&&!current.hidden)current.scrollIntoView({block:'nearest',inline:'nearest'})
}
function cursor(line,col){
 if(!$('#loc'))return
 if(col)$('#loc').textContent='行 '+line+'　列 '+col
 markOutline(line)
 followDescription(line,false)
}
function tabChange(i){
 if(!srProject().files[i])return
 if(i===srTab){srEditor?.focus();return}
 keepPosition();srTab=i;draw()
}
function fileChanged(f){
 const g=srProject()
 return g.draft[f]!==((g.record?.files||g.initial||{})[f])
}
function tabDot(file){
 return '<i class="fileDot" aria-label="草稿"'+(fileChanged(file)?'':' hidden')+'></i>'
}
function draw(){
 const g=srProject()
 if(studioPage()!=='ide')return drawHome()
 unmountEditor()
 srIssue=latest=null;symbolLines=[]
 const info=projectInfo(srIndex,undefined,srName()),prototype=info.originId&&nativeRole(info.originId)
 const rule=isRuleProject(g),saveName=g.record?.paused?'保存并启用':rule?'保存模块':'保存角色'
 const status=g.record?(g.record.paused?'已停用 · ':rule?'共享模块 · ':'我的角色 · ')+esc(rule?g.record.title:g.record.ids.join(' / ')):g.native?
   (g.layer?'内置角色 · 继承机制':'内置角色 · '+g.files[0].slice(-3).toUpperCase()+' 源码'):g.recoveredTemplate?'原型参数草稿':!g.initial&&prototype?'派生自 '+esc(prototype.name):g.initial?'示例项目':'独立草稿'
 document.body.className='studio editing'
 document.title=g.name+' · 星轨工坊'
 $('#studioHead').innerHTML=studioNav('ide')+'<div class="headTools">'+btn('about','技能介绍',icon('BookOpen',15)+'介绍','link openText')+
   btn('stdlib','查看战斗标准库',icon('BookOpen',16)+'标准库','link stdlib')+btn('lookup','查询函数和事件',icon('Search',15)+'查询','link')+btn('download','导出项目或源文件',icon('Download',15)+'导出','link')+btn('check','检查项目 · Ctrl Enter',icon('CheckCheck',16)+'检查','secondary')+
   btn('save',saveName,icon('Save',15)+saveName,'primary')+btn('back',traceOrigin?'返回演算 · '+traceOrigin.step.label:'切换到演算',icon('Activity',16)+(traceOrigin?'返回行动':'去演算')+icon('ArrowRight',14),'link enterSim')+'</div>'
 const fileIcon=(name,size)=>icon(Object.hasOwn(DATA.srLib,name)?'BookOpen':'FileCode2',size)
 const files=g.files.map((file,i)=>btn('file:'+i,file,fileIcon(file,16)+'<span>'+esc(file)+'</span>'+tabDot(file),'leaf'+(i===srTab?' chosen':''))).join('')
 const tabs=g.files.map((file,i)=>btn('file:'+i,file,fileIcon(file,15)+'<span>'+esc(file)+'</span>'+tabDot(file),'workTab'+(i===srTab?' chosen':''))).join('')
 $('#main').innerHTML='<aside class="sideLeft"><div class="sideTitle">'+icon('FolderOpen',17)+'项目文件'+btn('new','新建角色',icon('Plus',17),'icon end')+'<label title="导入项目">'+icon('Upload',16)+'<input type="file" hidden multiple accept="'+studioAccept()+'" aria-label="导入项目" id="srImport"></label></div>'+
 '<select id="srProject" aria-label="示例与项目">'+options()+'</select><div class="projectTag"><span>'+status+'</span>'+(prototype?btn('derive','保留原版，新建派生角色',icon('Copy',13)+'派生','link'):'')+'</div>'+
 '<div class="fileTree">'+files+'</div>'+moduleStrip(g)+'<div class="sideTitle outlineHead">'+icon('ListOrdered',16)+'定义导航'+btn('filterOutline','筛选定义',icon('Search',15),'icon end')+'</div>'+
 '<input id="filterSymbols" aria-label="筛选定义" placeholder="筛选技能或符号" hidden><div id="outline"></div></aside>'+
 '<section class="srEditor"><div class="tabStrip"><div class="workTabs">'+tabs+'</div><div class="editorTools">'+btn('addFile','添加项目文件',icon('FilePlus2',16))+btn('find','查找和替换 · Ctrl F',icon('Search',16))+btn('references','引用关系 · Shift F12',icon('Orbit',17))+btn('files','项目操作',icon('Ellipsis',18))+'</div></div>'+
 '<div class="srBread">'+btn('outline','切换定义导航',icon('PanelLeft',15),'icon')+srReceiverBack(g)+'<span>'+esc(g.name)+'</span>'+icon('ChevronRight',12)+'<b>'+esc(srName())+'</b>'+
 '<div class="end">'+btn('dialect','切换当前文件的中英文语法',srName().endsWith('.sre')?'SRE → SRZ':'SRZ → SRE','link convert')+(Object.hasOwn(g.record?.files||g.initial||{},srName())?btn('reset','还原当前文件',icon('RotateCcw',14)+'还原','link'):'')+'</div></div>'+
 '<div class="srPad"><textarea id="src" aria-label="SRE 规则源码" spellcheck="false" autocomplete="off"></textarea></div>'+
 '<section id="srAssist" aria-label="创作助手"></section></section>'+
 '<aside id="skillText" class="skillText" aria-label="技能介绍"></aside><div id="diagnostics" hidden></div>'
 $('#studioStatus').innerHTML='<span id="srStatus" role="status"></span><span id="saveHint"></span><span id="loc"></span>'+btn('shortcuts','快捷键和写法',icon('Command',13)+'快捷键','link')+'<b>'+esc(srName().slice(-3).toUpperCase())+'　0.7 β</b>'
 const ed=$('#src')
 const active=$('.workTab.chosen')
 if(active)active.scrollIntoView({block:'nearest',inline:'nearest'})
 $('.workTabs').onwheel=e=>{
   if(!e.deltaY||e.ctrlKey||e.currentTarget.scrollWidth<=e.currentTarget.clientWidth)return
   e.preventDefault();e.currentTarget.scrollLeft+=e.deltaY
 }
 ed.value=srDraft()[srName()]
 const pos=offsets.get(offsetKey())||0
 ed.setSelectionRange(pos,pos)
 const shared=ruleIndex()
 ruleReading=shared.files
 srEditor=srCodeEditor(ed,{file:srName(),key:offsetKey(),files:()=>({...shared.files,...projectFiles()}),wrap:srLayout.wrap,
   help:{hints:srHints,recipes:srLibraryRecipes,battle:srBattleCatalog,hooks:srBattleHooks,parameter:srReadback.parameterInfo},
   onChange:value=>{
     if(!ed.isConnected)return
     srDraft()[srName()]=value
     for(const dot of $$('[data-do="file:'+srTab+'"] .fileDot'))dot.hidden=!fileChanged(srName())
     storeDraft();rememberProject();schedule()
   },
   onCursor:cursor,onJump:(file,line,col)=>{
     const origin=shared.origins[file]
     if(origin)goModule(origin.key,origin.file,line,col)
     else jump(line,col,file)
   },onCheck:()=>check()})
 $('#srProject').onchange=e=>{keepPosition();srIndex=Number(e.target.value);srTab=0;rememberProject();draw()}
 $('#srImport').onchange=importStudio
 $('#filterSymbols').oninput=filterSymbols
 srAssistant.mount()
 srLayout.mount()
 outline();storeDraft();check()
}

function schedule(){
 ++revision;clearTimeout(pending);latest=null;srIssue=null
 worker?.terminate();worker=null
 $('#diagnostics').hidden=true;srEditor?.diagnostic(null);info('正在检查…')
 pending=setTimeout(()=>{outline();check()},300)
}
function fail(message){
 message=String(message)
 if(!$('#srStatus'))return toast(message)
 info(message)
 const hit=message.match(/([^\n:]+\.sr[ez]):(\d+):(\d+)/i)
 const file=hit?.[1],i=srProject().files.indexOf(file)
 srIssue={file,line:+hit?.[2]||1,col:+hit?.[3]||1,message}
 srEditor?.diagnostic(file===srName()?message:null)
 refreshDescription()
 const bar=$('#diagnostics')
 bar.hidden=false
 bar.innerHTML=icon('Info',16)+'<span>'+esc(message)+'</span>'+(i>=0?btn('locate','定位错误',icon('Crosshair',15)+'定位','link'):'')+btn('dismiss','关闭',icon('X',16))
 if(i>=0)$('[data-do="locate"]').onclick=()=>jump(+hit[2],+hit[3],file)
}
function checkFiles(files,finish,validateVault=null,focusKey=null){
 if(!validateVault)validProject(files)
 const url=URL.createObjectURL(new Blob([DATA.checker],{type:'text/javascript'}))
 let w
 try{w=new Worker(url)}finally{URL.revokeObjectURL(url)}
 let ended=false
 const halt=()=>{clearTimeout(timer);w.terminate();ended=true}
 const done=data=>{if(ended)return;halt();finish(data)}
 const timer=setTimeout(()=>done({error:'编译超时，请检查项目'}),8000)
 w.onerror=e=>{e.preventDefault();done({error:e.message||'检查器启动失败'})}
 w.onmessage=e=>done(e.data)
 const request=validateVault?{validateVault,focusKey}:{files,index:true,projectKey:srProject()?.record?.key,providers:srVault.read().filter(srPublished)}
 w.postMessage({...request,lib:DATA.srLib,native:DATA.srNative,hosts:DATA.roster})
 return {terminate:halt}
}
function checkVault(records,focusKey=null){
 return new Promise((resolve,reject)=>{
   checkFiles(null,r=>r.error?reject(Error(r.error)):resolve(r.refs),records,focusKey)
 })
}
function check(done){
 clearTimeout(pending);worker?.terminate();worker=null;latest=srIssue=null
 const current=++revision,files=projectFiles()
 refreshDescription()
 info('正在检查…')
 try{
   worker=checkFiles(files,data=>{
     if(current!==revision)return
     worker=null
     if(data.error)return fail(data.error)
     $('#diagnostics').hidden=true;latest=data
     srEditor?.diagnostic(null);refreshDescription()
     info('✓　检查通过　·　'+Object.keys(files).length+' 份文件')
     if(done)done({...data,files})
   })
 }catch(e){fail(e.message)}
}
function enter(focus){
 try{storeDraft();srVault.send('battle',{focus})}catch(e){toast(e.message)}
}
async function commit(data,old,go){
 try{
   const g=srProject(),savedRevision=revision
   const names=[...Object.values(data.gear.cones),...Object.values(data.gear.sets)].map(t=>t.name)
   const title=(data.names.length?data.names:names.length?names:data.types).join(' · ')
   const record={key:old?.key,version:old?.version,title,kind:data.kind,ids:data.ids,paths:data.paths,files:data.files,
     ...(old?.example?{example:old.example}:tideExample(data.files))}
   const plan=srVault.pack(record)
   // Check enabled consumers before changing the persisted revision.
   await checkVault(plan.after)
   if(g!==srProject()||savedRevision!==revision)throw Error('检查期间源码已更新，请重新保存')
   srVault.commit(plan.all,plan.after)
   if(old&&JSON.stringify(old.files)!==JSON.stringify(data.files))srHistory.store('r:'+plan.next.key,'保存前 · '+old.title,old.files)
   const history=srHistory.transfer(projectKey(g),'r:'+plan.next.key)
   localStorage.removeItem(recordDraft(plan.next))
   keepPosition();const pos=offsets.get(offsetKey()),file=srName()
   if(g.initial){g.draft={...g.initial};g.files=Object.keys(g.initial)}
   else if(!g.record)srProjects.splice(srIndex,1)
   else g.record=plan.next
   srIndex=1
   refreshLibrary();srIndex=srProjects.findIndex(x=>x.record?.key===plan.next.key)
   srTab=Math.max(0,srProject().files.indexOf(file))
   if(pos)offsets.set(offsetKey(),pos)
   rememberProject();storeDraft()
   if(go){
     const focus=traceOrigin?undefined:focusedId()||data.ids[0]
     await history
     if(srProject().record?.key===plan.next.key)enter(focus)
     return
   }
   draw();toast('已保存「'+plan.next.title+'」 · '+(data.kind==='library'?'引用此库的项目已通过检查':'演算可直接使用'))
 }catch(e){fail(e.message)}
}
function save(go=false){
 check(data=>{
   if(!data.ids.length&&!data.types.length)return fail('没有可保存的模块')
   const target=srProject().record
   let previous
   try{
     const records=srVault.read()
     previous=records.find(p=>p.ids.some(id=>data.ids.includes(id)))
     if(!target&&!data.ids.length){
       const names=new Set(data.types)
       previous=records.find(p=>srPublished(p)&&Object.entries(p.files).some(([file,source])=>names.has(srParse(file,source).name)))
       if(previous){
         modal('更新共享模块','<p>同名模块属于「'+esc(previous.title)+'」。确认更新后，所有引用它的项目都将使用新版本。</p>',()=>commit(data,previous,go),'更新整个项目')
         return
       }
     }
   }catch(e){return fail(e.message)}
   if(!target&&previous){
     modal('更新已有角色','<p>编号 '+esc(data.ids.join(' / '))+' 已由「'+esc(previous.title)+'」使用。更新会替换该角色的定义，保留已有配装。</p>',()=>commit(data,previous,go),'更新定义')
     return
   }
   commit(data,target,go)
 })
}
let toastTimer
function toast(msg){
 const box=$('#toast');box.textContent=msg;box.className='on'
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>{box.className=''},3300)
}
function syncLibrary(){
 syncingLibrary=true
 try{
  if(studioPage()!=='ide'){refreshLibrary();drawHome();return}
  keepPosition();const file=srName(),recovered=refreshLibrary()
  srTab=Math.max(0,srProject().files.indexOf(file))
  if(dlog.open)dlog.close()
  draw()
  if(recovered>=0)toast('另一页面更新了角色。当前修改已另存为草稿。')
 }catch(e){toast(e.message)}
 finally{syncingLibrary=false}
}
addEventListener('storage',e=>{if(e.key===srVault.key)syncLibrary()})
addEventListener('pageshow',e=>{if(e.persisted)syncLibrary()})
document.addEventListener('keydown',e=>{
 if(studioPage()!=='ide'||e.isComposing||dlog.open)return
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){
   e.preventDefault();save()
 }
 if((e.ctrlKey||e.metaKey)&&e.shiftKey&&e.key.toLowerCase()==='p'){
   e.preventDefault();fileActions()
 }
 if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==='p'){
   e.preventDefault();srLookup(true)
 }
 if(e.key==='F1'&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&!e.metaKey&&e.target.closest('.srPad')){
   e.preventDefault();srLookup(false,'全部',true)
 }
 if(e.altKey&&!e.ctrlKey&&!e.metaKey&&e.code==='KeyZ'){
   e.preventDefault();srLayout.toggle()
 }
 if((e.shiftKey&&e.key==='F12'||e.key==='F2')&&e.target.closest('.srPad')){
   e.preventDefault();referenceDialog(e.key==='F2')
 }
 if(e.key==='Escape')$('#main')?.classList.remove('showSide')
})
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-do]');if(!b)return
 const [op,x]=b.dataset.do.split(':'),i=+x
 if(op==='about')$('#skillText').classList.toggle('shown')
 if(op==='sender'&&srReceiverTrail.at(-1)?.destination===projectKey(srProject()))srGoSite(srReceiverTrail.pop())
 if(op==='file'){tabChange(i);$('#main').classList.remove('showSide')}
 if(op==='go'||op==='readSkill'){
   const target=b.querySelector('[data-read-code]')?.dataset||b.dataset
   if(op==='go')jump(i,Number(target.readCol)||1,srName(),target.readCode)
   else{
     if(window.innerWidth<981)$('#skillText')?.classList.add('shown')
     srReadback.follow(0,true,true,target.readCode)
   }
   $('#main').classList.remove('showSide')
 }
 if(op==='close')dlog.close()
 if(op==='dismiss')$('#diagnostics').hidden=true
 if(op==='lookup')srLookup()
 if(op==='stdlib')srLookup(false,'标准库')
 if(op==='save')save()
 if(op==='new'||op==='derive')newRole(op==='derive')
 if(op==='check'){outline();check()}
 if(op==='download')exportDialog()
 if(op==='reset')resetFile()
 if(op==='addFile')moduleDialog(false)
 if(op==='outline')srLayout.sidebar()
 if(op==='filterOutline'){
   const f=$('#filterSymbols');f.hidden=!f.hidden
   if(f.hidden){f.value='';filterSymbols()}else f.focus()
 }
 if(op==='dialect')convertFile()
 if(op==='files')fileActions()
 if(op==='references')referenceDialog()
 if(op==='find')srEditor.find()
 if(op==='shortcuts')helpActions()
 if(op==='back'&&studioPage()!=='ide'){enter();return}
 if(op==='back'){
   if(modified()){
     modal('去演算','<p>当前修改还没有保存到本机。</p>'+btn('draftOnly','保留草稿，直接前往演算','仅保留草稿，直接前往','link'),()=>save(true),'保存并前往')
     $('[data-do="draftOnly"]').onclick=()=>enter()
   }else if(srProject().record?.paused)modal('启用角色','<p>当前项目在演算中已停用。启用后，演算将读取这组角色定义。</p>',()=>save(true),'启用并前往')
   else enter(traceOrigin?undefined:focusedId())
 }
})
restore();bootStudio()
if(traceOrigin){
 const {source,step}=traceOrigin
 if(traceNotice)toast(traceNotice)
 else if(source.file===srName()){
   jump(source.line,source.col)
   toast('行动轴第 '+(step.index+1)+' 步 · '+step.label+'　/　'+source.file+' 第 '+source.line+' 行')
 }
}
