// Repository maintainers only. Print a manifest for manual review, or update it
// after reviewing each complete native package. Never execute imported code here.
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const args=process.argv.slice(2),write=args[0]==='--trust-reviewed'
if(write)args.shift()
if(!args.length)throw Error('请提供要检查的 .srpack.json')
const target=new URL('../webui/dist/studio/trusted.js',import.meta.url)
const pins=new Set(JSON.parse(readFileSync(target,'utf8').split('=')[1]))
for(const file of args){
 const doc=JSON.parse(readFileSync(file,'utf8'))
 for(const p of Array.isArray(doc)?doc:[doc]){
   if(p?.format!=='littleica.pack/1'||!p.id||!p.title||!Array.isArray(p.content)||!Array.isArray(p.cards)||!p.files||!p.scripts||!p.requires)throw Error('包的结构不完整')
   if(p.libraries!=null){
     if(typeof p.libraries!=='object'||Array.isArray(p.libraries))throw Error('规则库应为文件名到源码的映射')
     for(const [name,src] of Object.entries(p.libraries)){
       if(!/^[-\p{L}\p{N}_·]+\.sr[ze]$/u.test(name)||typeof src!=='string'||!src.trim())throw Error('无效的规则库 '+name)
     }
   }
   const digest=createHash('sha256').update(JSON.stringify(p)).digest('hex')
   console.log(p.id,p.title,digest)
   console.log('依赖',Object.keys(p.requires),'源码',Object.keys(p.files),'角色',Object.keys(p.scripts),'规则库',Object.keys(p.libraries||{}),'数据',p.content.map(item=>item.key))
   pins.add(digest)
 }
}
if(write)writeFileSync(target,'const TRUSTED_PACKS='+JSON.stringify([...pins],null,2)+'\n')
