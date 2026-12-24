// This worker only parses and type checks definitions. No battle runner is linked.
const traceStats={},rolledSets={},defaults={cr:5,cd:50},roles=new Map()
function defineRole(d){roles.set(d.id,d)}
function defineSystem(){}
onmessage=({data})=>{
 try{
   // Only type signatures go to the editor, never the combat runtime.
   for(const r of data.hosts||[]){
     roles.set(r.id,{...r,basic:{name:r.name}})
     kits[r.id]??={white:r.white}
     kits[r.id].params=r.params
   }
   const meta=srInstall({...data.lib,...data.files},data.native,true)
   const names=meta.roles.map(id=>roles.get(id).name)
   postMessage({ids:meta.roles,paths:meta.paths,names})
 }catch(e){postMessage({error:e.message})}
}
