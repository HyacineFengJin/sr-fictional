import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {create} from './simulator.mjs'
import {srFiles,srNative,srCore} from './sre/files.mjs'
import {srWorkspace,srBundleProject,srUnbundleProject,srDialect,srParse,srCollectProjects,srReadCollection} from './sre/language.mjs'
const sources=srFiles('tide'),lib=srFiles('lib')
const units=['tide-beacon','tide-ferry']
const record=(key,kind,files,ids=[])=>({key,kind,title:key,files,ids})
const demo=Object.keys(sources).map(file=>record(file, file==='航标.srz'?'equipment':file==='Beacon.sre'||file==='摆渡人.srz'?'role':'library',{[file]:sources[file]},file==='Beacon.sre'?[units[0]]:file==='摆渡人.srz'?[units[1]]:[]))
const load=(projects=demo)=>create([],{}, {projects})
function fight(l,level=1,team=units,limit=115,equip=0){
 const cfg=l.axisConfig({team,limit,stage:'单目标训练',meanCrit:true,seed:'tide'})
 if(level)cfg.team[equip]=l.swapGear(cfg.team[equip],{...cfg.team[equip].gear,cone:'91071',super:level })
 return l.simulate(cfg)
}

const shared=srWorkspace(demo,lib)
const provider=demo.find(p=>p.key==='Tides.sre')
const first=demo.find(p=>p.key==='Beacon.sre')
assert.deepEqual(shared.resolve(first).map(x=>x.m.name).sort(),['Surge','Tides','潮汐'])
assert.deepEqual(shared.users(provider.key).map(x=>x.key).sort(),['Beacon.sre','摆渡人.srz','航标.srz'].sort())
const active=load(),plain=load(demo.filter(p=>p.kind==='library'))
assert.equal(plain.sre.systems.includes('demo/tides'),false)
assert.equal(active.sre.systems.filter(n=>n==='demo/tides').length,1)
assert.equal(active.sre.paths.filter(x=>x==='潮汐').length,1)
assert.equal(active.cones['91071'].name,'潮痕')
assert.equal(active.relics['871'],'礁石与灯塔')
assert.equal(active.sre.roles.includes('tide-ferry'),true)
const tide=r=>r.rows.flatMap(a=>a.hits).filter(h=>h.type==='潮涌')
const none=fight(active,0),both=fight(active,1),high=fight(active,5)
assert.equal(tide(none).length,0)
assert.equal(none.rows.at(-1).after.shared.潮位,5)
assert.deepEqual(both.rows.find(r=>r.label==='点灯').after.tracked,['潮位'])
assert.equal(both.rows.find(r=>r.label==='点灯').after.shared.潮位,4)
assert.equal(tide(both).length,1)
assert.equal(tide(both)[0].from,'摆渡人')
assert.equal(tide(both)[0].bonus,2.5)
assert.equal(tide(high)[0].from,'守灯人')
assert.equal(high.rows.at(-1).after.shared.潮位,4)
assert.deepEqual(fight(active,1).rows,both.rows,'no state leak')
assert.deepEqual(fight(load([...demo].reverse()),1).rows,both.rows,'project order')
const changed=load(demo.map(p=>p.key!=='Surge.sre'?p:{...p,files:{[p.key]:p.files[p.key].replace(' * 25%', ' * 50%')}}))
for(const rank of [1,5]){
 const old=tide(fight(active,rank))[0],next=tide(fight(changed,rank))[0]
 assert.equal(next.bonus,4)
 assert.ok(Math.abs(next.value/old.value-1.6)<1e-10)
}
const setup=active.axisConfig({team:units,limit:105,stage:'单目标训练'})
const u=setup.team[0]
for(const slot of [4,5]){
 u.pieces[slot]=active.drawPiece({slot,set:'871',start:3,level:0},active.rollStream('tide-'+slot))
 active.recompute(u)
 const control=structuredClone(u)
 control.pieces[slot].set='308'
 active.recompute(control)
 assert.ok(Math.abs((u.stats.atk-control.stats.atk)-(slot===4?0:72))<1e-6,'二件套已在仓库生效')
 assert.equal(active.simulate(setup).initial.units[0].stats.atk,u.stats.atk,'进战不再重复计算')
}

