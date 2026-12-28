// Exercise public files end-to-end in the same compiler and simulator as the IDE.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {create} from './simulator.mjs'
import {srCore,srFiles,srNative} from './sre/files.mjs'
import {roleCatalog} from './sre/host.mjs'
import {srDialect} from './sre/language.mjs'

const scenario=(team,limit=350,stage='单目标训练')=>({
  stage,team,limit,meanCrit:true,seed:'sre04',globalSkills:{1506:false,1407:false,1511:false}
})
const play=(lab,...args)=>lab.replayAxis(scenario(...args)).result
const roundTrip=(lab,axis)=>{
  const {cfg,result}=lab.replayAxis(axis)
  const doc=JSON.parse(JSON.stringify(lab.exportAxis(cfg,result)))
  assert.deepEqual(lab.replayAxis(doc).result,result)
  return result
}
const base=create()
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b)

for(const [id,prototype,alias,name] of [
  ['1401','"1401"','copy','大黑塔'],['1401','大黑塔','copy','试作'],
  ['1001','"1001"','94781','试作'],['1506','"1506"','sw-clone','试作']
]){
  const lab=create([],{'clone.srz':'角色 '+name+' "'+alias+'" 继承 '+prototype+' { 被动(t){若 t == 自身 { 提高("速度", 3) }} }'})
  assert.equal(lab.sre.kitAliases[alias],id)
  assert.equal(lab.roles.get(alias).prototypeId,id)
  assert.equal(lab.sre.modules.find(m=>m.id===alias).prototypeId,id)
  assert.deepEqual(lab.sre.kitData[alias].params,base.kits[id].params)
  assert.deepEqual(lab.kits[id].white,base.kits[id].white)
  assert.equal(lab.catalog[alias].globalSkill,undefined)
  const {cfg,result}=lab.replayAxis(scenario([id,alias],160))
  assert.equal(cfg.team[1].pieces.length,6)
  assert.deepEqual(cfg.team[1].pieces,cfg.team[0].pieces)
  assert.notEqual(cfg.team[1].pieces,cfg.team[0].pieces)
  near(result.initial.units[1].stats.spd-result.initial.units[0].stats.spd,3)
  for(const who of [alias,id])assert.ok(result.rows.some(r=>r.id===who))
}

// Parameter columns on an intermediate prototype pass to its children, never to the original.
const copies=create([],{
  'first.srz':'角色 一稿 "foo" 继承 "1001" { 技能参数 "01" 0 {2,2,2,2,2,2,2} }',
  'second.sre':'role V2 "foo-v2" extends 一稿 { passive(t) { if t == self { bonus("spd", 4) } } }',
  'third.srz':'角色 观察员 "observer" 继承 "1013" { 资源 总数 上限 4 入场 { 总数 = 数量(按编号(我方全体, "1001", 含派生: 真)) } }'
})
assert.equal(copies.kits['foo-v2'].params['01'][0][0],2)
assert.equal(copies.kits.foo.params['01'][0][0],2)
assert.equal(copies.kits[1001].params['01'][0][0],.5)
assert.equal(copies.roles.get('foo-v2').prototypeId,'1001')
assert.equal(play(copies,['1001','foo','foo-v2','observer'],20).initial.units[3].state.总数,3)

for(const id of ['1001','1401']){
  const lab=create([],{'trace.srz':'角色 速写 "swift" 继承 "'+id+'" { 小行迹 "外援" 速度 1 }'})
  const [original,swift]=lab.axisConfig(scenario([id,'swift'])).team
  assert.deepEqual(swift.stats,{...original.stats,spd:original.stats.spd+1})
}

// Reloading a stored project in the same battle worker cannot change the source of a quoted clone.
const hosts=create(['roles.install=files=>srInstall(srWithLibraries(srPack.lib,files),nativeFiles,true)'])
hosts.roles.install({'a.srz':'角色 改版 "1001" 继承 "1001" {技能参数 "01" 0 {2,2,2,2,2,2,2}}'})
hosts.roles.install({'b.srz':'角色 草案 "draft" 继承 "1001" {}'})
assert.equal(hosts.kits[1001].params['01'][0][0],2)
assert.equal(hosts.kits.draft.params['01'][0][0],.5)

