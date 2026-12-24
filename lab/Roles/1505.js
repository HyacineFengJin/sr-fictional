function ascension(b,index){return kits['1505'].params['29'][(b.world.ascTier||1)-1][index]}
function fox(b,u){
 b.enqueue(u,'追加攻击','狐狸老师',()=>{
  b.strike(u,'追加攻击',()=>{
   for(const e of b.targets()){
    b.buff(e,'狐狸老师',3,{vul:12},u)
    b.deal(u,e,u.param('talent','04'),{label:'狐狸老师',breakPower:10})
    if(u.state.good)elHit(b,u,e,u.param('talent','04',1),'狐狸老师')
   }
  })
  b.energy(u,10,false,'狐狸老师')
  if(u.rank>=1)b.enqueue(u,'欢愉技','故乡，为祈福起舞',()=>{
   const n=b.world.show??b.world.joy
   b.emit('showStart',{unit:u,n})
   u.role.show.run(b,u,n)
  })
 })
}
defineRole({
 id:'1505',name:'绯英',path:'欢愉',element:'物理',rank:0,maxRank:6,order:146,energy:480,start:240,
 kit:kits['1505'],traces:maxTraces,techName:'落英•散者皆忆',
 stats:{hp:3200,atk:3000,def:1000,spd:134,cr:60,cd:160,err:119.4},
 coverage:'好活同步计入能量恢复效率，能量同步按实际入账，不重复转换。升格绝活计数、队友特殊好活延期和一魂额外欢愉技笑点为近似。',
 state:{foxEnergy:0,casts:0,collab:0},
 energyCap:(b,u)=>u.maxEnergy+(b.world.asc?ascension(b,2):0),
 ultCost:(b,u)=>u.maxEnergy,
 setup(b,u){
  if(u.tech)b.enqueue(u,'秘技','落英•散者皆忆',()=>{
   for(const e of b.targets())b.deal(u,e,1,{label:'落英•散者皆忆',breakPower:20})
   charge(b,u,20)
  })
 },
 modifiers(b,u,v,p){
  if(u!==v)return
  p.cr+=30
  if(u.rank>=1)p.pen+=20
  if(u.rank>=2)p.cd+=36
  if(u.rank>=4)p.ignore+=15
  if(b.world.asc)p.ignore+=100*ascension(b,1)
  if(u.rank>=6)p.amplify+=15+2*Math.min(10,Math.floor(u.state.good/100))
 },
 share(b,u,v,p){if(v===u)p.el+=p.cd*u.param('talent','04',4)},
 on(b,u,event,x){
  const s=u.state,v=x.unit
  if(event==='charged'){
   if(v!==u){
    if(v.role.order<146)charge(b,u,x.amount*(u.rank>=2?.75:.5))
    return
   }
   if(u.rank>=6&&u.goodParts.at(-1)?.n===x.amount)u.goodParts.at(-1).left++
   if(b.world.asc)s.collab+=x.amount
   if(!s.fromEnergy){
    s.fromGood=true
    try{b.energy(u,Math.min(100,x.amount),false,'好活当赏')}finally{s.fromGood=false}
   }
  }
  if(event==='energized'&&v===u&&x.actual>0){
   if(!s.fromGood){
    s.fromEnergy=true
    try{charge(b,u,x.actual)}finally{s.fromEnergy=false}
   }
   s.foxEnergy+=Math.min(240,x.actual)
   if(s.foxEnergy>=240){s.foxEnergy-=240;fox(b,u)}
  }
  if(event==='turnStart'&&!x.extra&&v!==u)
   s.expiring=v.goodParts.filter(t=>t.left===1)
  if(event==='turnEnd'&&!x.extra&&v!==u){
   for(const t of s.expiring||[])if(t.left===0)charge(b,u,t.n*(u.rank>=2?1:.5))
   s.expiring=null
  }
 },
 basic:basicAttack('课业•突击检查'),
 skill:{name:'风纪•尺出缭判',kind:'战技',run(b,u){
  b.pay(u)
  const main=b.main()
  b.strike(u,'战技',()=>{
   for(const e of b.targets())if(Math.abs(e.slot-main.slot)<=1){
    b.deal(u,e,u.param('skill','02',e===main?1:2),{label:'尺出缭判',breakPower:e===main?20:10})
    if(u.state.good)elHit(b,u,e,u.param('talent','04',6),'尺出缭判')
   }
  })
  b.joy(10);b.energy(u,30)
 }},
 ultimate:{name:'剑歌•神鬼无赦',run(b,u){
  const s=u.state,n=b.targets().length,count=5+(n>=3?1:n===2?2:4),mult=b.world.asc&&s.collab>=480?1+ascension(b,0):1
  if(mult>1)s.collab%=480
  function hit(e,bounce){
   b.deal(u,e,u.param('ultimate','03',bounce?2:0)*mult,{label:'神鬼无赦',breakPower:bounce?5:20})
   if(s.good)elHit(b,u,e,u.param('talent','04',bounce?7:5)*mult,'神鬼无赦',{points:Math.max(480,s.good)})
  }
  b.strike(u,'终结技',()=>{
   for(const e of b.targets())hit(e,false)
   for(let i=0;i<count&&b.targets().length;i++)hit(b.pick(b.targets()),true)
  })
  b.energy(u,5)
  if(u.rank>=6&&s.casts++%4===0)b.energy(u,120,true,'少女，见浮生入梦')
 }},
 show:{name:'绯色•不乐即斩',run(b,u,n){
  b.strike(u,'欢愉技',()=>{
   for(const e of b.targets())elHit(b,u,e,u.param('show','20',1),'不乐即斩',{points:n,breakPower:20})
  })
  charge(b,u,5+(u.rank>=1?10:0));b.energy(u,5)
 }}
})
defineSystem({
 stats(b,v,p){
  if(v.gear.cone==='23058')p.err+=100*v.lc[5]*Math.floor(cap(v.maxEnergy-v.lc[4],0,v.lc[6])/10)
 },
 on(b,event,{unit:v}){
  if(event==='showStart'&&v.gear.cone==='23058')for(const e of b.targets()){
   const name=cones['23058'].name
   e.buffs=e.buffs.filter(z=>z.name!==name)
   b.buff(e,name,v.lc[2],{vul:100*v.lc[1]},v)
  }
 }
})
