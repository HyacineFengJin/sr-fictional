// Each tab has its own silhouette at small sizes, independent of language.
function railHeader(current){
 const glyphs={
   sim:'<path d="m2 2 5 2 11 11-3 3L4 7Zm13 16 3-3 4 4-3 3ZM22 2l-2 5-5 5-3-3 5-5ZM8 13l3 3-7 6-2-2Z"/><path d="m12 20 8-8m-8 0L4 20" fill="none" stroke="currentColor" stroke-width="2"/>',
   warehouse:'<circle cx="12" cy="7.2" r="4.7"/><path d="M3 21q0-8 9-8t9 8Zm-1-8 3-3-1-5C0 6 0 10 2 13Zm20 0-3-3 1-5c4 1 4 5 2 8Z"/>',
   relics:'<path d="M12 1 15 9 23 12 15 15 12 23 9 15 1 12 9 9Z"/><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="9 3.566" transform="rotate(12 12 12)"/>',
   stages:'<path d="M12 1 23 7 12 13 1 7Zm-8 10 8 4.2 8-4.2 3 1.6L12 19 1 12.6Zm0 5 8 5 8-5 3 1.8L12 24 1 17.8Z"/>',
   affinity:'<path d="m9 2 2.5 7.5L19 12l-7.5 2.5L9 22l-2.5-7.5L0 12l6.5-2.5ZM19 0l1.4 4L24 5l-3.6 1.2L19 10l-1.2-3.8L14 5l3.8-1ZM19 15l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z"/>',
   code:'<path d="M7 5 0 12l7 7 1.8-2L4 12l4.8-5ZM17 5l-1.8 2L20 12l-4.8 5 1.8 2 7-7ZM13 2h2.8L11 22H8.2Z"/>'
 }
 const label={sim:'战斗模拟',warehouse:'实例仓库',relics:'遗器工坊',stages:'关卡仓库',affinity:'奇缘试作',code:'角色脚本'}
 const mark=railSignet(36)
 return '<div class="brand">'+mark+'<span>星轨演算</span></div><nav aria-label="星轨演算">'+Object.entries(label).map(([p,name])=>
  '<button type="button" data-do="page:'+p+'" class="nav'+(current===p?' active':'')+'" aria-label="'+name+'" title="'+name+'"'+(current===p?' aria-current="page"':'')+'><i><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">'+glyphs[p]+'</svg></i><span>'+name+'</span></button>').join('')+'</nav>'
}

