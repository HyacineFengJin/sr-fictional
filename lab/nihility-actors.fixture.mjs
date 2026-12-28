import assert from 'node:assert/strict'
import {create} from './simulator.mjs'

export const close=(actual,expected,tolerance=1e-5)=>assert.ok(Math.abs(actual-expected)<=tolerance,`${actual} != ${expected}`)
export const actor=row=>row.after.units[0]
export const state=row=>actor(row).state
export const lab=create()
export function fixture(src){
 return create([`defineSystem({ready(b){
  const [u,v]=b.party, [l,m,r]=b.foes
  const place=(name,fn)=>b.enqueue(u,'测试',name,fn,1)
  const cast=k=>place(k,()=>u.role[k].run(b,u))
  const verse=(code,values)=>{
    if(!b.emit("verse",{unit:u,source:v,active:true,code,values,handled:false}).handled)throw Error(code+' 未处理')
  }
  ${src}
 }})`])
}
export function run(l,id,{rank=0,tech=false,energy=0,sp=3,disabledTraces=[],team=[],limit=1,stats={},configure}={}){
 const c=l.fresh()
 const build=i=>({...l.defaultBuild(l.catalog[i]),tech:false,energy:0})
 const u=build(id)
 Object.assign(u,{rank,tech,energy,disabledTraces,stats:{...u.stats,...stats}})
 c.team=[u,...team.map(build)]
 c.sp=sp
 c.limit=limit
 c.meanCrit=true
 c.globalSkills={1506:false,1407:false,1511:false}
 for(const e of c.enemies)Object.assign(e,{atk:0,effectRes:0})
 configure?.(c)
 return l.simulate(c).rows
}
