import assert from 'node:assert/strict'
import {create} from './simulator.mjs'
import {srFiles} from './sre/files.mjs'
import {srDialect} from './sre/language.mjs'

const script=srFiles('loadout')['弧光.srz']
const files={
  '弧光.srz':script,
  '第二版.srz':'角色 折光 "arc-copy" 继承 弧光 { 小行迹 "启动" 速度 5 小行迹 "校准" 速度百分比 10 }',
  'Path.sre':'role Other "arc-other" extends 折光 { path "自定义命途" }',
  '面板.srz':'角色 面板例 "fixed" { 命途 "智识" 属性 "冰" 面板 {生命: 2000, 攻击力: 800, 防御力: 400, 速度: 120} 普攻 "测试" { 回能测试() } 函数 回能测试(){ 恢复战技点(1) } }',
  '旧版.srz':'角色 旧版 "legacy" { 命途 "智识" 属性 "冰" 基础属性 {生命:1200, 攻击力: 600, 防御力: 400, 速度: 100} 面板 {生命:2000, 攻击力: 800, 速度: 120} 普攻 "测试" { 恢复战技点(1) } }'
}
const lab=create([],files)
const id='arc-light',hero=lab.catalog[id]
const naked=lab.defaultBuild(hero)
const trial=(team,engine=lab)=>engine.replayAxis({stage:'三目标训练',seed:'custom-gear',team,limit:240,meanCrit:true,globalSkills:{1506:false,1407:false,1511:false}})
const replay=({cfg,result})=>{
 const packed=JSON.parse(JSON.stringify(lab.exportAxis(cfg,result)))
 assert.deepEqual(lab.replayAxis(packed).result.total,result.total)
 return packed
}
assert.equal(lab.sre.kitData[id].srBlank,true)
assert.equal(lab.sre.kitData[id].gear.cone,'')
assert.deepEqual(lab.sre.kitData[id].minor,{atkPct:20,cr:5})
assert.equal(naked.gear.cone,'')
assert.deepEqual(naked.pieces,Array(6).fill(null))
assert.deepEqual(['hp','atk','def','spd','cr','cd','err'].map(k=>naked.stats[k]),[1200,720,400,110,10,50,100])
assert.equal(hero.stats.atk,720)
assert.equal(lab.defaultBuild(lab.catalog['arc-copy']).stats.spd,126)
assert.equal(lab.defaultBuild(lab.catalog['arc-other']).stats.spd,126)
assert.equal(lab.catalog['arc-other'].stats.spd,126)
assert.equal(lab.catalog['arc-other'].path,'自定义命途')
assert.equal(lab.sre.kitData['arc-copy'].srBlank,true)
assert.equal(lab.sre.kitAliases['arc-copy'],undefined)
for(const key of ['fixed','legacy']){
 assert.equal(lab.kits[key],undefined)
 assert.equal(lab.catalog[key].gear,undefined)
 assert.equal(lab.defaultBuild(lab.catalog[key]).stats.atk,800)
}
const nakedTrial=trial([id]),plain=replay(nakedTrial)
assert.equal(plain.config.team[0].gear.cone,'')
assert.equal(plain.config.team[0].pieces.filter(Boolean).length,0)
assert.ok(nakedTrial.result.rows.some(x=>x.label==='弧光'))
replay(trial(['arc-other']))
const en=create([],{'Arc.sre':srDialect('弧光.srz',script,'sre')})
assert.deepEqual(trial([id],en).result.total,nakedTrial.result.total)

// Equipment and bonus percentages share the combined white value. A new
// instance never borrows a signature cone or pre-generated pieces.
const cone='20006',superimposition=3
const gear={cone,super:superimposition}
const withCone=trial([{id,gear,bonus:{atkPct:5,atk:50}}])
const ready=withCone.cfg.team[0]
const atk=(600+lab.cones[cone].white[1])*1.25+50
assert.equal(ready.stats.atk,+atk.toFixed(6))
assert.ok(withCone.result.total>nakedTrial.result.total)
replay(withCone)
const p=lab.drawPiece({slot:1,set:'122',main:'atk',start:4,level:15,locked:['cr','cd']},lab.rollStream('custom-gear'))
const worn=structuredClone(naked.pieces)
worn[1]=p
const wornRun=trial([{id,gear,pieces:worn}])
assert.equal(wornRun.cfg.team[0].pieces[1].slot,1)
assert.ok(wornRun.cfg.team[0].stats.atk>ready.stats.atk)
assert.deepEqual(replay(wornRun).config.team[0].pieces,worn)
assert.deepEqual(lab.defaultBuild(hero),naked)
assert.throws(()=>trial([{id,gear:{cone:'20006',super:6}}]),/光锥/)
assert.throws(()=>trial([{id,gear:{cone:'',super:4}}]),/光锥/)
assert.throws(()=>trial([{id:'arc-other',gear}]),/光锥/)
assert.throws(()=>trial([{id:'1401',gear:{cone:'',super:1}}]),/光锥/)
assert.throws(()=>trial([{id,pieces:[p,null,null,null,null,null]}]),/部位/)
assert.throws(()=>lab.bestSet(naked),/套装/)
const opt=lab.bestSet(wornRun.cfg.team[0],28,undefined,{outer:'102',inner:'326'})
assert.equal(opt.used,28)
assert.deepEqual(opt.build.pieces.map(p=>p.set),['102','122','102','102','326','326'])
assert.equal(opt.build.gear.cone,cone)
assert.deepEqual(replay(trial([{id,pieces:opt.build.pieces,gear}])).config.team[0].pieces,opt.build.pieces)
assert.deepEqual(lab.defaultBuild(hero),naked)
console.log('Verified SRZ / SRE original equipment, naked stats, light cones, equipped relics, opt-in sets and JSON replay')
