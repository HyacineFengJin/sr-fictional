// The worker resolves each use to an actual definition after type checking.
// Source offsets are only valid for that exact, immutable project revision.
async function referenceDialog(renameNow=false){
 if(!latest)return check(()=>referenceDialog(renameNow))
 const files=projectFiles(),file=srName(),offset=srEditor.selection.from,key=projectKey(srProject())
 const g=srProject(),record=g.record,snapshot=latest
 let scope=null
 if(record&&!record.paused&&!modified(g)){
   const records=srVault.read()
   if(records.some(x=>!x.paused&&srPublished(x))){
     try{
       if(!records.some(x=>x.key===record.key&&x.version===record.version))throw Error('项目已在其他窗口更新，请先重新打开。')
       const refs=await checkVault(records,record.key)
       if(latest!==snapshot||g!==srProject()||modified(g)||file!==srName()||dlog.open)return
       scope={records,focus:record.key,refs}
       records.forEach((p,i)=>{
         if(p.paused||p.key===record.key)return
         for(const [path,src] of Object.entries(p.files))files[i+'/'+path]=src
       })
     }catch(e){return toast('检查引用失败 · '+e.message)}
   }
 }
 const label=at=>at.project&&at.project!==scope?.focus?
   scope.records.find(r=>r.key===at.project).title+' / '+at.path:at.file
 const rename=d=>{
   if(scope&&[d.at,...d.uses].some(at=>at.project!==scope.focus))return renameShared(d,files,scope)
   renameSymbol(d,projectFiles(),key)
 }
 const titles={resource:'资源',signal:'信号',status:'状态',fn:'函数',scale:'成长',constant:'参数',battleFn:'战斗函数',battleValue:'战斗变量'}
 const phase={resource:2,signal:1,status:0,fn:5,scale:3,constant:4,battleFn:6,battleValue:7}
 const symbols=(scope?.refs||latest.refs).slice().sort((a,b)=>phase[a.k]-phase[b.k]||b.uses.length-a.uses.length)
 const sites=d=>[d.at,...d.uses]
 const found=symbols.findIndex(d=>sites(d).some(at=>at.file===file&&offset>=at.start&&offset<=at.end))
 if(!symbols.length){
   return modal('引用关系','<p>此项目还没有公开在文件里的定义。添加资源、状态、信号、成长、参数或函数后，就能在这里查看它们被哪些规则使用。</p>')
 }
 let selected=found>=0?found:0
 if(renameNow&&found>=0)return rename(symbols[found])
 modal(scope?'引用关系 · 已启用项目':'引用关系',
   '<div class="refShell"><aside><div class="refFilter">'+icon('Search',14)+
   '<input id="refFilter" type="search" placeholder="搜索名称或文件" aria-label="搜索定义"></div><div id="refNames"></div></aside>'+
   '<section id="refDetail"></section></div>')
 const search=$('#refFilter'),detail=$('#refDetail'),names=$('#refNames')
 const chip=(name,kind)=>'<small class="refKind '+kind+'">'+esc(name)+'</small>'
 function list(){
   const filter=search.value.trim().toLowerCase()
   names.innerHTML=symbols.map((d,i)=>[d.name,label(d.at),d.module,titles[d.k]].join(' ').toLowerCase().includes(filter)?
    '<button class="refChoice" data-symbol="'+i+'" aria-pressed="'+(selected===i)+'">'+chip(titles[d.k],d.k)+'<span>'+esc(d.name)+'</span><small>'+d.uses.length+'</small></button>':'').join('')||'<p>未找到定义</p>'
 }
 function draw(i){
   selected=i;list()
   names.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})
   const d=symbols[selected],spots=sites(d)
   const order={发出:1,监听:2,施加:1,增加:1,赋值:1,读取:2,读层数:2,消耗:3,扣除:3,移除:3}
   const uses=[...d.uses].sort((a,b)=>(order[a.kind]||4)-(order[b.kind]||4))
   const preview=at=>{
     const src=files[at.file]
     const start=Math.max(at.start-48,src.lastIndexOf('\n',at.start-1)+1)
     const stop=src.indexOf('\n',at.end)
     const end=Math.min(at.end+84,stop<0?src.length:stop)
     return esc(src.slice(start,at.start).trimStart())+'<mark>'+esc(d.name)+'</mark>'+esc(src.slice(at.end,end))
   }
   const row=(at,display,kind)=>'<button class="refAt" data-ref="'+spots.indexOf(at)+'"><span>'+
     '<i>'+esc(kind||at.kind)+'</i><b>'+esc(display||at.context)+'</b><small>'+esc(label(at))+'　L'+at.line+'</small></span>'+
     '<code>'+preview(at)+'</code></button>'
   const summary=[d.cap!=null?'上限 '+d.cap:'',d.turns?'持续 '+d.turns+' 回合':''].filter(Boolean).join(' · ')
   detail.innerHTML='<div class="refTitle">'+chip(titles[d.k],d.k)+'<strong>'+esc(d.name)+'</strong>'+
    btn('renameSymbol','重命名并检查引用 · F2',icon('Pencil',14)+'重命名','link end')+'</div>'+
    row(d.at,d.module+(summary?' · '+summary:''),'定义')+
    '<div class="refDivider">引用 '+uses.length+' 处　·　'+new Set(uses.map(x=>x.file)).size+' 份文件</div>'+
    '<div class="refRows">'+(uses.map(r=>row(r)).join('')||'<p>尚未在当前项目中引用。外部接口仍可能使用此名称。</p>')+'</div>'
   detail.onclick=e=>{
     if(e.target.closest('[data-do=renameSymbol]')){dlog.close();rename(d);return}
     const row=e.target.closest('[data-ref]');if(!row)return
     const x=spots[Number(row.dataset.ref)]
     if(scope&&x.project!==scope.focus){
       const target=srProjects.find(p=>p.record?.key===x.project)
       if(!target||target.draft[x.path]!==files[x.file])return toast('被引用项目有其他修改，请先检查其草稿。')
       dlog.close();goModule(x.project,x.path,x.line,x.col);return
     }
     if(key!==projectKey(srProject())||srDraft()[x.file]!==files[x.file])return toast('草稿已变化，请重新查询。')
     dlog.close();jump(x.line,x.col,x.file)
   }
 }
 names.onclick=e=>{const node=e.target.closest('[data-symbol]');if(node)draw(Number(node.dataset.symbol))}
 search.oninput=()=>{list();const first=names.querySelector('[data-symbol]');if(first&&!names.querySelector('[aria-pressed=true]'))draw(Number(first.dataset.symbol))}
 search.onkeydown=e=>{
   if(e.key==='Enter'&&!e.isComposing){e.preventDefault();detail.querySelector('[data-ref]')?.click()}
 }
 draw(selected);search.focus()
}
function srRename(ref,files,value){
 const next={...files},groups=new Map()
 if(!/^[\p{L}_][\p{L}\p{N}_]*$/u.test(value)||value.length>80)throw Error('名称以中文、字母或下划线开头，只能包含这些字符与数字。')
 if(value===ref.name)throw Error('请填写一个新名称。')
 for(const s of [ref.at,...ref.uses]){
   if(!groups.has(s.file))groups.set(s.file,[])
   groups.get(s.file).push(s)
 }
 for(const [file,items] of groups){
   const src=files[file]
   let text='',start=0
   for(const pos of items.sort((a,b)=>a.start-b.start)){
     if(pos.start<start||src.slice(pos.start,pos.end)!==ref.name)throw Error('源码已变化，请重新检查。')
     // Preserve the external key of a shorthand record, e.g. {bonus}.
     text+=src.slice(start,pos.start)+(pos.shorthand?ref.name+': ':'')+value;start=pos.end
   }
   next[file]=text+src.slice(start)
 }
 return next
}
function renameSymbol(ref,files,key){
 const grouped=new Map(),old=ref.name
 for(const at of [ref.at,...ref.uses])grouped.set(at.file,(grouped.get(at.file)||0)+1)
 let candidate,task,timer
 const name=srName()
 const note=ref.k==='resource'?'已保存实例的初始资源和先前导出的行动轴不会随之更名。':ref.k==='status'?'状态名称会改变。用字符串查询旧名称的规则需要手动检查。':ref.published||ref.k==='signal'?'其他项目或外部奇缘接口引用的旧名称需要手动检查。':''
 modal('重命名「'+old+'」',
   '<label class="field">项目内的新名称<input id="renameTo" maxlength="80" autocomplete="off" value="'+esc(old)+'"></label>'+
   '<p>共 '+(1+ref.uses.length)+' 处。只替换关联到此定义的标识符，保留字符串、注释和其他模块内的同名定义。'+note+'</p>'+
   '<div class="refAffected">'+[...grouped].map(([f,n])=>'<span>'+icon('FileCode2',14)+esc(f)+'　'+n+' 处</span>').join('')+'</div>'+
   '<div id="renameResult" class="checkNotice">填写新名称后检查项目。</div>',()=>{
     if(!candidate||projectKey(srProject())!==key||Object.keys(files).some(f=>files[f]!==srDraft()[f]))return toast('草稿已变化，请重新检查。')
     rememberRevision('重命名前 · '+old)
     applyFiles(candidate,name)
     const spot=[ref.at,...ref.uses].find(at=>at.file===name)||ref.at
     jump(spot.line,spot.col,spot.file)
     toast('已重命名 '+(1+ref.uses.length)+' 处，可在「项目操作」中还原。')
   },'应用到项目')
 const input=$('#renameTo'),status=$('#renameResult'),ok=$('[data-do=confirm]')
 ok.disabled=true
 function show(text,isError=false){status.textContent=text;status.classList.toggle('warning',isError)}
 input.oninput=()=>{
   task?.terminate();clearTimeout(timer);ok.disabled=true;candidate=null
   show('正在检查项目…')
   timer=setTimeout(()=>{
     try{
       const name=input.value.trim(),next=srRename(ref,files,name)
       task=checkFiles(next,data=>{
         if(!status.isConnected)return
         if(data.error)return show(data.error,true)
         const updated=data.refs.find(d=>d.name===name&&d.at.file===ref.at.file&&d.k===ref.k&&d.module===ref.module)
         if(!updated||updated.uses.length!==ref.uses.length)return show('引用数量不一致，未应用。',true)
         candidate=next;ok.disabled=false;show('✓　全部引用和项目检查通过')
       })
     }catch(e){show(e.message,true)}
   },180)
 }
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();ok.click()}}
 dlog.addEventListener('close',()=>{clearTimeout(timer);task?.terminate()},{once:true})
 input.focus();input.select()
}

