import assert from 'node:assert/strict'
import {create} from './simulator.mjs'
import {srFiles} from './sre/files.mjs'
import {srDialect} from './sre/language.mjs'

const files=srFiles('pulse')
const zh=Object.fromEntries(Object.entries(files).map(([f,s])=>[f.replace('.sre','.srz'),srDialect(f,s,'srz')]))
const scenario=team=>({stage:'三目标训练',team,globalSkills:{1407:false,1506:false,1511:false},seed:'library-clock',limit:179,meanCrit:true})
const originals=[]
for(const source of [files,zh]){
  const l=create([],source)
  const run=team=>l.replayAxis(scenario(team)).result
  const solo=run(['demo-pulse'])
  const first=solo.rows.find(r=>r.label==='同步脉冲')
  assert.equal(solo.initial.shared.pulseRemaining,10000/120)
  assert.ok(Math.abs(first.before.shared.pulseRemaining)<1e-8)
  assert.ok(first.hits.every(h=>h.resources.pulse===0))
  assert.equal(first.before.shared.pulse,3)
  assert.equal(first.after.shared.pulse,0)
  assert.equal(first.after.units[0].state.observed,3)
  assert.equal(first.hits.length,3)
  assert.ok(first.hits.every(h=>h.pulseCount===3&&h.type==='脉冲伤害'&&h.bonus===1.3))
  const team=['demo-pulse','1001']
  const duo=run(team)
  const actions=duo.rows.filter(r=>r.label==='同步脉冲')
  assert.equal(actions.length,2)
  assert.ok(actions.some(r=>r.before.shared.pulse>3))
  const wire=l.exportAxis(l.axisConfig(scenario(team)),duo)
  assert.deepEqual(l.replayAxis(wire).result.rows,duo.rows)
  originals.push(wire)
  assert.ok(run(['1001']).rows.every(r=>r.after.shared.pulse===undefined))
  assert.deepEqual(run(['demo-pulse']).rows,solo.rows)
}
assert.deepEqual(...originals)
const modified=(a,b)=>create([],{...files,'Pulse.sre':files['Pulse.sre'].replace(a,b)}).replayAxis(scenario(['demo-pulse'])).result
const updated=modified('0.1 * hit.o.stacks','0.2 * hit.o.stacks')
assert.equal(updated.rows.find(t=>t.label==='同步脉冲').hits[0].bonus,1.6)
for(const existing of ['真实','直伤','欢愉'])assert.throws(()=>modified('脉冲伤害',existing),/不能覆盖/)
assert.throws(()=>modified('b.registerDamage','b.formulas.set'),/只读/)
assert.throws(()=>modified('pulseCount:','value:'),/不能覆盖伤害记录字段/)
assert.throws(()=>modified('base: hit.s.atk','base: -1'),/非负/)
assert.throws(()=>modified('b.registerDamage("脉冲伤害", fn(b, hit)', 'b.registerDamage("脉冲伤害", true)\n b.registerDamage("甲", fn(b, hit)'), /战斗函数/)
console.log('通过 · 双语自定义命途、共享资源、命途时钟、伤害注册、冲突保护与行动轴')