// A visual index of the available encounters, using the same stage picker and
// draft-discard confirmation as the list. These nodes carry no unlock state.
function journeyAtlas(stage){
 if(stage.mode!=='od'||!odysseyGuides.has(stage.stageId))return ''
 const edition=stage.stageId.split('-')[0]
 const choices=templates.filter(t=>t.mode==='od'&&t.stageId.startsWith(edition+'-'))
 const route=choices.filter(t=>!t.stageId.includes('-f'))
 const trials=choices.filter(t=>t.stageId.includes('-f'))
 if(!route.length||!trials.length)return ''
 const width=Math.max(680,route.length*80+200)
 const height=170
 const marks=route.map((s,i)=>({s,x:56+i*(width-290)/Math.max(route.length-1,1),y:i%2?106:62,label:s.preset.split(' · ')[0].replace(/^旅途\s*/,'')}))
 const end=marks.at(-1)
 const trialMarks=trials.map((s,i)=>({s,x:width-172+((i%3)*55),y:Math.floor(i/3)*90+(i%3===1?47:109),label:['Ⅰ','Ⅱ','Ⅲ'][i]||i+1,trial:true}))
 const bend=width-204
 const node=({s,x,y,label,trial})=>{
   const selected=stage.stageId===s.stageId
   return '<button class="odStop '+(trial?'odEnd':'')+'" data-do="stageRoute:'+esc(s.stageId)+'" title="'+esc(s.preset)+'" aria-label="'+esc(s.preset)+'" aria-pressed="'+selected+'" style="left:'+100*x/width+'%;top:'+100*y/height+'%">'+
     '<i><svg viewBox="0 0 40 40" fill="none" aria-hidden="true">'+(trial?
       '<path d="M20 2 38 36H2Z" stroke="#fff5dd" stroke-width="1.5" fill="#7e1534"/><path d="M8 24l7 1 5-13 5 13 7-1-12 10Z" fill="#ffb096"/><path d="m20 21 2 5-2 3-2-3Z" fill="#b9113c"/>':
       '<path d="M20 1 39 20 20 39 1 20Z" fill="#504699" stroke="#fff" stroke-width="1.6"/><path d="m5 20 15-15 15 15-15 15Z" fill="#9e8dff"/><path d="m7 21 13-10 13 10-8-1-5 8-5-8Z" fill="white"/><path d="m20 15 3 4-3 3-3-3Z" fill="#5d45cc"/>')+'</svg></i><b>'+esc(label)+'</b></button>'
 }
 return '<div class="odMap"><div role="group" aria-label="我见奇旅 · 已收录关卡" class="odAtlas" style="min-width:'+width*.71+'px">'+
  '<svg class="odScene" viewBox="0 0 '+width+' 170" preserveAspectRatio="none" aria-hidden="true">'+
  '<defs><linearGradient id="odDay"><stop stop-color="#bfc0ff"/><stop offset=".28" stop-color="#f6f3f4"/><stop offset=".61" stop-color="#e9e6ff"/><stop offset=".74" stop-color="#ab9ce8"/><stop offset=".75" stop-color="#351739"/><stop offset="1" stop-color="#6c092c"/></linearGradient>'+
  '<radialGradient id="odRed"><stop stop-color="#230c26"/><stop offset=".56" stop-color="#4f0f2d"/><stop offset=".79" stop-color="#a21a36"/><stop offset="1" stop-color="#270e34"/></radialGradient>'+
  '<linearGradient id="odRiver"><stop stop-color="#6757c7"/><stop offset=".7" stop-color="#ac96f5"/><stop offset="1" stop-color="#f5eaff"/></linearGradient></defs>'+
  '<path fill="url(#odDay)" d="M0 0h'+width+'v170H0z"/>'+
  '<g transform="translate(185,97)" fill="none" stroke="#aea1cc" opacity=".5">'+[52,78,85,127,150].map(r=>'<circle r="'+r+'"/>').join('')+
  '<circle r="94" stroke-width="6" stroke-dasharray="2 7"/><path d="M-146 0h296M0-110V80M-85-85 85 85M85-85-85 85" stroke-width="2"/></g>'+
  '<g fill="#9293c6" opacity=".22">'+Array.from({length:7},(_,i)=>'<path transform="translate('+(27+i*56)+' 0)" d="M0 142V0h54v143h-6V49Q48 24 27 14 6 23 6 49v93Z"/>').join('')+'</g>'+
  '<path d="M-8 151Q64 81 131 124T272 121Q355 79 448 103L519 178H0Z" fill="#aeaded" opacity=".55"/>'+
  '<path d="M55 170C129 101 426 156 360 106Q335 88 433 82Q386 87 391 104C397 124 479 134 363 170Z" fill="url(#odRiver)"/>'+
  '<path d="M-9-8Q40 49 134 6Q108 22 90 41Q139 6 242 0H0ZM0 125Q35 168 95 140Q56 167 141 139Q100 165 156 170H0Z" fill="#7b2048"/>'+
  '<path d="M0 33Q66 11 55 43C44 68 25 39 45 42M40 163Q130 180 170 137Q198 106 211 132Q213 142 201 142M279 0Q349 18 366-24" stroke="#a33861" fill="none" stroke-width="4"/>'+
  '<g transform="translate('+(width-112)+',82)"><circle r="124" fill="url(#odRed)"/><circle r="113" stroke="#f99293" opacity=".49" fill="none"/><ellipse rx="156" ry="44" fill="none" stroke="#ef344f" stroke-width="8" transform="rotate(-38)" opacity=".46"/><path d="M-164-84-75-27-99-70-54-95M-116 106-42 64-17 90" fill="#2b216b"/><path d="m-70-37 62 32 80-39-22 39 58 64-100-26-86 49 14-64Z" fill="#bd1d45" opacity=".37"/></g>'+
  '<g fill="#fff2da">'+[[12,83],[139,25],[194,120],[265,49],[346,22],[width-176,41],[width-36,40],[width-120,118],[width-214,141]].map(([x,y])=>'<path transform="translate('+x+' '+y+')" d="M0-8 2-1 8 0 2 1 0 8-2 1-8 0-2-1Z"/>').join('')+'</g>'+
  '<path fill="none" stroke="#201739" stroke-width="2.7" stroke-dasharray="1 5" stroke-linecap="round" d="M'+marks.map(q=>q.x+','+q.y).join(' L')+' L'+bend+',85"/>'+
  '<path stroke="#ffc2ac" stroke-width="1.5" stroke-dasharray="3 3" fill="none" d="'+trialMarks.map(q=>'M'+bend+' 85L'+q.x+' '+q.y).join('')+'"/></svg>'+
  [...marks,...trialMarks].map(node).join('')+'</div></div>'
}

