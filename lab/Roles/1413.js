defineRole({
 id:'1413',name:'长夜月',path:'记忆',element:'冰',rank:0,maxRank:6,kit:kits['1413'],
 traces:{basic:6,skill:10,ultimate:10,talent:10,memoSkill:6,memoTalent:6},
 energy:240,start:120,stats:{hp:7450,atk:1430,def:1150,spd:135,cr:53,cd:161},
 techName:'愿有冷雨落下',
 coverage:'长夜独立行动，默认攻击中间目标，达到阈值后优先自爆。未单独结算忆灵选敌、控制、受击和队友治疗。按每个技能事件结算忆质，终结技的长夜攻击并入本体行动，爆炸时锁定施放前忆质。',
 state:{night:0,dark:0,charge:0,essence:0,veil:0,haste:0},
 setup(b,u){
  const s=u.state
  u.nightClock={gauge:10000,get hp(){return u.hp},get paused(){return !s.night},speed:()=>u.param('talent','04',3)}
  b.addClock(u.nightClock,()=>({unit:u,kind:'忆灵技',label:'追忆，蹁跹，如雨',fn:()=>u.role.act(b,u)}))
  b.enqueue(u,'天赋','今夜与我同行',()=>{
   b.energy(u,70,false,'长夜月 · 开场');u.role.gain(b,u,1)
   if(u.tech){s.veil=2;u.role.gain(b,u,1)}
   u.role.call(b,u)
  },0)
 },
 call(b,u){
  if(u.state.night)return
  u.state.night=b.stat(u).hp*u.param('talent','04',4)
  b.emit('summon',{unit:u})
  u.role.queue(b,u)
 },
 queue(b,u){
  if(u.scheduled||u.acting||!u.state.night)return
  u.scheduled=true
  b.enqueue(u,'忆灵技',u.state.essence>=16?'迷梦，流失，如露':'长夜立即行动',()=>{
   u.scheduled=false
   if(u.state.night)u.role.act(b,u)
  },5)
 },
 gain(b,u,n){
  u.state.essence+=n+(u.rank>=2?2:0)
  if(u.state.essence>=16)u.role.queue(b,u)
 },
 modifiers(b,u,v,p,mark){
  const s=u.state
  if(u.rank>=6)p.pen+=20
    mark?.(u.name+' · 六魂',u)
  if(s.dark)p.vul+=u.param('ultimate','03',3)*100
   mark?.('暗夜',u,s.dark)
  if(u===v){
   p.cr+=35;p.spd+=s.haste*u.white.spd
   if(u.rank>=2)p.cd+=40
   if(s.dark)p.dmg+=100*u.param('ultimate','03',2)
   if(s.night)p.dmg+=100*u.param('memoTalent','m03')
  }
 },
 modifyHit(b,u,c){
  if(c.type!=='直伤'||!(c.tag==='忆灵技'||c.o.memo))return
  if(u.state.veil){
   const count=b.party.filter(v=>v.role.path==='记忆').length
   c.s.cd+=b.stat(u).cd*(u.param('skill','02')+(u.state.years?.12:0))+[0,5,15,50,65][Math.min(4,count)]
  }
  if(u.rank>=1)c.o.mult=(c.o.mult??1)*[1,1.5,1.3,1.25,1.2][Math.min(4,b.targets().length)]
  if(u.rank>=4)c.o.breakPower=(c.o.breakPower||0)*(u===c.u?1.5:1.25)
 },
 on(b,u,event,x){
  const s=u.state
  if(x.unit===u){
   if(event==='turnStart'&&!x.extra){
    if(s.veil)s.veil--
    if(!s.charge)s.dark=0
    s.haste=0
   }
   if(['hurt','hpLoss','memoLoss'].includes(event)&&x.loss>0){
    b.buff(u,'今夜与我同行',2,{cd:100*u.param('talent','04',1)})
    u.role.gain(b,u,u.param('talent','04'))
   }
   if(event==='moveStart'||event==='ultimate'){
    b.drain(u,u.hp*.05,u)
    b.buff(u,'岁夜',2,{cd:15})
    b.energy(u,5);u.role.gain(b,u,1)
    if(s.years&&(event==='ultimate'||x.move.kind==='战技'))u.role.gain(b,u,1)
   }
  }
  if(event==='memoAction'||(event==='attackStart'&&x.tag==='忆灵技')){
   b.energy(u,5);u.role.gain(b,u,1)
  }
 },
 act(b,u){
  const s=u.state,n=s.essence,boom=n>=16,p=i=>u.param('memoSkill',boom?'m07':'m01',i)
  u.acting=true;u.nightClock.gauge=10000
  const loss=Math.max(0,Math.min(s.night-1,s.night*.05))
  s.night-=loss;b.emit('memoLoss',{unit:u,loss})
  b.buff(u,'岁夜',2,{cd:15})
  const base=b.stat(u).hp*u.param('talent','04',4),t=b.main()
  b.strike(u,'忆灵技',()=>{
   if(boom){
    for(const e of b.targets())b.deal(u,e,n*p(e===t?0:1),{base,label:'迷梦，流失，如露',dmg:s.years?18:0,breakPower:20})
   }else b.deal(u,t,p(0)+Math.floor(n/p(2))*p(1),{base,label:'追忆，蹁跹，如雨',breakPower:10})
  })
  if(boom){
   s.essence=0
   const left=s.night;s.night=0
   b.emit('memoLoss',{unit:u,loss:left})
   b.emit('dismiss',{unit:u})
   s.haste=.1+.01*Math.min(40,n)
   if(s.charge)s.charge--
   if(u.rank>=6)u.role.gain(b,u,Math.floor(n*.3))
   b.sp(1);b.energy(u,10)
  }else{u.role.gain(b,u,p(3));b.energy(u,20)}
  u.acting=false
  if(s.essence>=16)u.role.queue(b,u)
 },
 basic:{kind:'普攻',name:'从此岁月朦胧',run(b,u){
  b.strike(u,'普攻',()=>b.deal(u,b.main(),u.param('basic','01'),{base:b.stat(u).hp,label:'从此岁月朦胧',breakPower:10}))
  b.sp(1);b.energy(u,20)
 }},
 skill:{kind:'战技',name:'白昼悄然离去',run(b,u){
  b.pay(u)
  const s=u.state,p=i=>u.param('skill','02',i)
  b.drain(u,u.hp*p(5),u)
  if(!s.night)u.role.call(b,u)
  else{
   const max=b.stat(u).hp*u.param('talent','04',4)
   s.night=Math.min(max,s.night+max*p(3))
   b.emit('memoHeal',{unit:u,raw:max*p(3)})
  }
  s.veil=p(1);u.role.gain(b,u,p(2)+(s.dark?p(4):0));b.energy(u,30)
 }},
 ultimate:{name:'晚安，全世界无眠',run(b,u){
  u.role.call(b,u)
  b.strike(u,'终结技',()=>{for(const e of b.targets())b.deal(u,e,u.param('ultimate','03'),{
   base:b.stat(u).hp*u.param('talent','04',4),memo:true,label:'晚安，全世界无眠',breakPower:20})})
  u.state.dark=1;u.state.charge=u.param('ultimate','03',1)+(u.rank>=2?2:0)
  b.energy(u,5)
 }}
})
