import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {configureLocale} from '../webui/dist/i18n.js';
import {definitions,fromExample,renderEntry,renderNode,copy,restoreProject} from '../webui/dist/engine.js';
import {characterDraft,modulePreview} from '../webui/dist/archive.js';
import {isCustomTerm,entryParts,pageTerms,annotate} from '../webui/dist/presentation.js';
import {prepareAiJob,aiRequest,reviewAiResponse,applyAiReview,selectReferences} from '../webui/dist/ai-core.js';
const load=n=>JSON.parse(fs.readFileSync(new URL('../webui/dist/'+n,import.meta.url),'utf8'));
const bundles={zh:{catalog:load('catalog.json'),roster:load('roster.json')},en:{catalog:load('catalog.en.json'),roster:load('roster.en.json')}},ref=load('ai-reference.json');
configureLocale('zh',load('ui-en.json'),load('ui-en-patterns.json'));
const base=[...definitions(bundles.zh.catalog),...definitions(bundles.en.catalog)];
const example=(lang='zh',which='xingzhu')=>fromExample(bundles[lang].catalog.examples[which],bundles[lang].catalog,base);
const source=(id,lang='zh')=>{const c=bundles[lang].roster.characters.find(c=>c.id===id);return characterDraft(c,c.modules,bundles[lang].catalog);};
const jobFor=(s,options={})=>prepareAiJob(s,base,bundles,ref,options);
const echo=job=>({changes:job.records.filter(r=>!r.automatic).map(r=>({id:r.id,text:r.input})),notes:[]});
const protectedKit=s=>({stats:s.character.stats,entries:['skills','traces','eidolons'].flatMap(k=>s[k].map(e=>({id:e.id,kind:e.kind,owner:e.owner,level:e.level,normalMaxLevel:e.normalMaxLevel,specialLevel:e.specialLevel,energy:{...e.energy,notes:''},sp:{...e.skillPoints,notes:''},toughness:{...e.toughness,notes:''},participation:e.participation,trigger:e.trigger,limit:e.limit,nodes:e.nodes.map(n=>({id:n.id,statSource:n.statSource,growth:n.growth,numericParams:Object.fromEntries(Object.entries(n.params).filter(([k,v])=>typeof v==='number'||/^[-+]?\d+(\.\d+)?%?$/.test(v)))}))})))});

