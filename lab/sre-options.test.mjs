import assert from 'node:assert/strict'
import {create} from './simulator.mjs'
import {srFiles} from './sre/files.mjs'
import {srDialect} from './sre/language.mjs'

const sample=srFiles('tide'),example=sample['Tides.sre']
const declaration='b.channel("Tides").keep = b.option("Tides/keep", true, {group: "潮汐", label: "满潮后保留余量"})'
assert.ok(example.includes(declaration))
const start={stage:'单目标训练',team:[{id:'tide-beacon',gear:{cone:'91071',super:5}},'tide-ferry'],seed:'tide',limit:115,globalSkills:{},meanCrit:true}
const effects=(lab,ruleOptions)=>lab.replayAxis({...start,...(ruleOptions!==undefined?{ruleOptions}:{})})
const make=(code)=>create([],{...sample,'Tides.sre':example.replace(declaration,code+'\n'+declaration)})
const api=make(`
        let pool = b.option("test/pool", 0.5, {group:"潮汐",label:"潮位系数",min:0,max:2})
        let kind = b.option("test/kind", "wind", {choices:{wind:"风",ice:"冰"}})
        b.world.factor = pool
        b.world.kind = kind
        b.option("test/kind", "wind", {choices:{wind:"风",ice:"冰"}})
`)
const defaults=effects(api)
assert.equal(defaults.result.initial.shared.factor,.5)
assert.equal(defaults.result.initial.shared.kind,'wind')
assert.equal(defaults.result.ruleOptions['Tides/keep'].value,true)
assert.equal(defaults.result.rows.at(-1).after.shared.潮位,4)
assert.ok(!('ruleOptions' in api.exportAxis(defaults.cfg,defaults.result).config))
const changed={'test/pool':0,'test/kind':'ice','Tides/keep':false}
const {cfg,result}=effects(api,changed)
assert.equal(result.initial.shared.factor,0)
assert.equal(result.initial.shared.kind,'ice')
assert.equal(result.ruleOptions['Tides/keep'].value,false)
assert.deepEqual(result.rows.map(row=>row.after.shared.潮位),[0,0,2])
const json=JSON.parse(JSON.stringify(api.exportAxis(cfg,result)))
assert.deepEqual(json.config.ruleOptions,changed)
assert.equal(json.config.shared?.ruleOptions,undefined)
const replay=api.replayAxis(json)
assert.equal(replay.result.total,result.total)
assert.deepEqual(replay.result.ruleOptions,result.ruleOptions)
assert.equal(effects(api).result.initial.shared.factor,.5)
const stale=effects(api,{'test/pool':-1,'test/kind':'former','Tides/keep':'false'}).result
assert.ok(Object.values(stale.ruleOptions).every(s=>s.stale&&s.value===s.fallback))
assert.equal(stale.total,defaults.result.total)
assert.equal(api.replayAxis({...start,team:['1401']}).result.ruleOptions,undefined)
for(const v of [[],null,{x:[]},{x:Infinity},{constructor:0},Object.fromEntries(Array.from({length:257},(_,i)=>['k'+i,i]))])
 assert.throws(()=>effects(api,v),/规则选项格式/)
for(const [code,error] of [
 ['b.option("constructor", true)',/名称无效/],
 ['b.option("test", 1, {min:2})',/默认值或范围/],
 ['b.option("test", true, {min:0})',/仅数值/],
 ['b.option("test", "a", {choices:{b:"乙"}})',/choices/],
 ['b.option("test", "a", {choices:{a:2}})',/choices/],
 ['b.option("test", "a", {choices:{a:""}})',/choices/],
 ['b.option("test", 1, {step:3})',/只接受/],
 ['b.option("test", 1, {label:""})',/名称或分组/],
 ['b.option("Tides/keep", false)',/声明冲突/]
])assert.throws(()=>effects(make(code)),error,code)
const late=example.replace('b.world.潮位 += amount','b.world.潮位 += b.option("late",1)')
assert.throws(()=>effects(create([],{...sample,'Tides.sre':late})),/准备期间/)
const zh=Object.fromEntries(Object.entries(sample).map(([k,v])=>k.endsWith('.sre')?[k.replace('.sre','.srz'),srDialect(k,v,'srz')]:[k,v]))
assert.deepEqual(effects(create([],zh),changed).result.rows.map(row=>row.after.shared.潮位),[0,0,2])
console.log('通过 · 本场规则选项的开关、数值、枚举、可用性、相同声明、冲突与 JSON 重放')