// Private files are portable and capture the exact imported code.
const pack=srBundleProject(first,demo,lib)
assert.equal(Object.keys(pack.files).length,4)
assert.ok(!Object.hasOwn(pack.files,'航标.srz'))
const restored=srUnbundleProject(pack,[],lib)
assert.deepEqual(restored.files,first.files)
assert.equal(restored.added.length,3)
const repo=restored.added.map((x,i)=>({...x,key:'saved-'+i}))
const pulled=[first]
for(const key of ['摆渡人.srz','航标.srz']){
 const origin=demo.find(r=>r.key===key)
 const bundle=srBundleProject(origin,demo,lib)
 const next=srUnbundleProject(bundle,repo,lib)
 assert.deepEqual(next.files,origin.files)
 assert.equal(next.added.length,0)
 assert.equal(next.reuse.length,3)
 pulled.push({...origin,files:next.files})
}
assert.deepEqual(fight(load([...repo,...pulled])).rows,both.rows,'two authors and one gear card share exactly one system')
const older=repo.map(p=>p.title==='Surge'?{...p,files:{'old.sre':sources['Surge.sre'].replace(' * 25%',' * 5%')}}:p)
assert.deepEqual(srUnbundleProject(pack,older,lib).changed,['Surge'])
assert.throws(()=>srUnbundleProject({...pack,shared:[...pack.shared,pack.shared[0]]},[],lib),/无效|重复/)
assert.throws(()=>srUnbundleProject({...pack,files:{...pack.files,'unused.sre':'library Hidden {}'},shared:[...pack.shared,['unused.sre']]},[],lib),/未引用/)
assert.throws(()=>srUnbundleProject({...pack,files:{...pack.files,'bad.sre':sources['Beacon.sre']},shared:[...pack.shared,['bad.sre']]},[],lib),/不能放入角色/)
const standalone=create([],pack.files)
assert.deepEqual(fight(standalone,0,[units[0]]).rows,fight(active,0,[units[0]]).rows)
const raw=srBundleProject(record('entry','role',{'Surge.sre':sources['Beacon.sre']}),demo,lib)
assert.equal(raw.files['Surge.sre'],sources['Beacon.sre'])
assert.ok(Object.values(raw.files).includes(sources['Surge.sre']))
const without=key=>demo.filter(p=>p.key!==key)
assert.throws(()=>load(without('Surge.sre')),/找不到库或命途 Surge/)
assert.throws(()=>load([...demo,{...provider,key:'another'}]),/重名/)
assert.throws(()=>load([...demo,record('loop','library',{'r.sre':'use Tides library Surge {}'})]),/重名/)
assert.throws(()=>load([...without('Surge.sre'),record('loop','library',{'r.sre':'use Tides library Surge {}'})]),/循环依赖/)
assert.throws(()=>load([...demo,record('collision','equipment',{'g.sre':sources['航标.srz'].replace('库 航标','库 另一件')})]),/重复|已被使用/)
assert.throws(()=>load([...demo,{...first,key:'dup-role'}]),/重复角色编号/)
assert.throws(()=>load(demo.map(p=>p===provider?{...p,paused:true}:p)),/缺少|找不到/)
assert.throws(()=>load([...demo,record('system','library',{'raw.sre':'library Battle {}'})]),/内置模块/)
const rev=demo.map(p=>({...p,files:Object.fromEntries(Object.entries(p.files).map(([file,s])=>{
 const next=file.endsWith('.sre')?'srz':'sre'
 return [file.replace(/sr[ez]$/,next),srDialect(file,s,next)]
}))}))
assert.deepEqual(fight(load(rev),1).rows,both.rows,'cross-dialect consumers')
const checker=[...srCore,'tables.js','instances.js','rules.js','web/checker.js'].map(n=>readFileSync(new URL(n,import.meta.url),'utf8')).join('\n;\n')
function check(data){
 let msg
 const run=new Function('postMessage','let onmessage;\n'+checker+'\nreturn onmessage')(r=>{msg=r})
 run({data:{native:srNative,lib,...data}})
 return msg
}
assert.deepEqual(check({validateVault:demo}),{valid:true})
// File aliases and lexical shadowing cannot silently create extra call sites.
{
 const changed=structuredClone(demo)
 const other=changed.find(p=>p.key==='摆渡人.srz')
 other.files={'Tides.sre':sources['摆渡人.srz'].replace('addTide(b, u, 2)','令 addTide = 2')}
 const sub=check({validateVault:changed,focusKey:'Tides.sre'})
 assert.ok(!sub.error,sub.error)
 const d=sub.refs.find(d=>d.name==='addTide')
 assert.deepEqual(d.uses.map(a=>a.project).sort(),['Beacon.sre','航标.srz'].sort())
 assert.equal(d.at.path,'Tides.sre')
}
{
 const graph=srWorkspace(demo,lib)
 assert.equal(graph.consumers('Surge').length,4)
 assert.equal(graph.consumers('Surge').filter(t=>t.direct).length,1)
 const subset=srCollectProjects(demo,['Beacon.sre'],lib)
 assert.equal(subset.list.length,4)
 const {doc}=srCollectProjects(demo,['航标.srz','Beacon.sre','摆渡人.srz'],lib)
 assert.equal(doc.projects.length,6)
 for(const p of doc.projects)assert.deepEqual(Object.keys(p),['files'])
 const imported=srReadCollection(JSON.parse(JSON.stringify(doc)),lib)
 assert.deepEqual(imported.flatMap(p=>p.ids).sort(),[...units].sort())
 assert.deepEqual(fight(load(imported)).rows,both.rows)
 assert.throws(()=>srReadCollection({...doc,settings:{}},lib),/项目/)
 assert.throws(()=>srReadCollection({...doc,projects:[...doc.projects,{files:{'x.js':'throw Error()'}}]},lib),/文件/)
 assert.throws(()=>srReadCollection({...doc,projects:doc.projects.filter(p=>!p.files['Surge.sre'])},lib),/找不到/)
 assert.throws(()=>srReadCollection({...doc,projects:[...doc.projects,...doc.projects]},lib),/重复/)
 assert.deepEqual(both.trackedInfo.潮位,{label:'潮位',timeline:true,start:0,cap:6})
 const c=active.axisConfig({stage:'单目标训练',team:units,shared:{潮位:5},limit:115})
 const r=active.simulate(c)
 assert.equal(r.initial.shared.潮位,5)
 assert.equal(tide(r)[0].from,'守灯人')
 assert.equal(r.rows.at(-1).after.shared.潮位,4)
 assert.throws(()=>active.simulate({...c,shared:{...c.shared,潮位:7}}),/范围/)
}
assert.match(check({validateVault:without('Surge.sre')}).error,/找不到/)
for(const p of demo){
 const result=check({files:p.files,providers:demo.filter(r=>r.kind!=='role'),index:true,projectKey:p.key})
 assert.ok(!result.error,result.error)
 assert.equal(result.kind,p.kind)
 assert.equal(result.imports.length,shared.resolve(p).length)
}
console.log('独立共享库、传递引用、跨语言、装备、状态隔离、导出快照与 IDE 更新校验通过')


