// The browser project is a flat, data-only archive. Packaging accepts drafts;
// only check / api / run / replay need to resolve libraries and prototypes.
import {
  closeSync, lstatSync, mkdirSync, openSync, readFileSync, readdirSync,
  rmdirSync, statSync, unlinkSync, writeFileSync
} from 'node:fs'
import {basename,dirname,join,resolve} from 'node:path'

export const projectFormat='littleica.project/1'
const fileLimit=800000,projectLimit=8000000
const sourcePattern=/^([^/\\\x00-\x1f:]{1,128})\.sr[ez]$/iu
function checkSource(name,source){
 if(!name.isWellFormed()||!sourcePattern.test(name))throw Error('不允许的项目文件名 '+JSON.stringify(name.slice(0,140))+'，需要平铺的 .srz 或 .sre 文件')
 if(typeof source!=='string'||source.length>200000||!source.isWellFormed())throw Error('源码需要有效文本，单份上限 20 万字符 · '+name)
}
function checkFiles(files){
 if(!files||typeof files!=='object'||Array.isArray(files))throw Error('未找到项目文件')
 const names=Object.keys(files)
 if(!names.length||names.length>78)throw Error('项目需要 1 至 78 份 SRZ / SRE')
 if(new Set(names.map(k=>k.toLowerCase())).size!==names.length)throw Error('项目内文件名不能重名')
 for(const k of names)checkSource(k,files[k])
 return names
}
function readText(file,limit){
 const stat=statSync(file)
 if(!stat.isFile())throw Error('请提供普通文件 · '+file)
 if(stat.size>limit)throw Error('文件过大 · '+file)
 const body=readFileSync(file)
 if(body.length>limit)throw Error('文件过大 · '+file)
 try{return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(body)}
 catch{throw Error('请使用 UTF-8 文本 · '+file)}
}
// JSON.parse keeps only the last value of identical keys. With this exact
// two-level shape, every extra key delimiter outside strings is a duplicate.
function keyCount(text){
 let count=0,quoted=false
 for(let i=0;i<text.length;i++){
   if(quoted&&text[i]==='\\'){i++;continue}
   if(text[i]==='"')quoted=!quoted
   else if(!quoted&&text[i]===':')count++
 }
 return count
}
export function readProject(file){
 const text=readText(file,projectLimit).replace(/^\uFEFF/,'')
 let doc
 try{doc=JSON.parse(text)}catch{throw Error('项目 JSON 无法解析 · '+file)}
 if(doc?.format!==projectFormat||!Object.hasOwn(doc,'files')||Object.keys(doc).some(k=>!['format','files','shared'].includes(k)))
   throw Error('需要 littleica.project/1 项目，可包含 format、files 和 shared')
 const names=checkFiles(doc.files)
 // A browser may preserve how the flat source tree was divided among
 // independent libraries. CLI replay always uses the attached snapshot.
 if(Object.hasOwn(doc,'shared')){
   const left=new Set(names)
   if(!Array.isArray(doc.shared)||!doc.shared.length)throw Error('共享依赖分组无效')
   for(const group of doc.shared){
     if(!Array.isArray(group)||!group.length||group.some(f=>!left.delete(f)))throw Error('共享依赖文件缺失或重复')
   }
   if(!left.size)throw Error('共享依赖不能替代主项目')
 }
 if(keyCount(text)!==names.length+Object.keys(doc).length)throw Error('项目 JSON 存在重复键')
 return doc.files
}
export function loadSources(inputs,{pack=false}={}){
 const files=Object.create(null),seen=new Set()
 function add(name,source){
   checkSource(name,source)
   const key=name.toLowerCase()
   if(seen.has(key))throw Error('项目内文件名不能重名 · '+name)
   if(seen.size>=78)throw Error('项目最多 78 份源文件')
   seen.add(key)
   files[name]=source
 }
 function source(f){
   const name=basename(f)
   if(!/\.sr[ez]$/i.test(name))throw Error('需要 .sre 或 .srz 文件 · '+f)
   if(pack&&lstatSync(f).isSymbolicLink())throw Error('打包时请提供实际源码文件 · '+f)
   add(name,readText(f,fileLimit))
 }
 for(const f of inputs){
   if(statSync(f).isDirectory()){
     for(const k of readdirSync(f).sort())if(/\.sr[ez]$/i.test(k))source(join(f,k))
   }else if(!pack&&/\.json$/i.test(f)){
     for(const [name,s] of Object.entries(readProject(f)))add(name,s)
   }else source(f)
 }
 if(!seen.size)throw Error('目录内未找到 SRE / SRZ')
 return files
}
export function encodeProject(files){
 checkFiles(files)
 const text=JSON.stringify({format:projectFormat,files},null,2)+'\n'
 if(Buffer.byteLength(text)>projectLimit)throw Error('项目 JSON 超过工坊导入上限 8 MB')
 return text
}
// Exclusive creation prevents replacement of an old project, a symlink or
// a pre-existing directory. Only undo files created by this invocation.
function createFile(name,text){
 let fd
 try{fd=openSync(name,'wx',0o600)}catch(e){
   if(e.code==='EEXIST')throw Error('输出已存在 · '+name)
   throw e
 }
 try{
   try{writeFileSync(fd,text)}finally{closeSync(fd)}
 }catch(e){try{unlinkSync(name)}catch{};throw e}
}
export function packProject(inputs,output){
 const files=loadSources(inputs,{pack:true}),text=encodeProject(files)
 if(!output)return text
 createFile(output,text)
 return {format:projectFormat,path:output,files:Object.keys(files)}
}
export function unpackProject(input,output){
 if(!output)throw Error('请用 --out 指定新目录')
 const files=readProject(input),names=Object.keys(files)
 const dest=resolve(output)
 const paths=names.map(name=>{
   const path=resolve(dest,name)
   if(dirname(path)!==dest||basename(path)!==name)throw Error('无效的输出文件名 '+name)
   if(process.platform==='win32'&&(/[*?"<>|]/.test(name)||/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:[ .]|$)/i.test(name)))
     throw Error('Windows 不支持这个文件名 '+name)
   return path
 })
 try{mkdirSync(dest,{mode:0o700})}catch(e){
   if(e.code==='EEXIST')throw Error('输出目录已存在 · '+dest)
   throw e
 }
 const created=[]
 try{
   for(const [i,path] of paths.entries()){
     createFile(path,files[names[i]])
     created.push(path)
   }
 }catch(e){
   for(const file of created)try{unlinkSync(file)}catch{}
   try{rmdirSync(dest)}catch{}
   throw e
 }
 return {format:projectFormat,path:output,files:names}
}

// Only probe a single JSON file. Directories and ordinary projects keep
// their original loading semantics and duplicate-key checks.
export function readCollection(inputs){
 if(inputs.length!==1||!/[.]json$/i.test(inputs[0])||!statSync(inputs[0]).isFile())return null
 const text=readText(inputs[0],projectLimit).replace(/^\uFEFF/,'')
 let doc
 try{doc=JSON.parse(text)}catch{return null}
 if(doc?.format!=='littleica.collection/1')return null
 if(!Array.isArray(doc.projects))throw Error('项目集缺少 projects 列表')
 const fields=doc.projects.reduce((n,x)=>n+1+Object.keys(x?.files||{}).length,2)
 if(keyCount(text)!==fields)throw Error('项目集 JSON 存在重复键或未声明的字段')
 return doc
}