const zh=`// 保留识别符与文本 "状态" 🧊
引用 战斗
角色 朝星 "spiral" {
  命途 "智识" 属性 "火" 面板 {生命: 3000, 攻击力: 1200, 速度: 120}
  状态 星火 上限 3 持续 2 { 增伤: 10, 速度: 2, 攻击百分比: 10, 击破特攻: -1 }
  资源 次数 上限 16
  资源 到期次数 上限 16
  当 状态变化(x) {
    若 x.单位 == 自身 且 x.名称 == 星火.名称 {
      次数 += 1
      若 x.到期 且 状态层数(x.目标, 星火) == 0 且 x.剩余回合 == 0 { 到期次数 += 1 }
      记录("状态 " + x.原因 + " " + x.原层数 + " → " + x.现层数)
    }
  }
  入场 { 全体施加(我方全体, 星火, 1) }
  普攻 "引燃" {
    若 次数 == 1 { 施加状态(自身, 星火, 层数: 3) }
    否则 { 若 次数 == 2 且 已满层(自身, 星火) { 消耗层数(自身, 星火) } }
    攻击 "普攻" { 伤害(主目标(), 100%, "灼伤") }
  }
}`
const en=`use Combat
role 朝星 "spiral" {
  path "智识" element "火" stats {hp: 3000, atk: 1200, spd: 120}
  status 星火 cap 3 turns 2 { dmg: 10, spd: 2, atkPct: 10, be: -1 }
  resource 次数 cap 16
  resource 到期次数 cap 16
  on statusChange(x) {
    if x.unit == self and x.name == 星火.name {
      次数 += 1
      if x.expired and statusStacks(x.target, 星火) == 0 and x.turns == 0 { 到期次数 += 1 }
      note("状态 " + x.reason + " " + x.before + " → " + x.after)
    }
  }
  setup { applyToAll(party, 星火, 1) }
  basic "引燃" {
    if 次数 == 1 { applyStatus(self, 星火, layers: 3) }
    else { if 次数 == 2 and atStackCap(self, 星火) { consumeStacks(self, 星火) } }
    attack "普攻" { deal(main(), 100%, "灼伤") }
  }
}`
const tokens=[]
const ast=base.srParse('file.srz',zh,(t,...names)=>tokens.push({t,names}))
assert.ok(tokens.some(({t,names})=>t.v==='状态'&&names.includes('status')))
for(const {t} of tokens)assert.equal(zh.slice(t.offset,t.offset+t.raw.length),t.raw)
assert.equal(ast.members.find(d=>d.k==='status').turns,2)
const cn=create([],{'朝星.srz':zh})
const combat=roundTrip(cn,scenario(['spiral'],380))
const rows=combat.rows.filter(x=>x.id==='spiral')
const unit=u=>u.units[0],spark=u=>unit(u).buffs.find(x=>x.name==='星火')
for(const [s,layers,turns,atk] of [[combat.initial,1,2,1320],[rows[0].after,3,2,1560],[rows[1].after,2,1,1440],[rows[2].after,0,0,1200]]){
  assert.equal(spark(s)?.layers??0,layers)
  assert.equal(spark(s)?.turns??0,turns)
  near(unit(s).stats.atk,atk)
  near(unit(s).stats.dmg,10*layers)
  near(unit(s).stats.be,-layers)
}
assert.equal(combat.final.units[0].state.次数,4)
assert.equal(combat.final.units[0].state.到期次数,1)
assert.deepEqual(play(create([],{'朝星.sre':en}),['spiral'],380),combat)
const translated=srDialect('朝星.srz',zh,'sre')
assert.ok(translated.startsWith(zh.split('\n')[0]))
assert.deepEqual(play(create([],{'朝星.sre':translated}),['spiral'],380),combat)

