// Convert grammar and known aliases only. Text, comments and user names are data.
function srDialect(file,source,language){
 const en=language==='sre'
 if(!en&&language!=='srz')throw Error('请选择 srz 或 sre')
 const api=srAPI(),tokens=srLex(file,source),idx=a=>a.line+':'+a.col
 const index=new Map(tokens.map((t,i)=>[idx(t.at),i])),edits=new Map()
 const at=(d,n=0)=>tokens[index.get(idx(d.at??d))+n]
 function replace(t,s){
   if(!t||s==null||!t.raw||s===t.raw||t.kind==='text'||t.kind==='number')return
   edits.set(t.offset,[t.raw.length,s])
 }
 function lexicon(pairs){
   const map=new Map()
   for(const s of pairs.split(' ')){
     const [z,e]=s.split('/')
     for(const k of [z,e])map.set(k,en?e:z)
   }
   return map
 }
 const keywords=lexicon('命途/path 名称/name 联动身份/identity 属性/element 说明/coverage 额外能力/trace 星魂/eidolon 天赋/talent 秘技/technique 普攻/basic 战技/skill 强化战技/enhanced 终结技/ultimate 欢愉技/show 忆灵技/memoSkill 忆灵天赋/memoTalent 真/true 假/false')
 const types=lexicon('数值/num 文本/text 布尔/bool 单位/unit 单位组/group 数列/numbers 状态/status')
 // Some engine keys are Chinese, others English. Prefer declared names to
 // raw engine keys, e.g. 冰伤害 ↔ iceDamage ↔ 冰, even for extension stats.
 const preferred=new Map(),stats=new Map()
 for(const word of [...Object.keys(api.stats),...Object.values(api.stats)]){
   const key=api.statKey(word)
   if(!preferred.has(key)&&(en?/^[a-z]/i.test(word):/^\p{Script=Han}/u.test(word)))preferred.set(key,word)
 }
 for(const [word,key] of Object.entries(api.stats)){
   stats.set(word,preferred.get(key));stats.set(key,preferred.get(key))
 }
 const alias=(map,n)=>{
   const item=map.get(n)
   if(!item)return
   const names=[...map].filter(([,x])=>x===item).map(([k])=>k)
   return names[en?1:0]
 }
 const ast=srParse(file,source,(t,...names)=>{
   if(t.v==='次'&&en){
     let end=t.offset+t.raw.length
     while(/[ \t]/.test(source[end]||''))end++
     edits.set(t.offset,[end-t.offset,''])
     return
   }
   if(names.includes('library')&&names.includes('role')){
     replace(t,lexicon('角色/role 库/library 命途/path').get(t.v))
   }else if(names.includes('true'))replace(t,keywords.get(t.v))
   else if(t.kind==='id')replace(t,names.find(n=>en?/^[a-z]/i.test(n):/^\p{Script=Han}/u.test(n)))
 })
 for(const section of ast.sections)replace(at(section),keywords.get(at(section).v))
 for(const t of tokens)if(t.kind==='symbol'&&['&&','||','!'].includes(t.v)&&t.raw!==t.v)
    replace(t,({'&&':en?'and':'且','||':en?'or':'或','!':en?'not':'非'})[t.v])
 const field=(name,type)=>{
   if(type&&api.fields.has(type))return alias(api.fields.get(type),name)
   const choices=new Set([...api.fields.values()].map(m=>alias(m,name)).filter(Boolean))
   if(choices.size===1)return [...choices][0]
 }
 function visit(x,locals){
   if(!x||typeof x!=='object')return
   if(Array.isArray(x)){for(const d of x)visit(d,locals);return}
   if(x.k==='call'&&x.name){
     const m=api.methods.get(x.name)
     if(m){
       replace(at(x),m.names[en?1:0])
       for(const a of x.args)if(a.name)replace(at(a),m.params.find(p=>p.names.includes(a.name))?.names[en?1:0])
     }
   }else if(x.k==='ref')replace(at(x),alias(api.refs,x.name))
   else if(x.k==='field')replace(at(x),field(x.name,x.x?.k==='ref'?locals.get(x.x.name):undefined))
   for(const [k,y] of Object.entries(x))if(k!=='at'&&k!=='section')visit(y,locals)
 }
 // Equipment grammar uses the keyword visitor above. Base and panel stat names are aliases;
 // paths, descriptions and item names are string data, never translation targets.
 for(const item of ast.gear){
   for(const field of item.fields)if(field.k==='baseStats'||field.k==='panel'){
     for(const value of field.values)replace(at(value),stats.get(value.name))
   }
 }
 for(const m of ast.members){
   const t=at(m),locals=new Map()
   // Battle grammar is translated during parsing. Object keys are exact
   // protocol names, even when they happen to be ordinary SRZ aliases.
   if(m.k==='battle')continue
   if(['move','prop'].includes(m.k))replace(t,keywords.get(t.v))
   if(m.k==='on'){
     replace(at(m,1),alias(api.events,m.name))
     if(m.params.length)locals.set(m.params[0],api.events.get(m.name)?.types[0])
   }
   if(m.k==='fn'||m.k==='signal'){
     for(const p of m.params){
       replace(at(p,2),types.get(p.type))
       locals.set(p.name,['单位','unit'].includes(p.type)?'unit':p.type)
     }
     if(m.k==='fn'&&m.type!=='void'){
       const pos=index.get(idx(t.at))
       for(let i=pos;i<tokens.length&&tokens[i].v!=='{';i++)if(tokens[i].v==='->'){replace(tokens[i+1],types.get(tokens[i+1].v));break}
     }
   }
   if(['stats','base','status'].includes(m.k))for(const v of m.values||[])replace(at(v),stats.get(v.name))
   if(m.k==='minor')replace(at(m,2),stats.get(m.stat))
   if(m.k==='boost'||m.k==='scale'){
     const slot=at(m,m.k==='boost'?1:2)
     replace(slot,keywords.get(slot.v))
   }
   visit(m,locals)
 }
 let out='',start=0
 for(const [pos,[size,word]] of [...edits].sort((a,b)=>a[0]-b[0])){
   out+=source.slice(start,pos)+word
   start=pos+size
 }
 out+=source.slice(start)
 srParse(file,out)
 return out
}
