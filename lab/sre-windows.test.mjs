import {create} from './simulator.mjs'
import {srFiles} from './sre/files.mjs'
import {srDialect} from './sre/language.mjs'
import assert from 'node:assert/strict'

const files=srFiles('resonance')
const translated=Object.fromEntries(Object.entries(files).map(([k,v])=>[k.replace('.sre','.srz'),srDialect(k,v,'srz')]))
const input={team:['demo-lens'],stage:'单目标训练',seed:'prism',limit:65,meanCrit:true,globalSkills:{1407:false,1506:false,1511:false}}
const stock=create([],files)
for(const lab of [stock,create([],translated)]){
  const r=lab.replayAxis(input).result
  const [a,x]=r.rows
  assert.deepEqual(r.rows.map(t=>[t.av,t.kind,t.after.shared.light]),[[62.5,'普攻',15],[62.5,'追加攻击',0]])
  const h=x.hits[0]
  assert.equal(h.type,'折光伤害')
  assert.equal(h.originalType,'直伤')
  assert.equal(h.tag,'终结技')
  assert.equal(h.lightUsed,15)
  assert.equal(h.resources.light,0)
  assert.equal(h.bonus,1.75)
  assert.equal(x.after.units[0].state.followUps,1)
  assert.equal(x.after.units[0].state.ultCasts,0)
  assert.equal(a.hits[0].resources.light,0)
  assert.doesNotThrow(()=>structuredClone(r))
  const wire=lab.exportAxis(lab.axisConfig(input),r)
  assert.deepEqual(lab.replayAxis(JSON.parse(JSON.stringify(wire))).result.rows,r.rows)
  const probe=(tough,extra={})=>{
    const c=lab.axisConfig(input)
    Object.assign(c.enemies[0],{tough},extra)
    return lab.simulate(c)
  }
  const broken=probe(5)
  assert.equal(broken.rows[0].after.shared.light,10)
  assert.equal(broken.rows[1].hits[0].bonus,1.5)
  assert.equal(broken.rows[0].hits[1].type,'击破')
  const below=probe(6)
  assert.equal(below.rows.length,1)
  assert.equal(below.final.shared.light,9)
  assert.equal(probe(40).final.shared.light,0)
  const locked=lab.axisConfig(input)
  locked.rule='iron'
  assert.equal(lab.simulate(locked).final.shared.light,0)
  assert.equal(lab.replayAxis({...input,team:['1001']}).result.initial.shared.light,undefined)
  assert.deepEqual(lab.replayAxis(input).result.rows,r.rows)
}
const variant=(body)=>create([],{...files,'Options.sre':`library Options { battle {
    system "test/window" { paths: ["折光"], order: 99, ${body} }
  }}`})
// A second converter sees the replacement. Its original type and the action are intact.
const altered=variant(`convert: fn(b,x){
  if x.type == "折光伤害" and x.originalType == "直伤" { x.o.used += 5 }
}, hit: fn(b,x){ if x.type == "折光伤害" and x.family == "直伤" { b.world.familyMatched = true } }`)
const update=altered.replayAxis(input).result
assert.equal(update.rows[1].hits[0].bonus,2)
assert.equal(update.final.shared.familyMatched,true)
const menu=variant(`window: fn(b,u) {
  let s=b.channel("test/menu")
  if not u or s.done { stop }
  s.done=true
  b.enqueue(u,"追加攻击","蓄力",fn() { b.world.prepared = u.turn },0)
}`)
const trial=menu.replayAxis(input).result.rows
assert.deepEqual(trial.map(t=>t.label),['棱镜师 · 选招','蓄力','聚光','光斑'])
assert.equal(trial[1].after.shared.prepared,1)
assert.ok(trial.every(t=>t.av===62.5))
const stages=variant(`toughness: fn(b,phase,x) {
  if phase == "cut" { b.world.phases = "A" }
  if phase == "spill" { b.world.phases += "B" x.spill -= 4 }
  if phase == "break" { b.world.phases += "C" x.basisTough = 120 }
  if phase == "after" { b.world.phases += "D" }
  if phase == "recover" { b.world.phases += "E" x.amount = 14 }
}`)
const cut=stages.axisConfig({...input,limit:102})
Object.assign(cut.enemies[0],{tough:5})
const seen=stages.simulate(cut)
assert.equal(seen.rows[0].after.shared.phases,'ABCD')
assert.equal(seen.rows[0].after.shared.light,6)
assert.equal(seen.final.shared.phases,'ABCDE')
assert.equal(seen.final.foes[0].tough,14)
for(const [body,pattern]of [
  ['window: fn(b,u){return true}',/安排/],
  ['convert: fn(b,x){return 42}',/伤害转换/],
  ['init: fn(b){b.channel(" ")}',/频道/],
  ['init: fn(b){b.trackResource("sp")}',/内置名称/],
  ['init: fn(b){b.trackResource("unassigned")}',/初始化为数值/],
  ['init: fn(b){b.registerDamage("雾", fn(b,x){return {base:1}}, 1)}',/family/],
  ['toughness: fn(b,phase,x){ if phase == "spill" { x.spill += 1 } }',/剩余削韧量/]
]){
  assert.throws(()=>{
    const l=variant(body),c=l.axisConfig(input)
    c.enemies[0].tough=5
    l.simulate(c)
  },pattern,body)
}
console.log('通过 · 双语命途、行动插入、溢出与恢复、伤害转换、命中分类、资源留档和隔离')
