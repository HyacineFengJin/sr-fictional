// One local, versioned definition store. A draft never becomes active until
// the complete role project passes compilation and the write succeeds.
const studioSite=document.documentElement.hasAttribute('data-littleica')
const studioLinks=studioSite?{workshop:'index.html',battle:'battle.html'}:{workshop:'ide.html',battle:'index.html'}
const srVault=(()=>{
 const key='star-lab:characters:2',route='star-lab:route:2:'
 const rev=()=>crypto.randomUUID?.()??Date.now()+'-'+crypto.getRandomValues(new Uint32Array(2)).join('-')
 function read(){
   const saved=JSON.parse(localStorage.getItem(key)||'[]')
   if(!Array.isArray(saved)||saved.some(r=>!r?.key||!Array.isArray(r.ids)||!r.files))throw Error('本地角色库格式异常')
   return saved
 }
 function commit(before,after){
   if(JSON.stringify(read())!==JSON.stringify(before))throw Error('另一页面刚刚修改了角色库，请重新打开此角色')
   localStorage.setItem(key,JSON.stringify(after))
 }
 function pack(record){
   const all=read(),old=all.find(x=>x.key===record.key)
   if(old?.version!==record.version)throw Error('该项目已在另一页面更新，请先重新打开')
   const clash=all.find(it=>it.key!==record.key&&it.ids.some(id=>record.ids.includes(id)))
   if(clash)throw Error('编号已由「'+clash.title+'」使用。请打开该角色修改，或为新角色另取编号')
   if(old&&old.ids.some(id=>!record.ids.includes(id)))throw Error('编辑已有角色时请保留原编号。新编号请另存为新角色')
   const duplicate=all.find(x=>x.key!==record.key&&x.paths?.some(p=>record.paths?.includes(p)))
   if(duplicate)throw Error('与「'+duplicate.title+'」重复定义了同一命途。请只在一个独立项目里声明，用「引用模块」复用')
   const next={...record,key:record.key||rev(),version:rev()}
   return {all,next,after:old?all.map(it=>it===old?next:it):[...all,next]}
 }
 // Route context is tab-local. Only the saved role key travels between views.
 function send(to,context){
   const slot=route+to
   sessionStorage.setItem(slot,JSON.stringify(context))
   location.assign(to==='ide'?studioLinks.workshop+(context.edit?'#ide':'#home'):studioLinks.battle)
 }
 function take(to){
   try{
     const slot=route+to,raw=sessionStorage.getItem(slot)
     sessionStorage.removeItem(slot)
     return raw?JSON.parse(raw):null
   }catch{return null}
 }
 return {read,commit,pack,send,take,key,rev}
})()