test('real source references are bilingual, aligned and cover special owners and resources',()=>{
 assert.equal(ref.kits.length,108);assert.ok(ref.examples.length>1700);
 for(const e of ref.examples){for(const lang of ['zh','en']){const c=bundles[lang].roster.characters.find(c=>c.id===e.character_id),m=c.modules.find(m=>m.id===e.id);assert.ok(m);assert.ok(e[lang].text.trim());assert.equal(e[lang].source.id,e.id);const p=modulePreview(c,m,e.level);assert.equal(renderEntry(p.state,[],p.entry),e[lang].text);}}
 const s=source('1407'),chosen=selectReferences(s,base,bundles,ref,'all',5);assert.ok(chosen.some(e=>e.kind==='忆灵技'));assert.ok(chosen.some(e=>e.exact));
 assert.ok(ref.examples.some(e=>e.id==='1212/skills/121209'));assert.ok(ref.examples.some(e=>e.kind==='欢愉技'));
});
test('request sends explicit HSR rules, exact examples and tokenized records without credentials',()=>{
 const j=jobFor(example()),r=aiRequest(j,{model:'local-model',format:'schema',maxTokens:8192});const payload=JSON.parse(r.messages[1].content);
 assert.ok(r.messages[0].content.includes('never design or balance'));assert.ok(r.messages[0].content.includes('Unknown/null is not zero'));assert.ok(payload.verified_bilingual_examples.length>=4);assert.ok(payload.records.some(r=>Object.keys(r.protected_tokens).length));assert.equal(r.response_format.json_schema.strict,true);assert.ok(!JSON.stringify(r).includes('apiKey'));assert.equal(aiRequest(j,{model:'x',format:'prompt',tokenField:'max_completion_tokens',maxTokens:4000}).max_completion_tokens,4000);
});
test('echo polishing is a no-op in either language and never flattens blocks',()=>{
 for(const lang of ['zh','en']){const s=example(lang,'memory_demo'),j=jobFor(s,{mode:'polish'}),review=reviewAiResponse(j,echo(j));assert.deepEqual(review.errors,[]);assert.equal(review.rows.filter(r=>r.changed).length,0);const out=applyAiReview(s,base,j,review);assert.deepEqual(out,s);}
});
test('valid template polish preserves numeric fields, owner, levels, resources, growth and undo snapshot',()=>{
 const s=source('8009'),original=copy(s),j=jobFor(s,{mode:'polish'}),raw=echo(j),record=j.records.find(r=>r.target.type==='template');raw.changes.find(r=>r.id===record.id).text+=' ';
 const review=reviewAiResponse(j,raw);assert.deepEqual(review.errors,[]);const out=applyAiReview(s,base,j,review);assert.deepEqual(protectedKit(out),protectedKit(s));assert.deepEqual(s,original);assert.equal(out.skills.length,s.skills.length);assert.equal(out.customBlocks.length,s.customBlocks.length+1);assert.deepEqual(restoreProject(JSON.stringify(out),base),out);
 const oldEntry=s.skills.find(e=>e.id===record.target.entryId),newEntry=out.skills.find(e=>e.id===oldEntry.id);assert.equal((renderEntry(out,base,newEntry).match(/\d+/g)||[]).join(),(renderEntry(s,base,oldEntry).match(/\d+/g)||[]).join());
});
test('translation preserves structural mechanics and exact official glossary identity',()=>{
 const s=source('1001'),j=jobFor(s,{mode:'translate',targetLanguage:'en'}),raw=echo(j),review=reviewAiResponse(j,raw);assert.deepEqual(review.errors,[]);const out=applyAiReview(s,base,j,review);assert.deepEqual(protectedKit(out),protectedKit(s));assert.equal(out.character.name,'March 7th');
 for(const t of out.terms){const before=s.terms.find(x=>x.id===t.id);if(!isCustomTerm(before)){assert.equal(isCustomTerm(t),false);assert.equal(t.name,bundles.en.catalog.terms.find(x=>x.id===t.source_term_id).name);}}
 assert.deepEqual(restoreProject(JSON.stringify(out),base),out);
});
test('current-entry translation translates official references while leaving global names alone',()=>{
 const s=source('1001','en');s.activeId=s.skills.find(e=>e.kind==='终结技').id;const j=jobFor(s,{mode:'translate',targetLanguage:'zh',scope:'current'});const locks=j.records.flatMap(r=>Object.values(r.locks));assert.ok(locks.some(t=>t.output==='附加伤害'));assert.ok(!locks.some(t=>t.original==='Additional DMG'&&t.output==='额外伤害'));
 const out=applyAiReview(s,base,j,reviewAiResponse(j,echo(j)));assert.equal(out.character.name,s.character.name);assert.deepEqual(out.terms,s.terms);assert.deepEqual(out.skills.filter(e=>e.id!==s.activeId),s.skills.filter(e=>e.id!==s.activeId));
});
test('rejects malformed IDs, missing tokens, added numbers, parameters and reordered numeric bindings',()=>{
 const j=jobFor(example());assert.throws(()=>reviewAiResponse(j,'not json'));const missing=echo(j);missing.changes.pop();assert.throws(()=>reviewAiResponse(j,missing));
 const r=j.records.find(r=>Object.values(r.locks).filter(l=>['number','numeric-parameter'].includes(l.kind)).length>=2);
 for(const edit of [text=>text.replace(/\[\[L\d+\]\]/,''),text=>text+' 999%',text=>text+' {invented}']){const raw=echo(j);raw.changes.find(c=>c.id===r.id).text=edit(r.input);assert.ok(reviewAiResponse(j,raw).errors.length);}
 const numeric=Object.entries(r.locks).filter(([k,v])=>['number','numeric-parameter'].includes(v.kind)).map(([k])=>k);const raw=echo(j);raw.changes.find(c=>c.id===r.id).text=r.input.replace(numeric[0],'TEMP').replace(numeric[1],numeric[0]).replace('TEMP',numeric[1]);assert.ok(reviewAiResponse(j,raw).errors.length);
});
test('negation is locked and new unsupported clauses are flagged for explicit review',()=>{
 const s=source('8007');s.activeId=s.skills.find(e=>e.sourceModuleId==='8007/memosprite/skills/1800707').id;const j=jobFor(s,{mode:'polish',scope:'current'}),r=j.records.find(r=>r.original.includes('无法触发'));assert.ok(r);const token=Object.entries(r.locks).find(([k,v])=>v.original==='无法')[0];const raw=echo(j);raw.changes.find(c=>c.id===r.id).text=r.input.replace(token,'可以');assert.ok(reviewAiResponse(j,raw).errors.length);
 const added=echo(j);added.changes.find(c=>c.id===r.id).text+='并立即斩杀所有敌人。';assert.ok(reviewAiResponse(j,added).rows.some(r=>r.warnings.length));
});
test('cannot broaden original underline ranges or turn ability names into glossary terms',()=>{
 const s=source('1001'),j=jobFor(s,{mode:'polish'}),r=j.records.find(r=>r.underlines.length&&r.input.indexOf(`[[U${r.underlines[0].id}C]]`)<r.input.length-8),u=r.underlines[0];const raw=echo(j);raw.changes.find(c=>c.id===r.id).text=r.input.replace(`[[U${u.id}C]]`,'')+`[[U${u.id}C]]`;assert.ok(reviewAiResponse(j,raw).errors.length);
 const good=reviewAiResponse(j,echo(j));assert.deepEqual(good.errors,[]);const out=applyAiReview(s,base,j,good);assert.deepEqual(out.terms,s.terms);
});
test('source number growth still renders yellow after text-only revision; traces remain white',()=>{
 const s=source('1201'),j=jobFor(s,{mode:'polish'}),raw=echo(j);for(const r of j.records.filter(r=>r.target.type==='template'))raw.changes.find(c=>c.id===r.id).text+=' ';
 const out=applyAiReview(s,base,j,reviewAiResponse(j,raw));for(const k of ['skills','traces','eidolons'])for(const e of s[k]){const after=out[k].find(x=>x.id===e.id);for(let i=0;i<e.nodes.length;i++)assert.equal((renderNode(out,base,after,after.nodes[i]).html.match(/growth-number/g)||[]).length,(renderNode(s,base,e,e.nodes[i]).html.match(/growth-number/g)||[]).length);}
});
test('a response cannot overwrite edits made while the request was pending',()=>{
 const s=example(),j=jobFor(s),review=reviewAiResponse(j,echo(j));s.character.stats.hp++;assert.throws(()=>applyAiReview(s,base,j,review),/Draft changed/);
});

