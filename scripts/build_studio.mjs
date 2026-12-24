// Assemble the two clients using only the source tree checked in here.
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {additions} from '../lab/content.mjs'
import {srCore} from '../lab/sre/files.mjs'
import {data,ideData} from '../lab/build.mjs'
const root=fileURLToPath(new URL('../',import.meta.url))
const dist=root+'webui/dist/', gen=dist+'studio/generated/'
const read=f=>fs.readFileSync(root+'lab/'+f,'utf8')
fs.rmSync(gen,{recursive:true,force:true})
fs.mkdirSync(gen+'art',{recursive:true})
const art={}
for(const id in data.art){
 art[id]='studio/generated/art/'+id+'.webp'
 fs.copyFileSync(root+'lab/web/art/'+id+'.webp',dist+art[id])
}
const common=['tables.js','relics.js','instances.js','stages.js','season.js','content.js','axis.js']
const engine=['tables.js',...Object.keys(data.sections).filter(k=>!k.startsWith('Effects/')&&!k.startsWith('Enemies/'))]
const checker=[...srCore,'tables.js','instances.js','rules.js','web/checker.js']
const web=names=>names.split(' ').map(n=>'web/'+n)
const ignore=new Set(['sections','engine','checker','art'])
for(const battle of [true,false]){
 const name=battle?'battle':'studio'
 const source=battle?data:ideData
 const base=Object.fromEntries(Object.entries(source).filter(([k])=>!ignore.has(k)))
 const styles=web(battle?'style.css library.css squad.css stages.css relics.css affinity.css orders.css connect.css':'style.css sre.css studio.css')
 const ui=battle?[...common,...web('relics.js library.js squad.js stages.js effects.js affinity.js orders.js automation.js bridge.js connect.js ui.js')]:
  ['web/bridge.js','sre/api.js','sre/parser.js',...web('description.js workshop.js sre.js')]
 const core=battle?engine:checker
 const other=battle?Object.keys(data.sections).filter(k=>!core.includes(k)):[]
 const files=Object.fromEntries([...new Set([...styles,...ui,...core,...other])].map(k=>[k,read(k)]))
 const client={battle,base:{...base,art},core,ui,styles,files,content:battle?additions:[]}
 fs.writeFileSync(gen+name+'.js','const CLIENT='+JSON.stringify(client).replaceAll('<','\\u003c')+';\n')
 const scripts=['generated/'+name,'card','trusted','packs','runtime'].map(s=>'<script src="studio/'+s+'.js"></script>').join('')
 const page=read(battle?'web/shell.html':'web/ide.html').replace('<html lang="zh-CN">','<html lang="zh-CN" data-littleica>')
   .replace("script-src 'unsafe-inline'","script-src 'self' blob:").replace("style-src 'unsafe-inline'","style-src 'self' 'unsafe-inline'").replace('img-src data:',"img-src 'self' data:")
   .replace('<style>/*STYLE*/</style>','<link rel="stylesheet" href="studio/packs.css">')
   .replace('星轨工坊 · SRZ / SRE','星轨工坊 · Littleica')
   .replace('<script>/*DATA*/</script><script>/*UI*/</script>',scripts)
 fs.writeFileSync(dist+(battle?'battle':'index')+'.html',page)
}