// Reapplying at the cap still resets time. Consumption must not do so.
const renewal=create([],{'renew.sre':`role Loop "refresh" {
  path "智识" element "冰" stats { hp:15000, spd:120 }
  status Tag cap 1 turns 2 {}
  resource Actions cap 9
  resource Refreshed cap 1
  setup { applyStatus(self, Tag) }
  basic "等待" {
    Actions += 1
    if Actions == 2 { applyStatus(self, Tag) }
  }
  on statusChange(x){
    if x.reason == "refresh" and x.before == 1 and x.after == 1 and x.turns == 2 {
      Refreshed += 1
    }
  }
}`})
const turns=play(renewal,['refresh'],350).rows.filter(x=>x.id==='refresh').map(r=>r.after.units[0])
assert.deepEqual(turns.map(u=>u.buffs.find(f=>f.name==='Tag')?.turns??0),[1,2,1,0])
assert.equal(turns[1].state.Refreshed,1)

// Two owners attach the same library effect to one recipient. A named source
// can read it, but each owner can only consume or remove its own contribution.
const pact=`library Pact {
  status Link cap 3 turns 2 { cd: 10 }
  signal Sent(caster: unit, receiver: unit, spec: status)
  fn send(dst: unit, levels: num) {
    targetAlly(dst, "战技")
    applyStatus(dst, Link, levels)
    emit Sent(self, dst, Link)
  }
}`
const caster=(key,n,leave=false)=>`use Pact
role `+key+' "'+key+`" {
  path "智识" element "冰" stats {hp: 2000, atk: 1000, spd: 155}
  setup {
    let dst = at(ofId(party, "B"), 0)
    send(dst, `+n+`)
    `+(leave?'removeStatus(dst, Link) removeStatus(dst, Link)':'')+`
  }
  basic "观察" {}
}`
const recipient=`引用 Pact
角色 望星 "B" {
  命途 "智识" 属性 "火" 面板 {生命: 1000, 速度: 100}
  资源 已收 上限 100
  资源 指定 上限 100
  资源 移除数 上限 100
  资源 成功 上限 100
  当 Sent(src, dst, 规格) {
    若 dst == 自身 且 规格 == Link 且 状态回合(自身, 规格, 来源: src) == 规格.持续 {
      已收 += 状态层数(自身, 规格, 来源: src)
    }
  }
  当 指定友方后(x) {
    若 x.目标 == 自身 且 非 x.群体 且 x.类别 == "战技" { 指定 += 1 }
  }
  当 状态变化(x) {
    若 x.目标 == 自身 且 x.原因 == "remove" { 移除数 += 1 }
  }
  当 战斗开始 {
    令 同伴 = 同属性(排除(我方全体, 自身), "冰")
    令 第一 = 取第(按生命比例(我方全体), 0)
    若 第一 == 取第(同伴, 0) 且 数量(同伴) == 2 且 第一.生命比例 == 1 且 第一.我方 {
      若 有资源(自身,"已收") 且 非 有资源(自身,"constructor") 且 状态层数(自身, Link) == 0 {
        成功 = 资源值(自身,"已收") + 来源层数(自身, "Link", 第一)
      }
    }
  }
  普攻 "观察" {}
}`
const sharing=create([],{'p.sre':pact,'a.sre':caster('A',2),'b.srz':recipient,'c.sre':caster('C',3,true)})
const shared=play(sharing,['A','B','C'],240)
const b=shared.initial.units[1]
assert.deepEqual([b.state.已收,b.state.指定,b.state.移除数,b.state.成功],[5,2,1,7])
assert.deepEqual(b.buffs.map(f=>[f.by,f.layers]),[['p0',2]])
near(b.stats.cd,70)
near(shared.final.units[1].stats.cd,50)

