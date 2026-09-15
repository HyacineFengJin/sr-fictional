let locale='zh',messages={},patterns=[];
try{if(typeof window!=='undefined')locale=localStorage.getItem('starforge.locale')==='en'?'en':'zh'}catch{}
export const getLocale=()=>locale;
const escapeRE=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
export function configureLocale(next,dict={},dynamic={}){
 locale=next==='en'?'en':'zh';messages=dict;
 patterns=Object.entries(dynamic).map(([key,value])=>{const names=[];const source=key.split(/(\{[^{}]+\})/g).map(p=>{if(p.startsWith('{')&&p.endsWith('}')){names.push(p.slice(1,-1));return '(.+?)'}return escapeRE(p)}).join('');return {re:new RegExp('^'+source+'$','u'),names,value}});
}
export async function loadLocale(next=locale){
 const [dict,dynamic]=await Promise.all(['./ui-en.json','./ui-en-patterns.json'].map(async url=>{const r=await fetch(url);if(!r.ok)throw Error('Language resources could not be loaded.');return r.json()}));
 configureLocale(next,dict,dynamic);try{localStorage.setItem('starforge.locale',locale)}catch{}
 document.documentElement.lang=locale==='en'?'en':'zh-CN';document.title=locale==='en'?'Starforge · Character Workshop':'星构工坊 · 角色积木实验室';
}
export function tForLocale(text,targetLocale){const value=String(text??'');return targetLocale==='en'?(messages[value]||value):value;}
export function t(text,values={}){
 const original=String(text??'');let out=locale==='en'?(messages[original]||original):original;
 return out.replace(/\{(\w+)\}/g,(whole,key)=>Object.hasOwn(values,key)?values[key]:whole);
}
export function translateText(text){
 if(locale!=='en'||!/[\u3400-\u9fff]/u.test(text))return text;
 const trimmed=text.trim();let value=messages[trimmed];
 if(!value)for(const p of patterns){const match=trimmed.match(p.re);if(match){value=p.value.replace(/\{([^{}]+)\}/g,(whole,key)=>{const i=p.names.indexOf(key);return i<0?whole:t(match[i+1])});break;}}
 if(!value){
   // UI fragments surrounding protected user content or counts can be translated separately.
   value=trimmed.split(/(\s*[·/：]\s*)/g).map(part=>messages[part.trim()]||part).join('');
   if(value===trimmed){const phrases=Object.keys(messages).filter(k=>k.length>=2&&!/[{}<>]/.test(k)).sort((a,b)=>b.length-a.length);for(const key of phrases){if(value.includes(key))value=value.split(key).join(messages[key]);}}
 }
 return text.replace(trimmed,value);
}
const protectedContent='[data-user-text],input,textarea,script,style,.source-fragment p,.preview-skill p,.preview-skill h3,.node-sentence,.description,.term-row p,.term-row strong,.archive-identity h2,.character-strip h2,.character-card h2,.source-module-head h3,.node-head h4,.block-title h3,.roster-info strong,.template-sample,.block-card .flex>strong';
export function translateUI(root){
 if(locale!=='en'||!root)return;
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);const pending=[];
 while(walker.nextNode()){const n=walker.currentNode;if(!n.parentElement?.closest(protectedContent))pending.push(n);}
 for(const node of pending){const next=translateText(node.nodeValue);if(next!==node.nodeValue)node.nodeValue=next;}
 for(const el of root.querySelectorAll('[title],[aria-label],[placeholder]'))for(const attr of ['title','aria-label','placeholder'])if(el.hasAttribute(attr)){const before=el.getAttribute(attr),after=translateText(before);if(before!==after)el.setAttribute(attr,after);}
}
export function observeInterface(){
 const observer=new MutationObserver(()=>{observer.disconnect();translateUI(document.body);observer.observe(document.body,{subtree:true,childList:true,characterData:true});});
 observer.observe(document.body,{subtree:true,childList:true,characterData:true});translateUI(document.body);return observer;
}
