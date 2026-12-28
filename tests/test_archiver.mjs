import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {create} from '../lab/simulator.mjs'
const lab=create()
const src=readFileSync(new URL('../lab/web/relics.js',import.meta.url),'utf8')
const {archivePlan,archivePiece,archiveSlots}=new Function('relics','checkPiece','subTotal',
  src.slice(src.indexOf('const archiveSlots='),src.indexOf('function openArchiver('))+
  '\nreturn {archivePlan,archivePiece,archiveSlots}')(lab.relics,lab.checkPiece,lab.subTotal)
const six=archiveSlots.map((slot,i)=>({
  slot,rarity:5,level:15,set_id:i<4?'129':'318',location:'1401',_uid:String(i+1),
  mainstat:['HP','ATK','CRIT Rate','SPD','Lightning DMG Boost','Energy Regeneration Rate'][i],
  substats:[{key:'CRIT DMG_',count:4,step:3,value:22.68},{key:'ATK_',count:2,step:3,value:8.208},
    {key:'DEF',count:1,step:0,value:16.935019},{key:'Break Effect_',count:1,step:0,value:5.184}]
}))
const input=structuredClone(six)
const plan=archivePlan([...six,{...six[0],rarity:4},{...six[2],set_id:'999'},six[0]],[],lab.catalog)
assert.equal(plan.total,6)
assert.equal(plan.sets,1)
assert.equal(plan.rejected.size,3)
assert.deepEqual(plan.items.map(v=>v.p.main),['hp','atk','cr','spd','雷','err'])
for(const {p} of plan.items){
 assert.equal(p.start,3)
 assert.ok(Math.abs(lab.pieceStats(p).cd-22.68)<1e-5)
}
assert.deepEqual(six,input)
const again=archivePlan(six,plan.next,lab.catalog)
assert.equal(again.total,0)
assert.equal(again.next.length,6)
assert.equal(again.skipped,6)
assert.equal(archivePlan(six.slice(0,5),[],lab.catalog).sets,0)
const bad=structuredClone(six[0])
bad.substats[0].step=9
assert.throws(()=>archivePiece(bad),/档位/)
bad.substats[0].step=1
assert.throws(()=>archivePiece(bad),/不符/)
assert.equal(archivePiece({...six[2],mainstat:'HP'}).main,'hpPct')
console.log('Archiver · 主副词条、整套、重复和无效数据通过')
