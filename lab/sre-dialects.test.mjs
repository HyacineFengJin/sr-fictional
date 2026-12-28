// The editor converts complete modules, including battle callbacks and accessors.
// Load each translated library together with its callers to catch protocol-key changes.
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {simulatorBundle} from './simulator.mjs'
import {srDialect} from './sre/language.mjs'

const {body,srPack,nativeFiles}=simulatorBundle()
const boot=new Function('srPack','nativeFiles',body)
const original=boot(srPack,nativeFiles)
function convert(files,lang){
  const out={}
  for(const [file,source] of Object.entries(files)){
    const target=file.replace(/\.sr[ez]$/,'.'+lang)
    assert.ok(!Object.hasOwn(out,target),'duplicate module '+target)
    const text=srDialect(file,source,lang)
    assert.equal(srDialect(target,text,lang),text,'unstable conversion of '+target)
    out[target]=text
  }
  return out
}
const zRoles=convert(nativeFiles,'srz'),zLib=convert(srPack.lib,'srz')
const chinese=boot({...srPack,lib:zLib},zRoles)
const english=boot({...srPack,lib:convert(zLib,'sre')},convert(zRoles,'sre'))
const ids=Object.keys(original.catalog)
for(const other of [chinese,english])assert.deepEqual(Object.keys(other.catalog),ids)
const teams=ids.map(id=>[id])
const parties=[
  ...original.lineups.map(([,team])=>team),
  ['1415','1407','1409','1414'],['1415','1408','1412','1402'],
  ['1415','1403','1404','1405'],['1415','1406','1410','1413']
]
for(const team of parties){
  if(team.every(id=>ids.includes(id)))teams.push(team)
}
let steps=0
for(const team of teams){
  const cfg={team,stage:'三目标训练',limit:team.length>1?300:170,seed:'native-both'}
  const run=host=>host.replayAxis(structuredClone(cfg)).result
  const result=run(original)
  assert.ok(result.rows.length,'no rows for '+team)
  for(const [lang,other] of [['srz',chinese],['sre',english]]){
    const next=run(other)
    if(!isDeepStrictEqual(result,next)){
      const index=result.rows.findIndex((row,i)=>!isDeepStrictEqual(row,next.rows[i]))
      assert.fail(team+' '+lang+' differs at '+(index<0?'summary':('step '+(index+1))))
    }
  }
  steps+=result.rows.length
}
console.log('Full SRZ / SRE round trip:',ids.length,'roles,',Object.keys(zLib).length,'libraries,',teams.length,'cases,',steps,'steps')
