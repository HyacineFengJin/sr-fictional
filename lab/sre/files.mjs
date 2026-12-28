import {readFileSync,readdirSync} from 'node:fs'
export const srCore=['sre/parser.js','sre/link.js','sre/api.js','sre/battle.js','sre/gear.js','sre/compiler.js']
export function srFiles(dir){
 const path=new URL(dir+'/',import.meta.url)
 return Object.fromEntries(readdirSync(path).filter(f=>/\.sr[ez]$/.test(f)).sort().map(f=>[f,readFileSync(new URL(f,path),'utf8')]))
}
// A role's filename is its stable catalog id. Its module name is independent.
export const srNative=srFiles('roster')
export const nativeRoles=Object.fromEntries(Object.keys(srNative).map(f=>[f.slice(0,-4),f]))
