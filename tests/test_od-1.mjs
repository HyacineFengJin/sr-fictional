import assert from 'node:assert/strict'
import {create} from '../lab/simulator.mjs'
const lab=create()
const stages=lab.builtStages()
const journey=stages.filter(s=>s.mode==='od'),pf=stages.filter(s=>s.mode==='pf')
assert.equal(journey.length,9)
assert.equal(pf.length,9)
assert.ok(pf.every(s=>s.killEnergy===5&&s.finish==='rounds'))
for(const s of journey){
 const cfg=lab.loadStage(lab.fresh(),s)
 assert.equal(cfg.killEnergy,10)
 assert.equal(cfg.finish,'clear')
 assert.ok([s.enemies,...s.nextWaves].flat().every(e=>e.level===95))
 const result=lab.simulate(cfg)
 assert.ok(Number.isFinite(result.total))
 const transitions=result.rows.filter(r=>r.kind==='换波')
 assert.equal(transitions.length,s.nextWaves.length,s.preset)
 if(s.stageId==='od1-08'){
   const {foes}=transitions[0].after
   assert.equal(foes.length,3)
   assert.equal(new Set(foes.map(e=>e.name)).size,3)
   assert.equal(new Set(foes.map(e=>e.hp)).size,1)
   const altered=structuredClone(s)
   altered.nextWaves[0][0].members.pop()
   assert.throws(()=>lab.validateStage(altered),/三名/)
   assert.ok(pf.every(s=>!s.enemies.some(e=>e.group==='theater')))
 }
 if(s.stageId==='od1-f3'){
   const replay=lab.replayAxis(lab.exportAxis(cfg,result),stages)
   assert.equal(replay.cfg.stageId,s.stageId)
   assert.equal(Math.round(replay.result.total),Math.round(result.total))
 }
}
console.log('奇旅首期 · 9 关、剧目分体、行动轴与往期虚构通过')
