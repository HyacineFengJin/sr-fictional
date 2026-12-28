// Assemble the two clients using only the source tree checked in here.
import fs from 'node:fs'
import {split,encode,decode,checkPair} from './bundles.mjs'
import {fileURLToPath} from 'node:url'
import {additions} from '../lab/content.mjs'
import {srCore} from '../lab/sre/files.mjs'
import {data,ideData,studioUI,studioStyles} from '../lab/build.mjs'
const root=fileURLToPath(new URL('../',import.meta.url))
const dist=root+'webui/dist/', gen=dist+'studio/generated/'
const read=f=>fs.readFileSync(root+'lab/'+f,'utf8')
const app=!process.argv.includes('--content-only'), catalog=!process.argv.includes('--app-only')
if(!app&&!catalog)throw Error('请选择一个构建目标')
const pending=new Map()
// Keep the content manifest small. A catalog only loads images it displays.
const assets={}
for(const [key,dir] of Object.entries({art:'art',coneArt:'cone',relicArt:'relic'})){
 const map=Object.fromEntries(Object.keys(data[key]).map(id=>[id,'studio/generated/'+dir+'/'+id+'.webp']))
 assets[key]={dir,map}
}
const artwork=Object.fromEntries(Object.entries(assets).map(([k,v])=>[k,v.map]))
const previous=(key,file)=>{
 if(!fs.existsSync(gen+file))throw Error('首次构建请运行 npm run build')
 return decode(key,fs.readFileSync(gen+file,'utf8'))
}
const common=['tables.js','relics.js','instances.js','stages.js','season.js','content.js','axis.js']
const engine=['tables.js',...Object.keys(data.sections).filter(k=>!k.startsWith('Effects/')&&!k.startsWith('Enemies/'))]
const checker=[...srCore,'tables.js','instances.js','rules.js','web/checker.js']
const web=names=>names.split(' ').map(n=>'web/'+n)
const ignore=new Set(['sections','engine','checker',...Object.keys(assets)])
for(const battle of [true,false]){
 const name=battle?'battle':'studio'
 const source=battle?data:ideData
 const base=Object.fromEntries(Object.entries(source).filter(([k])=>!ignore.has(k)))
 const styles=battle?web('style.css library.css squad.css stages.css relics.css affinity.css orders.css connect.css rail.css skyline.css express.css'):studioStyles
 const ui=battle?[...common,...web('relics.js library.js squad.js stages.js effects.js affinity.js orders.js automation.js bridge.js connect.js identity.js rail.js cost.js ui.js')]:
  studioUI
 const core=battle?engine:checker
 const other=battle?Object.keys(data.sections).filter(k=>!core.includes(k)):[]
 const files=Object.fromEntries([...new Set([...styles,...ui,...core,...other])].map(k=>[k,read(k)]))
 const {CLIENT,CATALOG}=split({battle,base:{...base,...artwork},core,ui,styles,files,content:battle?additions:[]})
 const appFile=name+'.js', dataFile=name+'.content.js'
 const liveApp=app?CLIENT:previous('CLIENT',appFile), liveCatalog=catalog?CATALOG:previous('CATALOG',dataFile)
 checkPair(liveApp,liveCatalog,battle)
 console.log(name+' · app '+liveApp.id+' · content '+liveCatalog.id)
 if(catalog)pending.set(gen+dataFile,encode('CATALOG',CATALOG))
 if(!app)continue
 pending.set(gen+appFile,encode('CLIENT',CLIENT))
 const scripts=['generated/'+name,'generated/'+name+'.content','card','trusted','packs','runtime'].map(s=>'<script src="studio/'+s+'.js"></script>').join('')
 const page=read(battle?'web/shell.html':'web/ide.html').replace('<html lang="zh-CN">','<html lang="zh-CN" data-littleica>')
   .replace("script-src 'unsafe-inline'","script-src 'self' blob:").replace("style-src 'unsafe-inline'","style-src 'self' 'unsafe-inline'").replace('img-src data:',"img-src 'self' data:")
   .replace('<style>/*STYLE*/</style>','<link rel="stylesheet" href="studio/packs.css">')
   .replace('星轨工坊 · SRZ / SRE','星轨工坊 · Littleica')
   .replace('<script>/*DATA*/</script><script>/*UI*/</script>',scripts)
 pending.set(dist+(battle?'battle':'index')+'.html',page)
}
fs.mkdirSync(gen,{recursive:true})
if(app)for(const f of ['archiver.js','archiver.html'])fs.copyFileSync(root+'lab/web/'+f,dist+'studio/'+f)
if(catalog)for(const {dir,map} of Object.values(assets)){
 fs.mkdirSync(gen+dir,{recursive:true})
 for(const [id,url] of Object.entries(map)){
   if(!/^\d+$/.test(id))throw Error('图片编号无效 '+id)
   fs.copyFileSync(root+'lab/web/'+dir+'/'+id+'.webp',dist+url)
 }
 for(const f of fs.readdirSync(gen+dir))if(f.endsWith('.webp')&&!map[f.slice(0,-5)])fs.unlinkSync(gen+dir+'/'+f)
}
for(const [file,body] of pending)fs.writeFileSync(file,body)
