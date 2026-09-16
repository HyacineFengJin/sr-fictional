import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {configureLocale} from '../webui/dist/i18n.js';
import {definitions,fromExample,restoreProject,inspect,renderEntry,renderNode,markdown,setEntryLevel,copy} from '../webui/dist/engine.js';
import {normalSkillCap} from '../webui/dist/levels.js';
import {prepareAiJob,reviewAiResponse,applyAiReview} from '../webui/dist/ai-core.js';
import {entryParts,pageTerms,annotate} from '../webui/dist/presentation.js';
import {initExamples} from '../webui/dist/examples-ui.js';
const read=p=>JSON.parse(fs.readFileSync(new URL('../webui/dist/'+p,import.meta.url),'utf8'));
const bundles={zh:{catalog:read('catalog.json'),roster:read('roster.json')},en:{catalog:read('catalog.en.json'),roster:read('roster.en.json')}};
const base=[...definitions(bundles.zh.catalog),...definitions(bundles.en.catalog)],ref=read('ai-reference.json');
const keys=['aeon_aha','regular_advanced','memory_advanced','elation_advanced'];
const all=s=>[...s.skills,...s.traces,...s.eidolons];
const state=(key,lang='zh')=>fromExample(bundles[lang].catalog.examples[key],bundles[lang].catalog,base);
test('all showcase examples are complete editable bilingual kits, with source research attached',()=>{
 assert.deepEqual(bundles.zh.catalog.showcase.map(e=>e.id),keys);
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
test('Aeon Aha loads special energy, free enhanced Skill, and three teammate effects in the ability region',()=>{
 for(const lang of ['zh','en']){
  const s=state('aeon_aha',lang),byId=id=>s.skills.find(e=>e.id===`aha.skill.${id}`);
  assert.equal(s.character.stats.energy_max,0);
  assert.ok(s.skills.every(e=>e.energy.cost===0&&e.energy.gain===0));
  assert.equal(byId('ultimate').nodes.find(n=>n.blockId==='aha.block.ultimate_cost').params.cost,24);
  assert.equal(byId('skill').skillPoints.cost,1);
  assert.deepEqual([byId('skill_enhanced').skillPoints.cost,byId('skill_enhanced').skillPoints.gain],[0,0]);
  assert.equal(byId('basic').skillPoints.gain,1);
  assert.equal(byId('elation').participation,100);
  assert.deepEqual(byId('elation').toughness.entries.map(e=>[e.amount,e.basis,e.hits]),[[10,'per_target_total',null],[5,'per_hit',5]]);
  assert.deepEqual(s.skills.filter(e=>e.kind==='专属效果').map(e=>e.id),['aha.skill.exclusive_wolf','aha.skill.exclusive_sparxie','aha.skill.exclusive_pearl']);
  assert.ok(s.traces.every(e=>e.kind!=='专属效果'));
  const talent=byId('talent');
  assert.equal(talent.nodes.find(n=>n.blockId==='aha.block.interlude_budget').params.budget,12);
  assert.deepEqual([2,6].map(rank=>s.eidolons.find(e=>e.rank===rank).nodes[0].params.budget),[18,22]);
 }
});
test('Aeon Aha level edits use authored growth anchors and keep resource and hit counts white',()=>{
 const anchors=[['basic','basic_damage','ratio',1,50],['basic','basic_damage','ratio',7,110],
  ['basic','basic_elation','ratio',7,22],['skill','skill_share','share',12,22],
  ['skill_enhanced','enhanced_share','share',12,22],['ultimate','ultimate_merrymake','merrymake',12,16.5],
  ['talent','talent_elation','elation',12,44],['elation','elation_aoe','ratio',1,40],
  ['elation','elation_aoe','ratio',8,70],['elation','elation_bounce','ratio',8,17.5]];
 for(const lang of ['zh','en'])for(const [skill,block,param,level,expected] of anchors){
  const s=state('aeon_aha',lang),e=s.skills.find(e=>e.id===`aha.skill.${skill}`);
  e.specialLevel=true;e.maxLevel=e.kind==='普攻'?10:15;
  setEntryLevel(s,base,e,level);
  const n=e.nodes.find(n=>n.blockId===`aha.block.${block}`);assert.equal(n.params[param],expected);
 }
 const s=state('aeon_aha');
 for(const e of s.skills)for(const n of e.nodes){
  const growth=renderNode(s,base,e,n).parts.filter(p=>p.growth).map(p=>p.text);
  const expected={basic_damage:['100%'],basic_elation:['20%'],skill_share:['20%'],enhanced_share:['20%'],ultimate_merrymake:['15%'],talent_elation:['40%'],elation_aoe:['60%'],elation_bounce:['15%']}[n.blockId.replace('aha.block.','')]||[];
  assert.deepEqual(growth,expected,n.blockId);
 }
});
test('Aeon Aha custom glossary links only defined terms and still allows local edits after loading',()=>{
 for(const lang of ['zh','en']){
  configureLocale(lang,read('ui-en.json'),read('ui-en-patterns.json'));
  const s=state('aeon_aha',lang),catalog=bundles[lang].catalog;
  assert.equal(s.terms.length,3);
  const parts=s.skills.map(e=>entryParts(s,base,e)),terms=pageTerms(s,catalog,parts);
  assert.deepEqual(terms.filter(t=>t.local).map(t=>t.name).sort(),s.terms.map(t=>t.name).sort());
  const html=annotate(parts.flat(),terms);
  for(const term of s.terms)assert.ok(html.includes(`data-term="${term.name}"`));
  if(lang==='en')assert.doesNotMatch(html,/[\u3400-\u9fff]/u);
  assert.doesNotMatch(html,/data-term="(?:技能|忆灵|Skill|Memosprite)"/);
  const basicParts=entryParts(s,base,s.skills.find(e=>e.kind==='普攻'));
  assert.ok(!pageTerms(s,catalog,[basicParts]).some(t=>['阿哈','Aha'].includes(t.name)));
  assert.doesNotMatch(annotate(basicParts,terms),/data-term="(?:阿哈|Aha)"/);
  const e=s.skills.find(e=>e.kind==='终结技'),n=e.nodes[0];n.params.cost=30;
  const loaded=restoreProject(JSON.stringify(s),base);
  assert.match(renderEntry(loaded,base,loaded.skills.find(x=>x.id===e.id)),/30/);
  assert.equal(catalog.examples.aeon_aha.skills.find(x=>x.id===e.id).nodes[0].params.cost,24);
 }
 configureLocale('zh',read('ui-en.json'),read('ui-en-patterns.json'));
});
test('showcase renders four bilingual cards with stable family icons and a first-position Aha load action',()=>{
 for(const lang of ['zh','en']){
  configureLocale(lang,read('ui-en.json'),read('ui-en-patterns.json'));
  const actions={},icons=[];let html='';
  initExamples({actions,action:(name,label,style,attrs)=>`<button data-action="${name}" ${attrs}>${label}</button>`,
   icon:name=>{assert.ok(['sword','book','spark','box'].includes(name));icons.push(name);return `<svg data-icon="${name}"></svg>`;},
   openDialog:(_title,body)=>{html=body;},modal:{classList:{add(){}},addEventListener(){}},getCatalog:()=>bundles[lang].catalog});
  actions.examples();
  assert.match(html,/04 STUDIES/);assert.equal((html.match(/<article class="example-design /g)||[]).length,4);
  assert.equal(icons[0],'spark');assert.equal(icons.filter(i=>i!=='box').join(','),'spark,sword,book,spark');
  assert.match(html,/data-example="aeon_aha"/);
  assert.ok(html.indexOf('data-example="aeon_aha"')<html.indexOf('data-example="regular_advanced"'));
  assert.match(html,/67/);assert.ok(html.includes(bundles[lang].catalog.examples.aeon_aha.character.name));
  if(lang==='en')assert.doesNotMatch(html,/[\u3400-\u9fff]/u);
 }
 configureLocale('zh',read('ui-en.json'),read('ui-en-patterns.json'));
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
