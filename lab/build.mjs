import {roleCatalog,hostFile} from './sre/host.mjs'
import {create} from './simulator.mjs'
import {srCore,srFiles,srNative,nativeRoles} from './sre/files.mjs'
import {contentSource,effectFiles} from './content.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
process.chdir(path.dirname(fileURLToPath(import.meta.url)))
// Validate before replacing the last working offline page.
await import('./tools/check.mjs')
if(process.exitCode)process.exit(process.exitCode)
const read=f=>f==='content.js'?contentSource:fs.readFileSync(f,'utf8')
const scripts=Object.fromEntries(fs.readdirSync('Roles').filter(f=>f.endsWith('.js')&&!Object.hasOwn(nativeRoles,f.slice(0,-3))).map(f=>[f,read('Roles/'+f)]))
const art=Object.fromEntries(fs.readdirSync('web/art').filter(f=>f.endsWith('.webp')).map(f=>[f.split('.')[0],'data:image/webp;base64,'+fs.readFileSync('web/art/'+f).toString('base64')]))
const relicArt=Object.fromEntries(fs.readdirSync('web/relic').filter(f=>f.endsWith('.webp')).map(f=>[f.split('.')[0],'data:image/webp;base64,'+fs.readFileSync('web/relic/'+f).toString('base64')]))
const modes=Object.fromEntries(fs.readdirSync('web/modes').map(f=>[f.split('.')[0],'data:image/png;base64,'+fs.readFileSync('web/modes/'+f).toString('base64')]))
const monsterFiles=JSON.parse(read('web/monsters/names.json'))
const monsters=Object.fromEntries(Object.entries(monsterFiles).map(([k,f])=>[k,'data:image/webp;base64,'+fs.readFileSync('web/monsters/'+f).toString('base64')]))
const common=['tables.js','relics.js','instances.js','stages.js','season.js','content.js','axis.js'].map(read).join('\n')
const core=[...srCore,'relics.js','instances.js','stages.js','season.js','content.js','axis.js','engine.js','orders.js','planner.js','autoplay.js','rules.js','encounters.js','elation.js','equipment.js',...effectFiles,...fs.readdirSync('Enemies').filter(f=>f.endsWith('.js')).map(f=>'Enemies/'+f)]
let start=read('tables.js').length+1
const sections=Object.fromEntries(core.map(k=>{const a=start;start+=read(k).length+1;return [k,[a,start-1]]}))
const data={srNative,srLib:srFiles('lib'),srExamples:{...srFiles('examples'),'入门.srz':read('sre/入门.srz')},augment:JSON.parse(read('Augments/1401.json')),scripts,art,modes,monsters,relicArt,sections,engine:[read('tables.js'),...core.map(read)].join('\n'),worker:read('worker.js'),icons:JSON.parse(read('web/icons.json')),example:read('Examples/回响.js')}
const html=read('web/shell.html').replace('/*STYLE*/',()=>read('web/style.css')+' '+read('web/library.css')+read('web/squad.css')+' '+read('web/stages.css')+' '+read('web/relics.css')+read('web/affinity.css')+read('web/orders.css')+read('web/connect.css')).replace('/*DATA*/',()=> 'const DATA='+JSON.stringify(data).replaceAll('<','\\u003c')).replace('/*UI*/',()=>common+'\n'+read('web/relics.js')+'\n'+read('web/library.js')+'\n'+read('web/squad.js')+'\n'+read('web/stages.js')+'\n'+read('web/effects.js')+'\n'+read('web/affinity.js')+'\n'+read('web/orders.js')+'\n'+read('web/automation.js')+'\n'+read('web/bridge.js')+'\n'+read('web/connect.js')+'\n'+read('web/ui.js'))
fs.writeFileSync('index.html',html)

// Link only the language, definitions and type checker in the authoring document.
const checker=[...srCore,'tables.js','instances.js','rules.js','web/checker.js'].map(read).join('\n;\n')
const book=JSON.parse(read('web/skill-text.json')),roster=roleCatalog(create())
const layers=Object.fromEntries(roster.filter(r=>!nativeRoles[r.id]&&!['1013','1302'].includes(r.id)).map(r=>[r.id,hostFile(r,book[r.id])]))
const ideData={srNative,srLib:data.srLib,srExamples:data.srExamples,icons:data.icons,checker,book,roster,layers,art}
const ide=read('web/ide.html').replace('/*STYLE*/',()=>read('web/style.css')+read('web/sre.css')+read('web/studio.css'))
 .replace('/*DATA*/',()=> 'const DATA='+JSON.stringify(ideData).replaceAll('<','\\u003c'))
 .replace('/*UI*/',()=>['web/bridge.js','sre/api.js','sre/parser.js','web/description.js','web/workshop.js','web/sre.js'].map(read).join('\n'))
fs.writeFileSync('ide.html',ide)

export {data,ideData}
