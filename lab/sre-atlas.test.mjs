// The dictionary uses the same stock libraries and equipment rows as the host.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {create} from './simulator.mjs'
import {srCore,srFiles} from './sre/files.mjs'
import * as docs from './sre/reference.mjs'
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8')
const {srAtlasEntries,srGearText}=new Function('srCodeEditorBundle',
 [...srCore,'sre/dialect.js','web/atlas.js'].map(read).join('\n;\n')+'\nreturn {srAtlasEntries,srGearText}')(docs)
const {cones,relics,relicHelp:help}=create()
const lib=srFiles('lib'),gear={cones,relics,help}
for(const en of [true,false]){
 const files={'Battle.sre':lib['Battle.sre']}
 const entries=srAtlasEntries(files,en,lib,gear)
 const items=entries.filter(e=>e.group==='装备')
 assert.equal(items.length,Object.keys(cones).length+Object.keys(relics).length)
 for(const item of items){
   assert.ok(item.rule&&!item.rule.includes('undefined'),item.alt+' '+item.key)
   assert.ok(item.search.includes(item.alt)&&item.search.includes(item.key.toLowerCase()))
   for(const ref of item.refs){
     assert.ok(lib[ref.file].split('\n')[ref.line-1].includes(ref.name))
     assert.ok(ref.implementation.includes('"'+item.alt+'"'))
   }
   if(item.cone)for(let i=1;i<=5;i++)assert.doesNotMatch(srGearText(item.cone,i),/#\d+\[|NaN/)
 }
 const night=items.find(e=>e.alt==='23017')
 assert.equal(night.key,'惊魂夜')
 assert.equal(night.refs[0].file,'StockCones.sre')
 assert.match(night.refs[0].implementation,/system "cone\/23017"/)
 assert.match(srGearText(night.cone,1),/12%/)
 assert.match(srGearText(night.cone,5),/20%/)
 assert.match(items.find(e=>e.alt==='318').rule,/32%/)
 for(const field of Object.keys(docs.srBattleSystems))assert.ok(entries.some(e=>e.alt==='system.'+field))
 assert.ok(entries.some(e=>e.alt==='b.trackResource'&&e.rule.includes('快照')))
}
console.log('通过 · 规则词典可按名称和编号查找光锥和套装，叠影参数与 SRE 定义同步')