// A typed path, one clock and a signal, shared across separately saved roles.
// Compiling the path again per recipient would advance two clocks or miss signals.
{
 const examples=srFiles('examples')
 const echo=examples['观测员.srz']
 const relay=record('echo-path','library',{'回响.srz':examples['回响.srz']})
 const a=record('a','role',{'观测员.srz':echo},['echo'])
 const b=record('b','role',{'peer.sre':srDialect('观测员.srz',echo.replace('回响观测员 "echo"','另一人 "peer"'),'sre')},['peer'])
 const play=records=>{
   const api=load(records)
   const cfg=api.axisConfig({team:['echo','peer'],limit:85,stage:'单目标训练',meanCrit:true,seed:'relay',globalSkills:{}})
   return api.simulate(cfg).rows
 }
 const rows=play([a,relay,b])
 const music=rows.filter(x=>x.label==='合奏')
 assert.equal(music.length,1)
 assert.equal(music[0].before.shared['sr.回响.余音'],2)
 assert.equal(music[0].after.shared['sr.回响.余音'],0)
 assert.deepEqual(rows.filter(x=>x.label==='余响').map(x=>x.actor),['回响观测员','另一人'])
 assert.deepEqual(rows,play([relay,b,a]))
 assert.deepEqual(rows,play([record('all','role',{...relay.files,...a.files,...b.files},['echo','peer'])]))
}
