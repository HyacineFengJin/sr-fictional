import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {create} from './simulator.mjs'
import {srFiles,srNative} from './sre/files.mjs'
import {srAPI,srDialect,srParse} from './sre/language.mjs'

const inputs=(team,limit=60)=>({
  team,stage:'单目标训练',limit,seed:'resource-flow',meanCrit:true,shared:{joy:0},
  globalSkills:{1407:false,1506:false,1511:false}
})
const replay=(lab,axis)=>{
  const {cfg,result}=lab.replayAxis(axis)
  const recorded=JSON.parse(JSON.stringify(lab.exportAxis(cfg,result)))
  assert.deepEqual(lab.replayAxis(recorded).result,result)
  return result
}
const roleRows=(r,id)=>r.rows.filter(x=>x.id===id)
const notes=row=>row.trace.filter(t=>t.type==='text').map(t=>t.text)
const src=srFiles('flow')
const axis=inputs(['meter-demo'],250),demo=create([],src)
const story=replay(demo,axis)
const english=srDialect('刻度.srz',src['刻度.srz'],'sre')
assert.match(english,/resource 星尘 cap 10 precision 2 start 0.25/)
assert.match(english,/on resourceChange/)
assert.match(english,/变化\.overflow/)
assert.deepEqual(replay(create([],{'meter.sre':english}),axis),story)
assert.deepEqual(demo.catalog['meter-demo'].fields.星尘,['星尘',10,2])
const turns=roleRows(story,'meter-demo')
assert.deepEqual(turns.map(r=>r.after.units[0].state.星尘),[3.63,7.01,.39,.39,3.77])
assert.deepEqual(turns.map(r=>r.kind),['普攻','普攻','普攻','追加攻击','普攻'])
assert.equal(turns[2].av,turns[3].av)
assert.equal(turns[3].hits[0].n,1.6)
assert.ok(notes(turns[2]).includes('星尘已满，保留溢出 0.39'))

// With source tracing enabled the outer write and a synchronous spend
// must each retain their own balance, in order of commit.
const bridge='const self={},postMessage=out=>{self.reply=out}\n'+readFileSync(new URL('worker.js',import.meta.url),'utf8')+'\n;roles.meterTest=self'
const worker=create([bridge]).roles.meterTest
const project={files:src,key:'meter',version:1,ids:['meter-demo']}
worker.onmessage({data:{traceSource:true,type:'simulate',cfg:demo.axisConfig(axis),srLib:srFiles('lib'),srNative,projects:[project]}})
assert.equal(worker.reply.error,undefined)
const triggered=roleRows(worker.reply.result,'meter-demo')[2]
assert.deepEqual(triggered.srSources.filter(t=>t.op==='resource').map(t=>[t.start,t.end]),[[7.01,10],[10,.39]])

// Normalization and arithmetic including the common 1.005 binary midpoint.
const ticks=srAPI().resourceTicks
for(const [n,p,t] of [[1.005,2,101],[3.375,2,338],[.1+.2,2,30],[.0000005,6,1],[.0000004,6,0],[1.00499,2,100],[12,0,12]])
  assert.equal(ticks(n,10**p),t)
