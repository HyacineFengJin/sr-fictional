// 每组表示一次自然回合及 OneMorePerTurn。技能表为名称、倍率、SPHitBase、范围（数字为相邻倍率）。
;(()=>{
 function knight(id,name,skills,rotations,loop=0){
  function reset(e){Object.assign(e.state,{step:0,heat:0,coil:0,ate:0,blast:null})}
  function cast(b,e,key){
   const s=e.state
   if(id==='5023020'&&key===2&&s.ate)key=4
   const [label,mult,energy,area]=skills[key]
   b.action.label=label
   if(!mult){
    if(id==='4063010')s.coil=5
    if(id==='5023020')s.ate=6
    b.note(label+' · '+(key===5?'召唤流程简化':'准备'))
    return
   }
   if(area==='bounce'){
    for(let i=0;i<4&&b.living().length;i++)
     b.enemyAttack(e,{label,mult,energy,targets:[b.pick(b.living(),label)]})
    return
   }
   if(typeof area==='number'){
    const main=b.enemyTarget(e),team=b.living(),pos=team.indexOf(main)
    s.blast={main,scale:area/mult}
    try{b.enemyAttack(e,{label,mult,energy,targets:team.filter((_,i)=>Math.abs(pos-i)<=1)})}
    finally{s.blast=null}
    return
   }
   b.enemyAttack(e,{label,mult,energy,aoe:area==='all'})
  }
  function pending(b,e,phase){return e.phase===phase&&e.hp>0&&!e.frozen&&(!e.maxTough||e.tough>0)&&b.living().length}
  defineEnemy({id,name,setup(b,e){reset(e)},
   on(b,e,event,x){
    const s=e.state
    if(event==='phaseStart'&&x.enemies.includes(e))reset(e)
    if(event==='beforeHurt'&&x.from===e&&s.blast&&x.unit!==s.blast.main)x.amount*=s.blast.scale
    if(event==='break'&&x.enemy===e)reset(e)
    if(event!=='attackEnd'||!x.enemies.has(e)||!pending(b,e,e.phase))return
    if(s.ate)s.ate--
    if(id==='3003010'&&s.step!==2&&++s.heat>=6){
     s.heat=0
     if(s.step===3){s.step=0;b.note('厨房事故 · 取消烈焰爆炒')}
     else{s.step=2;b.advance(e,100,e)}
    }
    if(s.coil){
     if(s.counterTurn!==b.turnIndex){s.counterTurn=b.turnIndex;s.countered=new Set()}
     if(s.countered.has(x.unit.uid))return
     s.countered.add(x.unit.uid)
     if(!--s.coil)s.step=s.step===1?2:0
     b.enqueue(e,'敌方追加行动','扭矩反打',()=>{if(pending(b,e,1))cast(b,e,5)})
    }
   },
   act(b,e){
    const phase=e.phase,s=e.state,seq=rotations[phase-1]
    const [first,second]=seq[s.step]
    if(id==='3003010'&&first===4)s.heat=0
    s.step=id==='3003010'&&s.step===1?0:s.step+1<seq.length?s.step+1:loop
    if(id==='4063010'&&first===4)s.coil=0
    cast(b,e,first)
    if(second)b.enqueue(e,'敌方追加行动',name,()=>{if(pending(b,e,phase))cast(b,e,second)})
   }
  })
 }
 knight('5023010','乐变化天人',{
  1:['狂喜吐息',3.5,10],2:['欢乐笑语',3,5,'bounce'],3:['笑蕾'],4:['极乐螺旋',5,10,'all']
 },[[[1,2],[2,3],[4,1],[2,3]]],2)
 knight('5033010','渊兽原体',{
  1:['截击捕食行为',2.4,5,'all'],2:['饥饿的吐息',3.5,10,2],3:['拟态发光诱饵'],4:['原初的圣餐',1,10,'all']
 },[[[2,3],[4,1]]])
 knight('5023020','吞神子嗣',{
  1:['暴食祭',2,10],2:['生贽的饱食'],4:['群兽的飨宴',2.4,5,'all']
 },[[[1,2]]])
 knight('3003010','惊梦剧团的十七分熟',{
  1:['大力颠勺',3.2,10],2:['旋风翻锅',2.8,10,2.2],6:['点燃炉灶'],4:['烈焰爆炒',6.2,20,'all']
 },[[[1,2],[2,1],[2,6],[4]]])
 knight('5014030','始作画者，无量塔绘世',{
  1:['余烬赤绘',3,10],2:['炼狱无惨绘',4,15],5:['空想异魔画'],6:['绝景•吞天无量塔',4,15,'all']
 },[[[1,2],[5,1]],[[5,1],[1,2],[5,1],[6]]])
 knight('4053020','飓风大母',{
  1:['唾弃深渊的黑',3.5,10],2:['啼哭落在岸上',3,10,3],3:['风雨雷的妊娠'],4:['雨自初生便落坠',4.2,10,'all']
 },[[[1,2],[1,3],[4,4]]],2)
 knight('4063010','金血忆灵•翼蛇形',{
  1:['罪血鞭笞',3.5,10],2:['罪血呛吐',3,10,2.5],3:['威慑警戒'],4:['罪血涡旋',3.5,10,'all'],5:['扭矩反打',1.5,5,'all']
 },[[[2,3],[4],[1,3],[4]]])
})()