// Cross-project renames are opt-in and always apply to a single snapshot of
// the saved workspace. No draft in another tab should become a side effect.
function renameShared(ref,files,{records,focus}){
 const sites=[ref.at,...ref.uses]
 const affected=records.filter(r=>sites.some(x=>x.project===r.key)),old=ref.name
 const current=srName(),selection=srEditor.selection.from
 const first=sites.find(a=>a.file===current&&a.start<=selection&&a.end>=selection)||
             sites.find(a=>a.file===current)||sites.find(a=>a.project===focus)
 function guard(){
   if(srProject().record?.key!==focus||JSON.stringify(srVault.read())!==JSON.stringify(records))
     throw Error('项目已更新，请重新查询引用。')
   for(const p of affected){
     const view=srProjects.find(g=>g.record?.key===p.key)
     if(!view||view.record.version!==p.version)throw Error('「'+p.title+'」版本已更改，请重新打开。')
     if(modified(view)||localStorage.getItem(recordDraft(p))!=null)
       throw Error('「'+p.title+'」有未保存的草稿。请先处理草稿。')
   }
 }
 let candidate,task,timer
 modal('重命名共享定义「'+old+'」',
   '<label class="field">新名称<input id="renameTo" maxlength="80" autocomplete="off" value="'+esc(old)+'"></label>'+
   '<p>将同时保存 '+affected.length+' 个项目的 '+sites.length+' 处修改。仅更新已启用项目里指向此定义的标识符。停用的项目、字符串、注释和已导出的文件保持原样。</p>'+
   '<div class="refAffected">'+affected.map(r=>'<span>'+icon(srPublished(r)?'Braces':'UserRound',14)+esc(r.title)+'　'+sites.filter(s=>s.project===r.key).length+' 处</span>').join('')+'</div>'+
   '<div id="renameResult" role="status" class="checkNotice">填写新名称后检查所有引用。</div>',()=>{
     try{
       if(!candidate)return
       guard()
       srVault.commit(records,candidate.after)
       for(const p of affected)srHistory.store('r:'+p.key,'跨项目重命名前 · '+old,p.files)
       keepPosition();refreshLibrary();rememberProject();draw()
       if(candidate.target)jump(candidate.target.line,candidate.target.col,candidate.target.path)
       toast('已更新 '+affected.length+' 个项目，共 '+sites.length+' 处')
     }catch(e){toast(e.message)}
   },'更新并保存 '+affected.length+' 个项目')
 const input=$('#renameTo'),status=$('#renameResult'),ok=dlog.querySelector('[data-do=confirm]')
 ok.disabled=true
 function show(text,bad=false){status.textContent=text;status.classList.toggle('warning',bad)}
 try{guard()}catch(e){show(e.message,true);input.disabled=true;return}
 input.oninput=()=>{
   task?.terminate();clearTimeout(timer);ok.disabled=true;candidate=null
   show('正在检查所有启用的项目…')

   timer=setTimeout(()=>{
     try{
       guard()
       const name=input.value.trim(),next=srRename(ref,files,name)
       const after=records.map(p=>{
         if(!affected.includes(p))return p
         const changed={...p.files}
         for(const x of sites)if(x.project===p.key)changed[x.path]=next[x.file]
         validProject(changed)
         return {...p,files:changed,version:srVault.rev()}
       })
       task=checkFiles(null,data=>{
         if(!status.isConnected)return
         if(data.error)return show(data.error,true)
         // Associate every use after shifts, including {v} -> {v: newName}.
         const offsets=new Map(),expected=new Map(),at=x=>x.file+':'+x.start
         for(const x of [...sites].sort((a,b)=>a.start-b.start)){
           const offset=(offsets.get(x.file)||0)+(x.shorthand?old.length+2:0)
           expected.set(x,x.file+':'+(offset+x.start))
           offsets.set(x.file,offset+name.length-old.length)
         }

         const d=data.refs.find(t=>t.k===ref.k&&t.name===name&&at(t.at)===expected.get(ref.at))
         const targets=new Map((d?[d.at,...d.uses]:[]).map(x=>[at(x),x]))
         if(targets.size!==sites.length||!sites.every(x=>targets.has(expected.get(x))))
           return show('引用目标发生变化，请换一个名称。',true)
         candidate={after,target:targets.get(expected.get(first))}
         ok.disabled=false;show('✓　全部引用与项目检查通过')
       },after,focus)
     }catch(e){show(e.message,true)}
   },220)
 }
 dlog.addEventListener('close',()=>{clearTimeout(timer);task?.terminate()},{once:true})
 input.focus();input.select()
}