const combatEvents=`role Echo "echo2" {
  path "智识" element "冰" stats {hp: 2400, atk: 1200, spd: 130}
  status Mark cap 2 turns 1 { vul: 10, defDown: 5, directVul: 8, iceResDown: 3 }
  resource Hits cap 5
  resource Stages cap 5
  resource Casts cap 5
  resource SP cap 5
  on ultimateStart(x) { if x.unit == self { Casts += 1 } }
  on damage(x) {
    if x.unit == self and x.attackTag == "追加攻击" and x.tag == "终结技" and
       x.attackId > 0 and x.element == "冰" and x.taken > 0 and not x.crit {
      Hits += 1
    }
  }
  on attackPayloadEnd(x) { if x.unit == self { Stages += 1 } }
  on beforeSuperBreak(x) { if x.unit == self { Stages += 1 } }
  on afterSuperBreak(x) { if x.unit == self { Stages += 1 } }
  on spGain(x) { if x.unit == self { SP += x.actual } }
  basic "回声" {
    let e = main()
    applyStatus(e, Mark, 2)
    attack "追加攻击" { deal(e, 100%, "单段", damageTag: "终结技") }
    gainSP(1)
  }
}`
const effects=create([],{'events.sre':combatEvents})
const resolved=play(effects,['echo2'],120)
const first=resolved.rows.find(r=>r.id==='echo2')
assert.deepEqual(["Hits","Stages","Casts","SP"].map(k=>first.after.units[0].state[k]),[1,0,0,1])
assert.equal(first.hits[0].vul,36)
assert.equal(first.hits[0].ign,10)
assert.equal(first.hits[0].res,-6)
assert.equal(first.after.foes[0].effects.find(x=>x.name==='Mark').layers,2)
assert.ok(!play(effects,['echo2'],143).final.foes[0].effects.some(x=>x.name==='Mark'))

const breaks=create(['defineSystem({ready(b){ const e=b.foes[0];e.tough=e.maxTough=e.exo=10 }})'],{'break.srz':`
角色 火星 "ember" {
  命途 "智识" 属性 "火" 面板 {生命: 3400, 攻击力: 1000, 速度: 100}
  资源 敌方行动 上限 5
  资源 敌方攻击 上限 5
  资源 一般击破 上限 5
  资源 全部击破 上限 5
  当 敌方回合开始(x) { 若 非 x.单位.我方 { 敌方行动 += 1 } }
  当 敌方攻击结束(x) { 若 包含(x.目标集, 自身) { 敌方攻击 += 1 } }
  当 弱点击破(x) {
    若 x.单位 == 自身 且 x.目标.已击破 且 x.目标.韧性上限 == 10 { 一般击破 += 1 }
  }
  当 击破(x) { 若 x.单位 == 自身 { 全部击破 += 1 } }
  普攻 "破韧" {
    令 敌人 = 主目标()
    攻击 "普攻" { 重复 2 次 { 削韧(敌人, 10, 无视弱点: 真) } }
  }
}`})
const broken=play(breaks,['ember'],110).final.units[0].state
assert.deepEqual([broken.敌方行动,broken.敌方攻击,broken.一般击破,broken.全部击破],[1,1,1,2])


// These three subphases are emitted only if a mode enables the deferred hit queue.
if(readFileSync(new URL('engine.js',import.meta.url),'utf8').includes("emit('attackPayloadEnd'")){
  const deferred=create(['defineSystem({on(b,event,a){if(event==="attackStart"){a.superHits=new Map();a.casualties=new Map()}}})'],{'events.sre':combatEvents})
  assert.equal(play(deferred,['echo2'],120).final.units[0].state.Stages,3)
}

