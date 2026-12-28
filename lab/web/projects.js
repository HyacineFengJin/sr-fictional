// Project actions keep file names separate from declared module names.
function projectFilename(name){
 const v=name.trim().replace(/[.](sr[ez])$/i,'').replace(/[/\\\x00-\x1f:*?"<>|]/g,'_')
 return v||'角色'
}
const projectId=()=> 'custom_'+srVault.rev().replace(/[^a-zA-Z0-9]/g,'').slice(-12)
const srFileLang=()=>/\.sre$/i.test(srName())?'sre':'srz'
function languagePicker(selected){
 return '<select id="newLanguage" aria-label="源码语言"><option value="srz">中文 · SRZ</option><option value="sre"'+(selected==='sre'?' selected':'')+'>English · SRE</option></select>'
}
function newRole(derive=false){
 const base=projectInfo(srIndex,undefined,srName())?.originId
 const candidates=[...DATA.roster].sort((a,b)=>a.name.localeCompare(b.name,'zh-Hans-CN'))
 const selection=nativeRole(base)||nativeRole('1401')||candidates[0]
 const options=candidates.map(r=>'<option value="'+esc(r.id)+'"'+(selection.id===r.id?' selected':'')+'>'+esc(r.name+' · '+r.path+' · '+r.id)+'</option>').join('')
 const stage=(key,symbol,name,caption)=>'<button data-kind="'+key+'">'+icon(symbol,20)+'<b>'+name+'</b><small>'+caption+'</small></button>'
 let mode=derive?'derive':'blank'
 modal(derive?'派生角色':'新建角色',
   '<div class="newModes">'+stage('blank','FilePlus2','从头创作','完整角色模板')+stage('derive','Layers3','继承角色','只写改动部分')+stage('path','Orbit','独立命途','命途与角色联动')+'</div>'+
   '<div class="parentChoice"><label class="field">原型角色<select id="newBase">'+options+'</select></label><div id="parentSample"></div></div>'+
   '<div class="newRow"><label class="field">角色名称<input id="newName" maxlength="40" placeholder="输入角色名称" autocomplete="off"></label><label class="field">编写语言'+languagePicker(srFileLang())+'</label></div>'+
   '<label class="field" id="baseMode">实例配装<select id="baseKind"><option value="gear">基础属性 · 在演算里穿戴遗器与光锥</option><option value="fixed">固定面板 · 直接填写战前总属性</option></select></label>'+
   '<p id="newTip"></p>',()=>{
     try{
       const name=$('#newName').value.trim(),id=projectId(),file=projectFilename(name),lang=$('#newLanguage').value
       const base=$('#newBase').value
       if(!name)return toast('请填写角色名称')
       const lit=JSON.stringify(name),root=name.replace(/[^\p{L}\p{N}_]/gu,'')
       let stem=/^[\p{L}_]/u.test(root)?root:(lang==='sre'?'NewRole':'试作')+root
       try{srParse(file,'角色 '+stem+' "test" {}')}catch{stem='新作'+stem}
       if(['大黑塔','战斗','Combat','回响'].includes(stem)||srReadback.original(stem))stem+='试作'
       let main,extra={},lib='战斗.srz'
       if(mode==='derive'){
         main='角色 '+stem+' "'+id+'" 继承 '+JSON.stringify(base)+' {\n  名称 '+lit+'\n\n  // 在此追加事件、天赋或星魂。未改写的机制沿用原型。\n}\n'
         lib=null
       }else if(mode==='path'){
         const pathName='回响_'+id.slice(7)
         main=originals['观测员.srz'].replace(/角色\s+回响观测员\s+"[^"]+"\s*\{/,()=> '角色 '+stem+' "'+id+'" {\n  名称 '+lit).replace(/引用 回响\b|引用 回响(?=\s)/,()=> '引用 '+pathName).replace('命途 "回响"',()=> '命途 "'+pathName+'"')
         extra['命途 · '+pathName+'.'+lang]=originals['回响.srz'].replace('命途 回响 {',()=> '命途 '+pathName+' {')
       }else main=originals['入门.srz'].replace('角色 试作 "draft" {',()=> '角色 '+stem+' "'+id+'" {\n  名称 '+lit)
       if(mode!=='derive'&&$('#baseKind').value==='gear'){
         main=main.replace(/面板 \{[^}\n]+\}/,'基础属性 {生命: 1100, 攻击力: 620, 防御力: 460, 速度: 100}')
       }
       if(lib&&lang==='sre'){
         // The linked library declares its own names. Do not rename an author's custom functions.
         main=main.replace(/^引用 战斗$/m,'引用 Combat').replaceAll('固定回能(','fixedEnergy(').replaceAll('回能(','recharge(')
         lib='Combat.sre'
       }
       let key=file+'.'+lang
       if(key===lib||Object.hasOwn(extra,key)||Object.hasOwn(DATA.srLib,key))key=file+' · 角色.'+lang
       const files={[key]:main,...extra}
       if(lang==='sre')for(const f in files)files[f]=srDialect(f,files[f],'sre')
       if(lib)files[lib]=originals[lib]
       keepPosition()
       srIndex=addProject(files);srTab=0;goEditor()
     }catch(e){toast(e.message)}
   },'创建草稿')
 const input=$('#newName'),baseSelect=$('#newBase'),confirm=$('[data-do=confirm]')
 let suggested=''
 const redraw=()=>{
   const r=nativeRole(baseSelect.value)
   $$('#dialog [data-kind]').forEach(n=>n.setAttribute('aria-pressed',n.dataset.kind===mode))
   $('#baseMode').hidden=mode==='derive'
   $('.parentChoice').hidden=mode!=='derive'
   $('#parentSample').innerHTML=mode==='derive'?'<div class="sourcePortrait" style="'+themeFor(r)+'">'+studioArt(r)+'</div>':''
   if(!input.value||input.value===suggested)input.value=suggested=mode==='derive'?r.name+' · 试作':''
   $('#newTip').textContent=mode==='derive'?'新编号沿用原型的配装基础和机制。原版保留，两者可以同时出战。':mode==='path'?'从「回响」示例生成独立命途和一名成员，包含全队资源、行动条和信号。':'包含普攻、战技、终结技与一份可修改的资源规则。'
   confirm.disabled=!input.value.trim()
 }
 for(const b of $$('#dialog [data-kind]'))b.onclick=()=>{mode=b.dataset.kind;redraw();input.focus();input.select()}
 input.oninput=()=>{confirm.disabled=!input.value.trim()}
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)confirm.click()}
 baseSelect.onchange=redraw;redraw();input.focus();input.select()
}
function applyFiles(files,file){
 const g=srProject(),names=validProject(files)
 keepPosition()
 g.draft={...files};g.files=names;srTab=Math.max(0,names.indexOf(file))
 rememberProject();draw()
}
function moduleDialog(rename,variant=false){
 const file=srName(),files=projectFiles()
 const options=[['library','函数库'],['path','命途'],['role','队友角色']]
 const parents=rename?[]:projectRoles(srProject())
 if(parents.length)options.push(['variant','继承项目中的角色'])
 const parentIndex=Math.max(0,parents.findIndex(m=>m.file===file))
 modal(rename?'重命名文件':variant?'继承当前作品':'添加项目文件',
   '<div class="newRow"><label class="field">文件名<input id="moduleName" placeholder="例如 星火" autocomplete="off" maxlength="92" value="'+(rename?esc(file.slice(0,-4)):'')+'"></label><label class="field">语言'+languagePicker(srFileLang())+'</label></div>'+
   (rename?'':'<label class="field">文件内容<select id="moduleType">'+options.map(([v,l])=>'<option value="'+v+'">'+l+'</option>').join('')+'</select></label>')+
   (parents.length?'<label class="field" id="variantSource" hidden>继承自<select id="parentModule">'+parents.map((m,i)=>'<option value="'+i+'"'+(i===parentIndex?' selected':'')+'>'+esc(m.name+' · '+m.file+' · '+m.key)+'</option>').join('')+'</select></label>':'')+
   '<p id="moduleTip"></p>',()=>{
     const {lang,key,stem}=read()
     let source=files[file]
     if(rename){
       if(lang!==srFileLang())source=srDialect(file,source,lang)
       rememberRevision('更名前 · '+file)
       applyFiles(Object.fromEntries(Object.entries(files).map(([f,s])=>f===file?[key,source]:[f,s])),key)
       return
     }
     const kind=$('#moduleType').value
     if(kind==='library')source='库 '+stem+' {\n  函数 倍率(层数值: 数值) -> 数值 {\n    返回 100% + 20% * 层数值\n  }\n}\n'
     else if(kind==='path')source='命途 '+stem+' {\n  资源 共鸣 上限 5\n  当 攻击结束(本次) {\n    若 包含(我方全体, 本次.单位) { 共鸣 += 1 }\n  }\n}\n'
     else if(kind==='variant'){
       const parent=parents[Number($('#parentModule').value)]
       source='角色 '+stem+' "'+projectId()+'" 继承 '+parent.name+' {\n  名称 '+JSON.stringify(stem)+'\n\n  // 只在这里写这个版本的改动。\n}\n'
     }else source=originals['入门.srz'].replace('角色 试作 "draft" {',()=> '角色 '+stem+' "'+projectId()+'" {')
     if(lang==='sre')source=srDialect(key,source,lang)
     applyFiles({...files,[key]:source},key)
   },rename?'更名':'添加文件')
 const input=$('#moduleName'),tip=$('#moduleTip'),confirm=$('[data-do=confirm]')
 function read(){
   const stem=input.value.trim(),lang=$('#newLanguage').value
   return {stem,lang,key:stem+'.'+lang}
 }
 function update(){
   const {stem,key,lang}=read()
   const kind=rename?'rename':$('#moduleType').value
   if(parents.length)$('#variantSource').hidden=kind!=='variant'
   let warning=''
   if(!stem||projectFilename(stem)!==stem||(!rename&&!/^[\p{L}_][\p{L}\p{N}_]*$/u.test(stem)))warning='模块名使用中文、字母、数字或下划线，不能以数字开头。'
   else if((Object.keys(files).some(n=>n.toLowerCase()===key.toLowerCase()&&(!rename||n!==file)))||(Object.hasOwn(DATA.srLib,key)&&key!==file))warning='这个文件名已被使用。'
   else if(!rename&&parents.some(m=>m.name===stem))warning='项目已有同名角色，请给新模块换一个名称。'
   else if(rename&&lang!==srFileLang())try{srDialect(file,files[file],lang)}catch(e){warning=e.message}
   else if(!rename&&Object.keys(files).length>=78)warning='每个项目最多 78 个文件。'
   tip.textContent=warning||(rename?'文件名独立于模块名。更改扩展名会同时转换语法。':kind==='variant'?'新角色使用独立编号，沿用上面这份文件的规则。以后修改父角色也会影响它。保存时一起更新整个项目。':kind==='role'?'角色和同项目的其他角色将一起保存。':'在使用者的文件开头写入「'+(lang==='sre'?'use ':'引用 ')+stem+'」。')
   confirm.disabled=!!warning
 }
 input.oninput=update;$('#newLanguage').onchange=update
 if(!rename)$('#moduleType').onchange=update
 if(variant&&parents.length){
   $('#moduleType').value='variant'
   input.value=parents[parentIndex].name.slice(0,75)+(srFileLang()==='sre'?'Variant':'新篇')
 }
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)confirm.click()}
 update();input.focus();input.select()
}

