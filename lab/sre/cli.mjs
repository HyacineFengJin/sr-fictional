#!/usr/bin/env node
import {create} from '../simulator.mjs'
import {srDialect,srReadCollection} from './language.mjs'
import {srFiles} from './files.mjs'
import {loadSources,packProject,unpackProject,readCollection} from './project.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {basename} from 'node:path'
const usage=`SRE / SRZ 0.7.0-beta
  check / api / run / replay / compare 均可接收单个 .collection.json 项目集
  node sre/cli.mjs check  [文件或目录…]
  node sre/cli.mjs run    [文件或目录…] [--input 战斗.json] [--out 行动轴.json] [--log 记录.json]
  node sre/cli.mjs replay [文件或目录…] --input 行动轴.json
  node sre/cli.mjs compare [文件或目录…] --input 行动轴.json [--out 新轴.json] [--json]
  node sre/cli.mjs api    [文件或目录…]
  node sre/cli.mjs pack   文件或目录… [--out 角色.project.json]
  node sre/cli.mjs unpack 角色.project.json --out 新目录
  node sre/cli.mjs ast    文件
  node sre/cli.mjs convert 文件 --to srz|sre [--out 路径]
check、api、run、replay 和 compare 接受源码、目录或工坊 .project.json。省略输入时加载示例。
pack 省略 --out 时输出完整项目。打包和解包均不会覆盖已有文件。加 --json 输出机器可读摘要。`
const json=x=>JSON.stringify(x,null,2)
const fail=m=>{throw Error(m)}
const read=f=>readFileSync(f,'utf8')
async function main([op,...args]){
 if(!op||op==='--help'||op==='help')return console.log(usage)
 if(!['ast','api','check','run','replay','compare','convert','pack','unpack'].includes(op))fail(usage)
 const inputs=[],opts={}
 while(args.length){
   const key=args.shift()
   if(key==='--'){inputs.push(...args);break}
   if(key==='--json')opts.json=true
   else if(['--input','--out','--log','--to'].includes(key)){
     if(!args.length||args[0].startsWith('--'))fail('缺少文件名 '+key)
     opts[key.slice(2)]=args.shift()
   }else if(key.startsWith('-'))fail('未知参数 '+key)
   else inputs.push(key)
 }
 if(op==='pack'||op==='unpack'){
   if(Object.keys(opts).some(k=>!['out','json'].includes(k)))fail(op+' 只接受 --out 和 --json')
   if(op==='pack'&&!inputs.length)fail('pack 需要一份或多份源文件或目录')
   if(op==='unpack'&&(inputs.length!==1||!opts.out))fail('unpack 需要一份工坊项目和 --out 新目录')
   const result=op==='pack'?packProject(inputs,opts.out):unpackProject(inputs[0],opts.out)
   if(typeof result==='string')return process.stdout.write(result)
   return console.log(opts.json?json(result):[op==='pack'?'已打包':'已解包',result.files.length+' 份源码',result.path].join(' · '))
 }
 if(op==='convert'){
   if(inputs.length!==1||!['srz','sre'].includes(opts.to))fail('convert 需要一份文件和 --to srz 或 --to sre')
   const source=srDialect(basename(inputs[0]),read(inputs[0]),opts.to)
   if(opts.out)writeFileSync(opts.out,source,{flag:'wx'})
   else process.stdout.write(opts.json?json({source})+'\n':source)
   return
 }
 if(op==='ast'){
   if(inputs.length!==1)fail('ast 需要一份文件')
   return console.log(json(create().srParse(basename(inputs[0]),read(inputs[0]))))
 }
 const archive=readCollection(inputs)
 const projects=archive?srReadCollection(archive,srFiles('lib')):undefined
 const files=archive?{}:inputs.length?loadSources(inputs):srFiles('examples')
 const lab=create([],files,{projects,checkAll:op==='check'||op==='api'}),meta=lab.sre
 if(op==='api'){
   const {methods,fields,events,refs}=lab.srAPI()
   const {srBattleCatalog,srBattleFields,srBattleHooks,srBattleOptions,srBattleSystems,battleParameters}=await import('./reference.mjs')
   const battle={
     members:Object.fromEntries(Object.entries(srBattleCatalog).map(([owner,rows])=>[owner,
       Object.fromEntries(rows.map(([key,args,result,help])=>[key,{kind:args==null?'field':'method',params:battleParameters(owner,key,args),result,help}]))])),
     fields:Object.fromEntries(Object.entries(srBattleFields).map(([type,rows])=>[type,Object.fromEntries(rows.map(([key,result,help])=>[key,{result,help}]))])),
     hooks:srBattleHooks,options:srBattleOptions,
     systems:Object.fromEntries(Object.entries(srBattleSystems).map(([key,[args,help,types]])=>[key,{args:args?.split(', ')??null,types,help}])),
     libraries:Object.fromEntries(meta.modules.filter(m=>m.battleExports.length).map(m=>[m.name,m.battleExports]))}
   const describe=map=>Object.fromEntries([...map].map(([k,v])=>[k,v.type||v.types]))
   const api={...meta,battle,functions:[...new Set(methods.values())],values:describe(refs),events:describe(events),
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
 }):{stage:'三目标训练',team:projects?.flatMap(p=>p.ids)??meta.roles,seed:'1',limit:250}
 if(['replay','compare'].includes(op)&&!doc.format)fail(op+' 需要 --input 和完整行动轴')
 if(!opts.input&&(!doc.team.length||doc.team.length>4))fail('请用 --input 指定 1 至 4 名出战角色')
 const {cfg,result:r,comparison}=op==='compare'?lab.recalculateAxis(doc):lab.replayAxis(doc)
 const out={seed:cfg.seed,stage:cfg.preset,team:cfg.team.map(u=>lab.catalog[u.id].name),verified:!!doc.format&&!comparison,...(comparison?{comparison}:{}),
   actions:r.rows.length,damage:Math.round(r.total),av:+r.av.toFixed(4),cleared:r.cleared,reason:r.reason}
 if(opts.out)writeFileSync(opts.out,json(lab.exportAxis(cfg,r))+'\n',comparison?{flag:'wx'}:{})
 if(opts.log)writeFileSync(opts.log,json(r)+'\n',comparison?{flag:'wx'}:{})
 console.log(opts.json?json(out):[comparison?'按原操作重算 · '+comparison.changes.length+' 处变化':out.verified?'重放一致':'演算完成',out.team.join(' / '),out.actions+' 步',out.av+' AV',out.damage+' 伤害',out.reason].join(' · '))
}
try{await main(process.argv.slice(2))}catch(e){
 if(process.argv.includes('--json'))console.error(json({error:e.message}))
 else console.error(e.message)
 process.exitCode=1
}
