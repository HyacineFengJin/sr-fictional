import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {create} from '../lab/simulator.mjs'
const lab=create([`defineEnemy({id:'cost-control',act(b,e){
  for(const u of b.living())b.control(e,u,{name:'强烈震荡'})
}})`])
const read=file=>readFileSync(new URL('../lab/'+file,import.meta.url),'utf8')
const {teamGold,teamGoldRole,teamGoldCone,squadGold}=new Function('catalog','kits','cones',
  read('instances.js')+'\n'+read('web/cost.js')+'\nreturn {teamGold,teamGoldRole,teamGoldCone,squadGold}'
)(lab.catalog,lab.kits,lab.cones)
const member=(id,rank=0,cone='',s=1)=>({id,rank,gear:{cone,super:s}})
const price=(team,globalSkills={},states=null,ahaReserve)=>teamGold({team,globalSkills,ahaReserve},states)
const trial=(n,team,standard=0)=>{
 const result=price(team)
 assert.deepEqual([result.sum.limited,result.sum.standard,result.sum.unknown],[n,standard,false])
 assert.equal(result.sum.role+result.sum.cone,n)
}
for(const id in lab.catalog)assert.notEqual(teamGoldRole(id),'unknown','缺少角色计金分类 '+id)
for(const id in lab.cones)assert.notEqual(teamGoldCone(id),'unknown','缺少光锥计金分类 '+id)
trial(0,[member('8008',6,'24005',5),member('1001',6,'21018',5),member('1224',6,'24001',5)])
trial(8,[member('1310',2),member('1306',2),member('1321',0,'23050')])
trial(12,[member('1310',6,'23025',5)])
trial(48,['1506','1501','1503','1511'].map((id,i)=>member(id,6,['23057','23053','23055','23065'][i],5)))
trial(3,[member('8008',6,'23053',3),member('1101',6,'23003',5),member('1104',0,'23005',1)],14)
trial(0,[member('1002',3,'22009',5),member('1105',6,'20001',5)])
assert.equal(squadGold([member('1306'),member('1104',1)]),'出战 1 金 · 常驻 2')
assert.equal(price([member('user-test',6)]).sum.unknown,true)
assert.equal(price([member('1306',0,'misc')]).sum.unknown,true)
assert.equal(price([member('user-test',0,'23053',3)]).sum.limited,3)
const all={1407:true,1506:true,1511:true}
const effects=Object.keys(all).map(id=>({by:'global-'+id,triggered:true}))
const reserve={gear:{cone:'23065',super:5}}
assert.equal(price([member('1407'),member('1506'),member('1511')],all,effects,reserve).sum.extra,0)
assert.equal(price([member('1001')],all,effects,reserve).sum.extra,8)
assert.equal(price([member('1001')],all,effects,{gear:{cone:'23053',super:5}}).sum.extra,3)
assert.equal(price([member('1001')],all,null,reserve).sum.extra,0)
assert.equal(price([member('1001')],{},effects,reserve).sum.extra,0)
const simulate=(enemy,joy=0,skills=all)=>{
 const config={...lab.fresh(),globalSkills:skills,team:[lab.defaultBuild(lab.catalog['1002'])],
   shared:{joy},limit:210,ahaReserve:reserve,
   enemies:[{name:'观测靶',level:80,hp:1e9,speed:105,tough:0,res:{all:0},weak:[],atk:0,aoe:true,...enemy}]}
 config.team[0].tech=false
 const result=lab.simulate(config)
 return teamGold(config,result.final.globalEffects).sum.extra
}
assert.equal(simulate({}),0)
assert.equal(simulate({atk:10,script:'cost-control'}),1)
assert.equal(simulate({atk:1e7}),1)
assert.equal(simulate({},10),6)
assert.equal(simulate({},10,{}),0)