function fileActions(){
 const g=srProject(),info=projectInfo(srIndex,undefined,srName()),item=(id,iconName,text,hint='')=>btn('proj-'+id,text,icon(iconName,16)+'<span>'+text+'</span><small>'+esc(hint)+'</small>','fileAction')
 modal('项目操作',
   '<div class="fileActions">'+item('new','FilePlus2','添加项目文件','库、命途、队友')+
   (projectRoles(g).length?item('variant','Layers3','继承当前作品','同项目 · 独立编号'):'')+
   item('rename','Pencil','重命名当前文件')+item('convert','CodeXml','切换中英文语法',srFileLang()==='srz'?'SRZ → SRE':'SRE → SRZ')+
   (nativeRole(info.originId)?item('derive','Layers3','从内置原型派生',nativeRole(info.originId).name):'')+
   item('copy','Copy','复制整个项目到草稿')+item('export','Download','导出项目')+
   item('relations','Orbit','引用关系','Shift F12')+item('history','Clock3','项目历史','查看或还原草稿')+
   item('replace','Search','查找和替换','Ctrl H')+item('wrap','ListOrdered',srLayout.wrap?'关闭自动换行':'开启自动换行','Alt Z')+item('keys','Command','快捷键与写法')+
   (g.record?item('switch','Activity',g.record.paused?'重新启用项目':'在演算中停用项目',(srPublished(g.record)?'共享项目':g.record.ids.length+' 名角色')):'')+
   (g.files.length>1?item('delete','Minus','移出当前文件',srName()):'')+
   (g.initial&&modified(g)?item('discard','RotateCcw','还原整个示例'):'')+
   (!g.initial&&!g.record?item('drop','Eraser','删除这份草稿'):'')+'</div>')
 const actions={
   variant:()=>moduleDialog(false,true),
   switch:()=>switchProject(g),
   new:()=>moduleDialog(false),rename:()=>moduleDialog(true),convert:convertFile,derive:()=>newRole(true),
   copy:()=>{keepPosition();srIndex=addProject(projectFiles());goEditor();toast('已复制项目，保存同一编号时会提示更新原定义。')},
   export:exportDialog,relations:referenceDialog,history:revisionDialog,replace:()=>srEditor.find(true),wrap:srLayout.toggle,keys:helpActions,
   delete:()=>modal('移出文件','<p>从当前草稿移出「'+esc(srName())+'」。其他项目和上次保存的角色不受影响。</p>',()=>{
     rememberRevision('移出前 · '+srName())
     const files=projectFiles();delete files[srName()];applyFiles(files,Object.keys(files)[0])
   },'移出'),
   discard:()=>modal('还原示例','<p>放弃这份示例的全部草稿修改。已保存到角色仓库的定义会保留。</p>',()=>{rememberRevision('还原示例前');applyFiles(g.initial,Object.keys(g.initial)[0])},'还原'),
   drop:()=>modal('删除草稿','<p>删除当前项目中的 '+g.files.length+' 份草稿文件。这个操作无法撤销。</p>',()=>{
     srHistory.drop(projectKey(g));srProjects.splice(srIndex,1);srIndex=1;srTab=0;goEditor()
   },'删除草稿')
 }
 for(const [key,fn] of Object.entries(actions)){
   const button=dlog.querySelector('[data-do="proj-'+key+'"]')
   if(button)button.onclick=()=>{dlog.close();fn()}
 }
}
function convertFile(){
 const from=srName(),lang=srFileLang()==='srz'?'sre':'srz'
 const file=from.replace(/\.sr[ez]$/i,'.'+lang)
 if(srProject().files.some(f=>f.toLowerCase()===file.toLowerCase()))return toast('已经有同名文件，请先重命名。')
 try{
   const code=srDialect(from,srDraft()[from],lang)
   const files=Object.fromEntries(Object.entries(projectFiles()).map(([f,s])=>f===from?[file,code]:[f,s]))
   modal('转换为 '+lang.toUpperCase(),'<p>仅转换当前文件的语法和标准接口。字符串、注释、变量名与自定义函数名保持原样。</p><div class="sourcePreview"><b>'+esc(file)+'</b><pre>'+esc(code)+'</pre></div>'+
     '<div id="dialectStatus" class="checkNotice">正在检查整个项目…</div>',()=>{
       rememberRevision('转换前 · '+from)
       const pos=offsets.get(offsetKey())||0
       offsets.set(projectKey(srProject())+'|'+file,pos)
       applyFiles(files,file)
     },'应用转换')
   const ok=dlog.querySelector('[data-do=confirm]'),result=$('#dialectStatus')
   ok.disabled=true
   const task=checkFiles(files,data=>{
     if(!result.isConnected)return
     ok.disabled=!!data.error;result.classList.toggle('warning',!!data.error)
     result.textContent=data.error||'✓　项目检查通过'
   })
   dlog.addEventListener('close',()=>{if(!dlog.open||!result.isConnected)task.terminate()},{once:true})
 }catch(e){fail(e.message)}
}
function switchProject(g){
 const starting=!!g.record.paused
 modal(starting?'启用项目':'停用项目',srPublished(g.record)?'<p>'+esc(g.record.title)+(starting?' 将对其他项目可用。':' 将从演算中移除。仍有项目引用时将保留原状态。')+'本地源码和草稿会保留。</p>':'<p>「'+esc(g.record.title)+'」有 '+g.record.ids.length+' 名角色。'+
  (starting?'演算会重新加载上次保存的版本。':'演算会恢复同编号的内置版本。没有内置版本的角色将暂时无法出战，含有这些角色的当前队伍可能被重置。')+
  ' 角色定义、草稿和已保存的配装都会保留。</p>',()=>{
   const apply=async()=>{
     try{
       const all=srVault.read(),old=all.find(p=>p.key===g.record.key)
       if(!old||old.version!==g.record.version||!!old.paused!==starting)throw Error('项目已变化，请重新打开。')
       const after=all.map(p=>p===old?{...p,paused:!starting}:p)
       if(!starting&&srPublished(old)){
         const users=srWorkspace(all,DATA.srLib).users(old.key)
         if(users.length)throw Error('使用中，无法停用 · '+users.map(x=>x.title).join('、'))
       }
       await checkVault(after)
       srVault.commit(all,after)
       g.record.paused=!starting
       keepPosition();draw();toast(starting?'已重新启用上次保存的定义':'项目已停用，可在项目操作中重新启用')
     }catch(e){toast(e.message)}
   }
   if(starting)checkFiles(g.record.files,data=>data.error?fail(data.error):apply())
   else apply()
  },starting?'启用项目':'停用项目')
}
function resetFile(){
 const g=srProject(),file=srName(),base=g.record?.files||g.initial
 if(!base||!Object.hasOwn(base,file))return
 modal('还原当前文件','<p>用'+(g.record?'上次保存的':'内置')+'版本覆盖「'+esc(file)+'」的草稿。可以按 Ctrl Z 撤销。</p>',()=>{
   srEditor.insert(base[file],0,srDraft()[file].length);srEditor.jump(1,1)
 })
}
function helpActions(){
 const layoutTips=[['F1','查询光标下的规则或选中的文字'],['Ctrl P','按名字查找当前项目内的定义'],['Alt Z','切换自动换行'],['拖拽分隔线','调整两侧宽度，双击复原']]
 const rows=[['Ctrl Space','补全关键词、函数与当前作用域符号'],['Ctrl Shift Space','查看调用参数'],['F12','跳到定义，也可按住 Ctrl 点击'],['Shift F12','查找符号在项目中的引用'],['F2','重命名项目中的符号'],['Ctrl F / H','查找与替换'],['Ctrl Shift P','项目操作'],['Ctrl Enter','检查整个项目'],['Ctrl S','保存可用于演算的角色定义']]
 modal('编写规则','<div class="keyGuide">'+[...rows,...layoutTips].map(([key,text])=>'<kbd>'+key+'</kbd><span>'+text+'</span>').join('')+'</div><p>一个文件声明一个角色、命途或库。用「引用」引入模块名，用「继承」沿用原型。技能介绍随源码生成。演算使用上一次保存成功的定义。</p>'+
 '<div class="sourcePreview"><b>一个独立的派生角色</b><pre>'+esc('角色 试作 "my_herta" 继承 "1401" {\n  名称 "大黑塔 · 试作"\n  当 战斗开始 { 恢复能量(自身, 10, 固定: 真) }\n}')+'</pre></div>')
}
function downloadText(name,body,type='text/plain'){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([body],{type:type+';charset=utf-8'}));a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),1500)
}
function exportDialog(){
 const png=typeof LittleicaPNG!=='undefined'
 let project,external
 try{
   const pack=srBundleProject({files:projectFiles(),key:srProject().record?.key},srVault.read(),DATA.srLib)
   validProject(pack.files)
   project={format:'littleica.project/1',files:pack.files,...(pack.shared.length?{shared:pack.shared}:{})}
   external=pack.imports
 }catch(e){
   return modal('依赖未补齐','<p>'+esc(e.message)+'</p><p>仍可保留当前草稿，文件里不含缺少的库。</p>',()=>{
     downloadText(projectFilename(srProject().name)+'.project.json',JSON.stringify({format:'littleica.project/1',files:projectFiles()},null,2),'application/json')
   },'导出草稿')
 }
 const meta=projectInfo(srIndex)
 const collection=srProject().record&&!srProject().record.paused&&!modified()
 modal('导出项目','<p>完整项目包含 '+Object.keys(project.files).length+' 份源文件。'+(external.length?'已打包共享依赖「'+esc(external.join('、'))+'」的当前版本。':'')+'接收方仍需匹配的内置原型。出战配置与 API 设置不会导出。</p>'+
   '<div class="fileActions">'+btn('exportJSON','下载完整项目',icon('Layers3',16)+'<span>完整项目</span><small>.json</small>','fileAction')+
   btn('sourceOnly','下载当前源文件',icon('FileCode2',16)+'<span>仅当前文件</span><small>'+esc(srName())+'</small>','fileAction')+'</div>'+
   (collection?'<div class="fileActions collectionAction">'+btn('exportCollection','选择项目并导出项目集',icon('Layers3',16)+'<span>关联项目集</span><small>选择角色、装备和共享模块</small>'+icon('ChevronRight',15),'fileAction')+'</div>':'')+
   (png?'<p>PNG 卡片经压缩或转码后可能丢失脚本。请用原图分享。</p><label class="field">自选封面（可选）<input id="chooseCover" type="file" accept="image/png,image/jpeg,image/webp"></label><div class="preset">'+btn('exportCard','导出 PNG 角色卡','导出 PNG 角色卡','primary')+'</div>':''))
 if(collection)$('[data-do=exportCollection]').onclick=()=>{dlog.close();collectionDialog()}
 $('[data-do=exportJSON]').onclick=()=>{dlog.close();downloadText(projectFilename(meta.name)+'.project.json',JSON.stringify(project,null,2),'application/json')}
 $('[data-do=sourceOnly]').onclick=()=>{dlog.close();downloadText(srName(),srDraft()[srName()])}
 if(png)$('[data-do=exportCard]').onclick=()=>{
   const cover=$('#chooseCover').files[0]
   dlog.close()
   check(async data=>{
     let url
     try{

       if(cover&&(!['image/png','image/jpeg','image/webp'].includes(cover.type)||cover.size>12*1024*1024))throw Error('请选择 12 MB 以内的 PNG、JPEG 或 WebP 封面')
       if(cover)url=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('封面读取失败'));r.readAsDataURL(cover)})
       await LittleicaPNG.download(data.names[0]||meta.name,project,url||DATA.art[meta.originId])
     }catch(e){toast(e.message)}
   })
 }
}

