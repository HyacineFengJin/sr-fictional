import {esc,renderEntry,renderNode,findDef,nodeSeparator} from './engine.js';
import {getLocale} from './i18n.js';

export function entryParts(state,base,entry) {
  const body=entry.nodes.flatMap((n,i)=>[...(i?[{text:nodeSeparator(state,base,entry,i),growth:false}]:[]),...renderNode(state,base,entry,n).parts]);
  const plain=body.map(p=>p.text).join('');
  const full=renderEntry(state,base,entry),index=full.indexOf(plain);
  return [{text:full.slice(0,index),growth:false},...body,{text:full.slice(index+plain.length),growth:false}];
}
const regexEscape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
export const siteTermNames=text=>text==='连携追加攻击'?['连携攻击','追加攻击']:[text.replace(/^【|】$/g,'')];
export const isSourceGlossary=t=>t.definitions?.some(d=>d.kind==='source_glossary_definition');
export const isCustomTerm=t=>!!(t.userEdited||!t.source_term_id||(Object.hasOwn(t,'source_description')&&t.description!==t.source_description));
export const visibleLocalTerms=(state,catalog)=>(state.terms||[]).filter(t=>isCustomTerm(t)||catalog.terms?.some(c=>c.id===t.source_term_id&&isSourceGlossary(c)));

// Source paragraphs use the original <u> occurrences. New prose can use known or explicitly defined terms.
export function annotate(parts,terms=[]) {
  let text='',offset=0;const growth=[],segments=[],links=[];
  for(const part of parts){const start=offset;text+=part.text;offset+=part.text.length;segments.push({...part,start,end:offset});if(part.growth)for(const m of part.text.matchAll(/-?\d+(?:\.\d+)?%?/g))growth.push([start+m.index,start+m.index+m[0].length]);}
  const paint=(start,end)=>{let out='',cursor=start;for(const[a,b]of growth){if(b<=cursor||a>=end)continue;const left=Math.max(a,cursor),right=Math.min(b,end);out+=esc(text.slice(cursor,left))+`<span class="growth-number">${esc(text.slice(left,right))}</span>`;cursor=right;}return out+esc(text.slice(cursor,end));};
  for(const s of segments.filter(s=>s.siteTerm)){
    const names=(s.siteNames||siteTermNames(s.siteTerm)).filter(name=>terms.some(t=>t.name===name));
    if(names.length)links.push({start:s.start,end:s.end,name:names[0]});
  }
  const names=[...new Set(terms.map(t=>t.name).filter(Boolean))].sort((a,b)=>b.length-a.length);
  if(names.length)for(const match of text.matchAll(new RegExp(names.map(regexEscape).join('|'),'gu'))){
    const start=match.index,end=start+match[0].length,custom=terms.some(t=>t.name===match[0]&&t.local);
    const matched=segments.filter(s=>s.start<end&&s.end>start);
    // A name may contain a glossary word (Aeon ★ Aha), but a name slot is not a definition reference.
    if(matched.every(s=>!s.termExcluded)&&(custom||matched.every(s=>!s.siteSource)))links.push({start,end,name:match[0]});
  }
  links.sort((a,b)=>a.start-b.start||b.end-a.end);let out='',cursor=0;
  for(const l of links){if(l.start<cursor)continue;const label=getLocale()==='en'?`View definition of ${l.name}`:`查看 ${l.name} 的定义`;out+=paint(cursor,l.start)+`<button type="button" class="term-link" data-action="page-term" data-term="${esc(l.name)}" aria-label="${esc(label)}">${paint(l.start,l.end)}</button>`;cursor=l.end;}
  return out+paint(cursor,text.length);
}
function definitionText(record,level='1') {
 const params=record.paramsByLevel?.[level]||record.params||[];
 return (record.textTemplate||record.rendered_text||'').replace(/#(\d+)\[[a-z]\d*\](%)?/g,(whole,index,pct)=>{
   const value=params[Number(index)-1];return typeof value==='number'?Number((value*(pct?100:1)).toFixed(6))+(pct?'%':''):whole;
 });
}
export function pageTerms(state,catalog,contents,contexts=[]) {
  const parts=contents.flatMap(c=>Array.isArray(c)?c:[{text:c}]),text=parts.map(p=>p.text).join('\n');
  const marked=new Set(parts.filter(p=>p.siteTerm).flatMap(p=>p.siteNames||siteTermNames(p.siteTerm)));
  const unmarked=parts.filter(p=>!p.siteSource&&!p.termExcluded).map(p=>p.text).join('\n');
  const definitionContexts=[...contexts,...[...(state.skills||[]),...(state.traces||[]),...(state.eidolons||[])].filter(e=>e.sourceModuleId).map(e=>({id:e.sourceCharacterId,variant:e.sourceVariant,moduleId:e.sourceModuleId,level:String(e.level)}))];
  const candidates=visibleLocalTerms(state,catalog).filter(isCustomTerm).map(t=>({id:t.id,name:t.name,description:t.description,scope:'当前角色',status:'自定义',local:true}));
  const preferred=new Set(candidates.map(t=>t.name));
  for(const t of catalog.terms||[]){
    if(!isSourceGlossary(t)||preferred.has(t.name)||(!marked.has(t.name)&&!unmarked.includes(t.name)))continue;
    const defs=t.definitions.filter(d=>d.kind==='source_glossary_definition');
    const pathFor=d=>d.source?.unit_id||(d.source?.character_id&&d.source?.json_path?d.source.character_id+d.source.json_path:'');
    const matching=d=>definitionContexts.find(c=>c.moduleId&&pathFor(d).startsWith(c.moduleId+'/'));
    const d=defs.find(matching)||defs[0],context=matching(d);
    candidates.push({id:t.id,name:t.name,description:definitionText(d,context?.level||'1'),scope:t.scope?.character_name||'原站通用术语',status:'原站释义'});
  }
  const result=[],seen=new Set();
  for(const t of candidates){const key=t.name+'\0'+t.description;if((text.includes(t.name)||marked.has(t.name))&&!seen.has(key)){seen.add(key);result.push(t);}}
  return result;
}
export function previewContexts(state,base,entries) {
  return entries.flatMap(e=>[
    ...(e.sourceCharacterId?[{id:e.sourceCharacterId,variant:e.sourceVariant||'base',level:String(e.level),moduleId:e.sourceModuleId}]:[]),
    ...e.nodes.map(n=>findDef(state,base,n.blockId)).filter(d=>d?.sourceCharacterId).map(d=>({id:d.sourceCharacterId,variant:d.sourceVariant||'base',level:String(d.sourceLevel||e.level),moduleId:d.source}))
  ]);
}
