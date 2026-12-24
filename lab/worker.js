// Each saved project is an isolated module graph. Only declared role IDs
// enter the simulator registry. Library names may overlap across projects.
function installProjects(data){
 const meta=srInstall(data.srLib||{},data.srNative)
 const ids=new Set(),paths=new Set()
 for(const project of data.projects||[]){
   const files=project.files
   const native=Object.fromEntries(Object.entries(data.srNative||{}).filter(([f,s])=>{
     const base=srParse(f,s)
     return Object.values(files).some(text=>text.includes(base.name))
   }))
   const result=srInstall({...data.srLib,...files},native,true)
   if(!result.roles.length)throw Error('项目中没有角色定义')
   for(const id of result.roles){
     if(ids.has(id))throw Error('重复角色编号 '+id)
     ids.add(id)
   }
   for(const path of result.paths){
     if(paths.has(path))throw Error('重复命途 '+path+'，请将同命途角色放在同一项目')
     paths.add(path)
   }
   Object.assign(meta.kitAliases,result.kitAliases)
   Object.assign(meta.kitData,result.kitData)
   meta.roles.push(...result.roles);meta.paths.push(...result.paths)
 }
 return meta
}
self.onmessage=({data})=>{
 try{
  const sre=installProjects(data)
  const list=catalogList(roles,defaults)
  if(data.type==='srCheck'){
    const details=list.filter(r=>sre.roles.includes(r.id))
    return postMessage({sre,list:details,builds:details.map(defaultBuild)})
  }
  if(data.type==='catalog')postMessage({list,sre})
  else if(data.type==='axis')postMessage(data.axis.format?replayAxis(data.axis,[data.cfg]):{cfg:data.cfg,result:simulate(data.cfg)})
  else if(data.type==='affinity'){
    const trials=data.configs.map(c=>{
      const r=simulate(c),unit=r.initial.units[0]
      const rows=[]
      let personal=0
      for(const [i,x] of r.rows.entries()){
        for(const h of x.hits)if(h.owner===unit.uid)personal+=h.value
        if(x.uid!==unit.uid)continue
        const y=x.after,u=y.units[0]
        rows.push({i,av:x.av,name:x.label,kind:x.kind,damage:x.damage,energy:u.energy,sp:y.shared.sp,
          progress:u.state.追击进度,inspiration:u.state.灵感,answer:u.state.谜底,marks:y.foes.map(e=>e.hp>0?e.effects.find(z=>z.name==='解读'&&z.by===unit.uid)?.layers??0:'–').join(' / ')})
      }
      return {rows,total:r.total,personal,reason:r.reason,av:r.av,clear:r.cleared}
    })
    postMessage({trials})
  }
  else if(data.type==='compare'){
    const results=data.configs.map(c=>{
      const r=simulate(c,true),first=r.rows.find(x=>x.kind==='终结技')
      return {sum:r.total,first:first?[first.actor,first.av]:null,turns:r.rows.filter(x=>x.kind==='额外回合').length,
        early:r.rows.filter(x=>x.av<1e-8).reduce((v,x)=>v+x.damage,0),av:r.av,reason:r.overtime&&r.cleared?'超时击败':r.reason,resultTime:r.resultTime}
    })
    postMessage({results})
  }
  else postMessage({result:simulate(data.cfg)})
 }catch(err){postMessage({error:err.message})}
}
