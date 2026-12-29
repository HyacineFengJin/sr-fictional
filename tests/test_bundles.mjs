import {test} from 'node:test'
import assert from 'node:assert/strict'
import {split,encode,decode,checkPair} from '../scripts/bundles.mjs'
const parts=(script='first',engine='v1')=>split({
  battle:true,base:{srLib:{},scripts:{},nativeRoles:{1:'1.sre'},srNative:{'1.sre':script},icons:{}},
  core:['engine.js','tables.js'],ui:['panel.js'],styles:['panel.css'],
  files:{'engine.js':engine,'tables.js':'t','panel.js':'u','panel.css':'s','Effects/buff.js':'b','Enemies/three.js':'e'},
  content:[{key:'role-1'}]
})
test('changing role scripts leaves the application intact and vice versa',()=>{
  const {CLIENT,CATALOG}=parts()
  assert.deepEqual(parts('second').CLIENT,CLIENT)
  assert.notEqual(parts('second').CATALOG.id,CATALOG.id)
  assert.deepEqual(parts('first','v2').CATALOG,CATALOG)
  assert.notEqual(parts('first','v2').CLIENT.id,CLIENT.id)
  assert.ok(!CLIENT.base.scripts&&!CATALOG.files['engine.js'])
  assert.ok(!CLIENT.base.srNative&&!CLIENT.base.nativeRoles)
  assert.equal(CATALOG.base.srNative[CATALOG.base.nativeRoles[1]],'first')
  assert.throws(()=>checkPair(CLIENT,{...CATALOG,api:1},true))
  assert.throws(()=>checkPair(CLIENT,{...CATALOG,api:3},true),/接口不匹配/)
  assert.throws(()=>checkPair({...CLIENT,api:3},CATALOG,true),/接口不匹配/)
  assert.deepEqual(Object.keys(CATALOG.files),['tables.js','Effects/buff.js','Enemies/three.js'])
  checkPair(CLIENT,parts('second').CATALOG,true)
  checkPair(parts('first','v2').CLIENT,CATALOG,true)
})
test('partial builds reject mismatched clients, damaged and incompatible bundles',()=>{
  const {CLIENT,CATALOG}=parts('</script>')
  const src=encode('CATALOG',CATALOG)
  assert.ok(!src.includes('</script>'))
  assert.deepEqual(decode('CATALOG',src),CATALOG)
  assert.throws(()=>decode('CATALOG',src.replace('role-1','role-2')))
  assert.throws(()=>checkPair(CLIENT,CATALOG,false))
  assert.throws(()=>checkPair(CLIENT,{...CATALOG,api:27},true))
  assert.throws(()=>checkPair({...CLIENT,api:4},CATALOG,true),/接口不匹配/)
  assert.throws(()=>checkPair(CLIENT,{...CATALOG,api:4},true),/接口不匹配/)
  assert.throws(()=>checkPair(CLIENT,{...CATALOG,files:{}},true))
  assert.throws(()=>checkPair(CLIENT,{...CATALOG,files:{...CATALOG.files,'engine.js':'x'}},true))
})

test('SRE gameplay libraries ship with the catalog, reusable language helpers ship with the app',()=>{
  function assemble(helper,model){
    return split({battle:true,base:{srLib:{'Battle.sre':helper,'战斗.srz':'库 战斗 {}','ConeRules.sre':model}},
      core:[],files:{},styles:[],ui:[],content:[]})
  }
  const original=assemble('a','b'),data=assemble('a','c'),app=assemble('x','b')
  assert.deepEqual(original.CLIENT,data.CLIENT)
  assert.deepEqual(original.CATALOG,app.CATALOG)
  assert.deepEqual(original.CATALOG.base.srEffects,{'ConeRules.sre':'b'})
  assert.deepEqual(Object.keys(original.CLIENT.base.srLib),['Battle.sre','战斗.srz'])
  checkPair(original.CLIENT,data.CATALOG,true)
  checkPair(app.CLIENT,original.CATALOG,true)
  assert.throws(()=>checkPair({...app.CLIENT,api:2},original.CATALOG,true))
  const wrong=structuredClone(original.CATALOG)
  wrong.base.srEffects['Battle.sre']='duplicate'
  assert.throws(()=>checkPair(original.CLIENT,wrong,true),/分组/)
})