const statusHeader='status S cap 2 turns 2 { dmg: 1 }'
const single=src=>'role Test "draft" { path "智识" element "冰" stats { hp: 1200, spd: 110 } '+src+' basic "观察" {} }'
const compileBad=src=>create([],{'bad.sre':src})
const invalid=[
  ['role Test "1001" extends "1002" {}',/同编号/],
  ['role Test "1401" extends "1002" {}',/同编号/],
  ['role Test "1001" extends "1401" {}',/同编号/],
  ['role Test "hello" extends "missing" {}',/找不到可继承/],
  [single('status S cap 0 turns 3 {}'),/上限/],
  [single('status S cap 2.5 turns 3 {}'),/上限/],
  [single('status S cap 3 turns 0 {}'),/回合/],
  [single('status S cap 3 turns 1 {dmg:1,增伤:3}'),/重复/],
  [single('status S cap 3 turns 1 {typo:1}'),/未知/],
  [single('status S cap 3 turns 1 {atk:1,defDown:2}'),/混用/],
  [single('setup { applyStatus(self, "S") }'),/类型不符/],
  [single('setup { applyStatus(self, Missing) }'),/未知名称/],
  [single(statusHeader+' setup { applyStatus(self, S, 0) }'),/正整数/],
  [single(statusHeader+' passive(t){ applyStatus(t, S, 1) }'),/不允许/],
  [single(statusHeader+' setup { let n = S.constructor }'),/保留/],
  [single(statusHeader+' setup { let n = S.mods }'),/没有字段/],
  [single('setup { let n = self.state }'),/没有字段/],
  [single('on statusChange(e) { let n = e.fake }'),/没有字段/]
]
const runtime=[
  ['setup { consumeStacks(self,S) }',/层数不足/],
  ['setup { applyStatus(self,S) consumeStacks(self,S,2) }',/层数不足/],
  ['setup { applyStatus(self,S,1-1) }',/正整数/],
  ['setup { applyStatus(self,S) setStacks(self,"S",1,3) }',/使用状态/],
  ['setup { setStacks(self,"S",1,3) applyStatus(self,S) }',/普通效果/],
  ['setup { applyStatus(self,S) buff(self,"S",2,"atk",1) }',/使用状态/],
  ['setup { applyStatus(self,S) grantShield(self,5,2,"S") }',/使用状态/],
  ['setup { applyStatus(at(enemies,0),S) }',/只对我方/],
  ['status Frozen cap 1 turns 1 { slow: 10 } setup { applyStatus(self,Frozen) }',/只对敌方/],
  ['setup { let n = resourceOf(self, "constructor") }',/公开数值资源/],
  ['setup { applyStatus(self,S) } on statusChange(x) { applyStatus(self,S) }',/递归/]
]
const located=pat=>e=>/bad\.sre:1:\d+/.test(e.message)&&pat.test(e.message)
for(const [src,pat] of invalid)assert.throws(()=>compileBad(src),located(pat))
for(const [src,pat] of runtime)assert.throws(()=>play(compileBad(single(statusHeader+' '+src)),['draft']),located(pat))

// Two independent installations with the same library and signal names remain isolated.
const isolated=(id,n)=>({
  'notes.sre':'library Notes { signal Ping(value: num) }',
  'sender.sre':'use Notes role Sender "'+id+'" extends "1013" { resource tally cap 9 setup { emit Ping('+n+') } on Ping(v){ tally += v } }'
})
const isolation=create(['srInstall(srWithLibraries(srPack.lib,'+JSON.stringify(isolated('local-A',2))+'),nativeFiles,true)'],isolated('local-B',3))
assert.deepEqual(play(isolation,['local-A','local-B'],1).initial.units.map(u=>u.state.tally),[2,3])

