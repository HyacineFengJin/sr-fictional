import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {create} from './simulator.mjs'
import {roleCatalog,hostFile} from './sre/host.mjs'
const lab=create(),roster=roleCatalog(lab),book=JSON.parse(readFileSync(new URL('web/skill-text.json',import.meta.url)))
const files=Object.fromEntries(roster.filter(r=>r.id!=='1401').map(r=>[r.id+'.srz',hostFile(r,book[r.id])]))
for(let start=0;start<roster.length;start+=50){
 const batch=roster.slice(start,start+50)
 const edited=create([],Object.fromEntries(batch.filter(r=>r.id!=='1401').map(({id})=>[id+'.srz',files[id+'.srz']])))
 for(const r of batch){
 const id=r.id
 assert.ok(book[id]?.length>0)
 assert.deepEqual(lab.kits[id].params,edited.kits[id].params)
 assert.deepEqual(lab.kits[id].white,edited.kits[id].white)
 const config={stage:'三目标训练',limit:165,team:[{id,rank:2,tech:true}],seed:'workshop'}
 const run=m=>m.simulate(m.axisConfig(structuredClone(config)))
 const a=run(lab),b=run(edited)
 assert.deepEqual(b.rows.map(t=>[t.label,t.damage,t.av]),a.rows.map(t=>[t.label,t.damage,t.av]),id)
}
}
const script=files['1001.srz'].replace(/技能参数 "01" 0 \{[^}]+\}/,'技能参数 "01" 0 {2,2,2,2,2,2,2}')
const changed=create([],{'edit.srz':script})
assert.equal(changed.roles.get('1001').kit.params['01'][5][0],2)
assert.throws(()=>create([],{'bad.srz':script.replace('技能参数 "01" 0','技能参数 "01" 99')}),/参数列/)
assert.throws(()=>create([],{'bad.srz':script.replace('继承 "1001"','继承 "1002"')}),/同编号/)
const alter=create([],{'change.srz':'引用 战斗 角色 试验 "1001" 继承 "1001" { 被动(x) { 若 x == 自身 { 提高("速度", 88) } } 普攻 "新普攻" { 回能(5) } }','战斗.srz':readFileSync(new URL('sre/lib/战斗.srz',import.meta.url),'utf8')})
assert.equal(alter.roles.get('1001').basic.name,'新普攻')
const start=m=>m.simulate(m.axisConfig({stage:'单目标训练',team:['1001'],limit:1})).initial.units[0].stats.spd
assert.equal(start(alter),start(lab)+88)
console.log('Verified all '+roster.length+' workshop entries, host inheritance and custom changes')
