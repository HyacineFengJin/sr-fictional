// One file per task. The offline UI, its worker and Node consume the same sorted inputs.
import {readFileSync,readdirSync} from 'node:fs'
const path=new URL('./Content/',import.meta.url)
export const additions=readdirSync(path).filter(f=>f.endsWith('.json')).sort().map(f=>{
 const data=JSON.parse(readFileSync(new URL(f,path),'utf8'))
 if(f!==data.key+'.json'||data.schema!==1)throw Error('数据文件名或版本不符 '+f)
 return data
})
export const contentSource='const additions=JSON.parse('+JSON.stringify(JSON.stringify(additions)).replaceAll('<','\\u003c')+');\n'+readFileSync(new URL('./content.js',import.meta.url),'utf8')

export const effectFiles=readdirSync(new URL('./Effects/',import.meta.url)).filter(f=>f.endsWith('.js')).sort().map(f=>'Effects/'+f)