// The two-character showcase can be loaded, translated, replayed and disabled.
const files=srFiles('showcase')
const demo=create([],files),duo=['herta-editor','herta-note'],original=['1401','1013']
const showAxis=scenario(duo,300,'三目标训练')
const story=roundTrip(demo,showAxis)
const followups=story.rows.filter(r=>r.label==='这里有个错字')
const notes=s=>s.units[1].buffs.find(f=>f.name==='边注')
assert.equal(notes(story.initial).by,'p0')
assert.equal(notes(story.initial).turns,2)
assert.equal(followups.length,3)
for(const row of followups){
  const previous=story.rows[story.rows.indexOf(row)-1]
  assert.equal(previous.id,duo[1])
  assert.equal(notes(previous.before).layers,2)
  assert.equal(notes(previous.before).mods.dmg,24)
  assert.equal(notes(previous.after),undefined)
  assert.equal(row.kind,'追加攻击')
  assert.equal(row.id,duo[1])
  assert.equal(row.hits.length,3)
  assert.ok(row.hits.every(h=>h.n===.8&&h.tag==='追加攻击'&&h.value>0))
}
const originals=play(demo,original,300,'三目标训练')
assert.deepEqual(originals,play(base,original,300,'三目标训练'))
assert.ok(story.total>originals.total)
const full=roundTrip(demo,{...showAxis,team:[...duo,...original]})
assert.ok(full.rows.some(r=>r.label==='这里有个错字'))
assert.ok(full.rows.every(r=>r.after.units.slice(2).every(u=>!u.buffs.some(f=>f.name==='边注'))))
for(const team of [[duo[0],original[1]],[original[0],duo[1]],[{id:duo[0],disabledTraces:['再读一遍']},duo[1]],[duo[0],{id:duo[1],disabledTraces:['这里有个错字']}]])
  assert.ok(!play(demo,team).rows.some(r=>r.label==='这里有个错字'))
const translatedFiles=Object.fromEntries(Object.entries(files).map(([f,s])=>[f.replace('.srz','.sre'),srDialect(f,s,'sre')]))
assert.deepEqual(create([],translatedFiles).replayAxis(showAxis).result,story)
// Exercise the two independent worker entry points. Only trusted JS modules
// are evaluated here. Character files are passed to each message as plain data.
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8')
const examples=[...read('sre/机制扩展.md').matchAll(/~~~text\n([\s\S]+?)\n~~~/g)].map(m=>m[1])
assert.deepEqual(create([],{'trial.srz':examples[0]}).sre.roles,['draft-herta'])
const documented=examples.slice(1).map(source=>{
  const lab=create([],{'sample.srz':'角色 草稿 "sample" 继承 "1001" { '+source+' }'})
  return play(lab,['sample'],300)
})
assert.equal(documented.length,2)
assert.deepEqual(documented[0],documented[1])
assert.ok(documented[0].rows.some(r=>r.label==='星火熄灭'&&r.gains.some(g=>g.fixed&&g.base===5)))
const checkerText=[...srCore,'tables.js','instances.js','rules.js','web/checker.js'].map(read).join('\n;\n')
const lib=srFiles('lib')
let checked
const check=new Function('postMessage','let onmessage;\n'+checkerText+'\nreturn onmessage')(d=>{checked=d})
check({data:{hosts:roleCatalog(base),files,lib,native:srNative}})
assert.equal(checked.error,undefined)
assert.deepEqual(checked.aliases,demo.sre.kitAliases)
assert.deepEqual(checked.ids,duo)
const bridge='const self={}, postMessage=msg=>{self.reply=msg}\n'+read('worker.js')+'\n;roles.testWorker=self'
const worker=create([bridge]).roles.testWorker
const msg={srLib:lib,srNative,projects:[{files}]}
worker.onmessage({data:{...msg,type:'srCheck'}})
assert.equal(worker.reply.error,undefined)
assert.deepEqual(worker.reply.sre.kitAliases,checked.aliases)
assert.deepEqual(worker.reply.list.map(r=>r.id),checked.ids)
assert.ok(worker.reply.builds.every(x=>x.pieces.length===6))
worker.onmessage({data:{...msg,type:'simulate',cfg:demo.axisConfig(showAxis)}})
assert.equal(worker.reply.error,undefined)
assert.deepEqual(worker.reply.result,story)
console.log('SR 0.4: aliases, events, two dialects, isolated projects, replay,',invalid.length+runtime.length,'rejections,',followups.length,'showcase follow-ups. Damage',Math.round(story.total),'vs',Math.round(originals.total))
