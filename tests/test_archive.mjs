import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {definitions,fromExample,copy,renderNode,renderEntry,restoreProject,findDef,setEntryLevel,instance,candidateDefinition} from '../webui/dist/engine.js';
import {entryParts,annotate,pageTerms,previewContexts} from '../webui/dist/presentation.js';
import {moduleAtLevel,modulePreview,characterDraft,copyModuleInto,hydrateSourceTerms,organizeArchiveEdits} from '../webui/dist/archive.js';
import {normalSkillCap,sortRoster,sourceLevelOptions,isFixedSourceSkill} from '../webui/dist/levels.js';
const load=name=>JSON.parse(fs.readFileSync(new URL('../webui/dist/'+name,import.meta.url),'utf8'));
const catalog=load('catalog.json'),roster=load('roster.json'),base=definitions(catalog);
const character=id=>roster.characters.find(c=>c.id===id);
const module=(id,sourceId)=>character(id).modules.find(m=>m.sourceId===sourceId&&m.variant==='base');
const html=(c,m,l='1')=>{const{state,entry}=modulePreview(c,m,l);return annotate(entryParts(state,[],entry));};

test('roster contains every indexed character and distinct forms',()=>{
 const index=JSON.parse(fs.readFileSync(new URL('../data/4.5.54/index.json',import.meta.url),'utf8'));
 assert.deepEqual(roster.characters.map(c=>c.id).sort(),Object.keys(index).sort());assert.equal(roster.indexedCount,roster.characters.length);
 assert.equal(character('1001').name,'三月七');assert.equal(character('1224').name,'三月七');
});
test('Qingque mixed growing and fixed skill values render correctly at two levels',()=>{
 const c=character('1201'),m=module('1201','120102');
 assert.match(html(c,m),/<span class="growth-number">14%<\/span>/);assert.match(html(c,m),/抽取2张/);assert.match(html(c,m),/叠加4层/);
 assert.equal((html(c,m).match(/growth-number/g)||[]).length,1);
 assert.match(html(c,m,'10'),/>28%<\/span>/);assert.equal(m.blocks[0].fields.p2_pct.default,'14%');
});
test('Tingyun ultimate keeps 50 energy and 2 turns fixed',()=>{
 const text=html(character('1202'),module('1202','120203'));
 assert.match(text,/恢复50点能量/);assert.match(text,/持续2回合/);assert.equal((text.match(/growth-number/g)||[]).length,1);
});
test('traces and eidolons force white even if growth metadata is set',()=>{
 for(const category of ['traces','eidolons']){const c=character('1201'),m=copy(c.modules.find(m=>m.category===category&&m.blocks.some(d=>Object.keys(d.fields).length)));
 for(const d of m.blocks)for(const f of Object.values(d.fields))f.growsWithLevel=true;
 assert.ok(!html(c,m).includes('growth-number'));}
});
test('instance growth override controls numeric parts and leaves prose white',()=>{
 const state=fromExample(catalog.examples.xingzhu,catalog,base),e=state.skills[0],n=e.nodes[0];
 assert.match(renderNode(state,base,e,n).html,/growth-number/);n.growth={ratio:false};assert.ok(!renderNode(state,base,e,n).html.includes('growth-number'));
});
test('term annotation is longest-first, escapes markup and keeps growth color',()=>{
 const out=annotate([{text:'<img>【强化追加攻击】提高20%。',growth:true}],[{name:'追加攻击'},{name:'强化追加攻击'}]);
 assert.ok(!out.includes('<img>'));assert.match(out,/&lt;img&gt;/);assert.equal((out.match(/data-action="page-term"/g)||[]).length,1);assert.match(out,/data-term="强化追加攻击"/);assert.match(out,/>20%<\/span>/);
});
test('page glossary excludes names and brackets without an explicit site definition',()=>{
 const c=character('1201'),t=pageTerms({terms:[]},catalog,['【不求人】触发追加攻击。'],[{id:c.id,variant:'base'}]);
 assert.ok(!t.some(x=>x.name==='不求人'));assert.ok(t.some(x=>x.name==='追加攻击'));assert.ok(!t.some(x=>x.name==='奥迹'));
 assert.ok(!t.map(x=>x.description).join('').match(/#\d+\[/));
 const local=pageTerms({terms:[{id:'local',name:'追加攻击',description:'我的定义'}]},catalog,['追加攻击']);assert.equal(local.length,1);assert.equal(local[0].description,'我的定义');
});
test('copy of a module has independent IDs, source context and source levels',()=>{
 const state=fromExample(catalog.examples.xingzhu,catalog,base),m=module('1201','120102'),before=JSON.stringify(m);
 const a=copyModuleInto(state,character('1201'),m,catalog,'10'),b=copyModuleInto(state,character('1201'),m,catalog,'1');
 assert.notEqual(a.id,b.id);assert.notEqual(a.nodes[0].blockId,b.nodes[0].blockId);assert.match(renderEntry(state,base,a),/28%/);assert.match(renderEntry(state,base,b),/14%/);
 assert.equal(a.sourceCharacterId,'1201');assert.equal(a.energy.gain,null);assert.equal(a.skillPoints.cost,1);assert.equal(JSON.stringify(m),before);
 assert.deepEqual(restoreProject(JSON.stringify(state),base),state);
});
test('full memory character creates valid independent memosprite entries and term definitions',()=>{
 const c=character('1407'),s=characterDraft(c,c.modules,catalog);assert.ok(s.companions.length);assert.ok(s.skills.filter(e=>e.kind==='忆灵技').length>1);
 for(const e of s.skills.filter(e=>['忆灵技','忆灵天赋'].includes(e.kind)))assert.ok(s.companions.some(x=>x.id===e.owner));
 assert.ok(s.terms.length);assert.deepEqual(restoreProject(JSON.stringify(s),base),s);
});
test('all roster modules serialize into valid drafts without merging enhanced versions',()=>{
 for(const c of roster.characters)for(const variant of c.variants){const s=characterDraft(c,c.modules,catalog,variant);const serialized=JSON.stringify(s);assert.ok(serialized.length<5000000);assert.deepEqual(restoreProject(serialized,base),s);assert.ok([...s.skills,...s.traces,...s.eidolons].every(e=>e.sourceVariant===variant));}
});
test('old builtin snapshots gain metadata without losing user template edits',()=>{
 const state=fromExample(catalog.examples.xingzhu,catalog,base);state.overrides.damage=copy(findDef(state,base,'damage'));for(const f of Object.values(state.overrides.damage.fields))delete f.growsWithLevel;
 const original=restoreProject(JSON.stringify(state),base);assert.ok(!original.overrides.damage);
 state.overrides.damage.template+='保留修改。';const changed=restoreProject(JSON.stringify(state),base);assert.ok(changed.overrides.damage.fields.ratio.growsWithLevel);assert.match(changed.overrides.damage.template,/保留修改/);
});

test('source text retains character references inside memosprite skills',()=>{
 for(const c of roster.characters)for(const m of c.modules.filter(m=>m.description)){
  const {state,entry}=modulePreview(c,m,'1');
  const actual=renderEntry(state,[],entry).replace(/\s/g,''),expected=m.description.replaceAll('{NICKNAME}',c.name).replace(/\s/g,'');
  assert.equal(actual,expected,c.id+' / '+m.id);
 }
});

test('level changes update imported tables but preserve manually edited parameters',()=>{
 const c=character('1201'),s=characterDraft(c,c.modules,catalog),e=s.skills.find(e=>e.sourceModuleId==='1201/skills/120102');
 setEntryLevel(s,base,e,10);assert.match(renderEntry(s,base,e),/28%/);
 e.nodes[0].params.p2_pct='37.5%';setEntryLevel(s,base,e,1);assert.match(renderEntry(s,base,e),/37.5%/);
});

test('reusing a source block in a memosprite skill retains the character reference',()=>{
 const c=character('1402'),s=characterDraft(c,c.modules,catalog),e=s.skills.find(e=>e.name==='枯草之盈'),def=findDef(s,base,e.nodes[0].blockId);
 const fresh=instance(def);assert.equal(fresh.statSource,'character');assert.match(renderNode(s,base,e,fresh).plain,/使阿格莱雅恢复20点能量/);
});
test('edited source terms override both character and global definitions',()=>{
 const c=character('1307'),s=characterDraft(c,c.modules,catalog);
 for(const name of ['奥迹','基础概率']){const t=s.terms.find(t=>t.name===name);assert.ok(t);t.description='我改过的定义';t.userEdited=true;
 const results=pageTerms(s,catalog,[name],[{id:c.id,variant:'base'}]);assert.equal(results.length,1);assert.equal(results[0].description,'我改过的定义');}
});
test('a source glossary resolves its own module level independently',()=>{
 const localCatalog={terms:[{id:'explicit',name:'测试机制',definitions:[{kind:'source_glossary_definition',textTemplate:'提高#1[i]%。',paramsByLevel:{'1':[0.1],'6':[0.6]},source:{unit_id:'c/skills/second/extra/1'}}]}]};
 const contexts=[{id:'c',moduleId:'c/skills/first',level:'1'},{id:'c',moduleId:'c/skills/second',level:'6'}];
 assert.equal(pageTerms({terms:[]},localCatalog,['测试机制'],contexts)[0].description,'提高60%。');
});

test('normal caps and default levels apply to every independent source skill',()=>{
 const caps={普攻:6,忆灵技:6,忆灵天赋:6,欢愉技:6,战技:10,终结技:10,天赋:10};
 for(const [kind,cap]of Object.entries(caps))assert.equal(normalSkillCap(kind),cap);
 for(const c of roster.characters)for(const m of c.modules.filter(m=>m.category==='skills')){
  const {entry}=modulePreview(c,m),cap=caps[m.kind]||1;
  assert.equal(entry.level,isFixedSourceSkill(m)?1:cap,m.id);
  assert.equal(entry.maxLevel,cap,m.id);assert.ok(sourceLevelOptions(m).every(l=>Number(l)<=cap));
 }
});
test('changing one of several same-type skills preserves the rest and whole-character copy',()=>{
 const c=character('1407'),basic=c.modules.find(m=>m.variant==='base'&&m.kind==='普攻');
 const s=characterDraft(c,c.modules,catalog,'base',{[basic.id]:'1'});
 for(const e of s.skills)assert.equal(e.level,e.sourceModuleId===basic.id?1:normalSkillCap(e.kind),e.sourceModuleId);
 const first=s.skills.find(e=>e.kind==='忆灵技'),other=s.skills.find(e=>e.kind==='忆灵技'&&e.id!==first.id),before=renderEntry(s,base,other);
 setEntryLevel(s,base,first,2);assert.equal(other.level,6);assert.equal(renderEntry(s,base,other),before);
 assert.throws(()=>setEntryLevel(s,base,first,7),/1～6/);assert.throws(()=>setEntryLevel(s,base,first,1.5));
 first.specialLevel=true;first.maxLevel=10;setEntryLevel(s,base,first,10);assert.equal(first.level,10);
});
test('newest source IDs come first while Trailblazer retains the final ascending group',()=>{
 const original=roster.characters.map(c=>c.id),sorted=sortRoster(roster.characters),ordinary=sorted.filter(c=>c.name!=='开拓者'),trailblazers=sorted.filter(c=>c.name==='开拓者');
 assert.deepEqual(ordinary.map(c=>Number(c.id)),ordinary.map(c=>Number(c.id)).sort((a,b)=>b-a));
 assert.deepEqual(sorted.slice(-trailblazers.length),trailblazers);assert.deepEqual(trailblazers.map(c=>c.id),original.filter(id=>character(id).name==='开拓者'));
 assert.deepEqual(roster.characters.map(c=>c.id),original);
});
test('1407 and 1501 underline exactly the source occurrences, with no skill or sprite names',()=>{
 for(const [id,count,names]of [['1407',13,['连携攻击','召唤忆灵','行动提前','境界','后援','无法战斗状态','抗性穿透']],['1501',19,['笑点','好活当赏','欢愉伤害','抗性穿透','额外回合']]]){
  const c=character(id),s=characterDraft(c,c.modules,catalog),entries=[...s.skills,...s.traces,...s.eidolons],parts=entries.map(e=>entryParts(s,base,e)),terms=pageTerms(s,catalog,parts,previewContexts(s,base,entries));
  assert.deepEqual(terms.map(t=>t.name).sort(),names.sort());
  const output=parts.map(p=>annotate(p,terms)).join('');assert.equal((output.match(/term-link/g)||[]).length,count);
  for(const name of ['死龙','玻吕刻斯','新蕊','炽意','遗世冥域','爆点','红红火火','恍恍惚惚','拉黑'])assert.ok(!output.includes(`data-term="${name}"`));
 }
 const c=character('1407'),s=characterDraft(c,c.modules,catalog),e=s.eidolons.find(e=>e.rank===2),parts=entryParts(s,base,e),terms=pageTerms(s,catalog,[parts]);
 assert.ok(parts.some(p=>p.text.includes('召唤忆灵')));assert.ok(!annotate(parts,terms).includes('data-term="召唤忆灵"'));
});
test('legacy copied names stay stored but do not become terms; explicit user definitions work',()=>{
 const state={terms:[{id:'old',name:'死龙',description:'旧版自动复制',source_term_id:'old-sprite',source_description:'旧版自动复制'}]};
 assert.deepEqual(pageTerms(state,catalog,['召唤死龙和【新蕊】。']),[]);assert.equal(state.terms.length,1);
 state.terms[0].description='我的新机制';state.terms[0].userEdited=true;
 const parts=[{text:'死龙',siteSource:true}],terms=pageTerms(state,catalog,[parts]);assert.equal(terms[0].description,'我的新机制');assert.match(annotate(parts,terms),/term-link/);
});
test('combined source marks resolve known definitions and never invent an extra term',()=>{
 const c=character('1508'),s=characterDraft(c,c.modules,catalog),parts=s.skills.map(e=>entryParts(s,base,e)),terms=pageTerms(s,catalog,parts);
 assert.ok(terms.some(t=>t.name==='连携攻击'));assert.ok(terms.some(t=>t.name==='追加攻击'));assert.ok(!terms.some(t=>t.name==='连携追加攻击'));
 const output=parts.map(p=>annotate(p,terms)).join('');assert.match(output,/>连携追加攻击<\/button>/);
});
test('old drafts preserve above-normal levels as explicit special levels',()=>{
 const s=fromExample(catalog.examples.xingzhu,catalog,base),e=s.skills.find(e=>e.kind==='普攻');e.level=10;e.maxLevel=10;delete e.specialLevel;delete e.normalMaxLevel;
 const restored=restoreProject(JSON.stringify(s),base).skills.find(x=>x.id===e.id);assert.equal(restored.level,10);assert.equal(restored.specialLevel,true);assert.equal(restored.normalMaxLevel,6);
});

test('source candidates retain their own underlines, and old copies recover only metadata',()=>{
 const candidate=catalog.candidates.find(c=>c.id==='8eb87a169c45c529'),def=candidateDefinition(candidate),s=fromExample(catalog.examples.xingzhu,catalog,base),e=s.skills[0];
 s.customBlocks.push(def);e.nodes=[instance(def)];const parts=entryParts(s,base,e),terms=pageTerms(s,catalog,[parts]);
 assert.deepEqual(terms.map(t=>t.name),['召唤忆灵']);assert.match(annotate(parts,terms),/召唤忆灵<\/button>迷迷/);
 delete def.siteTerms;const before=JSON.stringify(e);hydrateSourceTerms(s,roster,catalog);assert.deepEqual(def.siteTerms,candidate.siteTerms);assert.equal(JSON.stringify(e),before);
 const c=character('1407'),draft=characterDraft(c,c.modules,catalog),d=draft.customBlocks.find(d=>d.siteTerms.length);const annotations=copy(d.siteTerms);delete d.siteTerms;
 hydrateSourceTerms(draft,roster,catalog);assert.deepEqual(d.siteTerms,annotations);
});

test('source traces contain three abilities and one lossless attribute summary per form',()=>{
 const raw=JSON.parse(fs.readFileSync(new URL('../data/4.5.54/character_modules.json',import.meta.url),'utf8')).characters;
 for(const c of roster.characters)for(const variant of c.variants){
  const traces=c.modules.filter(m=>m.variant===variant&&m.category==='traces');
  assert.equal(traces.length,4,c.id+variant);assert.equal(traces.filter(m=>m.kind==='额外能力').length,3);
  const summary=traces.find(m=>m.layout==='stat-summary');assert.ok(summary);assert.equal(summary.blocks.length,c.id==='1503'?4:3);
  const expected={};for(const t of raw.find(r=>r.id===c.id).traces.filter(t=>t.variant===variant&&t.kind==='stat_bonus'))for(const b of t.levels['1'].stat_bonuses)expected[b.property_type]=(expected[b.property_type]||0)+b.value;
  for(const b of summary.statBonuses)assert.equal(b.value,Number((expected[b.property]*(b.unit==='%'?100:1)).toFixed(6)));
  const p=modulePreview(c,summary),parts=entryParts(p.state,[],p.entry);assert.equal(parts.map(p=>p.text).join(''),renderEntry(p.state,[],p.entry));assert.equal(renderEntry(p.state,[],p.entry).split('\n').length,summary.blocks.length);assert.doesNotMatch(annotate(parts),/growth-number|\{数值\}|\{单位\}/);
 }
 const pearl=character('1503').modules.find(m=>m.layout==='stat-summary');assert.deepEqual(pearl.statBonuses.map(b=>[b.name,b.value,b.unit]),[['防御力',22.5,'%'],['速度',9,''],['效果抵抗',10,'%'],['欢愉度',10,'%']]);
});
test('all four exclusive effects move to skills and keep fixed numbers and editable content',()=>{
 const effects=roster.characters.flatMap(c=>c.modules.filter(m=>m.kind==='专属效果').map(m=>[c,m]));assert.equal(effects.length,4);
 for(const[c,m]of effects){assert.equal(m.category,'skills');const s=characterDraft(c,c.modules,catalog),e=s.skills.find(e=>e.sourceModuleId===m.id);assert.ok(e);assert.ok(!s.traces.some(t=>t.sourceModuleId===m.id));for(const d of s.customBlocks.filter(d=>e.nodes.some(n=>n.blockId===d.id)))for(const f of Object.values(d.fields))f.growsWithLevel=true;assert.doesNotMatch(annotate(entryParts(s,base,e)),/growth-number/);assert.ok(e.nodes.length);}
});
test('legacy trace drafts and archive edits retain changed attribute values during grouping',()=>{
 const c=character('1001'),summary=c.modules.find(m=>m.layout==='stat-summary');
 const legacy=n=>({id:n.id,name:n.name,kind:'属性行迹',category:'traces',variant:'base',levels:['1'],blocks:[{id:n.id.replaceAll('/','.'),name:n.name,template:n.name+'提高'+Number((n.value*(n.property==='SpeedDelta'?1:100)).toFixed(6))+(n.property==='SpeedDelta'?'':'%')+'。',fields:{},siteTerms:[]}]});
 const mods=summary.sourceNodes.map(legacy),first=mods[0],old=summary.sourceNodes[0];first.blocks[0].template=old.name+'提高99%。';
 const s=characterDraft(c,[],catalog);for(const m of mods)copyModuleInto(s,c,m,catalog);
 const upgrade={...legacy(old),id:'1001/skill_trees/obsolete',kind:'技能升级节点',blocks:[]};copyModuleInto(s,c,upgrade,catalog);
 const restored=restoreProject(JSON.stringify(s),base),group=restored.traces[0];assert.equal(restored.traces.length,1);assert.equal(group.nodes.length,3);
 const expected=Number((summary.statBonuses.find(b=>b.property===old.property).value+99-old.value*100).toFixed(6));assert.match(renderEntry(restored,base,group),new RegExp(old.name+'提高'+expected+'%'));
 const saved={[first.id]:first},before=JSON.stringify(saved),edited=organizeArchiveEdits(saved,roster)[summary.id],p=modulePreview(c,edited);assert.match(renderEntry(p.state,[],p.entry),new RegExp(old.name+'提高'+expected+'%'));assert.equal(JSON.stringify(saved),before);
});
