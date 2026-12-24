// Only the two clients, their local assets and the Pages support files go live.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const root=fileURLToPath(new URL('../',import.meta.url))
const dist=path.join(root,'webui/dist')
const expected=new Set(['index.html','battle.html','404.html','_headers',
  'studio/packs.js','studio/trusted.js','studio/card.js','studio/runtime.js','studio/packs.css',
  'studio/generated/studio.js','studio/generated/battle.js'])
for(const name of fs.readdirSync(path.join(root,'lab/web/art'))){
  if(name.endsWith('.webp'))expected.add('studio/generated/art/'+name)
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
  for(const [,ref] of html.matchAll(/(?:src|href)="([^"]+)"/g)){
    if(!ref.startsWith('data:'))assert(fs.existsSync(path.join(dist,ref)),'Missing '+ref)
  }
}
console.log('Pages ready · '+count+' static assets')
