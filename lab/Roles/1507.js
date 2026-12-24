{
const ult=(u,i)=>u.param('ultimate','03',i)
function mark(b,u,e){
 if(e?.hp>0&&b.foes.includes(e))b.buff(e,'煞火缠身',ult(u,7),{defDown:100*ult(u,6),vul:100*ult(u,3)},u)
}
function closeField(b,u){
 u.state.field=0
 u.countdown.paused=true
 u.energy=Math.max(120,u.energy)
 b.note('无量忿怒解除')
}
function charge(b,u,n=1){
 const s=u.state,cap=u.rank>=2?7:u.param('talent','04')
 s.charge=s.pending?s.charge+n:Math.min(cap,s.charge+n)
 if(s.charge<cap||u.hp<=1||s.pending)return
 s.pending=true
 b.enqueue(u,'追加攻击','因果尽偿',()=>{
   s.pending=false
   if(!s.field||u.hp<=1)return
   s.charge-=cap
   b.energy(u,u.param('talent','04',1))
   skill(b,u,true)
   if(u.rank>=1)b.advance(u.countdown,-15)
 })
}
function hit(b,u,e,n,label,breakPower){
 if(e)b.deal(u,e,n,{base:b.stat(u).hp,label,breakPower})
}
function skill(b,u,extra=false){
 b.drain(u,b.stat(u).hp*u.param('skill','02',3),u)
 b.strike(u,extra?'追加攻击':'战技',()=>{
   for(const e of b.targets())hit(b,u,e,u.param('skill','02'),'刃下，归葬',10)
   for(let i=0;i<u.param('skill','02',1)&&b.targets().length;i++)
     hit(b,u,b.pick(b.targets(),'刃下，归葬 · 弹射'),u.param('skill','02',2),'刃下，归葬 · 弹射',5)
 },{skill:true})
 if(!extra)b.energy(u,30)
}
defineRole({
 id:'1507',name:'千冶•刃',path:'虚无',element:'火',kit:kits['1507'],traces:{basic:6,skill:10,ultimate:10,talent:10},rank:0,maxRank:6,
 techName:'十方无赦',energy:160,energyCap:240,ultCost:()=>160,
 stats:{hp:6872,atk:1478,def:1048,spd:135,cr:69.2,cd:142.6,dmg:22.4,err:119.4,be:11.7},
 coverage:'自动满能开大，结界内优先战技。额外战技仅按天赋回能，弹射均匀独立抽取。六魂按行动回合计次，未模拟满能净化。秘技按进战削韧处理。',
 state:{field:0,charge:0},fields:{field:['无量忿怒',1],charge:['因果尽偿',9]},
 setup(b,u){
   u.countdown={name:'无量忿怒',uid:u.uid+'timer',hp:1,speed:ult(u,4),gauge:10000,paused:true,buffs:[]}
   b.addClock(u.countdown,()=>({unit:u.countdown,kind:'倒计时',label:'无量忿怒解除',fn:()=>closeField(b,u)}))
 },
 onDefeat(b,u){u.countdown.paused=true;if(u.rank>=2)b.world.ultFollow=false},
 on(b,u,event,x){
   const s=u.state
   if(event==='boot'){
     u.energy=Math.max(120,u.energy)
     if(u.rank>=2)b.world.ultFollow=true
     if(u.tech)b.enqueue(u,'秘技','十方无赦',()=>{
       b.buff(u,'十方无赦',2)
       for(const e of b.targets()){
         b.buff(e,'嘲讽',1,{taunt:u.uid},u)
         b.deal(u,e,0,{label:'十方无赦',crit:false,breakPower:20})
       }
     },0)
   }
   if(event==='beforeHurt'&&x.unit===u){
     if(u.buffs.some(f=>f.name==='十方无赦'))x.amount*=.1
     if(s.field)x.amount*=.5
   }
   if(!s.field)return
   if(event==='attackEnd'&&x.enemies.size){
     for(const e of x.enemies)mark(b,u,e)
     charge(b,u)
   }
   if(x.unit!==u)return
   if(event==='lethal'){
     x.prevent=true;x.restore=b.stat(u).hp*ult(u,5);x.source=u
     closeField(b,u)
   }
   if(event==='hurt'){mark(b,u,x.from);charge(b,u)}
   if(event==='healed')charge(b,u,0)
   if(u.rank>=6&&(event==='hurt'||event==='hpLoss')&&x.loss>0&&s.last!==b.turnIndex){
     s.last=b.turnIndex;charge(b,u)
   }
 },
 modifiers(b,u,v,p){
   if(!u.state.field)return
   p.dmg+=50+(u.rank>=4?50:0)
   if(u.rank>=1)p.pen+=20
   if(v===u){
     p.cr+=100*ult(u,1);p.cd+=100*ult(u,2)
     p.aggro+=1000;p.incomingHeal=(p.incomingHeal||0)+50
     if(!b.party.some(a=>a!==u&&a.role.path==='虚无'))p.dmg+=75
   }
 },
 modifyHit(b,u,c){
   if(u.rank>=2&&b.isFollow(c.tag))c.s.dmg+=75
   if(u.state.field&&c.tag==='终结技'&&b.party.some(a=>a!==u&&a.role.path==='虚无'))c.s.dmg+=75
 },
 basic:{name:'残锋，掠尽',kind:'普攻',run(b,u){
   const e=b.main(),enh=u.state.field
   b.strike(u,'普攻',()=>hit(b,u,e,u.param('basic',enh?'08':'01'),enh?'淬锋，断魄':'残锋，掠尽',10))
   if(e.hp>0)b.buff(e,'嘲讽',1,{taunt:u.uid},u)
   b.energy(u,20);b.sp(1)
 }},
 skill:{name:'刃下，归葬',kind:'战技',ready:(b,u)=>u.state.field&&u.hp>1,run(b,u){skill(b,u)}},
 ultimate:{name:'骸骨当炉，血肉即薪',run(b,u){
   if(u.state.field){
     b.action.label='千冶铸一，万劫烬灭'
     b.strike(u,'终结技',()=>{
       for(const e of b.targets())hit(b,u,e,u.param('ultimate','14')*(u.rank>=6?1.5:1),b.action.label,20)
     })
   }else{
     for(const e of b.targets())mark(b,u,e)
     b.drain(u,b.stat(u).hp*ult(u,0),u)
     u.state.field=1
     Object.assign(u.countdown,{paused:false,gauge:10000})
   }
   b.energy(u,5)
 }}
})
}
