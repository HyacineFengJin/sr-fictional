import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {configureLocale,tForLocale,translateText} from '../webui/dist/i18n.js';
import {definitions,fromExample,renderEntry,renderNode,restoreProject,instance,copy,markdown} from '../webui/dist/engine.js';
import {characterDraft,modulePreview} from '../webui/dist/archive.js';
import {entryParts,pageTerms,annotate,previewContexts} from '../webui/dist/presentation.js';
import {sortRoster,normalSkillCap} from '../webui/dist/levels.js';
import {recipeTotals,recipeEntry} from '../webui/dist/trace-lab.js';
const load=name=>JSON.parse(fs.readFileSync(new URL('../webui/dist/'+name,import.meta.url),'utf8'));
const zh=load('catalog.json'),en=load('catalog.en.json'),zhRoster=load('roster.json'),enRoster=load('roster.en.json'),data=load('trace-patterns.json'),dict=load('ui-en.json'),patterns=load('ui-en-patterns.json');
const locale=value=>configureLocale(value,dict,patterns);
locale('zh');const base=[...definitions(zh),...definitions(en)],allTerms={terms:[...zh.terms,...en.terms]};
const allEntries=s=>[...s.skills,...s.traces,...s.eidolons];

test('English roster retains canonical identities, sorting and independent skill caps',()=>{
 assert.deepEqual(enRoster.characters.map(c=>c.id),zhRoster.characters.map(c=>c.id));
 assert.deepEqual(sortRoster(enRoster.characters).map(c=>c.id),sortRoster(zhRoster.characters).map(c=>c.id));
 for(const c of enRoster.characters){const z=zhRoster.characters.find(z=>z.id===c.id);assert.deepEqual(c.modules.map(m=>[m.id,m.kind,m.category]),z.modules.map(m=>[m.id,m.kind,m.category]));
  for(const m of c.modules.filter(m=>m.category==='skills')){const {entry}=modulePreview(c,m);const cap=normalSkillCap(m.kind);assert.ok(entry.level<=cap);if(m.levels.includes(String(cap)))assert.equal(entry.level,cap);}
 }
});

test('UI language does not rewrite existing builtin, source or custom draft prose',()=>{
 for(const [language,catalog] of [['zh',zh],['en',en]]){locale(language);const s=fromExample(catalog.examples.memory_demo,catalog,base);
  s.character.name='攻击力之王';s.customBlocks.push({id:'my-prose',name:'自写句子',template:'保留：{text}',locale:language,status:'local',fields:{text:{type:'text',default:'HP 星星'}}});s.skills[0].nodes.push(instance(s.customBlocks.at(-1)));
  const before=allEntries(s).map(e=>renderEntry(s,base,e)),json=JSON.stringify(s);locale(language==='zh'?'en':'zh');
  assert.deepEqual(allEntries(s).map(e=>renderEntry(s,base,e)),before);assert.equal(JSON.stringify(s),json);assert.deepEqual(restoreProject(json,base),s);
 }
 assert.equal(tForLocale('攻击力','en'),'ATK');locale('zh');
});