// Column widths and wrapping are presentation preferences, never part of a
// project. Shrinking a window temporarily clamps widths without rewriting them.
const srLayout=(()=>{
 const key='littleica.studio.layout.1'
 let settings={},dispose,resize
 try{settings=JSON.parse(localStorage.getItem(key))||{}}catch{}
 if(typeof settings!=='object'||Array.isArray(settings))settings={}
 function keep(){try{localStorage.setItem(key,JSON.stringify(settings))}catch{}}
 const wrap=()=>typeof settings.wrap==='boolean'?settings.wrap:window.innerWidth<=760
 function toggle(){
   settings.wrap=!wrap();keep()
   srEditor?.wrap(wrap());srEditor?.focus()
   toast(settings.wrap?'已开启自动换行':'已关闭自动换行')
 }
 function leave(){dispose?.();dispose=resize=null}
 function sidebar(){
   const panel=$('#main')
   if(window.innerWidth<=760){
     panel.classList.toggle('showSide')
     $('#skillText')?.classList.remove('shown')
   }else{
     settings.hide=panel.classList.toggle('hideSide');keep()
     resize?.()
   }
 }
 function mount(){
   leave()
   const panel=$('#main')
   panel.classList.toggle('hideSide',!!settings.hide)
   panel.classList.remove('showSide')
   const sides=['left','right'],limits={left:[184,420],right:[278,760]},bars={}
   const current=side=>$(side==='left'?'.sideLeft':'#skillText').getBoundingClientRect().width
   const visible=side=>side==='right'?window.innerWidth>980:window.innerWidth>760&&!settings.hide
   const constrain=(side,w)=>Math.round(Math.min(limits[side][1],Math.max(limits[side][0],w)))
   const set=(side,value)=>panel.style.setProperty('--'+side+'-width',Math.round(value)+'px')
   const clear=side=>panel.style.removeProperty('--'+side+'-width')
   const gutter=side=>{
     const el=document.createElement('div'),left=side==='left',name=left?'项目文件':'技能介绍'
     el.className='srGrip '+side;el.tabIndex=0;el.title='拖动调整'+name+'宽度，双击复原'
     el.setAttribute('role','separator');el.setAttribute('aria-label',name+'宽度')
     el.setAttribute('aria-orientation','vertical')
     el.setAttribute('aria-valuemin',limits[side][0])
     const update=w=>{settings[side]=constrain(side,w);resize(side)}
     const reset=()=>{delete settings[side];resize();keep()}
     el.ondblclick=reset
     el.onkeydown=e=>{
       if(e.key==='Home'){e.preventDefault();reset();return}
       if(!['ArrowLeft','ArrowRight'].includes(e.key))return
       e.preventDefault();update(current(side)+(left=== (e.key==='ArrowRight')?1:-1)*(e.shiftKey?40:12));keep()
     }
     let start
     el.onpointerdown=e=>{
       if(e.button!==0)return
       el.setPointerCapture(e.pointerId);start={x:e.clientX,w:current(side)}
       panel.classList.add('dragging')
     }
     el.onpointermove=e=>{
       if(start&&el.hasPointerCapture(e.pointerId)&&e.clientX!==start.x)update(start.w+(e.clientX-start.x)*(left?1:-1))
     }
     el.onlostpointercapture=()=>{start=null;panel.classList.remove('dragging');keep()}
     panel.append(el)
     return el
   }
   for(const side of sides)bars[side]=gutter(side)
   resize=priority=>{
     for(const side of sides)clear(side)
     const room=panel.clientWidth-404
     const w={}
     for(const side of sides)w[side]=visible(side)?constrain(side,Number.isFinite(settings[side])?settings[side]:current(side)):0
     for(const side of priority==='left'?['left','right']:['right','left']){
       if(!w[side])continue
       w[side]=constrain(side,Math.min(w[side],room-w[side==='left'?'right':'left']))
       set(side,w[side])
     }
     for(const side of sides){
       bars[side].hidden=!visible(side)
       bars[side].setAttribute('aria-valuenow',w[side])
       bars[side].setAttribute('aria-valuemax',Math.min(limits[side][1],room-w[side==='left'?'right':'left']))
     }
     srEditor?.wrap(wrap())
   }
   resize()
   const off=e=>{
     if(panel.classList.contains('showSide')&&!e.target.closest('.sideLeft,[data-do=outline]'))panel.classList.remove('showSide')
     if(!e.target.closest('#skillText,[data-do=about]'))$('#skillText')?.classList.remove('shown')
   }
   panel.addEventListener('pointerdown',off)
   window.addEventListener('resize',resize)
   dispose=()=>{
     window.removeEventListener('resize',resize)
     panel.removeEventListener('pointerdown',off)
     for(const side of sides){clear(side);bars[side].remove()}
     panel.classList.remove('showSide','hideSide','dragging')
   }
 }
 return {mount,leave,toggle,sidebar,get wrap(){return wrap()}}
})()

