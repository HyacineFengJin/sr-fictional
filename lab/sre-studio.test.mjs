// Keep the editor's static analysis, aliases, execution and source jumps in sync.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {create} from './simulator.mjs'
import {srCore,srFiles,srNative} from './sre/files.mjs'
import {roleCatalog} from './sre/host.mjs'
import {srDialect,srAPI,srWithLibraries} from './sre/language.mjs'
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8')
const lib=srFiles('lib'),examples=srFiles('examples')
const scenario=(team,limit=250)=>({team,stage:'三目标训练',seed:'studio',meanCrit:true,limit,globalSkills:{1506:false,1407:false,1511:false}})
const duo=['herta-editor','herta-note']
const showcase=srFiles('showcase')
const dialect=(files,to)=>Object.fromEntries(Object.entries(files).map(([f,s])=>[f.replace(/\.sr[ez]$/,'.'+to),srDialect(f,s,to)]))
const select=(...names)=>Object.fromEntries(names.map(f=>[f,examples[f]]))
{
  const native={id:'7777',name:'原版',element:'冰',path:'智识'}
  const projects=[
    {native:true,roleId:native.id,files:['7777.sre']},
    {recoveredTemplate:true,files:['旧稿.srz'],draft:{'旧稿.srz':'角色 Old "7777" 继承 "7777" { 名称 "早期参数页" }'}}
  ]
  const entries=new Function('DATA','srProjects',
    'const studioSite=true,defaultGroupCount=1,modified=g=>!g.native;\n'+
    [read('sre/api.js'),read('sre/parser.js'),read('web/workshop.js'),'return catalogEntries'].join('\n;\n'))({roster:[native]},projects)
  assert.equal(entries()[0].file,'7777.sre')
  assert.equal(entries('mine')[0].file,'旧稿.srz')
  projects[1].record={ids:[native.id],title:'已存档'}
  assert.equal(entries()[0].file,'旧稿.srz')
  assert.equal(entries('built')[0].file,'7777.sre')
}
const cases=[
  [['draft'],{'入门.srz':read('sre/入门.srz')}],
  [['1401','1013'],select('奇缘.srz','黑塔.srz')],
  [['1401','1013'],select('大黑塔.srz','黑塔.srz')],
  [['1302'],select('Argenti.sre')],
  [['echo','1013'],select('观测员.srz','回响.srz')],
  [['arc-light'],srFiles('loadout')],
  [['meter-demo'],srFiles('flow')],
  [duo,showcase],
  [['eclipse-demo'],srFiles('formulas/srz')],
  [['eclipse-demo'],srFiles('formulas/sre')]
]
for(const [team,files] of cases){
  const code=dialect(files,'sre'),back=dialect(code,'srz')
  assert.deepEqual(dialect(code,'sre'),code)
  assert.deepEqual(dialect(back,'srz'),back)
  const execute=f=>create([],f).replayAxis(scenario(team)).result
  const expected=execute(files)
  assert.deepEqual(execute(code),expected,'SRE results for '+team)
  assert.deepEqual(execute(back),expected,'SRZ results for '+team)
}
const stat=srAPI()
for(const [term,key] of Object.entries(stat.stats)){
  const cs='角色 T "edit" { 面板 { '+term+': 5 } }'
  const en=srDialect('t.srz',cs,'sre'),zh=srDialect('t.sre',en,'srz')
  const word=s=>s.split(' ')[6].replace(':','')
  assert.match(word(en),/^[a-zA-Z]/,en)
  assert.match(word(zh),/^\p{Script=Han}/u,zh)
  assert.equal(stat.statKey(word(zh)),key)
  assert.equal(stat.statKey(word(en)),key)
}
const renameLibrary={'改名.sre':srDialect('战斗.srz',lib['战斗.srz'],'sre')}
const renamed=srWithLibraries(lib,renameLibrary)
assert.ok(!Object.hasOwn(renamed,'战斗.srz')&&Object.hasOwn(renamed,'Combat.sre'))
const base=create()
const hosts=roleCatalog(base)
const differing=[]
for(let start=0;start<hosts.length;start+=50){
 const batch=hosts.slice(start,start+50)
 const clones=create([],Object.fromEntries(batch.map(({id})=>[id+'.srz','角色 派生'+id+' "v'+id+'" 继承 "'+id+'" {}'])))
 for(const {id} of batch){
  const run=who=>clones.replayAxis(scenario([who],160)).result.rows.map(r=>[r.label,r.av,r.damage])
  const old=run(id),next=run('v'+id)
  if(JSON.stringify(old)!==JSON.stringify(next))differing.push([id,old.length,next.length,old.reduce((n,r)=>n+r[2],0),next.reduce((n,r)=>n+r[2],0)])
}
}
assert.deepEqual(differing,[],'A minimal derived definition must keep its prototype’s solo actions and damage: '+JSON.stringify(differing))
const code=[...srCore,'tables.js','instances.js','rules.js','web/checker.js'].map(read).join('\n;\n')
let msg
const check=new Function('postMessage','let onmessage;\n'+code+'\nreturn onmessage')(r=>msg=r)
const rename=new Function(read('web/links.js')+'\nreturn srRename')()
const index=files=>{
  check({data:{hosts,lib,native:srNative,index:true,files}})
  assert.equal(msg.error,undefined)
  return msg.refs
}
const files={...showcase,'独立.srz':'库 旁注 { 状态 边注 上限 2 持续 2 { 速度: 4 } }'}
files['共校.srz']+='\n// 边注 与 交稿 保留\n'
const refs=index(files)
const note=refs.find(r=>r.name==='边注'&&r.module==='共校')
assert.equal(note.uses.length,7)
const signal=refs.find(r=>r.name==='交稿')
assert.deepEqual(signal.uses.map(x=>x.kind).sort(),['发出','监听'].sort())
const change=rename(note,files,'校注')
assert.equal(change['独立.srz'],files['独立.srz'])
assert.match(change['共校.srz'],/\/\/ 边注 与 交稿 保留/)
assert.equal(index(change).find(r=>r.name==='校注').uses.length,7)
assert.throws(()=>rename(note,change,'旧版'),/源码已变化/)
assert.throws(()=>rename(note,files,'无效 标识符'),/名称/)
const bridge='const self={}, postMessage=msg=>{self.reply=msg}\n'+read('worker.js')+'\n;roles.testWorker=self'
const worker=create([bridge]).roles.testWorker
const project={key:'demo',version:'7',ids:duo,files:showcase}
const lab=create([],showcase)
const {cfg,result}=lab.replayAxis(scenario(duo))
worker.onmessage({data:{type:'simulate',cfg,srLib:lib,srNative,projects:[project],traceSource:true}})
assert.equal(worker.reply.error,undefined)
const traced=worker.reply.result
const sites=traced.rows.flatMap(row=>row.srSources||[]).filter(t=>t.key)
assert.ok(sites.length>0&&sites.some(t=>t.file==='黑塔·批注.srz'))
for(const site of sites){
  assert.equal(site.version,project.version)
  assert.ok(project.ids.includes(site.id))
  assert.ok(showcase[site.file].split('\n')[site.line-1]?.trim())
  assert.ok(!site.source&&!site.files)
}
const axis=lab.exportAxis(cfg,traced)
assert.ok(!/srSources|srTruncated|herta-note\.srz|黑塔·批注\.srz/.test(JSON.stringify(axis)))
assert.deepEqual(lab.replayAxis(JSON.parse(JSON.stringify(axis))).result,result)
for(const row of traced.rows){delete row.srSources;delete row.srTruncated}
assert.deepEqual(traced,result)
const atlas=new Function([...srCore,'sre/dialect.js','web/atlas.js'].map(read).join('\n;\n')+
  '\nreturn {srAtlasEntries,srWritingExamples,srWriteExample,srLibraryState}')()
