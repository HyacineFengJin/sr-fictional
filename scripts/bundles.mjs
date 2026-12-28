// Both clients load a small, stable interface. Bump it only for incompatible changes.
import {createHash} from 'node:crypto'
// v4 adds gear declarations, path and damage libraries, dependency groups
// and the catalog image maps. A v3 client cannot compile this content.
const api=4
const standard=new Set(['Battle.sre','Combat.sre','战斗.srz'])
function bundle(fields){
  const id=createHash('sha256').update(JSON.stringify(fields)).digest('hex').slice(0,16)
  return {...fields,id}
}
export function split({battle,base,core,ui,styles,files,content}){
  const client={api,battle,base:{},core,ui,styles,files:{}}
  const catalog={api,battle,base:{},files:{},content}
  for(const [key,data] of Object.entries(base)){
    if(key==='srLib'){
      client.base.srLib={}
      catalog.base.srEffects={}
      for(const [file,src] of Object.entries(data)){
        const list=standard.has(file)?client.base.srLib:catalog.base.srEffects
        list[file]=src
      }
      continue
    }
    const dst=['worker','icons'].includes(key)?client:catalog
    dst.base[key]=data
  }
  for(const [file,body] of Object.entries(files)){
    const dst=/^(?:Effects\/|Enemies\/|tables\.js$|season\.js$)/.test(file)?catalog:client
    dst.files[file]=body
  }
  return {CLIENT:bundle(client),CATALOG:bundle(catalog)}
}
export function encode(name,data){
  return 'const '+name+'='+JSON.stringify(data).replaceAll('<','\\u003c')+';\n'
}
export function decode(name,src){
  const prefix='const '+name+'='
  if(!src.startsWith(prefix)||!src.endsWith(';\n'))throw Error('无效的静态文件 '+name)
  const {id,...data}=JSON.parse(src.slice(prefix.length,-2))
  if(!id||bundle(data).id!==id)throw Error('静态文件内容不完整 '+name)
  return {...data,id}
}
export function checkPair(app,content,battle){
  if(app.api!==api||content.api!==api||app.battle!==battle||content.battle!==battle)throw Error('应用与内容接口不匹配，请完整构建两个入口')
  for(const section of ['files','base']){
    for(const k in content[section])if(Object.hasOwn(app[section],k))throw Error('重复定义 '+k)
  }
  if(!app.base.srLib||!content.base.srEffects)throw Error('缺少 SRE 标准库或内容库')
  for(const [files,core] of [[app.base.srLib,true],[content.base.srEffects,false]]){
    for(const [file,src] of Object.entries(files)){
      if(standard.has(file)!==core||!/^[-\p{L}\p{N}_·]+\.sr[ze]$/u.test(file)||typeof src!=='string'||!src.trim())
        throw Error('SRE 库文件分组或内容不正确 '+file)
    }
  }
  for(const k of [...app.ui,...app.core,...app.styles]){
    if(!(app.files[k]||content.files[k]))throw Error('缺少依赖 '+k)
  }
}
