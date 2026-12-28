// Run the actual CLI. Nothing here depends on account data or a private seed.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {
  existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,symlinkSync,writeFileSync
} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const cli=fileURLToPath(new URL('sre/cli.mjs',import.meta.url))
const temp=mkdtempSync(join(tmpdir(),'littleica-project-'))
const path=(...parts)=>join(temp,...parts)
const read=file=>readFileSync(file,'utf8')
const doc=files=>({format:'littleica.project/1',files})
function invoke(pass,args){
 const r=spawnSync(process.execPath,[cli,...args,'--json'],{
   cwd:temp,encoding:'utf8',timeout:12000,maxBuffer:12*1024*1024
 })
 assert.ifError(r.error)
 assert.equal(r.status,pass?0:1,args.join(' ')+' '+r.stderr.slice(0,300))
 if(pass)return JSON.parse(r.stdout)
 assert.equal(r.stdout,'')
 const message=JSON.parse(r.stderr).error
 assert.ok(message)
 return message
}
const run=(...args)=>invoke(true,args)
const fail=(...args)=>invoke(false,args)
try{
 const dir=path('示例 源码'),extra=path('附加 角色.srz')
 mkdirSync(dir)
 const files={
   '共用 规则.sre':'library Resonance {\r\n  fn ratio() -> num { return 140% }\r\n}\r\n',
   '霁光.srz':'// 保留引号 " : \\\\ 与中文空格\n引用 Resonance\n角色 霁光 "cloud" { 命途 "智识" 属性 "冰" 基础属性 {生命:1200,攻击力:700,防御力:400,速度:110} 普攻 "蓝天" { 攻击 "普攻" { 伤害(主目标(), ratio(), "蓝天") } 恢复战技点(1) } }\n',
   '附加 角色.srz':'角色 夜色 "night" 继承 霁光 { 名称 "夜色" }'
 }
 for(const k of Object.keys(files).slice(0,2))writeFileSync(join(dir,k),files[k])
 writeFileSync(extra,files['附加 角色.srz'])
 writeFileSync(join(dir,'无关配置.json'),'{"not":"a project"}')
 writeFileSync(join(dir,'未选择.js'),'throw Error("不要执行我")')
 mkdirSync(join(dir,'嵌套'))
 writeFileSync(join(dir,'嵌套','异名.sre'),'not part of this project')
 const project='夜色 与 霁光.project.json',source=doc(files)
 assert.deepEqual(run('pack',dir,extra),source)
 const packed=run('pack',dir,extra,'--out',project)
 assert.equal(packed.format,source.format)
 assert.deepEqual(packed.files.sort(),Object.keys(files).sort())
 assert.deepEqual(JSON.parse(read(path(project))),source)
 const original=read(path(project))
 assert.match(fail('pack',extra,'--out',project),/已存在/)
 assert.equal(read(path(project)),original)
 const meta=run('check',project)
 assert.deepEqual([...meta.roles].sort(),['cloud','night'])
 const api=run('api',project)
 assert.deepEqual(api.roles,meta.roles)
 assert.ok(api.functions.length>0)
 const axis='对照 行动轴.json'
 writeFileSync(path('开局.json'),JSON.stringify({stage:'三目标训练',team:['cloud','night'],seed:'project-test',limit:240,meanCrit:true}))
 const result=run('run',project,'--input','开局.json','--out',axis)
 assert.ok(result.damage>0)
 assert.deepEqual(result,run('run',dir,extra,'--input','开局.json'))
 assert.deepEqual(run('replay',project,'--input',axis),{...result,verified:true})
 const destination='重新导入 01'
 const info=run('unpack',project,'--out',destination)
 assert.equal(info.files.length,3)
 assert.deepEqual(readdirSync(path(destination)).sort(),Object.keys(files).sort())
 for(const k in files)assert.equal(read(path(destination,k)),files[k])
 assert.deepEqual(run('pack',destination),source)
 const reopened=run('check',destination)
 assert.deepEqual(reopened.roles.sort(),[...meta.roles].sort())
 assert.deepEqual(reopened.kitData,meta.kitData)
 assert.deepEqual(run('run',destination,'--input','开局.json'),result)
 assert.match(fail('unpack',project,'--out',destination),/已存在/)
 mkdirSync(path('空目录'))
 assert.match(fail('unpack',project,'--out','空目录'),/已存在/)
 assert.match(fail('pack',dir,dir),/重名/)
 assert.match(fail('check',project,extra),/重名/)
 const bad='损坏.project.json'
 const target='不得创建'
 const invalid=(json,reason)=>{
   writeFileSync(path(bad),typeof json==='string'?json:JSON.stringify(json))
   assert.match(fail('unpack',bad,'--out',target),reason)
   assert.equal(existsSync(path(target)),false)
 }
 for(const name of ['../escape.srz','sub/dir.sre','..\\escape.srz','/root.srz','C:escape.sre','x\x00.srz','bad.txt','a'.repeat(129)+'.srz'])
   invalid(doc({'可用.sre':'valid first',[name]:'x'}),/文件名/)
 assert.equal(existsSync(path('escape.srz')),false)
 invalid(doc({'A.srz':'','a.SRZ':''}),/重名/)
 invalid('{"format":"littleica.project/1","files":{"a.srz":"x","\\u0061.srz":"y"}}',/重复键/)
 invalid(doc({'x.srz':1}),/有效文本/)
 invalid(doc({'long.srz':'a'.repeat(200001)}),/20 万/)
 invalid(doc({}),/78/)
 invalid(doc(Object.fromEntries(Array.from({length:79},(_,i)=>[i+'.sre','']))),/78/)
 invalid(doc([]),/项目文件/)
 invalid({...source,settings:{seed:'x'}},/format/)
 invalid({...source,format:'littleica.project/2'},/format/)
 invalid('{"files"',/解析/)
 invalid(' '.repeat(8000001),/过大/)
 if(process.platform!=='win32'){
   symlinkSync(path('空目录'),path('目标软链'),'dir')
   assert.match(fail('unpack',project,'--out','目标软链'),/已存在/)
   assert.deepEqual(readdirSync(path('空目录')),[])
   symlinkSync(extra,path('同名软链.srz'),'file')
   assert.match(fail('pack','同名软链.srz'),/实际源码/)
 }
 // Drafts may be moved between machines before all dependencies exist.
 // check must still reject a parseable but semantically incomplete project.
 writeFileSync(path('暂存.sre'),'use Missing\nrole Draft "draft" {}')
 run('pack','暂存.sre','--out','待补.project.json')
 assert.match(fail('check','待补.project.json'),/找不到库或命途/)
 run('unpack','待补.project.json','--out','暂存')
 assert.equal(read(path('暂存','暂存.sre')),read(path('暂存.sre')))
 console.log('Verified project interchange, API, replay, draft round trip, duplicate detection and exclusive extraction')
}finally{rmSync(temp,{force:true,recursive:true})}