// Horizontal coordinates follow the unfiltered timeline (including steps at
// the same AV). Keep the miniature plot to at most 128 segments.
function railCurve(rows){
 const total=rows.reduce((v,r)=>v+(r.damage||0),0)
 if(!(total>0)||rows.length<2)return ''
 const points=['0,44'],bins=Math.min(rows.length,128)
 let damage=0,index=0
 for(let k=1;k<=bins;k++){
   const stop=Math.round(k*rows.length/bins)
   while(index<stop)damage+=rows[index++].damage||0
   points.push((100*stop/rows.length).toFixed(2)+','+(44-40*damage/total).toFixed(2))
 }
 const line='M'+points.join('L')
 return '<span class="railCurve" title="按行动顺序累加伤害，竖线标出当前步骤" role="img" aria-label="本场累计伤害曲线"><i>'+
  '<svg viewBox="0 0 100 48" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="railFade" x2="0" y2="1"><stop stop-color="#f9da93" stop-opacity=".46"/><stop offset="1" stop-color="#ffdfa1" stop-opacity="0"/></linearGradient></defs>'+
  '<path d="M0 4H100 M0 24H100 M0 44H100" stroke="#d4dcff" stroke-opacity=".35" stroke-dasharray="2 5"/>'+
  '<path d="'+line+'V48H0Z" fill="url(#railFade)"/><path d="'+line+'" stroke="#ffe29b" fill="none" stroke-linejoin="round" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg></i></span>'
}
function railPosition(){
 const curve=document.querySelector('.railCurve')
 if(!curve)return
 curve.style.setProperty('--step',(sel+1)/sim.rows.length*100+'%')
 curve.classList.toggle('noStep',sel<0)
 // Report exact totals even when the chart uses fewer points than the log.
 let amount=0
 for(let i=0;i<=sel;i++)amount+=sim.rows[i].damage||0
 const pct=sim.total>0?amount/sim.total:0
 const summary=sel<0?'本场累计伤害曲线':'截至第 '+(sel+1)+' 步，累计伤害 '+n(amount)+'，占全场 '+n(pct*100,1)+'%'
 curve.title=summary
 curve.setAttribute('aria-label',summary)
 curve.style.setProperty('--height',(7+86*(44-40*pct)/48)+'%')
 curve.classList.toggle('showPoint',sel>=0&&sim.rows.length<=128&&(sel+1)/sim.rows.length<.94)
}

// Logical widths let even ten-digit damage fit narrow screens without
// changing precision. A comma occupies about half a digit in the numeric face.
function railNumber(value){
 const text=n(value)
 const units=text.replaceAll(',','').length*.58+(text.match(/,/g)||[]).length*.29
 return '<span class="railNumber" style="--units:'+Math.max(1,units).toFixed(2)+'">'+text+'</span>'
}
