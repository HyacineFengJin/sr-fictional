defineRole({
 id:'1409',name:'风堇',path:'记忆',element:'风',rank:0,maxRank:6,kit:kits['1409'],
 traces:{basic:6,skill:10,ultimate:10,talent:10,memoSkill:6,memoTalent:6},
 energy:140,start:70,stats:{hp:5430,atk:1500,def:1190,spd:203,cr:5,cd:96,healing:34.56,err:119.4},
 techName:'天气正好，万物可爱！',
 coverage:'小伊卡随风堇行动，伤害归入风堇。累计治疗含溢出，同次行动掉血合并触发一次回复。小伊卡单独记录生命与自耗，不参与敌方选敌、群攻和队友技能。未模拟驱散与敌方控制。雨过天晴按保留生命比例估算。',
 state:{sun:0,ika:0,heals:0,stacks:0,stackTurns:0,firstSummon:true},
 setup(b,u){
  u.injured=new Set()
  if(u.tech)b.enqueue(u,'秘技',u.role.techName,()=>{
   for(const v of b.living()){
    const hp=b.stat(v).hp
    b.buff(v,'天气正好',2,{hp:v.white.hp*.2},u).info='生命上限提高基础生命的 20%，当前生命按原比例调整。'
    v.hp*=b.stat(v).hp/hp
    u.role.restore(b,u,v,.3,600)
   }
  },0)
 },
 modifiers(b,u,v,p,mark){
  if(u.state.sun>0)p.hp+=v.white.hp*(u.param('ultimate','03',2)+(u.rank>=1?.5:0))+u.param('ultimate','03',3)
  mark?.('雨过天晴',u,u.state.sun)
  if(u.rank>=6&&u.state.ika>0)p.pen+=20
  mark?.('风堇 · 六魂',u)
  if(v!==u)return
  p.cr+=100;p.effectRes+=50
  if(p.spd>200){
   const n=Math.min(200,Math.floor(p.spd-200))
   p.hp+=.2*u.white.hp
   p.healing+=n
   if(u.rank>=4)p.cd+=2*n
  }
 },
 weather(b,u,n){
  const old=b.living().map(v=>[v,v.hp/b.stat(v).hp])
  const before=b.stat(u).hp
  u.state.sun=n
  u.state.ika*=b.stat(u).hp/before
  for(const [v,r] of old)v.hp=Math.min(1,r)*b.stat(v).hp
 },
 restore(b,u,v,k,flat){
  const p=b.stat(u),s=u.state,max=p.hp*u.param('talent','04')
  const low=v?v.hp<=b.stat(v).hp/2:s.ika<=max/2
  const x=(p.hp*k+flat)*(1+p.healing/100+(low?.25:0))
  if(v)b.heal(v,x,u)
  else{
   s.ika=Math.min(max,s.ika+x)
   s.heals+=x*(s.sky?1.72:1);b.emit("memoHeal",{unit:u,raw:x})
   b.note('小伊卡 · 治疗量 '+Math.round(x))
  }
  if(s.ika>0){
   s.stacks=Math.min(s.stacks+1,u.param('talent','04',4))
   s.stackTurns=u.param('talent','04',3)
  }
 },
 cast(b,u,ult){
  const s=u.state,p=i=>ult?u.param('ultimate','03',i):u.param('skill','02',i)
  if(!s.ika){
   s.ika=b.stat(u).hp*u.param('talent','04')
   b.emit('summon',{unit:u})
   b.energy(u,s.firstSummon?45:15)
   s.firstSummon=false
  }
  for(const v of b.living())u.role.restore(b,u,v,p(0),p(1))
  u.role.restore(b,u,null,p(ult?5:2),p(ult?6:3))
  if(ult)u.role.weather(b,u,p(4))
  if(s.sky)s.sky--
  b.energy(u,ult?5:30)
 },
 on(b,u,event,x){
  const s=u.state,v=x.unit
  if(event==='healed'&&x.from===u)s.heals+=(x.raw??x.amount)*(s.sky?1.72:1)
  if(event==='turnStart'&&v===u&&!x.extra&&s.sun)u.role.weather(b,u,s.sun-1)
  if(event==='attackEnd'&&s.sun&&u.rank>=1&&b.party.includes(v)){
   if(v===u&&x.tag==='忆灵技')u.role.restore(b,u,null,.08,0)
   else if(v.hp>0)u.role.restore(b,u,v,.08,0)
  }
  if((event==='hpLoss'||event==='hurt')&&x.loss>0&&v.hp>0&&b.party.includes(v)){
   if(u.rank>=2)b.buff(v,'请来我的庭院坐坐',2,{spd:v.white.spd*.3},u).info='风堇二魂 · 损失生命后，速度提高基础速度的 30%。'
   if(!s.ika)return
   const queued=u.injured.size
   u.injured.add(v)
   if(queued)return
   b.enqueue(u,'忆灵天赋','牵起晴空的手',()=>{
    const targets=[...u.injured].filter(t=>t.hp>0)
    u.injured.clear()
    if(!targets.length||!s.ika)return
    const p=i=>u.param('memoTalent','m03',i)
    const loss=Math.min(s.ika,b.stat(u).hp*u.param('talent','04')*p(0))
    s.ika-=loss;b.emit('memoLoss',{unit:u,loss})
    for(const t of targets)u.role.restore(b,u,t,p(1),p(2))
    if(s.sun){
     for(const t of b.living())u.role.restore(b,u,t,p(3),p(4))
     if(s.ika)u.role.restore(b,u,null,p(3),p(4))
    }
    if(!s.ika){
     s.stacks=s.stackTurns=0
     b.emit('dismiss',{unit:u})
     b.advance(u,30)
    }
   },2)
  }
  if((event==='moveEnd'||event==='ultimateEnd')&&v===u&&s.sun&&s.ika){
   b.enqueue(u,'忆灵技','乌云乌云快走开！',()=>{
    if(!s.ika)return
    b.strike(u,'忆灵技',()=>{
     const base=s.heals*u.param('memoSkill','m01'),dmg=s.stacks*u.param('talent','04',2)*100
     b.note('累计治疗量 '+Math.round(s.heals)+' · 增伤 '+s.stacks+' 层')
     s.heals*=1-(u.rank>=6?.12:u.param('memoSkill','m01',1))
     for(const e of b.targets())b.deal(u,e,1,{base,dmg,label:'乌云乌云快走开！',breakPower:10})
    })
    if(s.stackTurns&&!--s.stackTurns)s.stacks=0
    b.energy(u,5)
   },4)
  }
 },
 basic:{kind:'普攻',name:'当微风轻吻云沫',run(b,u){
  b.strike(u,'普攻',()=>b.deal(u,b.main(),u.param('basic','01'),{base:b.stat(u).hp,label:'当微风轻吻云沫',breakPower:10}))
  b.sp(1);b.energy(u,20)
 }},
 skill:{kind:'战技',name:'爱在虹光洒落时',run(b,u){b.pay(u);u.role.cast(b,u,false)}},
 ultimate:{name:'飞入晨昏的我们',run(b,u){u.role.cast(b,u,true)}}
})
