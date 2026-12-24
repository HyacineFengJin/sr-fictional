import {readFileSync,readdirSync} from 'node:fs'
export const srCore=['sre/parser.js','sre/api.js','sre/compiler.js']
export function srFiles(dir){
 const path=new URL(dir+'/',import.meta.url)
 return Object.fromEntries(readdirSync(path).filter(f=>/\.sr[ez]$/.test(f)).sort().map(f=>[f,readFileSync(new URL(f,path),'utf8')]))
}
// Native SRZ entries take the place of their JS reference implementations.
export const nativeRoles={'1401':'大黑塔.srz'}
export const srNative=Object.fromEntries(Object.values(nativeRoles).map(f=>[f,readFileSync(new URL('examples/'+f,import.meta.url),'utf8')]))
