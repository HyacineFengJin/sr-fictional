import assert from 'node:assert/strict'
import {create} from './simulator.mjs'
import {srDialect} from './sre/language.mjs'
const scene=(...team)=>({team,stage:'单目标训练',limit:100,seed:'shared-hooks',meanCrit:true,globalSkills:{1407:false,1506:false,1511:false}})
const system=(key,body,module='Probe')=>`library ${module} { battle { system "${key}" { ${body} } } }`
const lib=body=>create([],{'Probe.sre':body})
const first=system('tests/order-1','order: 102, init: fn(b) { b.world.check += "B" }')
const second=system('tests/order-2','order: 101, init: fn(b) { b.world.check = "A" }','Second')
const fresh=system('tests/order-1','order: 102, init: fn(b) { b.world.check += "B" }','Again')
const combined={'A.sre':first,'B.sre':second,'C.sre':fresh}
assert.equal(create([],combined).replayAxis(scene('1002')).result.initial.shared.check,'AB')
assert.throws(()=>create([],{...combined,'C.sre':fresh.replace('"B"','"C"')}),/共享系统定义冲突/)
const source=`use Battle
library Specimen {
  battle {
    system "test/wearer" {
      wearer: ["103","21003"],
      stats: fn(b, v, p) { p.atk += 32 },
      finishStats: fn(b, v, p) { p.def += 7 },
      hit: fn(b, x) { b.world.lastEquipped = x.u.id }
    }
    system "test/holders" {
      equipped: ["304","110"],
      sharedStats: fn(b, v, p, mark, holders) {
        p.ehr += 10 * holders.length
        if holders.length > 1 and holders[0].slot > holders[1].slot { fail("队员顺序") }
        holders.pop()
      }
    }
    system "test/pools" {
      events: ["boot"],
      on: fn(b,event) {
        let a = b.party[0]
        a.state.shadow = 0
        let child = linkSprite(a, "影子", "shadow", 0, fn(b, v) { return b.spritePanel(v) })
        resetSprite(child, 200)
        child.hp += 13
        a.state.testHP = a.state.shadow
        let list = teamTargets(b)
        a.state.testCount = list.length
        grantPartyEnergy(b, [child, ...list, child], 7, true, "共享池")
        for unit in b.party {
          let s = b.stat(unit)
          unit.state.delta = [s.atk - unit.base.atk,s.def - unit.base.def,s.ehr - unit.base.ehr]
          if s.ehr != b.stat(unit).ehr { fail("持有者列表被意外改写") }
        }
      }
    }
  }
}`
const noEffects=source.replace('p.atk += 32','p.atk += 0').replace('p.def += 7','p.def += 0').replace('10 * holders.length','0 * holders.length')
const group=(...ids)=>scene(...ids.map(id=>({id,energy:0,tech:false,rank:0})))
const ref=lib(noEffects)
for(const f of ['Specimen.sre','示例.srz']){
  const src=f.endsWith('srz')?srDialect('Specimen.sre',source,'srz'):source
  if(f.endsWith('srz'))assert.match(srDialect('Temp.sre','library Z {battle {fn hp() {return {get value() {return 1}, set value(n) {}}}}}','srz'),/写入 value/)
  const lab=create([],{[f]:src})
  for(const pair of [
    [['1001','1102','1002'],2],
    [['1102'],0],
    [['1002','1102'],1]
  ]){
    const [ids,count]=pair,cfg=group(...ids)
    const run=lab.replayAxis(cfg).result
    const compare=ref.replayAxis(cfg).result
    const u=run.initial.units[0].state
    assert.equal(u.testHP,213)
    assert.equal(u.testCount,ids.length+1)
    assert.deepEqual(run.initial.units.map(t=>t.energy),ids.map(()=>7))
    for(const [i,v]of run.initial.units.entries()){
      const d=v.state.delta.map((x,k)=>Math.round(x-compare.initial.units[i].state.delta[k]))
      assert.deepEqual(d,[...(ids[i]==='1102'?[0,0]:[32,7]),count*10])
    }
    if(!count)assert.ok(run.rows.every(t=>!t.after.shared.lastEquipped))
  }
}
for(const [code,pattern]of [
  ['order: 1.25, ready: fn(b) {}', /order 应为整数/],
  ['wearer: ["123"], on: fn(b) {}', /wearer 只用于/],
  ['wearer: [], hit: fn(b) {}', /wearer 需要/],
  ['equipped: ["103","103"], stats: fn(b) {}', /equipped 需要/],
  ['events: ["boot"], init: fn(b) {}', /还需定义 on/]
])assert.throws(()=>lib(system('tests/bad',code)),e=>pattern.test(e.message)&&/Probe\.sre:\d+:\d+/.test(e.message),code)
for(const [code,pattern]of [
  ['get hp(n) { return 0 }', /动态字段不能有参数/],
  ['set hp(n) {}', /需要同名的读取/],
  ['get hp() { return 0 }, set hp() {}', /需要一个参数/],
  ['get hp() { return 0 }, set hp(...v) {}', /需要一个参数/],
  ['get hp() { return 0 }, set hp(v) {}, set hp(x) {}', /重复的写入/]
])assert.throws(()=>lib(system('tests/bad','init: fn(b) { let r = {'+code+'} }')),pattern)
console.log('通过 · 双语动态字段、共享系统去重与顺序、装备持有者筛选、队员与忆灵共享能量池')
