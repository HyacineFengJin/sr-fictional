import {srCore,srFiles,srNative,nativeRoles} from './sre/files.mjs'
import {contentSource,effectFiles} from './content.mjs'
// Node entry point using the same catalog, role files and configuration as the offline UI.
import {readFileSync,readdirSync} from 'node:fs'
const read=f=>f==='content.js'?contentSource:readFileSync(new URL(f,import.meta.url),'utf8')
const files=[...srCore,'tables.js','relics.js','instances.js','stages.js','season.js','content.js','axis.js','engine.js','orders.js','planner.js','autoplay.js','rules.js','encounters.js','elation.js','equipment.js',...effectFiles,...readdirSync(new URL('Enemies/',import.meta.url)).filter(f=>f.endsWith('.js')).map(f=>'Enemies/'+f),...readdirSync(new URL('Roles/',import.meta.url)).filter(f=>f.endsWith('.js')).map(f=>'Roles/'+f)]
export function create(extraScripts=[],sourceFiles={},options={}){
 const src=[...files.filter(f=>options.reference||!Object.hasOwn(nativeRoles,f.match(/^Roles\/(.+)\.js$/)?.[1])).map(f=>f.startsWith('Roles/')?'(function(){\n'+read(f)+'\n})()':read(f)),...extraScripts.map(s=>'(function(){\n'+s+'\n})()')].join('\n;\n')
 return new Function('srPack','nativeFiles',src+'\nconst sre=srInstall(srPack,nativeFiles);const catalog=Object.fromEntries(catalogList(roles,defaults).map(r=>[r.id,r]));return {sre,srAPI,srParse,seedStream,exportAxis,replayAxis,validateAxis,axisConfig,catalog,enemies,roles,importedStages,importedFoes,arbitrationNames,enemyScripts,simulate,builtStages,loadStage,stageCopy,validateStage,aaFoes,defaultBuild,e2build,fullBuild,lineups,traceLevel,kits,cones,relics,swapGear,rollStream,drawPiece,subTotal,subRoll,mainRoll,checkPiece,levelPiece,rerollPiece,pieceStats,totalPanel,relicGear,recompute,suggestedMains,gearEffect,weightsFor,bestSet,substatCount,fresh:()=>scenario(catalog)}')({...srFiles('lib'),...sourceFiles},options.reference?{}:srNative)
}