function collectionDialog(){
 try{
   const current=srProject().record,records=srVault.read(),graph=srWorkspace(records,DATA.srLib)
   if(!current||modified()||!graph.live.some(p=>p.key===current.key&&p.version===current.version))throw Error('请先保存当前项目')
   const chosen=new Set([current.key])
   if(srPublished(current))for(const p of graph.users(current.key))chosen.add(p.key)
   const labels={equipment:'装备',library:'规则库',role:'角色'}
   let snapshot
   modal('导出关联项目集','<p>选择要分享的已保存版本。依赖会自动加入，项目各自保留独立文件。草稿、实例、战斗记录与 API 设置均不导出。</p>'+
     '<div class="srCollect" id="collectionList"></div><div id="collectionStatus" class="checkNotice" role="status"></div>',()=>{
       try{
         if(!snapshot||JSON.stringify(records)!==JSON.stringify(srVault.read()))throw Error('项目已更新，请重新选择。')
         downloadText(projectFilename(current.title)+'.collection.json',JSON.stringify(snapshot.doc),'application/json')
       }catch(e){toast(e.message)}
     },'下载项目集')
   const ui=$('#collectionList'),footer=$('#collectionStatus'),save=dlog.querySelector('[data-do=confirm]')
   ui.innerHTML=graph.live.map((p,i)=>'<label><input type="checkbox" data-include="'+i+'">'+
     '<small>'+labels[p.kind||'role']+'</small><span>'+esc(p.title)+'</span><em></em></label>').join('')
   function refresh(){
     snapshot=null;save.disabled=true
     try{
       snapshot=srCollectProjects(records,chosen,DATA.srLib)
       save.disabled=false;footer.classList.remove('warning')
       footer.textContent=snapshot.list.length+' 个项目　·　'+snapshot.list.reduce((n,p)=>n+Object.keys(p.files).length,0)+' 份源文件'
     }catch(e){footer.textContent=e.message;footer.classList.add('warning')}
     for(const input of ui.querySelectorAll('[data-include]')){
       const p=graph.live[+input.dataset.include],root=p.key===current.key
       const dep=!chosen.has(p.key)&&snapshot?.list.includes(p)
       input.checked=chosen.has(p.key)||!!dep
       input.disabled=root||!!dep
       input.parentElement.querySelector('em').textContent=root?'当前项目':dep?'自动依赖':modifiedRecord(p)?'仅已保存版':''
     }
   }
   const modifiedRecord=p=>srProjects.some(g=>g.record?.key===p.key&&modified(g))
   ui.onchange=e=>{
     const p=graph.live[+e.target.dataset.include]
     if(e.target.checked)chosen.add(p.key);else chosen.delete(p.key)
     refresh()
   }
   refresh()
 }catch(e){toast(e.message)}
}
