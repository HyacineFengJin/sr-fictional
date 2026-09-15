import {renderEntry} from './engine.js';
import {modulePreview} from './archive.js';

export const REFERENCE_PRESETS={2:{characters:24000},5:{characters:64000},8:{characters:120000}};
const textSize=e=>e.zh.text.length+e.en.text.length;
const mechanisms=[/追加攻击|Follow-Up ATK/i,/持续伤害|DoT/i,/护盾|Shield/i,/恢复.*生命|Restores HP/i,/战技点|Skill Points/i,/击破|Break/i,/生命上限|Max HP/i,/行动提前|Action Advance/i];

export function selectReferencePack(state,base,bundles,reference,scope='all',requested=5){
 const count=Object.hasOwn(REFERENCE_PRESETS,requested)?Number(requested):5,budget=REFERENCE_PRESETS[count].characters;
 const entries=['skills','traces','eidolons'].flatMap(category=>state[category].filter(e=>scope==='all'||e.id===state.activeId).map(e=>({...e,category})));
 const corpus=entries.map(e=>renderEntry(state,base,e)).join('\n'),path=state.character.path;
 const special=['记忆','欢愉'].includes(path),examples=[],selected=[],seen=new Set(),families=new Set();let size=0;
 const byId=new Map(reference.examples.map(e=>[e.id,e]));
 // Preserve exact original wording without letting old imports crowd out contemporary kits.
 for(const entry of entries){
  if(!entry.sourceModuleId||seen.has(entry.sourceModuleId))continue;
  const z=bundles.zh.roster.characters.find(c=>c.id===entry.sourceCharacterId),e=bundles.en.roster.characters.find(c=>c.id===entry.sourceCharacterId);
  const zm=z?.modules.find(m=>m.id===entry.sourceModuleId),em=e?.modules.find(m=>m.id===entry.sourceModuleId);if(!zm?.description||!em?.description)continue;
  const zp=modulePreview(z,zm,entry.level,entry.specialLevel),ep=modulePreview(e,em,entry.level,entry.specialLevel);
  const exact={...byId.get(zm.id),id:zm.id,character_id:z.id,path:z.path,kind:zm.kind,category:zm.category,variant:zm.variant,level:zp.entry.level,exact:true,
   zh:{character:z.name,name:zm.name,text:renderEntry(zp.state,[],zp.entry),source:zm.source},en:{character:e.name,name:em.name,text:renderEntry(ep.state,[],ep.entry),source:em.source}};
  if(size+textSize(exact)>budget*.2)continue;
  examples.push(exact);seen.add(exact.id);size+=textSize(exact);
 }
 const newest=Math.max(...reference.kits.map(k=>k.release||0));
 const ranked=reference.kits.map(kit=>{
  const modules=kit.module_ids.map(id=>byId.get(id)),text=modules.map(e=>e.zh.text+' '+e.en.text).join('\n');
  // Source-relative 240-day half-life: a three-year-old kit has roughly 4% recency weight.
  const age=kit.release?Math.max(0,(newest-kit.release)/86400):null;
  const recency=age===null?(Number(kit.character_id)>=1500&&Number(kit.character_id)<8000?.65:.03):Math.max(.015,2**(-age/240));
  const samePath=kit.path===path,pathWeight=samePath?(special?12:2.8):1;
  const relevance=1+mechanisms.filter(re=>re.test(corpus)&&re.test(text)).length*.08;
  return {kit,modules,score:recency*pathWeight*relevance,recency,samePath};
 }).sort((a,b)=>b.score-a.score||(b.kit.release||0)-(a.kit.release||0)||a.kit.id.localeCompare(b.kit.id));
 for(const item of ranked){
  if(selected.length>=count)break;
  const {kit,modules,samePath}=item;if(families.has(kit.family))continue;
  const additional=modules.filter(e=>!seen.has(e.id)),needed=additional.reduce((n,e)=>n+textSize(e),0);
  if(size+needed>budget)continue; // Keep every paragraph intact; never slice a kit to fit.
  for(const e of additional){examples.push(e);seen.add(e.id);}size+=needed;families.add(kit.family);
  selected.push({...kit,same_path:samePath,selection_reason:samePath?'same_path_recent':'recent_complement',recency_weight:Math.round(item.recency*1000)/1000});
 }
 return {examples,kits:selected,policy:{requested_kits:count,selected_kits:selected.length,paired_modules:examples.length,source_characters:size,character_budget:budget,path,same_path_multiplier:special?12:2.8,recency_half_life_days:240,exact_modules:examples.filter(e=>e.exact).length,version:reference.version}};
}
