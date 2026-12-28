// Team prices are presentation only. No assumptions about imported characters
// without a known price category, and no changes to builds or action files.
const teamGoldRules={
 four:new Set('1001 1002 1008 1009 1013 1103 1105 1106 1108 1109 1110 1111 1201 1202 1206 1207 1210 1214 1215 1223 1224 1301 1312'.split(' ')),
 standard:new Set('1003 1004 1101 1104 1107 1209 1211'.split(' ')),
 limited:new Set('1005 1006 1014 1015 1102 1112 1203 1204 1205 1208 1212 1213 1217 1218 1220 1221 1222 1225 1302 1303 1304 1305 1306 1307 1308 1309 1310 1313 1314 1315 1317 1321 1401 1402 1403 1404 1405 1406 1407 1408 1409 1410 1412 1413 1414 1415 1501 1502 1503 1504 1505 1506 1507 1508 1509 1510 1511 1512 1513 1514 1515'.split(' ')),
 standardCone:new Set(['23000','23002','23003','23004','23005','23012','23013']),
 exemptCone:new Set([])
}
function teamGoldRole(id){
 if(/^8\d{3}$/.test(id)&&Object.hasOwn(kits,id))return 'hero'
 for(const type of ['four','standard','limited'])if(teamGoldRules[type].has(id))return type
 return 'unknown'
}
function teamGoldCone(id){
 if(!id)return 'empty'
 if(!Object.hasOwn(cones,id))return 'unknown'
 if(teamGoldRules.exemptCone.has(id))return 'exempt'
 if(teamGoldRules.standardCone.has(id))return 'standard'
 if(/^24\d{3}$/.test(id))return 'shop'
 if(/^20\d{3}$/.test(id))return 'three'
 if(/^2[12]\d{3}$/.test(id))return 'four'
 if(/^23\d{3}$/.test(id))return 'limited'
 return 'unknown'
}
function teamGold(config,states){
 const sum={limited:0,standard:0,role:0,cone:0,extra:0,unknown:false}
 function member(id,rank,gear,active=true){
   const lc=String(gear?.cone||''),s=lc?Number(gear.super)||1:0
   const role=teamGoldRole(id),cone=teamGoldCone(lc)
   const count=t=>(role===t?1+rank:0)+(cone===t?s:0)
   const limited=count('limited'),standard=count('standard')
   const unknown=role==='unknown'||cone==='unknown'
   if(active){
     sum.unknown||=unknown
     sum.standard+=standard
     sum.limited+=limited
   }
   return {id,rank,lc,s,role,cone,limited,standard,unknown}
 }
 const team=config.team.map(u=>{
   const item=member(String(u.id),Number(u.rank)||0,u.gear)
   if(item.role==='limited')sum.role+=1+item.rank
   if(item.cone==='limited')sum.cone+=item.s
   return item
 })
 const reserve=Object.keys(catalog).filter(id=>catalog[id].globalSkill&&
   !globalOwner(team,id,catalog)&&globalEnabled(config,id,catalog)).map(id=>{
     const flag=states?.find(f=>f.by==='global-'+id)?.triggered
     const gear=id==='1511'?config.ahaReserve?.gear:null
     // A reserve only contributes its base character and any cone actually
     // read by the passive. Record other gear without charging for it.
     const readsCone=!!cones[gear?.cone]?.params?.[gear.super-1]&&whiteSpeed(id,gear)!==whiteSpeed(id,{})
     const unit=member(id,0,readsCone?gear:null,flag===true)
     if(flag===true)sum.extra+=unit.limited
     return {...unit,flag,gear,readsCone}
   })
 return {team,reserve,sum}
}
function currentTeamGold(){
 const matches=!dirty&&sim&&runCfg&&JSON.stringify(cfg)===JSON.stringify(runCfg)
 return teamGold(cfg,matches?sim.final?.globalEffects:null)
}
function squadGold(team){
 const {sum}=teamGold({team,globalSkills:{}},null)
 return '出战 '+(sum.unknown?'≥':'')+sum.limited+' 金'+(sum.standard?' · 常驻 '+sum.standard:'')
}
function goldButton(){
 const {sum:x,reserve}=currentTeamGold()
 const pending=reserve.some(r=>r.flag==null)
 const min=x.unknown||pending
 const label='限定 '+(min?'至少 ':'')+x.limited+' 金，出战 '+(x.role+x.cone)+' 金'+(pending?'，场外待核':'，场外 '+x.extra+' 金')+(x.standard?'，常驻 '+x.standard+' 金':'')+'，查看金数明细与规则'
 const content='<span>'+(min?'≥':'')+x.limited+' 金</span>'+(x.extra?'<em>含隐 '+x.extra+'</em>':'')+(x.standard?'<i>常'+x.standard+'</i>':'')
 return btn('goldInfo',label,content,'goldButton')
}
function showTeamGold(){
 const {team,reserve,sum:s}=currentTeamGold()
 const costs={limited:'限定',standard:'常驻',four:'四星',hero:'开拓者',three:'三星',shop:'黑塔商店',exempt:'单独豁免',empty:'未装备',unknown:'未定'}
 const price=(kind,value)=>kind==='unknown'?'待定':(kind==='limited'||kind==='standard'?value+' 金':'0 金')
 const quote=(kind,value)=>'<small class="priceType '+kind+'">'+costs[kind]+' · '+price(kind,value)+'</small>'
 const tally=u=>'<strong class="goldTotal">'+(u.unknown?'≥':'')+u.limited+' 金'+(u.standard?'<small>+'+u.standard+' 常驻</small>':'')+'</strong>'
 const rows=team.map(u=>'<div class="costRow">'+face(u.id)+'<div><b>'+esc(catalog[u.id]?.name||u.id)+' · '+u.rank+'魂</b>'+quote(u.role,u.rank+1)+'</div>'+
   '<div><b>'+(u.lc?esc(cones[u.lc]?.name||u.lc)+' · 叠'+u.s:'无光锥')+'</b>'+quote(u.cone,u.s)+'</div>'+tally(u)+'</div>').join('')
 const pending=reserve.some(r=>r.flag==null)
 const subs=reserve.map(r=>{
   const info=r.flag==null?(dirty?'待重算':'未标记'):r.flag?'本场已触发':'未触发'
   const extra=r.gear?.cone?' · '+esc(cones[r.gear.cone]?.name||r.gear.cone)+' 叠'+esc(r.gear.super)+(r.readsCone?'':'（未加速）'):r.id==='1511'?' · 未装备光锥':''
   return '<div class="costReserve">'+face(r.id)+'<div>'+esc(shortGlobal(r.id))+' · '+esc(catalog[r.id].globalSkill.name)+extra+'</div><em>'+info+'</em><strong>'+(r.flag===true?(r.unknown?'待定':'+'+r.limited+' 金'):r.flag===false?'0 金':'—')+'</strong></div>'
 }).join('')
 const link=(url,text)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+text+' ↗</a>'
 const legend='<details class="costGuide"><summary>计金与隐金规则</summary><ul>'+
   '<li>按首次推出时的类别计价。限定五星本体 1 金，每个星魂加 1 金。赠送、兑换或后来加入自选的原限定不打折，花火也按此计。</li>'+
   '<li>按实际装备的限定五星光锥叠影数计金，谁装备都一样。限定 2 魂带叠 1 限定光锥共 4 金。</li>'+
   '<li>原常驻五星及其光锥也按份数记录，单列为常驻金。开拓者、四星角色、三星和四星光锥、黑塔商店光锥不计。</li>'+
   '<li>场外仓库技实际触发后计本体 1 金，每人最多一次，在队时不重复。只开了开关、全场未触发记 0 金。</li>'+
   '<li>银狼以首次阻止控制为准，遐蝶以月茧阻止退场为准。阿哈以生成阿哈时刻为准，另计实际提高其基础速度的光锥叠影。</li>'+
   '<li>这是社区计法的本站约定，未折算抽数、遗器或奇缘。各赛事对赠送角色及仓库技的规定可能不同。</li></ul></details>'
 const refs='<div class="costRefs">参考 '+link('https://forum.gamer.com.tw/C.php?bsn=72822&amp;snA=12912','社区计金讨论')+link('https://theherta.com/faq','黑塔网 · 仓库技申报')+link('https://www.233leyuan.com/post-detail/2058527411104411648','花火计金实例')+'</div>'
 modal('队伍金数','<section class="costSheet"><header><div><small>限定金 · 含已触发的场外仓库技</small><b>'+(s.unknown||pending?'≥ ':'')+s.limited+' 金</b></div><div class="costSum"><span>角色与星魂<b>'+s.role+'</b></span><span>光锥<b>'+s.cone+'</b></span><span>场外<b>'+(pending&&s.extra===0?'—':s.extra)+'</b></span><span>常驻另计<b>'+s.standard+'</b></span></div></header>'+
   '<div class="costTable">'+rows+'</div>'+
   (subs?'<h4>隐金 · 场外仓库技 <small>已开启 '+reserve.length+' 项</small></h4>'+subs:'')+
   (pending?'<p>'+(dirty?'配置已修改，重新运行后再统计场外触发。':'部分仓库技缺少触发记录，暂不计入。')+'</p>':'')+
   (s.unknown?'<p>有角色或光锥尚未定价，合计只包含已知部分。</p>':'')+
   '<p class="costHint">「含隐」是已算进总数的场外金，蓝色「常」为另计的常驻金。</p>'+legend+refs+'</section>')
}
