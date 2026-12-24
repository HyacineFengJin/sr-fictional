#!/usr/bin/env node
import {create} from '../simulator.mjs'
import {srFiles} from './files.mjs'
import {readFileSync,writeFileSync,statSync,readdirSync} from 'node:fs'
import {basename,join} from 'node:path'
const usage=`SRE / SRZ 0.3.0-beta
  node sre/cli.mjs check  [文件或目录…]
  node sre/cli.mjs run    [文件或目录…] [--input 战斗.json] [--out 行动轴.json] [--log 记录.json]
  node sre/cli.mjs replay [文件或目录…] --input 行动轴.json
  node sre/cli.mjs api    [文件或目录…]
  node sre/cli.mjs ast    文件
默认加载示例目录。标准库始终可引用。加 --json 输出机器可读摘要。`
const json=x=>JSON.stringify(x,null,2)
const fail=m=>{throw Error(m)}
const read=f=>readFileSync(f,'utf8')
function main([op,...args]){
 if(!op||op==='--help'||op==='help')return console.log(usage)
 if(!['ast','api','check','run','replay'].includes(op))fail(usage)
 const inputs=[],opts={}
 while(args.length){
   const key=args.shift()
   if(key==='--json')opts.json=true
   else if(['--input','--out','--log'].includes(key)){
     if(!args.length||args[0].startsWith('--'))fail('缺少文件名 '+key)
     opts[key.slice(2)]=args.shift()
   }else if(key.startsWith('-'))fail('未知参数 '+key)
   else inputs.push(key)
 }
 if(op==='ast'){
   if(inputs.length!==1)fail('ast 需要一份文件')
   return console.log(json(create().srParse(basename(inputs[0]),read(inputs[0]))))
 }
 const files=inputs.length?{}:srFiles('examples')
 function add(f){
   const name=basename(f)
   if(!/\.sr[ez]$/i.test(name))fail('需要 .sre 或 .srz 文件 '+f)
   if(Object.hasOwn(files,name))fail('文件同名 '+name)
   if(statSync(f).size>800000)fail('文件太大 '+name)
   files[name]=read(f)
 }
 for(const f of inputs){
   if(statSync(f).isDirectory())for(const k of readdirSync(f).sort().filter(k=>/\.sr[ez]$/i.test(k)))add(join(f,k))
   else add(f)
 }
 if(!Object.keys(files).length)fail('目录内未找到 SRE / SRZ')
 const lab=create([],files),meta=lab.sre
 if(op==='api'){
   const {methods,fields,events,refs}=lab.srAPI()
   const describe=map=>Object.fromEntries([...map].map(([k,v])=>[k,v.type||v.types]))
   const api={...meta,functions:[...new Set(methods.values())],values:describe(refs),events:describe(events),
     fields:Object.fromEntries([...fields].map(([k,v])=>[k,describe(v)]))}
   return console.log(json(api))
 }
 if(op==='check'){
   if(opts.json)return console.log(json(meta))
   for(const m of meta.modules)console.log('✓',m.file,m.kind,m.name,m.base?'← '+m.base:'')
   return
 }
 const doc=opts.input?JSON.parse(read(opts.input),(k,v)=>{
   if(['__proto__','constructor','prototype'].includes(k))fail('无效 JSON 键 '+k)
   return v
 }):{stage:'三目标训练',team:meta.roles,seed:'1',limit:250}
 if(op==='replay'&&!doc.format)fail('replay 需要 --input 和完整行动轴')
 if(!opts.input&&(!doc.team.length||doc.team.length>4))fail('请用 --input 指定 1 至 4 名出战角色')
 const {cfg,result:r}=lab.replayAxis(doc)
 const out={seed:cfg.seed,stage:cfg.preset,team:cfg.team.map(u=>lab.catalog[u.id].name),verified:!!doc.format,
   actions:r.rows.length,damage:Math.round(r.total),av:+r.av.toFixed(4),cleared:r.cleared,reason:r.reason}
 if(opts.out)writeFileSync(opts.out,json(lab.exportAxis(cfg,r))+'\n')
 if(opts.log)writeFileSync(opts.log,json(r)+'\n')
 console.log(opts.json?json(out):[out.verified?'重放一致':'演算完成',out.team.join(' / '),out.actions+' 步',out.av+' AV',out.damage+' 伤害',out.reason].join(' · '))
}
try{main(process.argv.slice(2))}catch(e){
 if(process.argv.includes('--json'))console.error(json({error:e.message}))
 else console.error(e.message)
 process.exitCode=1
}
