'use strict'
const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)]
const esc=v=>String(v??'').replace(/[&<>"']/g,t=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[t]))
const n=(x,d=0)=>Number(x??0).toLocaleString('en-US',{maximumFractionDigits:d}), fmt=x=>Number(x.toFixed(3)).toString()
const icon=(name,size=17)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(DATA.icons[name]||DATA.icons.Star)+'</svg>'
const btn=(op,label,inner,cls='icon')=>'<button type="button" class="'+cls+'" data-do="'+esc(op)+'" aria-label="'+esc(label)+'" title="'+esc(label)+'">'+inner+'</button>'
const srProjects=[
 {name:'大黑塔 · 奇缘',files:['奇缘.srz','大黑塔.srz','战斗.srz'],},
 {name:'大黑塔 · 原版',files:['大黑塔.srz','战斗.srz'],},
 {name:'黑塔 · 半血追击',files:['黑塔.srz','战斗.srz'],},
 {name:'银枝 · 两档终结技',files:['Argenti.sre','Combat.sre'],},
 {name:'回响 · 自定义命途',files:['回响.srz','观测员.srz','战斗.srz'],},
 {name:'新角色 · 入门模板',files:['入门.srz','战斗.srz']}
]
const srDrafts={...DATA.srLib,...DATA.srExamples}
for(const [i,id] of ['1401','1401','1013','1302','echo','draft'].entries())srProjects[i].roleId=id
for(const [id,src] of Object.entries(DATA.layers)){
 const r=DATA.roster.find(x=>x.id===id),file=r.name+'.srz'
 const key=Object.hasOwn(srDrafts,file)?r.name+' · '+r.path+'.srz':file
 srDrafts[key]=src
 srProjects.push({name:r.name+' · '+r.path,roleId:id,files:[key,'战斗.srz']})
}
const srProject=()=>srProjects[srIndex]
const srDraft=()=>srProject().draft??srDrafts
const srName=()=>srProject().files[srTab]
const srKeywords=new Set('引用 use 库 library 角色 role 命途 path 函数 fn 资源 resource 当 on 信号 signal 行动条 clock 初始 start 上限 cap 继承 extends 结束 stop 若 if 否则 else 发出 emit 令 let 重复 repeat 次 记为 as 遍历 for 属于 in 攻击 attack 排队 queue 优先级 priority 返回 return 入场 setup 被动 passive 可用 when 强化 enhanced 且 或 非 and or not 速度 speed 能量 energy 面板 stats 普攻 basic 战技 skill 强化战技 终结技 ultimate 秘技 technique 属性 element 名称 name'.split(' '))
function srColor(value){
 const tokens=/\/\/[^\n]*|"(?:[^"\\\n]|\\.)*"?|\d+(?:\.\d+)?%?|[\p{L}_][\p{L}\p{N}_]*/gu
 let result='',last=0
 for(const m of value.matchAll(tokens)){
   const t=m[0],end=m.index+t.length
   const kind=t.startsWith('//')?'comment':t[0]==='"'?'str':/^\d/.test(t)||['真','假','true','false'].includes(t)?'num':srKeywords.has(t)?'key':value[end]==='('?'fn':''
   result+=esc(value.slice(last,m.index))+(kind?'<span class="sr-'+kind+'">'+esc(t)+'</span>':esc(t));last=end
 }
 return result+esc(value.slice(last))
}
function srLookup(){
 const editor=$('#src'),start=editor.selectionStart,end=editor.selectionEnd
 const en=srName().endsWith('.sre'),prefix=editor.value.slice(0,start).match(/[\p{L}_][\p{L}\p{N}_]*$/u)?.[0]||''
 const api=srAPI(),entries=[]
 for(const method of new Set(api.methods.values())){
   const key=method.names[en?1:0],signature=method.params.map(p=>(en?p.names.at(-1):p.names[0])+(p.optional?'?':'')+': '+p.type).join(', ')
   entries.push({key,search:method.names.join(' '),text:signature?key+'('+signature+')':key+'()',hint:method.type,insert:key+'()',back:1})
 }
 for(const event of new Set(api.events.values())){
   const names=[...api.events].filter(([,e])=>e===event).map(([k])=>k)
   const key=names[en?1:0],type=event.types[0],fields=api.fields.get(type)
   const hint=fields?[...fields.keys()].filter((_,i)=>i%2===Number(en)).join(' · '):''
   entries.push({key,search:names.join(' '),text:key+(type?'('+type+')':''),hint,insert:key+(type?'('+(en?'event':'事件')+')':''),back:0})
 }
 for(const file of srProject().files){
   for(const match of srDraft()[file].matchAll(/(?:^|\n)\s*(?:(?:公开|export)\s+)?(?:函数|fn|信号|signal)\s+([\p{L}_][\p{L}\p{N}_]*)\s*(\([^)]*\))/gu)){
     entries.push({key:match[1],search:match[1],text:match[1]+match[2],hint:file,insert:match[1]+'()',back:1})
   }
 }
 modal('函数与事件','<input id="srFind" placeholder="中文或英文名称" aria-label="查询函数与事件"><div id="srEntries"></div>')
 const search=$('#srFind'),list=$('#srEntries')
 const draw=()=>{
   const word=search.value.trim().toLowerCase()
   list.innerHTML=entries.map((e,i)=>e.search.toLowerCase().includes(word)?'<button type="button" data-insert="'+i+'"><span>'+esc(e.text)+'</span><small>'+esc(e.hint)+'</small></button>':'').join('')||'<p>未找到匹配项</p>'
 }
 search.value=prefix;search.oninput=draw;draw();search.focus();search.select()
 list.onclick=e=>{
   const target=e.target.closest('[data-insert]');if(!target)return
   const item=entries[Number(target.dataset.insert)]
   dlog.close();editor.focus()
   editor.setRangeText(item.insert,start-prefix.length,end,'end')
   const pos=editor.selectionEnd-item.back;editor.setSelectionRange(pos,pos);editor.oninput()
 }
 search.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();list.querySelector('button')?.click()}}
}
for(const word of '技能参数 skillColumn 基础属性 baseStats 小行迹 minor 成长 scaling 参数 paramValue 修正 override 加级 boost 公开 export 额外能力 trace 星魂 eidolon 天赋 talent'.split(' '))srKeywords.add(word)
const dlog=$('#dialog'),incoming=srVault.take('ide')
const localKey='star-lab:studio:0.2'
let srIndex=1,srTab=0,pending,worker,revision=0,latest=null,saved=true
const offsets=new Map(),originals={...srDrafts}
const defaultGroupCount=srProjects.length
const recordDraft=r=>'star-lab:draft:'+r.key
function refreshLibrary(){
 const active=srProject(),was=active?.record?.key
 let recovered=-1
 const records=srVault.read()
 for(let i=srProjects.length-1;i>=0;i--)if(srProjects[i].record)srProjects.splice(i,1)
 // Preserve a conflicting edit as a separate project, so both versions
 // remain editable without a file round trip. Saving it asks for confirmation.
 const drafts=new Map()
 for(const r of records){
   const local=JSON.parse(localStorage.getItem(recordDraft(r))||'null')
   if(local?.version===r.version)drafts.set(r.key,local.files)
   const conflict=was===r.key&&modified(active)&&active.record.version!==r.version
   const other=conflict?active.draft:local&&local.version!==r.version?local.files:null
   if(!other||JSON.stringify(other)===JSON.stringify(r.files))continue
   const existing=srProjects.findIndex(p=>p.draft&&JSON.stringify(p.draft)===JSON.stringify(other))
   const copy=existing<0?addProject(other):existing
   if(conflict)recovered=copy
 }
 for(const r of records){
   const draft=drafts.get(r.key)??structuredClone(r.files)
   srProjects.push({name:r.title,files:Object.keys(draft),draft,record:r})
 }
 if(was){const i=srProjects.findIndex(p=>p.record?.key===was);srIndex=i<0?1:i}
 if(recovered>=0)srIndex=recovered
 if(!srProject()?.files[srTab])srTab=0
 return recovered
}
function restore(){
 try{
   const v=JSON.parse(localStorage.getItem(localKey)||'{}')
   for(const [k,x] of Object.entries(v.drafts||{}))if(Object.hasOwn(srDrafts,k)&&typeof x==='string')srDrafts[k]=x
   for(const f of v.imports||[])addProject(f)
   refreshLibrary()
   const target=incoming?.edit
   const i=srProjects.findIndex(g=>target?g.record?.ids.includes(target):v.key&&g.record?.key===v.key)
   if(i>=0)srIndex=i
   else if(target&&nativeRole(target))srIndex=templateIndex(target)
   else if(!target&&srProjects[v.project]&&!srProjects[v.project].record)srIndex=v.project
   if(!target&&srProject().files[v.tab])srTab=v.tab
   if(target)rememberProject()
 }catch{saved=false}
}
function modified(g=srProject()){
 return !!g.record&&g.files.some(f=>g.record.files[f]!==g.draft[f])
}
function storeDraft(){
 const g=srProject()
 try{
   if(g.record){
     if(modified(g))localStorage.setItem(recordDraft(g.record),JSON.stringify({files:g.draft,version:g.record.version}))
     else localStorage.removeItem(recordDraft(g.record))
   }
   localStorage.setItem(localKey,JSON.stringify({project:srIndex,tab:srTab,key:g.record?.key,
     imports:srProjects.slice(defaultGroupCount).filter(g=>!g.record).map(g=>g.draft),
     drafts:Object.fromEntries(Object.entries(srDrafts).filter(([f,v])=>v!==originals[f]))}))
   saved=true
 }catch{saved=false}
 if($('#saveHint'))$('#saveHint').textContent=saved?(g.record&&!modified(g)?'已同步至角色仓库':'本地草稿'):'草稿未保存 · 请检查存储空间'
}
function addProject(files){
  const names=Object.keys(files)
  if(!names.length||names.length>78||names.some(k=>!/[.]sr[ez]$/i.test(k)||typeof files[k]!=='string'||files[k].length>200000))throw Error('请选 1 至 78 个 SRZ / SRE 文件，每份上限 20 万字')
  const at=srProjects.findIndex(g=>g.record)
 const index=at<0?srProjects.length:at
 srProjects.splice(index,0,{name:'草稿 · '+names[0],files:names,draft:files})
 return index
}
function modal(title,content,confirm,label='确认还原'){
  dlog.innerHTML='<div class="modalhead">'+esc(title)+btn('close','关闭',icon('X'),'icon end')+'</div><div class="mbody">'+content+'</div>'+(confirm?'<div class="modalfoot">'+btn('close','取消','取消','secondary')+btn('confirm',label,esc(label),'primary')+'</div>':'')
  if(confirm)dlog.querySelector('[data-do=confirm]').onclick=()=>{dlog.close();confirm()}
  dlog.showModal()
}
function info(msg){$('#srStatus').textContent=msg}
const projectFiles=()=>Object.fromEntries(srProject().files.map(k=>[k,srDraft()[k]]))
function options(){
 const entry=(x,i)=>'<option value="'+i+'" '+(srIndex===i?'selected':'')+'>'+esc(x.name)+'</option>'
 const saved=srProjects.map((g,i)=>g.record?entry(g,i):'').join('')
 return (saved?'<optgroup label="我的角色">'+saved+'</optgroup>':'')+'<optgroup label="示例与草稿">'+srProjects.map((g,i)=>!g.record?entry(g,i):'').join('')+'</optgroup>'
}
function offsetKey(){return srIndex+'|'+srName()}
function keepPosition(){
 const ed=$('#src');if(ed)offsets.set(offsetKey(),[ed.scrollTop,ed.scrollLeft,ed.selectionStart])
}
const groupNames={rank:'星魂',trace:'行迹',talent:'天赋',tech:'秘技',basic:'普攻',enhanced:'强化',ultimate:'终结',skill:'战技'}
function outline(){
 const container=$('#outline')
 const lines=[]
 try{
  const ast=srParse(srName(),$('#src').value)
  for(const d of ast.members){
    if(d.section||d.k==='prop'&&d.name==='techName')continue
    if(d.k==='column'&&d.index===0){
     const ref=DATA.book[ast.key]?.find(s=>s.code===d.code)
     lines.push([ref?.kind||'参数',ref?.title||d.code,d.at.line])
   }
   if(d.k==='move')lines.push([groupNames[d.slot],d.name,d.at.line])
    if(d.k==='clock')lines.push(['时钟',d.name,d.at.line])
    if(d.k==='resource')lines.push(['资源',d.label,d.at.line])
    if(d.k==='signal')lines.push(['信号',d.name,d.at.line])
    if(d.k==='fn')lines.push(['函数',d.name,d.at.line])
    if(d.k==='on')lines.push(['事件',d.name,d.at.line])
  }
  const group=[...ast.sections.map(s=>[s.index?'E'+s.index:groupNames[s.category],s.title,s.at.line])]
  const all=[...lines.filter(x=>['普攻','战技','强化','终结'].includes(x[0])),...group,...lines.filter(x=>!['普攻','战技','强化','终结'].includes(x[0]))]
  container.innerHTML=all.map(([kind,name,line])=>btn('go:'+line,'第 '+line+' 行 · '+name,'<small>'+esc(kind)+'</small><span>'+esc(name)+'</span>','symbol')).join('')||'<p>还没有可定位的定义</p>'
 }catch(e){container.innerHTML='<p>'+esc(e.message)+'</p>'}
}
function jump(line,col=1){
 const ed=$('#src'),start=ed.value.split('\n').slice(0,line-1).reduce((n,l)=>n+l.length+1,0)+col-1
 ed.focus();ed.setSelectionRange(start,start);ed.scrollTop=Math.max(0,(line-4)*23);ed.scrollLeft=0;cursor();followDescription(line,true)
}
function cursor(){
 const ed=$('#src'),left=ed.value.slice(0,ed.selectionStart).split('\n')
 $('#loc').textContent='行 '+left.length+'　列 '+(left.at(-1).length+1)
 followDescription(left.length,false)
 $('#currentLine').style.top=(17+(left.length-1)*23-ed.scrollTop)+'px'
}
function draw(){
 const g=srProject()
 if(studioPage()!=='ide')return drawHome()
 const status=g.record?'我的角色 · '+esc(g.record.ids.join(' / ')):g.roleId&&nativeRole(g.roleId)&&srIndex!==0?
   (DATA.layers[g.roleId]?'内置角色 · 继承原有机制':'内置角色 · 完整源码'):'草稿 · 保存后可在演算中使用'
 document.body.className='studio'
 document.title='星轨工坊 · '+g.name
 $('#studioHead').innerHTML=studioNav('ide')+'<div class="headTools">'+btn('about','技能介绍',icon('BookOpen',15)+'介绍','link openText')+btn('lookup','查询函数和事件',icon('Search',15)+'查询','link')+
   btn('download','下载源文件或 PNG 角色卡',icon('Download',15)+'导出','link')+btn('check','检查项目',icon('Braces',16)+'检查','secondary')+
   btn('save','保存角色',icon('Check',15)+'保存角色','primary')+btn('back','切换到演算',icon('ArrowRight',16)+'去演算','link')+'</div>'
 $('#main').innerHTML='<aside class="sideLeft"><div class="sideTitle">'+icon('FolderOpen',17)+'项目文件'+btn('new','新建角色',icon('Plus',17),'icon end')+'<label title="导入项目">'+icon('Upload',16)+'<input type="file" hidden multiple accept=".sre,.srz,.png,.json" aria-label="导入项目" id="srImport"></label></div>'+
 '<select id="srProject" aria-label="示例与项目">'+options()+'</select>'+
 '<div class="projectTag">'+status+'</div>'+
 '<div class="fileTree">'+g.files.map((file,i)=>btn('file:'+i,file,icon('FileCode2',16)+'<span>'+esc(file)+'</span>','leaf'+(i===srTab?' chosen':''))).join('')+'</div>'+
 '<div class="sideTitle outlineHead">'+icon('ListOrdered',16)+'定义导航</div><div id="outline"></div></aside>'+
 '<section class="srEditor"><div class="workTabs">'+g.files.map((file,i)=>btn('file:'+i,file,icon('FileCode2',15)+esc(file),'workTab'+(i===srTab?' chosen':''))).join('')+'</div>'+
 '<div class="srBread">'+icon('Braces',15)+'<span>'+esc(g.name)+'</span>'+icon('ChevronRight',12)+'<b>'+esc(srName())+'</b>'+(g.record||Object.hasOwn(originals,srName())&&!g.draft?btn('reset','还原当前文件',icon('RotateCcw',14)+'还原','link end'):'')+'</div>'+
 '<div class="srPad"><pre id="srLines" aria-hidden="true"></pre><div class="srText"><div id="currentLine"></div><pre id="srPaint" aria-hidden="true"></pre><textarea id="src" aria-label="SRE 规则源码" wrap="off" autocomplete="off" spellcheck="false"></textarea></div></div></section>'+
 '<aside id="skillText" class="skillText" aria-label="技能介绍"></aside><div id="diagnostics" hidden></div>'
 $('#studioStatus').innerHTML='<span id="srStatus" role="status"></span><span id="saveHint"></span><span id="loc"></span><b>'+esc(srName().slice(-3).toUpperCase())+'　0.3 β</b>'
 const ed=$('#src'),lines=$('#srLines'),paint=$('#srPaint')
 const sync=()=>{lines.scrollTop=paint.scrollTop=ed.scrollTop;paint.scrollLeft=ed.scrollLeft;cursor()}
 const repaint=()=>{lines.textContent=ed.value.split('\n').map((_,i)=>i+1).join('\n');paint.innerHTML=srColor(ed.value)+'\n';sync()}
 ed.value=srDraft()[srName()]
 const [top,x,pos]=offsets.get(offsetKey())||[0,0,0]
 ed.setSelectionRange(pos,pos);repaint();ed.scrollTop=top;ed.scrollLeft=x;sync();ed.onscroll=sync;ed.onclick=ed.onkeyup=cursor
 ed.oninput=()=>{srDraft()[srName()]=ed.value;repaint();storeDraft();rememberProject();schedule()}
 ed.onkeydown=e=>{
   if(e.isComposing)return
   if(e.key==='Tab'){e.preventDefault();ed.setRangeText('  ',ed.selectionStart,ed.selectionEnd,'end');ed.oninput()}
   if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();check()}
   if(e.code==='Space'&&e.ctrlKey){e.preventDefault();srLookup()}
 }
 $('#srProject').onchange=e=>{keepPosition();srIndex=Number(e.target.value);srTab=0;rememberProject();draw()}
 $('#srImport').onchange=importStudio
 outline();storeDraft();check()
}
function schedule(){
 ++revision;clearTimeout(pending);latest=null;$('#diagnostics').hidden=true;info('正在检查…')
 pending=setTimeout(()=>{outline();check()},380)
}
function fail(message){
 info(message)
 const hit=message.match(/([^\n:]+\.sr[ez]):(\d+):(\d+)/i)
 const i=hit?srProject().files.indexOf(hit[1]):-1
 const bar=$('#diagnostics')
 bar.hidden=false
 bar.innerHTML='<span>'+esc(message)+'</span>'+(i>=0?btn('locate','定位错误',icon('Crosshair',15)+'定位错误','link'):'')+btn('dismiss','关闭',icon('X',16))
 if(i>=0)$('[data-do="locate"]').onclick=()=>{if(srTab!==i){keepPosition();srTab=i;draw()}jump(+hit[2],+hit[3])}
}
function check(done){
 clearTimeout(pending);worker?.terminate();latest=null
 const current=++revision,files=projectFiles()
 refreshDescription()
 const url=URL.createObjectURL(new Blob([DATA.checker],{type:'text/javascript'}))
 const w=worker=new Worker(url);URL.revokeObjectURL(url)
 info('正在检查…')
 const timer=setTimeout(()=>{if(current===revision&&worker===w){w.terminate();fail('编译超时，请检查项目')}},8000)
 const finish=()=>{clearTimeout(timer);w.terminate();if(w===worker)worker=null;return current===revision}
 w.onerror=e=>{e.preventDefault();if(finish())fail(e.message)}
 w.onmessage=({data})=>{
   if(!finish())return
   if(data.error)return fail(data.error)
   $('#diagnostics').hidden=true;latest=data
   info('✓　检查通过　·　'+Object.keys(files).length+' 份文件')
   if(done)done({...data,files})
 }
 w.postMessage({files,lib:DATA.srLib,native:DATA.srNative,hosts:DATA.roster.filter(r=>DATA.layers[r.id])})
}
function enter(focus){
 try{
   storeDraft()
   srVault.send('battle',{focus})
 }catch(e){toast(e.message)}
}
function commit(data,old,go){
 try{
   const g=srProject(),record={key:old?.key,version:old?.version,title:data.names.join(' · '),ids:data.ids,paths:data.paths,files:data.files}
   const plan=srVault.pack(record)
   srVault.commit(plan.all,plan.after)
   localStorage.removeItem(recordDraft(plan.next))
   keepPosition();const pos=offsets.get(offsetKey())
   if(!g.draft)for(const f of g.files)srDrafts[f]=originals[f]
   if(g.draft&&!g.record)srProjects.splice(srIndex,1)
   refreshLibrary();srIndex=srProjects.findIndex(x=>x.record?.key===plan.next.key)
   if(!srProject().files[srTab])srTab=0
   if(pos)offsets.set(offsetKey(),pos)
   rememberProject()
   if(go){enter(data.ids[0]);return}
   draw();toast('已保存「'+plan.next.title+'」 · 演算可直接使用')
 }catch(e){fail(e.message)}
}
function save(go=false){
 check(data=>{
   if(!data.ids.length)return fail('当前项目只定义了库或命途。请加入使用它的角色后再保存。')
   const target=srProject().record
   const previous=srVault.read().find(p=>p.ids.some(id=>data.ids.includes(id)))
   if(!target&&previous){
     modal('更新已有角色','<p>编号 '+esc(data.ids.join(' / '))+' 已由「'+esc(previous.title)+'」使用。更新会替换该角色的定义，已保存的配装实例会保留。</p>',()=>commit(data,previous,go),'更新定义')
     return
   }
   commit(data,target,go)
 })
}
function toast(msg){
 const box=$('#toast');box.textContent=msg;box.className='on'
 setTimeout(()=>{box.className=''},3000)
}
document.addEventListener('keydown',e=>{
 if(studioPage()==='ide'&&!e.isComposing&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){
   e.preventDefault();if(!dlog.open)save()
 }
})
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-do]');if(!b)return
 const [op,x]=b.dataset.do.split(':'),i=+x
 if(op==='about')$('#skillText').classList.toggle('shown')
 if(op==='file'){keepPosition();srTab=i;draw()}
 if(op==='go')jump(i)
 if(op==='close')dlog.close()
 if(op==='dismiss')$('#diagnostics').hidden=true
 if(op==='lookup')srLookup()
 if(op==='save')save()
 if(op==='new'){
   modal('新建角色','<label class="field">角色名称<input id="newName" maxlength="40" placeholder="输入角色名称"></label><p>使用独立编号和入门模板。保存后可在演算中配队。</p>',()=>{
     const name=$('#newName').value.trim()
     if(!name)return info('请填写角色名称')
     const id='custom_'+srVault.rev().slice(0,12).replaceAll('-','')
     const code=originals['入门.srz'].replace('角色 试作 "draft" {',()=> '角色 '+id+' "'+id+'" {\n  名称 '+JSON.stringify(name))
     srIndex=addProject({[name==='战斗'?'战斗角色.srz':name+'.srz']:code,'战斗.srz':originals['战斗.srz']})
     srTab=0;goEditor()
   },'创建草稿')
   $('#newName').focus()
   const confirm=dlog.querySelector('[data-do="confirm"]')
   confirm.disabled=true;$('#newName').oninput=e=>{confirm.disabled=!e.target.value.trim()}
 }
 if(op==='check'){outline();check()}
 if(op==='download'&&typeof LittleicaPNG!=='undefined'){
   modal('导出项目','<p>角色卡包含当前项目全部 SRZ / SRE 文件。图片经压缩或转码可能丢失脚本，请发送原文件。</p><p>如果项目继承了外部角色，接收方也需要相应的脚本包。</p><label class="field">自选封面（可选）<input id="chooseCover" type="file" accept="image/png,image/jpeg,image/webp"></label><div class="preset">'+btn('exportCard','导出 PNG 角色卡','导出 PNG 角色卡','primary')+btn('sourceOnly','下载当前源文件','下载当前源文件','secondary')+'</div>')
   return
 }
 if(op==='exportCard'){
   const cover=$('#chooseCover').files[0]
   const meta=projectInfo(srIndex)
   dlog.close()
   check(async data=>{
     let url
     try{
       if(!data.ids.length)throw Error('请在项目中加入角色定义。')
       if(cover&&(!['image/png','image/jpeg','image/webp'].includes(cover.type)||cover.size>12*1024*1024))throw Error('请选择 12 MB 以内的 PNG、JPEG 或 WebP 封面')
       if(cover)url=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('封面读取失败'));r.readAsDataURL(cover)})
       await LittleicaPNG.download(data.names[0]||meta.name,{format:'littleica.project/1',files:data.files},url||DATA.art[data.ids[0]])
     }catch(e){toast(e.message)}
   })
   return
 }
 if(op==='sourceOnly'||op==='download'){
   if(dlog.open)dlog.close()
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([$('#src').value],{type:'text/plain;charset=utf-8'}));a.download=srName();a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
 }
 if(op==='reset')modal('还原当前文件','<p>将用'+(srProject().record?'上次保存':'内置')+'版本覆盖 '+esc(srName())+' 的草稿。</p>',()=>{srDraft()[srName()]=srProject().record?.files[srName()]??originals[srName()];draw()})
 if(op==='back'&&studioPage()!=='ide'){enter();return}
 if(op==='back'){
   if(modified()||!srProject().record&&srProject().files.some(k=>srDraft()[k]!==originals[k])){
     modal('去演算','<p>当前修改还没有保存到角色仓库。</p>'+btn('draftOnly','保留草稿，直接前往演算','仅保留草稿，直接前往','link'),()=>save(true),'保存并前往')
     $('[data-do="draftOnly"]').onclick=()=>enter()
   }else enter(srProject().record?.ids[0]||nativeRole(srProject().roleId)?.id)
 }
})
function syncLibrary(){
 if(studioPage()!=='ide'){refreshLibrary();drawHome();return}
 keepPosition();const file=srName(),recovered=refreshLibrary()
 const pos=srProject().files.indexOf(file);if(pos>=0)srTab=pos
 draw()
 if(recovered>=0)toast('另一页面更新了角色。当前修改已另存为草稿，可在「我的角色」查看新版。')
}
addEventListener('storage',e=>{if(e.key===srVault.key)syncLibrary()})
addEventListener('pageshow',e=>{if(e.persisted)syncLibrary()})
restore();bootStudio()
