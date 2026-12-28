// Read-only presentation data used for names, parameter labels and text.
// All executable role rules are supplied separately as SRE/SRZ documents.
export function roleCatalog(lab){
 return Object.values(lab.catalog).map(({id,name,path,element,energy,start,state,stats,fields,coverage})=>{
   const {white,params,boosts,ranks}=lab.kits[id]
   return {id,name,path,element,energy,start,state,stats,fields,white,params,boosts,ranks,coverage}
 })
}
// A small parameter-only overlay is still useful for older saved projects.
export function hostFile(r,skills){
 const src=['引用 战斗','',`角色 角色${r.id} "${r.id}" 继承 "${r.id}" {`,
   '  名称 '+JSON.stringify(r.name),'  命途 '+JSON.stringify(r.path),'  属性 '+JSON.stringify(r.element),
   '  基础属性 {'+r.white.map((x,i)=>['生命','攻击力','防御力','速度'][i]+': '+x).join(', ')+'}']
 if(r.energy)src.push('  能量 '+r.energy+' 初始 '+r.start)
 src.push('','  // 沿用内置机制。每行是一项参数，各列依次对应技能等级。')
 for(const code of Object.keys(r.params).sort()){
   const table=r.params[code],skill=skills.find(s=>s.code===code)
   if(!table[0]?.length)continue
   src.push('', '  // '+(skill?skill.kind+' · '+skill.title:'参数表 '+code))
   table[0].forEach((_,i)=>src.push('  技能参数 "'+code+'" '+i+' {'+table.map(row=>row[i]).join(', ')+'}'))
 }
 src.push('','  // 可在这里追加事件、被动，或直接声明替换的招式。','}','')
 return src.join('\n')
}
