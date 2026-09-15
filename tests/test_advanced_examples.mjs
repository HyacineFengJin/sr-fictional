import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {configureLocale} from '../webui/dist/i18n.js';
import {definitions,fromExample,restoreProject,inspect,renderEntry,renderNode,markdown,setEntryLevel,copy} from '../webui/dist/engine.js';
import {normalSkillCap} from '../webui/dist/levels.js';
import {prepareAiJob,reviewAiResponse,applyAiReview} from '../webui/dist/ai-core.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../webui/dist/'+p,import.meta.url),'utf8'));
const bundles={zh:{catalog:read('catalog.json'),roster:read('roster.json')},en:{catalog:read('catalog.en.json'),roster:read('roster.en.json')}};
const base=[...definitions(bundles.zh.catalog),...definitions(bundles.en.catalog)],ref=read('ai-reference.json');
const keys=['regular_advanced','memory_advanced','elation_advanced'];
const all=s=>[...s.skills,...s.traces,...s.eidolons];
const state=(key,lang='zh')=>fromExample(bundles[lang].catalog.examples[key],bundles[lang].catalog,base);
test('three advanced examples are complete editable bilingual kits, with source research attached',()=>{
 assert.equal(bundles.zh.catalog.showcase.length,3);
 for(const key of keys)for(const lang of ['zh','en']){
  const s=state(key,lang),meta=bundles.zh.catalog.showcase.find(e=>e.id===key)[lang];
  assert.deepEqual(inspect(s,base),[]);assert.deepEqual(restoreProject(JSON.stringify(s),base),s);
  assert.ok(s.skills.length>=8);assert.ok(s.customBlocks.length>=25);assert.equal(s.traces.filter(e=>e.kind==='额外能力').length,3);
  const stats=s.traces.filter(e=>e.layout==='stat-summary');assert.equal(stats.length,1);assert.equal(stats[0].nodes.length,3);
  assert.deepEqual(s.eidolons.map(e=>e.rank).sort(),[1,2,3,4,5,6]);assert.ok(meta.references.length>=7);assert.ok(meta.chain.length>=3);
  assert.ok(s.terms.every(t=>![...s.skills,...s.companions].some(e=>e.name===t.name)));
  for(const e of all(s))for(const n of e.nodes){assert.equal(renderNode(s,base,e,n).missing.length,0);assert.ok(s.customBlocks.some(d=>d.id===n.blockId));}
 }
});
test('English advanced kits contain no untranslated visible prose and preserve bilingual numeric mechanics',()=>{
 for(const key of keys){
  const zh=state(key),en=state(key,'en');configureLocale('en',read('ui-en.json'),read('ui-en-patterns.json'));
  assert.doesNotMatch(markdown(en,base),/[\u3400-\u9fff]/u);
  assert.deepEqual(zh.character.stats,en.character.stats);
  for(let i=0;i<all(zh).length;i++){
   const z=all(zh)[i],e=all(en)[i];assert.equal(z.id,e.id);assert.equal(z.kind,e.kind);assert.equal(z.owner,e.owner);assert.equal(z.level,e.level);
   for(const resource of ['energy','skillPoints'])for(const key of ['gain','cost'])assert.equal(z[resource][key],e[resource][key]);
   assert.equal(z.participation,e.participation);assert.equal(z.nodes.length,e.nodes.length);
   assert.deepEqual(z.nodes.map(n=>Object.values(n.params).filter(v=>typeof v==='number')),e.nodes.map(n=>Object.values(n.params).filter(v=>typeof v==='number')));
  }
 }configureLocale('zh',read('ui-en.json'),read('ui-en-patterns.json'));
});
test('growth, independent level caps, memosprite owners and Elation metadata survive sample loading',()=>{
 for(const key of keys){const s=state(key);
  for(const e of s.skills)assert.equal(e.level,normalSkillCap(e.kind));
  for(const e of [...s.traces,...s.eidolons])for(const n of e.nodes)assert.ok(renderNode(s,base,e,n).parts.every(p=>!p.growth));
  const basic=s.skills.find(e=>e.kind==='普攻'),before=renderEntry(s,base,basic);setEntryLevel(s,base,basic,1);
  assert.notEqual(renderEntry(s,base,basic),before);setEntryLevel(s,base,basic,6);assert.equal(renderEntry(s,base,basic),before);
 }
 const memory=state('memory_advanced');assert.ok(memory.skills.filter(e=>e.kind==='忆灵技').length>=3);
 for(const e of memory.skills.filter(e=>['忆灵技','忆灵天赋'].includes(e.kind)))assert.ok(memory.companions.some(c=>c.id===e.owner));
 const elation=state('elation_advanced');assert.equal(elation.skills.filter(e=>e.kind==='欢愉技').length,2);
 assert.ok(elation.skills.some(e=>e.kind==='普攻'&&e.skillPoints.gain===0));assert.ok(elation.skills.some(e=>e.kind==='战技'&&e.skillPoints.cost===0));
});
test('polishing a complex kit is a structural no-op when the model keeps the protected prose',()=>{
 for(const key of keys)for(const lang of ['zh','en']){
  const s=state(key,lang),before=copy(s),job=prepareAiJob(s,base,bundles,ref,{mode:'polish'});
  const result=reviewAiResponse(job,{changes:job.records.filter(r=>!r.automatic).map(r=>({id:r.id,text:r.input})),notes:[]});
  assert.deepEqual(result.errors,[]);assert.deepEqual(applyAiReview(s,base,job,result),before);
  assert.ok(job.referenceKits.every(k=>!keys.includes(k.id)));
 }
});
