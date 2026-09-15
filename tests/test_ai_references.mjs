import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {definitions,fromExample} from '../webui/dist/engine.js';
import {characterDraft} from '../webui/dist/archive.js';
import {selectReferencePack} from '../webui/dist/ai-references.js';
import {prepareAiJob,aiRequest} from '../webui/dist/ai-core.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../webui/dist/'+p,import.meta.url),'utf8'));
const bundles={zh:{catalog:read('catalog.json'),roster:read('roster.json')},en:{catalog:read('catalog.en.json'),roster:read('roster.en.json')}};
const base=[...definitions(bundles.zh.catalog),...definitions(bundles.en.catalog)],ref=read('ai-reference.json');
const sample=id=>fromExample(bundles.zh.catalog.examples[id],bundles.zh.catalog,base);
test('defaults deliver substantial whole kits, including forms, Traces and Eidolons',()=>{
 for(const id of ['xingzhu','memory_demo','elation_demo']){
  const pack=selectReferencePack(sample(id),base,bundles,ref),ids=new Set(pack.examples.map(e=>e.id));
  assert.equal(pack.kits.length,5);assert.ok(pack.examples.length>=70);assert.ok(pack.policy.source_characters>25000);
  assert.equal(ids.size,pack.examples.length);assert.ok(pack.policy.source_characters<=pack.policy.character_budget);
  for(const kit of pack.kits){assert.ok(kit.module_ids.every(id=>ids.has(id)));for(const category of ['skills','traces','eidolons'])assert.ok(pack.examples.some(e=>e.kit_id===kit.id&&e.category===category));}
 }
});
test('recent same-Path kits dominate Remembrance and Elation, and Trailblazer forms are deduplicated',()=>{
 for(const id of ['memory_demo','elation_demo']){
  const s=sample(id),pack=selectReferencePack(s,base,bundles,ref);
  assert.equal(pack.policy.same_path_multiplier,12);assert.ok(pack.kits.every(k=>k.path===s.character.path));
  assert.equal(new Set(pack.kits.map(k=>k.family)).size,5);assert.ok(pack.kits[0].release>=1770000000);
  const extended=selectReferencePack(s,base,bundles,ref,'all',8);assert.equal(new Set(extended.kits.map(k=>k.family)).size,extended.kits.length);
 }
});
test('old source paragraphs remain exact without becoming the dominant reference pack',()=>{
 const c=bundles.zh.roster.characters.find(c=>c.id==='1202'),s=characterDraft(c,c.modules,bundles.zh.catalog);
 s.skills[0].level=2;
 const pack=selectReferencePack(s,base,bundles,ref),exact=pack.examples.filter(e=>e.exact);
 assert.ok(exact.some(e=>e.id===s.skills[0].sourceModuleId&&e.level===2));
 assert.ok(pack.kits.every(k=>k.character_id!=='1202'));
 assert.ok(exact.reduce((n,e)=>n+e.zh.text.length+e.en.text.length,0)<=pack.policy.character_budget*.2);
});
test('compact and expanded packs retain full paragraphs with reproducible selection',()=>{
 const s=sample('memory_demo'),small=selectReferencePack(s,base,bundles,ref,'all',2),large=selectReferencePack(s,base,bundles,ref,'all',8);
 assert.equal(small.kits.length,2);assert.ok(large.kits.length>small.kits.length);assert.ok(large.policy.source_characters>small.policy.source_characters);
 assert.deepEqual(large,selectReferencePack(s,base,bundles,ref,'all',8));
 for(const e of large.examples){const original=ref.examples.find(r=>r.id===e.id);assert.equal(e.zh.text,original.zh.text);assert.equal(e.en.text,original.en.text);}
});
test('the actual API request includes full-kit context and reference glossary without fictional examples',()=>{
 const job=prepareAiJob(sample('elation_demo'),base,bundles,ref),request=aiRequest(job,{model:'fixture'}),payload=JSON.parse(request.messages[1].content);
 assert.equal(payload.complete_reference_kits.length,5);assert.ok(payload.verified_bilingual_examples.length>=70);
 for(let i=0;i<job.examples.length;i++){assert.equal(payload.verified_bilingual_examples[i].zh.text,job.examples[i].zh.text);assert.equal(payload.verified_bilingual_examples[i].en.text,job.examples[i].en.text);}
 assert.ok(payload.official_glossary.some(t=>t.zh==='欢愉伤害'));assert.ok(payload.official_glossary.some(t=>t.zh==='笑点'));
 assert.ok(payload.verified_bilingual_examples.every(e=>/^\d+\//.test(e.id)));
 assert.ok(request.messages[0].content.includes('KIT READING'));assert.ok(request.messages[0].content.includes('never design or balance'));
});
