// Character Card V2 PNG envelope. Only the Littleica extension is consumed.
// Ordinary card descriptions, prompts and third-party extensions are never run.
const LittleicaPNG=(()=>{
 const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true})
 const magic=[137,80,78,71,13,10,26,10],max=16*1024*1024
 const table=Uint32Array.from({length:256},(_,v)=>{
   for(let k=0;k<8;k++)v=v&1?0xedb88320^(v>>>1):v>>>1
   return v
 })
 function checksum(bytes){
   let crc=0xffffffff
   for(const v of bytes)crc=table[(crc^v)&255]^(crc>>>8)
   return (crc^0xffffffff)>>>0
 }
 function parse(bytes){
   if(bytes.length>max||magic.some((n,i)=>bytes[i]!==n))throw Error('需要 16 MB 以内的 PNG 原图。')
   const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
   let image=false,pos=8,found
   for(let i=0;i<8192&&pos+12<=bytes.length;i++){
     const n=view.getUint32(pos),end=pos+8+n
     if(end+4>bytes.length||view.getUint32(end)!==checksum(bytes.subarray(pos+4,end)))throw Error('PNG 数据损坏，请重新取得原图。')
     const kind=String.fromCharCode(...bytes.subarray(pos+4,pos+8))
     if(i===0&&(kind!=='IHDR'||n!==13))throw Error('PNG 文件头错误。')
     if(kind==='IDAT')image=true
     if(kind==='tEXt'){
       const block=bytes.subarray(pos+8,end),idx=block.subarray(0,80).indexOf(0)
       const key=idx<0?'':String.fromCharCode(...block.subarray(0,idx)).toLowerCase()
       if(key==='chara'||key==='ccv3'){
         try{
           const raw=atob(decoder.decode(block.subarray(idx+1)))
           const doc=JSON.parse(decoder.decode(Uint8Array.from(raw,c=>c.charCodeAt(0))))
           const data=doc?.data?.extensions?.littleica
           if(data&&(!found||key==='ccv3'))found=data
         }catch{throw Error('角色卡数据损坏。请使用未经转码的 PNG 文件。')}
       }
     }
     if(kind==='IEND'&&n===0&&image&&end+4===bytes.length)return {pos,found}
     pos=end+4
   }
   throw Error('PNG 文件不完整。')
 }
 async function read(file){
   if(file.size>max)throw Error('角色卡上限为 16 MB。')
   const {found}=parse(new Uint8Array(await file.arrayBuffer()))
   if(!found)throw Error('没有找到 Littleica 角色数据。请发送 PNG 原文件，图片压缩可能清除角色卡信息。')
   return found
 }
 function write(bytes,name,payload){
   const {pos,found}=parse(bytes)
   if(found)throw Error('封面已含角色数据。请使用普通 PNG 封面。')
   const card={spec:'chara_card_v2',spec_version:'2.0',data:{name,description:'Littleica · 星轨工坊',personality:'',scenario:'',first_mes:'',mes_example:'',creator_notes:'使用 littleica.com 导入此 PNG 原文件。',system_prompt:'',post_history_instructions:'',alternate_greetings:[],tags:['Littleica'],creator:'',character_version:'1',extensions:{littleica:payload}}}
   const json=encoder.encode(JSON.stringify(card))
   if(json.length>max*.75)throw Error('项目过大，无法写入角色卡。')
   let binary=''
   for(let i=0;i<json.length;i+=8192)binary+=String.fromCharCode(...json.subarray(i,i+8192))
   const block=encoder.encode('tEXtchara\0'+btoa(binary))
   if(bytes.length+block.length+8>max)throw Error('写入后超过 16 MB，请选择更小的封面。')
   const chunk=new Uint8Array(block.length+8),v=new DataView(chunk.buffer)
   v.setUint32(0,block.length-4)
   chunk.set(block,4)
   v.setUint32(4+block.length,checksum(block))
   return new Blob([bytes.subarray(0,pos),chunk,bytes.subarray(pos)],{type:'image/png'})
 }
 async function cover(name,source){
   const c=document.createElement('canvas'),g=c.getContext('2d')
   if(source){
     const img=new Image()
     img.src=source
     await img.decode()
     c.width=img.naturalWidth;c.height=img.naturalHeight
     if(c.width*c.height>16000000)throw Error('请选用较小的封面。')
     g.drawImage(img,0,0)
   }else{
     c.width=600;c.height=800
     const grad=g.createLinearGradient(0,0,600,800)
     grad.addColorStop(0,'#1e1a39');grad.addColorStop(1,'#54457b')
     g.fillStyle=grad;g.fillRect(0,0,600,800)
     g.strokeStyle='#b59dea';g.lineWidth=2;g.strokeRect(22,22,556,756)
     g.textAlign='center';g.fillStyle='#dcd1fa';g.font='23px sans-serif';g.fillText('L I T T L E I C A',300,95)
     g.font='96px serif';g.fillText('✦',300,335)
     g.font='bold 52px sans-serif';g.fillStyle='white';g.fillText(name,300,445,510)
     g.font='23px sans-serif';g.fillText('星轨工坊    /    角色定义',300,723)
   }
   const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'))
   if(!blob)throw Error('无法创建 PNG 封面')
   return new Uint8Array(await blob.arrayBuffer())
 }
 async function download(name,payload,source){
   const png=write(await cover(name,source),name,payload)
   const a=document.createElement('a')
   a.href=URL.createObjectURL(png)
   a.download=name.replace(/[\\/:*?"<>|]/g,'_')+'.png'
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)
 }
 return {read,write,cover,download}
})()