for(const n of [Infinity,NaN,-1,'0',true,Number.MAX_SAFE_INTEGER+1])assert.ok(Number.isNaN(ticks(n,1)))
assert.ok(Number.isNaN(ticks(.5,1)))
const role=body=>'role Dial "dial" { path "智识" element "冰" stats {hp:3000,spd:190} '+body+' }'
const compile=body=>create([],{'dial.sre':role(body)})
const declaration='resource Dust cap 1.235 start 0.005 precision 2 "星尘值"'
const raw=srParse('dial.sre',role(declaration))
assert.equal(raw.members.find(m=>m.k==='resource').precision,2)
const counters=compile(declaration+`
  resource Count cap 20
  resource Micro cap 2 precision 6
  on resourceChange(x) {
    if x.name != "Dust" { stop }
    if x.unit == self and x.actor == self and x.sameProject and not x.shared and
       x.path == "" and x.label == "星尘值" and x.precision == 2 and x.cap == 1.24 and Dust == x.after {
      Count += 1
      note(x.before + "|" + x.after + "|" + x.delta + "|" + x.overflow)
    }
    Dust = Dust
  }
  basic "试算" {
    Dust = 1.005
    Dust += 0.225
    Dust += 0.375
    Dust -= 0.005
    Dust -= 0.006
    Dust += 0.125
    Dust = 0.1 + 0.2
    Dust -= 0.1 + 0.2
    repeat 100 { Micro += 0.001001 }
  }
`)
const info=counters.sre.modules.find(m=>m.id==='dial').exports.find(x=>x.name==='Dust')
assert.deepEqual([info.cap,info.start,info.precision,info.label],[1.24,.01,2,'星尘值'])
assert.deepEqual(counters.catalog.dial.fields.Count,['Count',20,0])
const values=replay(counters,inputs(['dial']))
assert.equal(values.initial.units[0].state.Count,0)
assert.equal(values.initial.units[0].state.Dust,.01)
assert.equal(values.final.units[0].state.Count,6)
assert.equal(values.final.units[0].state.Micro,.1001)
assert.equal(values.final.units[0].state.Dust,0)
assert.deepEqual(notes(values.rows[0]),[
  '0.01|1.01|1|0','1.01|1.24|0.23|0','1.24|1.23|-0.01|0',
  '1.23|1.24|0.01|0.12','1.24|0.3|-0.94|0','0.3|0|-0.3|0'
])
const initial=replay(counters,inputs([{id:'dial',state:{Dust:.345}}],1))
assert.equal(initial.initial.units[0].state.Dust,.35)
assert.equal(initial.initial.units[0].state.Count,0)


// A path-side write runs in its active representative's context. The causal
// actor is still the teammate whose resource changed in the outer handler.
const together=create([],{
  'Meter.sre':`path Meter {
    resource Pool cap 2 precision 2 start 0.25 "余辉"
    on resourceChange(x) {
      if not x.shared and x.sameProject and x.name == "Dust" and x.unit.id == "maker" and x.delta > 0 {
        note("path before " + x.after)
        Pool += x.delta * 2
        note("path after " + Pool)
      }
    }
  }`,
  '记录.srz':`引用 Meter
  角色 记录员 "observer" {
    命途 "Meter" 属性 "冰" 面板 {生命: 3000, 速度: 100}
    资源 Dust 上限 10 精度 2 初始 1.01
    资源 进场读数 上限 2 精度 2
    入场 { 进场读数 = 资源值(取第(我方全体,1), "Dust") }
    当 资源变化(x) {
      若 x.是否共享 且 x.命途 == "Meter" 且 x.名称 == "Pool" 且 x.现值 == Pool {
        记录("shared " + x.单位.编号 + "/" + x.触发者.编号 + " " + x.变化量 + "/" + x.溢出)
      }
      若 非 x.共享 且 x.名称 == "Dust" 且 x.单位 != 自身 {
        记录("observer saw " + 资源值(x.单位, x.名称))
      }
    }
    普攻 "观察" {}
  }`,
  'maker.sre':`use Meter
  role Maker "maker" {
    path "Meter" element "冰" stats {hp:3000,spd:190}
    resource Dust cap 2 precision 2 start 0.25
    on resourceChange(x) {
      if x.shared and x.name == "Pool" { note("maker pool " + x.after) }
      if not x.shared and x.unit == self and x.name == "Dust" { note("maker dust " + Dust) }
    }
    basic "记录" {
      note("begin")
      Dust += 0.545
      note("direct")
      Pool += 0.987
      note("end")
    }
  }`
})
const team=inputs(['observer',{id:'maker',state:{Dust:.105}}])
const duet=replay(together,team)
assert.equal(duet.initial.units[0].state.进场读数,.11)
assert.equal(duet.initial.shared['sr.Meter.Pool'],.25)
assert.equal(duet.final.shared['sr.Meter.Pool'],2)
assert.equal(duet.final.units[0].state.Dust,1.01)
assert.equal(duet.final.units[1].state.Dust,.66)
assert.deepEqual(notes(duet.rows[0]),[
  'begin','path before 0.66','shared observer/maker 1.1/0','maker pool 1.35',
  'path after 1.35','observer saw 0.66','maker dust 0.66','direct',
  'shared maker/maker 0.65/0.34','maker pool 2','end'
])