test('English examples include complete English names and generated descriptions',()=>{
 locale('en');for(const e of [en.examples.xingzhu,en.examples.memory_demo,en.examples.elation_demo]){const s=fromExample(e,en,base);
  for(const entry of allEntries(s)){assert.doesNotMatch(entry.name,/[\u3400-\u9fff]/u);assert.doesNotMatch(renderEntry(s,base,entry),/[\u3400-\u9fff]/u);}
  assert.match(renderEntry(s,base,s.traces.find(e=>e.layout==='stat-summary')),/Max HP increases by 4%\./);
  assert.deepEqual(restoreProject(JSON.stringify(s),base),s);assert.match(markdown(s,base),/## Traces/);assert.doesNotMatch(markdown(s,base),/[\u3400-\u9fff]/u);
 }locale('zh');
});

test('English source descriptions survive sentence splitting and JSON round trips',()=>{
 const normalize=s=>s.replace(/\s+/g,' ').trim();
 for(const c of enRoster.characters){for(const variant of c.variants){const state=characterDraft(c,c.modules,en,variant);assert.deepEqual(restoreProject(JSON.stringify(state),base),state);}
  for(const m of c.modules.filter(m=>m.description)){const {state,entry}=modulePreview(c,m,'1');assert.equal(normalize(renderEntry(state,[],entry)),normalize(m.description),m.id);}
 }
});

test('copied Chinese and English source terms remain available across UI switches',()=>{
 for(const [roster,catalog] of [[zhRoster,zh],[enRoster,en]]){const c=roster.characters.find(c=>c.id==='1407'),state=characterDraft(c,c.modules,catalog),entries=allEntries(state),parts=entries.map(e=>entryParts(state,base,e));
  const before=pageTerms(state,catalog,parts,previewContexts(state,base,entries));assert.ok(before.length>=5);
  for(const lang of ['zh','en']){locale(lang);const after=pageTerms(state,allTerms,parts,previewContexts(state,base,entries));for(const t of before)assert.ok(after.some(v=>v.name===t.name&&v.description===t.description));assert.match(annotate(parts.flat(),after),/term-link/);}
 }locale('zh');
});

test('English underlines map only original marked phrases to real definitions',()=>{
 let marked=0,compound=0,special=0;const names=new Set(en.terms.map(t=>t.name));
 for(const c of enRoster.characters)for(const m of c.modules){const {state,entry}=modulePreview(c,m,'1');const parts=entryParts(state,[],entry),terms=pageTerms(state,en,[parts]);
  for(const d of m.blocks)for(const term of d.siteTerms){if(term.names?.length){marked++;for(const name of term.names)assert.ok(names.has(name));assert.ok(parts.some(p=>p.siteNames?.includes(term.names[0])),m.id+': '+term.text);for(const name of term.names)assert.ok(terms.some(t=>t.name===name));if(term.names.length===2)compound++;}else if(/special effect/i.test(term.text)){special++;assert.ok(!terms.some(t=>/special effect/i.test(t.name)));}}
 }
 assert.ok(marked>800);assert.ok(compound>0);assert.ok(special>0);
});

test('mixed language blocks keep word boundaries and preview/export text identical',()=>{
 locale('zh');const s=fromExample(zh.examples.xingzhu,zh,base),entry=s.skills[0],def=base.find(d=>d.id==='damage.en');entry.nodes.push(instance(def),instance(def));
 const out=renderEntry(s,base,entry);assert.match(out,/enemy\. Deals/);assert.equal(entryParts(s,base,entry).map(p=>p.text).join(''),out);
});

test('measured trace distributions and both exceptional recipes match the corpus',()=>{
 assert.equal(data.forms,108);assert.equal(data.nodeCount,1080);assert.deepEqual(data.distributions,{'5/3/2':107,'3/3/2/2':1});assert.equal(data.defaultTierAllocationCount,105);assert.equal(data.defaultLayoutCount,103);
 for(const s of data.samples){assert.equal(s.nodes.length,10);assert.deepEqual(s.nodes.map(n=>n.tier),data.defaultTierOrder);for(const n of s.nodes)assert.equal(data.properties.find(p=>p.id===n.property).tiers[n.tier],n.value);}
 const values=id=>recipeTotals(data,data.samples.find(s=>s.id===id&&s.variant==='base').nodes).map(r=>r.value);
 assert.deepEqual(values('8007'),[37.3,14,14]);assert.deepEqual(values('8008'),[37.3,14,14]);assert.deepEqual(values('1503'),[22.5,9,10,10]);
});

test('editable trace recipes round-trip, stay white and preserve a fourth stat',()=>{
 for(const language of ['zh','en']){locale(language);for(const id of ['8007','1503']){const nodes=copy(data.samples.find(s=>s.id===id&&s.variant==='base').nodes);const {entry,blocks}=recipeEntry(data,nodes),s=fromExample((language==='zh'?zh:en).examples.xingzhu,language==='zh'?zh:en,base);s.customBlocks.push(...blocks);s.traces.push(entry);
  assert.equal(entry.nodes.length,id==='1503'?4:3);assert.ok(entry.nodes.every(n=>!renderNode(s,base,entry,n).html.includes('growth-number')));assert.deepEqual(restoreProject(JSON.stringify(s),base),s);
  const old=recipeTotals(data,nodes)[0].value;nodes[0].tier=2;assert.notEqual(recipeTotals(data,nodes)[0].value,old);assert.notDeepEqual(nodes,entry.traceRecipe.nodes);
 }}locale('zh');
});

test('UI translations retain interpolated values and stable enum tokens',()=>{
 locale('en');assert.equal(translateText('本页 6 个专有名词'),'6 glossary terms on this page');assert.equal(translateText('普攻'),'Basic ATK');assert.equal(translateText('unchanged text'),'unchanged text');assert.equal(en.rules.enums.stat.includes('攻击力'),true);locale('zh');
});
