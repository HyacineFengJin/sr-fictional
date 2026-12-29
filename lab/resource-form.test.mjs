import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {create} from './simulator.mjs'

// Run the battle and warehouse form logic with the same FormData types the
// browser sends. An unchecked checkbox is omitted entirely, including on edit.
const lab=create()
let form
function num(k,label,value){ form.set(k,String(value));return '' }
function checkbox(k,label,value){ if(value)form.set(k,'on');return '' }
const {resourcesMarkup,readResources}=new Function('catalog','num','checkbox','addEventListener',
 readFileSync(new URL('./web/library.js',import.meta.url),'utf8')+'\nreturn {resourcesMarkup,readResources}')(lab.catalog,num,checkbox,()=>{})
const axis=(id,state)=>({stage:'三目标训练',team:[{id,state:state||{}}]})
for(const [id,r] of Object.entries(lab.catalog)){
 const u=lab.axisConfig(axis(id)).team[0]
 const before=structuredClone(u.state)
 form=new FormData()
 resourcesMarkup(u,'1_')
 readResources(u,form,'1_')
 assert.deepEqual(u.state,before,r.name+' 的表单改写了默认值')
 const booleans=Object.keys(r.fields).filter(k=>typeof r.state[k]==='boolean')
 if(booleans.length){
   for(const k of booleans)form.set('1_res_'+k,'on')
   readResources(u,form,'1_')
   const v=lab.axisConfig(axis(id,u.state)).team[0]
   for(const k of booleans){
     assert.equal(v.state[k],true)
     form.delete('1_res_'+k)
     assert.throws(()=>lab.axisConfig(axis(id,{[k]:'false'})),/角色资源格式错误/)
   }
   readResources(v,form,'1_')
   for(const k of booleans)assert.equal(v.state[k],false)
 }
 if(id==='1506'){
   assert.equal(form.has('1_res_boxes'),false)
   assert.equal(form.has('1_res_shots'),false)
 }
}
assert.throws(()=>lab.axisConfig(axis('1201',{a:false})),/角色资源格式错误.*青雀.*万/)
assert.doesNotThrow(()=>lab.axisConfig(axis('1201',{kong:1,chase:0})))
const cfg=lab.axisConfig({stage:'三目标训练',seed:'switches',team:['1008','1109','1201','1506']})
const result=lab.simulate(cfg)
const saved=JSON.parse(JSON.stringify(lab.exportAxis(cfg,result)))
assert.equal(saved.config.team[2].state.kong,false)
assert.equal(Object.hasOwn(saved.config.team[3].state,'boxes'),false)
assert.doesNotThrow(()=>lab.replayAxis(saved))
console.log('通过 · 全角色仓库与战斗资源表单、青雀开关、银狼临时计数和行动轴重放')
