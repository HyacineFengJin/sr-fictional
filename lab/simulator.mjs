import {srCore,srFiles,srNative} from './sre/files.mjs'
import {contentSource,effectFiles} from './content.mjs'
// Node entry point using the same catalog, role files and configuration as the offline UI.
import {readFileSync,readdirSync,existsSync} from 'node:fs'
const read=f=>f==='content.js'?contentSource:readFileSync(new URL(f,import.meta.url),'utf8')
const legacy=new URL('Roles/',import.meta.url)
const files=[...srCore,'tables.js','relics.js','instances.js','stages.js','season.js','content.js','axis.js','engine.js','orders.js','planner.js','autoplay.js','rules.js','encounters.js','elation.js','equipment.js',...effectFiles,...readdirSync(new URL('Enemies/',import.meta.url)).filter(f=>f.endsWith('.js')).map(f=>'Enemies/'+f)]
// The simulator builds a fresh worker with the current catalog.
export function simulatorBundle(extraScripts=[],sourceFiles={},options={}){
 if(options.reference&&!existsSync(legacy))throw Error('当前包未包含 JS 对照脚本')
 // Limit a differential test to its subject. Teammates use the same
 // current implementation on both sides, including new SRE-only mechanics.
 const selected=Array.isArray(options.reference)?new Set(options.reference.map(String)):null
 const actors=options.reference?readdirSync(legacy).filter(f=>f.endsWith('.js')&&(!selected||selected.has(f.slice(0,-3)))).sort().map(f=>'Roles/'+f):[]
 if(selected&&actors.length!==selected.size)throw Error('指定的 JS 对照脚本不存在')
 const native=selected?Object.fromEntries(Object.entries(srNative).filter(([name])=>!selected.has(name.slice(0,-4)))):options.reference?{}:srNative
 const src=[...files.concat(actors).map(f=>f.startsWith('Roles/')?'(function(){\n'+read(f)+'\n})()':read(f)),...extraScripts.map(s=>'(function(){\n'+s+'\n})()')].join('\n;\n')
 const body=src+'\nconst sre=srLoad(srPack,nativeFiles);const catalog=Object.fromEntries(catalogList(roles,defaults).map(r=>[r.id,r]));return {stageFoe,sre,srAPI,srParse,seedStream,exportAxis,replayAxis,recalculateAxis,validateAxis,axisConfig,catalog,enemies,roles,importedStages,importedFoes,arbitrationNames,enemyScripts,simulate,builtStages,loadStage,stageCopy,validateStage,aaFoes,defaultBuild,e2build,fullBuild,lineups,traceLevel,kits,cones,relics,relicHelp,swapGear,rollStream,drawPiece,subTotal,subRoll,mainRoll,checkPiece,levelPiece,rerollPiece,pieceStats,totalPanel,relicGear,recompute,suggestedMains,gearEffect,weightsFor,bestSet,substatCount,fresh:()=>scenario(catalog)}'
 return {body,srPack:{lib:srFiles('lib'),files:sourceFiles,projects:options.projects,checkAll:options.checkAll},nativeFiles:native}
}
export function create(...args){
 const {body,srPack,nativeFiles}=simulatorBundle(...args)
 return new Function('srPack','nativeFiles',body)(srPack,nativeFiles)
}
