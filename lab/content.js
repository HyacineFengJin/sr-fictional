// Keep data ownership separate from hand-authored mechanics. No dynamic script execution here.
const importedRules={}, importedProfiles={}, importedFoes=[], importedStages=[]
const relicPanels={}
function insertUnique(table,id,item){
 if(!/^\d+$/.test(id)||Object.hasOwn(table,id))throw Error('重复或非法编号 '+id)
 table[id]=item
}
for(const p of additions){
 for(const [key,item] of Object.entries(p.newRules||{})){
   if(!/^[a-z][a-z0-9_]*$/.test(key)||Object.hasOwn(ruleLabels,key)||!item.name||!item.desc)throw Error('关卡特性重复或缺少说明 '+key)
   ruleLabels[key]=item.name
   importedRules[key]=item.desc
 }
 if(p.cone)insertUnique(cones,p.id,p.cone)
 if(p.relic){
   const {name,pieces,help,panel}=p.relic
   insertUnique(relics,p.id,name)
   insertUnique(relicHelp,p.id,help)
   for(const [k,n] of Object.entries(pieces))insertUnique(pieceNames,k,n)
   relicPanels[p.id]=panel
 }
 if(p.binding){
   insertUnique(enemyScripts,p.id,p.binding)
 }
 if(p.period)insertUnique(arbitrationNames,String(p.period),p.title)
}
for(const p of additions){
 if(p.kit){
   const {id,profile,kit,minor}=p,g=kit.gear
   if(!cones[g.cone])throw Error(id+' 缺少光锥 '+g.cone+'，先导入 cone-'+g.cone+' 或在来源文件改用已支持的光锥')
   if(cones[g.cone].path!==profile.path||!relics[g.outer]||!relics[g.inner])throw Error(id+' 的配装缺失或命途不符 '+JSON.stringify(g))
   insertUnique(kits,id,kit)
   insertUnique(traceStats,id,minor)
   insertUnique(importedProfiles,id,{...profile,kit})
   const rand=rollStream('role-'+id)
   insertUnique(rolledSets,id,p.pieces||suggestedMains(id).map((main,slot)=>drawPiece({slot,main,set:slot<4?g.outer:g.inner},rand)))
 }
 if(p.foe)importedFoes.push(p.foe)
 for(const s of p.stages||[])importedStages.push(stageCopy(s))
}
for(const e of [...importedFoes,...importedStages.flatMap(s=>stageWaves(s).flat())]){
 for(const t of [e,...(e.reserve||[])]){
   if(!t.script&&Object.hasOwn(enemyScripts,t.monsterId)&&(t.bars||[]).length<enemyScripts[t.monsterId].phases)t.script=t.monsterId
 }
}
