// User programs must work without any of the archived Roles/*.js files.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {create} from './simulator.mjs'
import {srParse,srDialect} from './sre/language.mjs'
import {srFiles,srNative,nativeRoles} from './sre/files.mjs'
const actors=Object.keys(nativeRoles)
const libraries=srFiles('lib')
const expose=['roles.minors=traceStats']
const base=create(expose)
const axis=(team,extra={})=>({team,stage:'三目标训练',limit:220,seed:'battle-05',meanCrit:true,...extra})
const run=(lab,team,extra)=>lab.replayAxis(axis(team,extra)).result
const clone={},chinese={}
const normalize=node=>JSON.stringify(node,(k,v)=>['at','end','file'].includes(k)?undefined:v)
assert.deepEqual(Object.keys(base.catalog).sort(),actors.slice().sort())
for(const [id,file] of Object.entries(nativeRoles)){
  const source=srNative[file],ast=srParse(file,source)
  assert.equal(ast.kind,'role')
  assert.equal(ast.key,id)
  assert.equal(ast.builtinId,null)
  assert.ok(!ast.parent)
  assert.equal(base.catalog[id].sourceFile,file)
  assert.doesNotMatch(source,/\b(defineRole|require|eval|Function|globalThis|importScripts)\s*\(/)
  assert.ok(ast.members.some(d=>d.k==='move'||d.k==='battle'))
  const cn=srDialect(file,source,'srz')
  chinese[id+'.srz']=cn
  const battle=tree=>tree.members.find(d=>d.k==='battle')
  assert.equal(normalize(battle(srParse(id+'.srz',cn))),normalize(battle(ast)),file)
  const fresh=source.replace(/(\brole\s+)\S+\s+"[^"]+"/,'$1Copy'+id+' "copy'+id+'"')
  assert.notEqual(fresh,source,file)
  clone['Copy'+id+'.sre']=fresh
}
// Keep each temporary project within the same source-file budget as the editor.
for(let offset=0;offset<actors.length;offset+=50){
 const batch=actors.slice(offset,offset+50)
 const zh=create([],Object.fromEntries(batch.map(id=>[id+'.srz',chinese[id+'.srz']])))
 assert.equal(zh.sre.roles.length,batch.length)
 const copies=create(expose,Object.fromEntries(batch.map(id=>['Copy'+id+'.sre',clone['Copy'+id+'.sre']])))
 for(const id of batch){
  const other='copy'+id,stock=base.kits[id],kit=copies.kits[other]
  assert.equal(copies.catalog[other].sourceFile,'Copy'+id+'.sre')
  assert.deepEqual(kit.white,stock.white,id+' white')
  assert.deepEqual(kit.boosts,stock.boosts,id+' boosts')
  assert.deepEqual(kit.ranks.map(r=>r.name),stock.ranks.map(r=>r.name),id+' ranks')
  assert.deepEqual(copies.roles.minors[other],base.roles.minors[id],id+' minors')
  if(srNative[nativeRoles[id]].includes('skillColumn ')){
    for(const [table,rows]of Object.entries(stock.params)){
      if(rows.some(row=>row.length))assert.deepEqual(kit.params[table],rows,id+' / '+table)
    }
  }
  const opts={limit:175}
  const fight=run(copies,[{id:other,rank:6}],opts)
  assert.ok(fight.rows.length&&Number.isFinite(fight.total),id)
  const formation=[{id,rank:6}]
  assert.deepEqual(run(base,formation,opts).rows,run(zh,formation,opts).rows,id+' bilingual events')
}
}
console.log(actors.length+' independent character definitions, 6-eidolon copies and bilingual battle rows passed')
// A pasted full definition still represents the same warehouse identity.
// No manual switch for the second id should be necessary. An independently
// authored variation must still take effect while that version is deployed.
{
 const owners=lab=>Object.keys(lab.catalog).filter(id=>lab.catalog[id].globalSkill)
 const copies=create(expose,Object.fromEntries(owners(base).map(id=>['Copy'+id+'.sre',clone['Copy'+id+'.sre']])))
 assert.deepEqual(owners(copies),owners(base))
 const gold=Function('catalog','kits','cones',readFileSync(new URL('instances.js',import.meta.url),'utf8')+'\n'+
   readFileSync(new URL('web/cost.js',import.meta.url),'utf8')+'\nreturn teamGold')(copies.catalog,copies.kits,copies.cones)
 for(const id of owners(base)){
   const cloneId='copy'+id
   assert.equal(copies.catalog[cloneId].globalSkillId,id)
   for(const enabled of [true,false,null]){
     const globalSkills=enabled===null?{}:{[id]:enabled,[cloneId]:true}
     const cfg=copies.axisConfig(axis([cloneId],{limit:90,globalSkills}))
     const effects=copies.simulate(cfg).initial.globalEffects
     assert.deepEqual(effects.map(e=>e.by),enabled===false?[]:['global-'+id],id+' '+enabled)
     assert.equal(gold(cfg,effects).reserve.some(item=>item.id===id),false)
   }
 }
 const modified=clone['Copy1511.sre'].replace(/b\.world\.ahaBase = [^\n]+/,'b.world.ahaBase = 333')
 const variant=create([],{'Copy1511.sre':modified})
 const check=team=>run(variant,team,{globalSkills:{1511:true},limit:60}).initial
 assert.equal(check(['copy1511']).shared.ahaBase,333)
 assert.notEqual(check(['copy1511','1511']).shared.ahaBase,333)
 assert.equal(check(['copy1511','1511']).globalEffects.length,1)
}
// Preserve the optional local JS tutorial's axis id and the moment at which
// its follow-up remembers its stack count, including non-max trace levels.
{
 const old=create([readFileSync(new URL('Examples/回响.js',import.meta.url),'utf8')])
 const classic=create([],srFiles('classic'))
 assert.equal(classic.catalog.echo.maxRank,2)
 for(const rank of [0,1,2])for(const sp of [0,3])for(const high of [false,true]){
   const team=[{id:'echo',rank,...(high?{}:{traces:{basic:2,skill:4,ultimate:3}})}]
   const opts={limit:440,sp,meanCrit:high}
   const actual=run(classic,team,opts)
   assert.ok(actual.rows.some(r=>r.kind==='追加攻击'))
   assert.ok(actual.rows.some(r=>r.kind==='终结技'))
   assert.deepEqual(actual,run(old,team,opts),'original tutorial '+[rank,sp,high].join('/'))
 }
}

// The playable example inherits ordinary attacks and reacts once per pair.
const sample=srFiles('reaction')
const afterimage=create([],sample)
const demo='example-afterimage'
assert.deepEqual(afterimage.kits[demo].gear,base.kits[1002].gear)
assert.deepEqual(afterimage.catalog[demo].state,{...base.catalog[1002].state,windMarks:0})
const test=axis([demo],{limit:480})
const {result,cfg}=afterimage.replayAxis(test)
const count=kind=>result.rows.filter(r=>r.id===demo&&r.kind===kind).length
assert.ok(count('追加攻击')>=2)
assert.equal(count('追加攻击'),Math.floor((count('普攻')+count('战技'))/2))
for(const row of result.rows.filter(r=>r.label==='追风')){
  assert.equal(row.hits[0].tag,'追加攻击')
  assert.equal(row.after.units[0].state.windMarks,0)
}
assert.deepEqual(afterimage.replayAxis(test).result.rows,result.rows)
assert.deepEqual(afterimage.replayAxis(afterimage.exportAxis(cfg,result)).result.rows,result.rows)
const doubled=create([],{'Afterimage.sre':sample['Afterimage.sre'].replace('80%','160%')})
const first=r=>r.rows.find(x=>x.label==='追风').hits[0].value
assert.equal(first(doubled.replayAxis(test).result),2*first(result))
const text=sample['Afterimage.sre']
const dialect=create([],{'追风.srz':srDialect('Afterimage.sre',text,'srz'),'规则.srz':srDialect('Battle.sre',libraries['Battle.sre'],'srz')})
assert.deepEqual(dialect.replayAxis(test).result.rows,result.rows)
console.log('Inherited attacks, deferred follow-ups, source mutation, repeat execution and JSON replay passed')

// Battle libraries are independently linked, share a combat context and
// permit only named imports. No custom rule may replace a stock dependency.
const compile=src=>create([],{'Probe.sre':'role Probe "probe" extends "1002" { '+src+' }'})
const probe=body=>compile('battle { '+body+' }')
const play=body=>run(probe('hook setup(b,u) { '+body+' }'),['probe'])
const local=create([],{
  'Private.sre':'library Battle { battle { fn double(n) { return n*2 } } }',
  'User.sre':'use Battle role Local "local" extends "1513" { battle { hook setup(b,u) { u.state.test = double(7) } } }'
})
assert.equal(run(local,['local']).initial.units[0].state.test,14)
assert.deepEqual(run(local,['1513','1511']).rows,run(base,['1513','1511']).rows)
const reader=create([],{
  'Safe.sre':'use Battle library Safe { battle { fn marked(u) { return matchesRole(u,"1002") and traceEnabled(u,"额外能力") } } }',
  'Agent.sre':`use Battle use Safe
   role Agent "agent" extends "1002" {
     battle {
       data state = {ready: false}
       hook setup(b, u) {
         let second = unitAtSlot(b.party,1)
         let data = aroundTarget(b.targets(),b.targets()[1])
         b.buff(u, "来源测试", 2, {atk: 100}, u)
         u.state.ready = marked(u) and u.id == "agent" and roleKey(u) == "1002"
         u.state.helpers = pathMembers(b.party, u.role.path).includes(u) and
           lowestRatio([u,second]) == second and hpFraction(second) == 0.5 and
           data.length == 3 and aroundTarget(data,second).length == 0 and
           keepTarget(b,data[0]) == data[0] and hasEffectFrom(u,"来源测试",u) and
           not hasEffectFrom(u,"来源测试",second) and effectFrom(u,"来源测试").mods.atk == 100 and
           talentParam(u) == tableParam(u,"04",10)
         u.state.atk = convertibleStat(b,u,"atk")
         grantPartyEnergy(b,b.party,7,true,"固定回能")
       }
     }
   }`
})
const initial=run(reader,[{id:'agent',energy:0,rank:0,tech:false},{id:'1001',energy:0,hp:50,tech:false}],{limit:1}).initial
assert.ok(initial.units[0].state.ready)
assert.ok(initial.units[0].state.helpers)
assert.ok(initial.units[0].state.atk>100)
assert.deepEqual(initial.units.map(x=>x.energy),[7,7])
const shared=(id,n)=>'role R'+id+' "'+id+'" extends "1002" { battle { system "trial/unique" { init: fn(b){ b.world.unique = (b.world.unique or 0) + '+n+' } } } }'
const same={'A.sre':shared('duoA',1),'B.sre':shared('duoB',1)}
assert.equal(run(create([],same),['duoA','duoB']).initial.shared.unique,1)
assert.throws(()=>create([],{...same,'B.sre':shared('duoB',2)}),/共享系统定义冲突/)
console.log('Private libraries, stock prototypes, identity, combat helpers and system deduplication passed')


// Reject invalid data, calls, leaked host objects, runaway code and
// partial parameter columns. Diagnostics must locate the author's file.
function rejects(op,pattern){
  assert.throws(op,e=>/Probe\.sre:\d+:\d+/.test(e.message)&&pattern.test(e.message),String(pattern))
}
for(const [expr,err] of [
  ['data state = { nested: [] }',/开局状态/],
  ['data fields = { charges: ["错误",-1] }',/资源字段/],
  ['data traces = {skill: 0}',/行迹等级/],
  ['data rank = 7',/初始星魂/],
  ['data identity = "other"',/保留/],
  ['let x = random()',/模块初始化/],
  ['hook on(b,u,e,x) { b.impossible() }',/战斗接口不存在/],
  ['hook setup(b,u) { b.energy(u) }',/b.energy.*参数/],
  ['hook setup(b,u) { b.energy(u,"five") }',/amount.*有限数值/],
  ['hook setup(b,u) { b.energy(u,20,1) }',/fixed.*布尔值/],
  ['hook on(b,u,e,x) { globalThis.alert(123) }',/没有声明/],
  ['hook on(b,u,e,x) { u.constructor() }',/非法|保留|标识符/],
  ['hook on(b,u,e,x) { stop } hook on(b,u,e,x) {}',/重复/],
  ['basic "测试" {kind: "普攻"}',/招式需要/],
  ['system "bad" { wrong: fn(){} }',/系统只接受/],
  ['fn f(b) { continue }',/不在循环/]
])rejects(()=>probe(expr),err)
for(const [body,err] of [
  ['while true {}',/循环超过/],
  ['fn recurse() { recurse() } recurse()',/调用/],
  ['u.state.n = 0 / 0',/有限数值/],
  ['b.world.test = 1 / 0',/有限数值/],
  ['u.role.kit.white[0] = 5',/只读/],
  ['b.cfg.seed = "stolen"',/只读/],
  ['b.party = []',/只读/],
  ['let a = b a["energy"](u,"five")',/amount.*有限数值/],
  ['u.state["constr" + "uctor"] = null',/非法|保留/],
  ['let l = [0] l[8192] = 0',/下标/],
  ['let l = [1] l.length = 999',/缩短/]
])rejects(()=>play(body),err)
rejects(()=>compile('identity "a b"'),/联动身份/)
rejects(()=>probe('data maxRank = 2 data rank = 3'),/星魂/)
rejects(()=>probe('data maxRank = 7'),/星魂/)
rejects(()=>compile('battle { data rank = 1 } skillColumn "fresh" 2 {1,2}'),/连续定义/)
rejects(()=>compile('battle { data rank = 1 } skillColumn "fresh" 0 {1,2} skillColumn "fresh" 1 {3}'),/等级数/)
rejects(()=>compile('eidolon 2 "错列" { boost "unknown" 1 }'),/未知的行迹槽/)
assert.throws(()=>run(probe('let list = [1] hook setup(b,u) { list.push(2) }'),['probe']),/只读/)
assert.throws(()=>run(probe('let arr = [{n: 1}] hook setup(b,u) { arr.at(0).n += 1 }'),['probe']),/只读/)
const wide=Object.fromEntries(Array.from({length:78},(_,i)=>['F'+i+'.sre','library F'+i+' {}']))
assert.equal(create([],wide).sre.modules.filter(m=>/^F\d+$/.test(m.name)).length,78)
console.log('Battle diagnostics, reference boundaries and invocation budgets passed')
