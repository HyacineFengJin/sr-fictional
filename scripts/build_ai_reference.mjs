import fs from 'node:fs';
import {modulePreview} from '../webui/dist/archive.js';
import {renderEntry} from '../webui/dist/engine.js';
const read=path=>JSON.parse(fs.readFileSync(new URL('../'+path,import.meta.url),'utf8'));
const zh=read('webui/dist/roster.json'),en=read('webui/dist/roster.en.json');
const examples=[],kits=[];
for(const c of zh.characters){
 const ce=en.characters.find(e=>e.id===c.id);
 if(!ce)throw Error('Missing English character: '+c.id);
 for(const variant of c.variants){
  const kit={id:c.id+':'+variant,character_id:c.id,path:c.path,element:c.element,rarity:c.rarity,base_stats_read_only:c.stats,source_page_url:c.modules[0]?.source?.page_url,release:c.release||null,variant,
   family:Number(c.id)>=8001?'trailblazer:'+c.path:c.id,
   zh:{name:c.name,companions:c.companions},en:{name:ce.name,companions:ce.companions},module_ids:[]};
  for(const m of c.modules.filter(m=>m.variant===variant&&m.description)){
   const me=ce.modules.find(e=>e.id===m.id);
   if(!me?.description)throw Error('Missing paired prose: '+m.id);
   const pair=(character,module)=>{const {state,entry}=modulePreview(character,module);return {character:character.name,name:module.name,text:renderEntry(state,[],entry),source:module.source,level:entry.level};};
   const z=pair(c,m),e=pair(ce,me);if(z.level!==e.level)throw Error('Paired level mismatch: '+m.id);
   const level=z.level;delete z.level;delete e.level;
   examples.push({id:m.id,kit_id:kit.id,character_id:c.id,path:c.path,release:c.release||null,level,
    version:zh.version,variant,category:m.category,kind:m.kind,owner:m.owner,
    metadata_read_only:m.metadata,display_metadata_read_only:m.displayMetadata,zh:z,en:e});
   kit.module_ids.push(m.id);
  }
  if(kit.module_ids.length)kits.push(kit);
 }
}
const payload={schema_version:2,version:zh.version,selection_note:'Complete bilingual kits from the pinned source snapshot, paired by module ID, variant and normal maximum level. Release timestamps are source metadata, not an independent release-status guarantee. Fictional examples are never part of this verified corpus.',kits,examples};
fs.writeFileSync(new URL('../webui/dist/ai-reference.json',import.meta.url),JSON.stringify(payload)+'\n');
console.log(`AI reference index: ${kits.length} full kits, ${examples.length} paired modules.`);
