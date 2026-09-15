import {normalSkillCap,sourceLevel} from './levels.js';
import {copy,uid,blankEntry,instance,renderEntry,organizeTraces,findDef} from './engine.js';
import {pageTerms,entryParts} from './presentation.js';

export function organizeArchiveEdits(saved,roster){
 const result=copy(saved);
 for(const c of roster.characters)for(const m of c.modules){
   if(result[m.id]){Object.assign(result[m.id],{category:m.category,kind:m.kind,traceKind:m.traceKind,layout:m.layout});continue;}
   if(m.layout!=='stat-summary'||!m.sourceNodes.some(n=>saved[n.id]))continue;
   const state={character:{name:c.name},skills:[],traces:[],eidolons:[],terms:[],customBlocks:[],overrides:{},companions:[],activeCategory:'traces'};
   for(const n of m.sourceNodes){
     const unit=n.property==='SpeedDelta'?'':'%',value=Number((n.value*(unit?100:1)).toFixed(6));
     const module=saved[n.id]||{id:n.id,name:n.name,variant:m.variant,kind:'属性行迹',category:'traces',blocks:[{id:uid(),name:n.name,template:n.name+'提高'+value+unit+'。',fields:{},siteTerms:[]}]};
     const p=modulePreview(c,module,'1');p.entry.kind='属性行迹';state.traces.push(p.entry);state.customBlocks.push(...p.module.blocks);
   }
   organizeTraces(state);const summary=state.traces[0];
   result[m.id]={...copy(m),blocks:summary.nodes.map(n=>{const d=copy(findDef(state,[],n.blockId));d.source=m.id;d.sourceCategory='traces';return d;})};
 }
 return result;
}

export function hydrateSourceTerms(state,roster,catalog) {
  for(const d of state.customBlocks||[]){
    if(d.siteTerms!==undefined||!d.sourceCharacterId)continue;
    const c=roster.characters.find(c=>c.id===d.sourceCharacterId);
    const m=c?.modules.find(m=>m.id===d.source);
    const original=m?.blocks.find(b=>b.template===d.template)||catalog.candidates.find(b=>b.source===d.source&&b.template===d.template);
    if(original)d.siteTerms=copy(original.siteTerms||[]);
  }
  return state;
}

export function moduleAtLevel(module,level=null,special=false) {
  level=sourceLevel(module,level,special);
  const result=copy(module);
  for(const def of result.blocks)for(const field of Object.values(def.fields)) {
    if(Object.hasOwn(field.valuesByLevel||{},level))field.default=field.valuesByLevel[level];
  }
  return result;
}
export function sourceEntry(character,module,level=null,special=false) {
  level=sourceLevel(module,level,special);
  const normalMax=module.category==='skills'?normalSkillCap(module.kind):1;
  const sourceMax=Math.max(normalMax,...(module.levels||[]).map(Number));
  const e={...blankEntry(module.kind),id:module.id.replaceAll('/','.'),name:module.name,locale:module.locale||'zh',level:Number(level),normalMaxLevel:normalMax,specialLevel:special,maxLevel:special?sourceMax:normalMax,sourceMaxLevel:sourceMax,
    owner:module.owner?.kind==='memosprite'?module.owner.id:'character',form:module.locale==='en'?(module.variant==='base'?'Base':'Enhanced '+module.variant.split(':')[1]):module.variant==='base'?'基础':'强化 '+module.variant.split(':')[1],
    rank:module.rank??null,traceKind:module.traceKind??null,layout:module.layout??null,sourceModuleIds:copy(module.sourceModuleIds||[]),sourceCharacterId:character.id,sourceVariant:module.variant,sourceModuleId:module.id,sourceURL:character.source,nodes:module.blocks.map(d=>({...instance(d),statSource:'character'}))};
  const raw=module.metadata||{};
  e.energy.gain=raw.sp_base??null;e.energy.cost=module.kind==='终结技'?character.stats.energy_max:null;
  e.skillPoints.gain=raw.bp_add??null;e.skillPoints.cost=raw.bp_need>=0?raw.bp_need:null;
  e.participation=raw.elation_priority_value??null;
  if(raw.show_stance_list){e.toughness.status='specified';e.toughness.entries=raw.show_stance_list.map((v,i)=>({target:['primary','all','adjacent'][i],amount:v/3,basis:'per_target_total',hits:null}));}
  return e;
}
export function modulePreview(character,module,level=null,special=false) {
  const resolved=moduleAtLevel(module,level,special),entry=sourceEntry(character,resolved,level,special);
  const state={character:{name:character.name,...character},skills:[],traces:[],eidolons:[],terms:[],customBlocks:resolved.blocks,overrides:{},companions:character.companions};
  state[module.category]=[entry];
  return{state,entry,module:resolved};
}
export function copyModuleInto(state,character,module,catalog,level=null,special=false) {
  level=sourceLevel(module,level,special);
  const {state:preview,entry,module:resolved}=modulePreview(character,module,level,special);
  const text=renderEntry(preview,[],entry);
  const usedTerms=pageTerms(preview,catalog,[entryParts(preview,[],entry)],[{id:character.id,variant:module.variant,level}]);
  entry.id=uid();entry.nodes=[];
  for(const source of resolved.blocks){const def=copy(source);def.id=uid();def.status='local';def.sourceCharacterId=character.id;def.sourceVariant=module.variant;def.sourceLevel=String(level);
    state.customBlocks.push(def);entry.nodes.push({...instance(def),statSource:'character'});}
  if(module.owner?.kind==='memosprite'){
    let companion=state.companions.find(c=>c.source_id===module.owner.id);
    if(!companion){const source=character.companions.find(c=>c.id===module.owner.id);companion={id:uid(),name:module.owner.name,kind:'memosprite',source_id:module.owner.id,attributes:{hp_formula:JSON.stringify(source?.stat_formulas_raw||{}),speed_formula:source?.stat_formulas_raw?.speed_base||'',duration:''}};state.companions.push(companion);}
    entry.owner=companion.id;
  }
  for(const t of usedTerms)if(!state.terms.some(x=>x.source_term_id===t.id))state.terms.push({id:uid(),name:t.name,description:t.description,kind:'other',source_term_id:t.id,source_character_name:t.scope,definition_status:t.status,source_description:t.description});
  state[module.category].push(entry);state.activeCategory=module.category;state.activeId=entry.id;
  return entry;
}
export function characterDraft(character,modules,catalog,variant='base',levels={},specialLevels={}) {
  const state={format:'starforge-workbench',version:1,catalogVersion:catalog.version,contentLocale:character.locale||'zh',character:{name:character.name,path:character.path,element:character.element,rarity:character.rarity,stats:copy(character.stats),portrait:character.portrait},
    sourceCharacterId:character.id,skills:[],traces:[],eidolons:[],companions:[],terms:[],systems:[],customBlocks:[],overrides:{},activeCategory:'skills',activeId:null};
  for(const m of modules.filter(m=>m.variant===variant))copyModuleInto(state,character,m,catalog,levels[m.id],!!specialLevels[m.id]);
  state.activeCategory='skills';state.activeId=state.skills.find(e=>e.kind==='战技')?.id||state.skills[0]?.id;
  return state;
}