// A signal receiver writes its own balance on the caster's behalf. Projects
// with identical names, labels and file paths can filter without guessing IDs.
const senderPair=create([],{
  'P.sre':'library P { signal Grant() }',
  'a.sre':'use P role A "a" extends "1001" { setup {emit Grant()} }',
  'b.sre':`use P role B "b" extends "1013" {
    resource Powder cap 4 precision 2
    resource Sent cap 1
    on Grant { Powder += 0.5 }
    on resourceChange(x) {
      if x.name == "Powder" and x.unit == self and x.actor.id == "a" { Sent += 1 }
    }
  }`
})
assert.equal(replay(senderPair,inputs(['a','b'],1)).initial.units[1].state.Sent,1)
const file=id=>({'meter.sre':`role Meter "`+id+`" {
  path "智识" element "冰" stats {hp:3000,spd:110}
  resource Dust cap 2 precision 1
  resource Local cap 9
  resource Foreign cap 9
  setup { Dust += 0.15 }
  on resourceChange(x) {
    if x.name != "Dust" { stop }
    if x.sameProject and x.unit == self { Local += 1 }
    if not x.sameProject and x.unit != self { Foreign += 1 }
  }
  basic "空" {}
}`})
const split=create(['srInstall('+JSON.stringify(file('draft1'))+',{},true)'],file('draft2'))
const copies=replay(split,inputs(['draft1','draft2'],1))
for(const u of copies.initial.units){
  assert.deepEqual([u.state.Local,u.state.Foreign,u.state.Dust],[1,1,.2])
}
const herta=create([],{'a.srz':'角色 记数 "hertatest" 继承 "1401" { 资源 星尘 上限 0.5 精度 2 初始 0.25 当 攻击结束(x) { 若 x.单位 == 自身 { 星尘 += 0.135 } } }'})
assert.equal(replay(herta,inputs(['hertatest'],90)).final.units[0].state.星尘,.39)


// Precision zero keeps the original strict integer contract. No-op writes at
// either edge are silent. Underflow and self-trigger loops are diagnosed.
const rejects=[
  ['resource D cap 3.1',/初始值/],
  ['resource D cap 3 start 0.2',/初始值/],
  ['resource D cap 3 precision 0 start 0.5',/初始值/],
  ['resource D cap 0.004 precision 2',/初始值/],
  ['resource D cap 2 precision 2 start 2.005',/初始值/],
  ['resource D cap 2 precision 1.1',/精度/],
  ['resource D cap 2 precision 7',/精度/],
  ['resource D cap 2 precision 2 精度 2',/重复声明/],
  ['resource D cap 2 start 1 初始 1',/重复声明/],
  ['resource D cap 9007199254740992 precision 1',/初始值/],
  ['resource D cap 3 setup { D += 0.1 }',/非整数/],
  ['resource D cap 3 precision 2 setup { D -= 0.001 }',/资源不足/],
  ['resource D cap 3 precision 2 start 1 setup { D -= 1.001 }',/资源不足/],
  ['resource D cap 3 precision 2 setup { D = 9007199254740992 }',/安全范围/],
  ['resource D cap 3 precision 2 setup { D = true }',/类型不符/],
  ['resource D cap 3 precision 2 passive(x) { D = 1 }',/不允许/],
  ['on resourceChange(x) { let test = x.missing }',/没有字段/],
  ['on resourceChange(a,b) {}',/参数数量/],
  ['resource D cap 3 precision 2 setup {D=1} on resourceChange {D=1-D}',/递归/]
]
for(const [body,pat] of rejects){
  const run=()=>compile(body+' basic "等待" {}').replayAxis(inputs(['dial']))
  assert.throws(run,e=>/dial\.sre:1:\d+/.test(e.message)&&pat.test(e.message),body)
}
// A negative number reaches the fixed-point resource guard. Non-numeric
// input now fails at import with the role and field name before simulation.
assert.throws(()=>counters.replayAxis(inputs([{id:'dial',state:{Dust:-.001}}])),/资源不足/)
for(const Dust of [true,'2.5']){
  assert.throws(()=>counters.replayAxis(inputs([{id:'dial',state:{Dust}}])),/角色资源格式错误 · Dial · 星尘值/)
}
const excessive=counters.replayAxis(inputs([{id:'dial',state:{Dust:100.05}}],1)).result
assert.equal(excessive.initial.units[0].state.Dust,1.24)
assert.equal(excessive.initial.units[0].state.Count,0)
assert.throws(()=>create([],{'z.sre':'library Lib { resource D cap 1 precision 2 }'}),/资源需由角色或命途持有/)
console.log('Fixed-point resources: two dialects, overflow, source traces, synchronous order, isolated modules, path events, replay and',rejects.length+4,'rejections.')
