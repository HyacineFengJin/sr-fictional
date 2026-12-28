// The simulator and its user-authored scripts retain connect-src 'none'.
// This isolated document listens for one user-authorized InitialScan and sends no account data to a server.
'use strict'
let channel,socket,timer
const button=document.querySelector('button'),statusLine=document.querySelector('output')
addEventListener('message',event=>{
 if(channel||event.origin!==location.origin||event.source!==parent||parent===window||event.data!=='archiver' ||!event.ports[0])return
 channel=event.ports[0]
 button.disabled=false
})
function stop(text){
 clearTimeout(timer)
 if(socket){socket.onmessage=socket.onerror=socket.onclose=null;socket.close();socket=null}
 statusLine.textContent=text
 button.disabled=false
}
button.onclick=event=>{
 if(!event.isTrusted||!channel||socket)return
 button.disabled=true
 statusLine.textContent='等待 Archiver 的初始快照…'
 try{
   socket=new WebSocket('ws://127.0.0.1:23313/ws')
   timer=setTimeout(()=>stop('未收到快照。请确认 Archiver 已就绪，或改用 JSON。'),12000)
   socket.onerror=socket.onclose=()=>stop('无法连接。请检查本机服务和浏览器的本地网络权限，或改用 JSON。')
   socket.onmessage=event=>{
     try{
       if(typeof event.data!=='string'||event.data.length>16777216)throw Error()
       const packet=JSON.parse(event.data)
       if(packet.event!=='InitialScan')return
       const rows=packet.data?.relics
       if(!Array.isArray(rows)||rows.length>10000)throw Error()
       const relics=rows.map(({set_id,slot,rarity,level,mainstat,substats,location,_uid})=>
         ({set_id,slot,rarity,level,mainstat,location,_uid,substats:substats?.map(({key,value,count,step})=>({key,value,count,step}))}))
       stop('已断开，正在预览遗器。')
       channel.postMessage(relics)
     }catch{stop('快照格式异常，请检查 Archiver 版本。')}
   }
 }catch{stop('浏览器未允许连接，请改用 JSON。')}
}
addEventListener('pagehide',()=>stop(''))