test('percent units and custom translated names survive as bound editable blocks',()=>{
 const s=example();s.terms.push({id:'custom-term',name:'余晖',description:'余晖提高攻击力。'});s.customBlocks.push({id:'named-block',name:'余晖机制',category:'custom',locale:'zh',status:'local',template:'使{actor}获得【余晖】，攻击力提高{ratio}%，持续{duration}回合。',fields:{ratio:{type:'number',default:20,growsWithLevel:true},duration:{type:'number',default:2,growsWithLevel:false}}});s.skills[0].nodes.push({id:'named-node',blockId:'named-block',statSource:'character',params:{ratio:20,duration:2}});
 const j=jobFor(s),raw=echo(j),name=j.records.find(r=>r.target.type==='termName'&&r.original==='余晖');raw.changes.find(c=>c.id===name.id).text='Afterglow';const r=j.records.find(r=>r.target.nodeId==='named-node'&&r.target.type==='template');assert.ok(Object.values(r.locks).some(l=>l.original==='{ratio}%'&&l.output==='{ratio}%'));assert.ok(Object.values(r.locks).some(l=>l.original==='{duration}回合'&&l.output==='{duration} turn(s)'));
 const out=applyAiReview(s,base,j,reviewAiResponse(j,raw));assert.equal(out.terms.at(-1).name,'Afterglow');assert.match(renderEntry(out,base,out.skills[0]),/Afterglow/);assert.match(renderEntry(out,base,out.skills[0]),/20%/);assert.match(renderEntry(out,base,out.skills[0]),/2 turn\(s\)/);assert.deepEqual(restoreProject(JSON.stringify(out),base),out);
});
