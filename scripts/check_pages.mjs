// Only the two clients, their local assets and the Pages support files go live.
import fs from 'node:fs'
import {decode,checkPair} from './bundles.mjs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const root=fileURLToPath(new URL('../',import.meta.url))
const dist=path.join(root,'webui/dist')
const expected=new Set(['index.html','battle.html','404.html','_headers',
  'studio/archiver.js','studio/archiver.html','studio/packs.js','studio/trusted.js','studio/card.js','studio/runtime.js','studio/packs.css',
  'studio/generated/studio.js','studio/generated/battle.js',
  'studio/generated/studio.content.js','studio/generated/battle.content.js'])
for(const name of ['battle','studio']){
  const get=(key,suffix)=>decode(key,fs.readFileSync(path.join(dist,'studio/generated/'+name+suffix),'utf8'))
  const client=get('CLIENT','.js'), catalog=get('CATALOG','.content.js')
  checkPair(client,catalog,name==='battle')
  for(const key of ['art','coneArt','relicArt'])for(const art of Object.values(catalog.base[key]||{})){
    assert(/^studio\/generated\/(?:art|cone|relic)\/\d+\.webp$/.test(art),'Invalid catalog asset: '+key)
    expected.add(art)
  }
}
const count=expected.size
function inspect(dir=''){
  for(const name of fs.readdirSync(path.join(dist,dir))){
    const relative=dir+name
    const stat=fs.lstatSync(path.join(dist,relative))
    if(stat.isDirectory())inspect(relative+'/')
    else {
      assert(stat.isFile() && expected.delete(relative),'Unexpected static asset: '+relative)
      assert(stat.size>0 && stat.size<=25*1024*1024,'Invalid Pages asset size: '+relative)
    }
  }
}
inspect()
assert.equal(expected.size,0,'Missing assets: '+[...expected].join(', ')+'. Run npm run build.')
for(const page of ['index','battle']){
  const html=fs.readFileSync(path.join(dist,page+'.html'),'utf8')
  const client=page==='index'?'studio':'battle'
  assert(html.includes('src="studio/generated/'+client+'.js"'),page+' client missing')
  assert(html.includes('src="studio/generated/'+client+'.content.js"'),page+' catalog missing')
  for(const [,ref] of html.matchAll(/(?:src|href)="([^"]+)"/g)){
    if(!ref.startsWith('data:'))assert(fs.existsSync(path.join(dist,ref)),'Missing '+ref)
  }
}
console.log('Pages ready · '+count+' static assets')