const libraryExamples=[false,true].map(en=>atlas.srAtlasEntries({},en,lib).filter(item=>item.group==='标准库'))
for(const [i,entries] of libraryExamples.entries()){
  const dialect=i?'sre':'srz'
  const file='Demo.'+dialect
  const inspect=files=>atlas.srLibraryState(lib,files,file,entries[0],0)
  assert.equal(entries.length,(lib[i?'Combat.sre':'战斗.srz'].match(/^\s*(fn|函数) /gm)||[]).length)
  assert.ok(entries.every(item=>item.fragment&&item.rule&&item.alt))
  assert.ok(entries.every(item=>item.implementation.startsWith(item.detail)&&item.implementation.endsWith('}')))
  const restored=entries.map(item=>item.implementation).join('').replace(/\s/g,'')
  const original=lib[i?'Combat.sre':'战斗.srz'].replace(/\/\/[^\n]*/g,'').replace(/\s/g,'')
  assert.equal(restored,original.slice(original.indexOf('{')+1,-1),'read-only source matches the complete library')
  for(const item of entries){
    const pair=libraryExamples[1-i].find(e=>e.key===item.alt)
    assert.equal(pair?.alt,item.key)
    assert.equal(pair?.props.length,item.props.length)
    assert.ok(item.detail.includes(item.key+'('))
    const body=(i?'role Demo "atlas" extends "1001"':'角色 Demo "atlas" 继承 "1001"')+' {\n'+item.fragment+'\n}'
    const run=source=>create([],{[file]:source}).replayAxis(scenario(['atlas'],140)).result
    const full=item.header+'\n'+body
    assert.equal(inspect({[file]:body}).prefix,item.header+'\n')
    assert.equal(inspect({[file]:full}).prefix,'')
    assert.equal(inspect({[file]:full,[item.origin]:lib[item.origin]}).own,item.origin)
    assert.ok(inspect({[file]:full,[item.origin]:lib[item.origin]+'\n// custom'}).problem)
    if(i)assert.deepEqual(run(full),run(pair.header+'\n角色 Demo "atlas" 继承 "1001" {\n'+pair.fragment+'\n}'),item.key)
  }
}
console.log('Library examples ·',libraryExamples[0].length,'pairs compiled and replayed in SRZ / SRE.')
for(const en of [false,true]){
  const all=atlas.srAtlasEntries(showcase,en)
  assert.ok(all.length>130)
  assert.ok(all.some(e=>e.group==='项目'&&e.key==='交稿'&&e.file==='共校.srz'))
  assert.ok(all.every(e=>e.key&&e.detail&&!e.detail.includes('undefined')))
  for(const e of all.filter(e=>['函数','事件','变量'].includes(e.group)))assert.ok(e.rule,e.key+' missing documentation')
  assert.ok(all.find(e=>e.example==='resourceChange').props.some(p=>p.names.includes('overflow')))
}
for(const key of Object.keys(atlas.srWritingExamples)){
  const run=en=>{
    const part=atlas.srWriteExample(key,en)
    const demo=create([],{'字典.srz':'角色 词典 "atlas" 继承 "1001" {\n'+part+'\n}'})
    return demo.replayAxis(scenario(['atlas'],140)).result
  }
  assert.deepEqual(run(true),run(false),'Dictionary sample '+key)
}
console.log('Workshop verified',cases.length,'projects in both dialects,',hosts.length,'derived roles,',sites.length,'source locations and reference-safe renaming.')
