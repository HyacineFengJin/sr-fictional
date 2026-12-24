{
function pearlHeal(b,u,n,flat){
 const p=b.stat(u),x=(p.def*n+flat)*(1+p.healing/100)
 const team=b.living(),low=[...team].sort((a,c)=>a.hp/a.base.hp-c.hp/c.base.hp)[0]
 for(const v of [...team,low])b.heal(v,x,u)
}
function extraBasic(b,u){
 const v=b.living().find(a=>a.uid===u.state.model),elated=v?.role.path==='欢愉'
 b.strike(u,'强化普攻',()=>{
   for(const t of b.targets())b.deal(u,t,u.param('basic','08'),{label:'防御力直伤',base:b.stat(u).def,breakPower:30})
   if(u.rank>=6&&v)for(const t of b.targets())elHit(b,u,t,2.4,'真珠六魂',{source:v})
   if(elated){
     if(u.state.good)for(const t of b.targets())elHit(b,u,t,u.param('basic','08',4),'真珠自身')
     for(const t of b.targets())elHit(b,u,t,u.param('ultimate','03',1),'深度学习',{source:v})
   }
 })
 pearlHeal(b,u,u.param('basic','08',1),u.param('basic','08',3))
 u.state.learn--;b.energy(u,30);b.sp(1)
}
defineRole({
 techName:'凝润珠光，复刻真迹',kit:kits['1503'],maxRank:6,traces:maxTraces,
 id:'1503',name:'真珠',path:'欢愉',element:'冰',rank:0,order:104,energy:180,start:90,
 stats:{hp:kits['1503'].white[0],atk:kits['1503'].white[1],def:kits['1503'].white[2],spd:kits['1503'].white[3]},
 coverage:'深度学习借用底本属性，附伤与其他同帧攻击的先后待实测。',
 fields:{learn:['深度学习',3]},state:{learn:0},
 bank(b,u,n){
   const s=u.state;s.barrier=Math.min(b.world.asc?15000:10000,s.barrier+n*200);s.good=Math.floor(s.barrier/200)
 },
 setup(b,u){
   const s=u.state,v=b.first(u);s.barrier=Math.min(50,s.good)*200;s.good=s.barrier/200;s.took=0
   if(u.rank>=1)s.rescues=2
   if(v&&(u.tech||s.learn)){
     s.model=v.uid;s.refund=true
     if(u.tech){s.learn=2;charge(b,u,20)}
   }
 },
 modifiers(b,u,v,p){
   if(u.rank>=1)p.el+=[0,0,10,20,60][memberCount(b)]
   if(u.rank>=6&&u.state.learn)p.pen+=20
   if(u.rank>=2)p.amplify+=15
   if(u.state.good)p.effectRes=(p.effectRes||0)+50
   if(v!==u)return
   p.el+=(u.gear.pairs?0:10)+(p.def>=2400?32+3*Math.min(36,Math.floor((p.def-2400)/100)):0)
   p.healing+=(u.gear.pairs?0:34.56)+.2*p.el
 },
 on(b,u,event,x){
   const s=u.state
   if(event==='turnStart'&&!x.extra){
     if(x.unit===u)s.took=0
     if(s.took<50){charge(b,u,5);s.took+=5}
   }
   if(event==='lethal'&&s.rescues>0&&!x.prevent){
     x.prevent=true;x.restore=x.unit.base.hp*.5;x.source=u;s.rescues--;b.note('真珠一魂 · 免于退场，剩余 '+s.rescues+' 次')
   }
   if(event==='beforeHurt'){
     if(x.unit.hp<=x.unit.base.hp*.5)x.amount*=1-u.param('talent','04',3)
     const spent=Math.min(s.barrier,.6*x.amount)
     x.amount-=spent;s.barrier-=spent;s.good=Math.floor(s.barrier/200)
   }
   if(event==='ultimate'&&x.unit.uid===s.model&&s.refund&&x.unit.role.path==='欢愉'){
     b.energy(u,90,true,'艺术壁垒');s.refund=false
   }
   if(event==='attackEnd'&&x.unit.state.nextBonus&&x.enemies.size){
     const v=x.unit,n=v.state.nextBonus;v.state.nextBonus=0
     for(const t of x.enemies)elHit(b,v,t,n,'真珠附伤')
   }
   if(event==='turnStart'&&x.cause==='真珠终结技'&&s.pending===x.unit.uid){
     const v=x.unit;s.pending=null;s.expiring=v.uid
     const k=u.rank>=2?2:1
     v.state.good+=30*k;b.emit('charged',{unit:v,amount:30*k})
     b.joy(60*k);b.note('额外回合 · 临时获得 '+30*k+' 好活和 '+60*k+' 笑点')
   }
   if(event==='turnEnd'&&x.extra&&s.expiring===x.unit.uid){
     const v=x.unit,k=u.rank>=2?2:1,keep=b.world.asc?(b.world.ascTier===2?.2:.1):0;s.expiring=null
     v.state.good=Math.max(0,v.state.good-30*k*(1-keep));b.world.joy=Math.max(0,b.world.joy-60*k*(1-keep))
     if(keep)v.goodParts.push({n:30*k*keep,left:2})
     b.note('收回临时资源'+(keep?' · 升格保留 '+keep*100+'%':''))
   }
 },
 basic:{name:'行笔，临摹断水',kind:'普攻',run(b,u){
   b.strike(u,'普攻',()=>b.deal(u,b.main(),u.param('basic','01'),{base:b.stat(u).def,label:'临摹断水',breakPower:10}))
   b.energy(u,20);b.sp(1)
 }},
 enhanced:{name:'行笔，幻造星月',kind:'强化普攻',ready:(b,u)=>u.state.learn>0,run:extraBasic},
 skill:{name:'补缀生命的柔光',kind:'战技',run(b,u){b.pay(u);charge(b,u,15);pearlHeal(b,u,u.param('skill','02',1),u.param('skill','02',2));b.energy(u,30)}},
 ultimate:{allies:true,name:'鉴映灵魂的底色',ready:(b,u)=>u.energy>=180&&b.first(u),run(b,u){
   const v=b.first(u),s=u.state,n=memberCount(b)
   charge(b,u,20);s.model=v.uid;s.learn=3;s.refund=true
   b.emit('targetAlly',{unit:u,target:v,kind:'终结技'})
   const amount=n>=3?30:n===2?15:10
   b.advance(v,amount)
   if(u.rank>=2)for(const ally of b.living())if(ally!==u&&ally!==v&&ally.role.path==='欢愉')b.advance(ally,amount)
   if(n>=4){s.pending=v.uid;b.extraTurn(v,'真珠终结技')}
   b.energy(u,5)
 }},
 show:{allies:true,name:'渲染理性，解构欢愉',run(b,u){

   for(const v of b.living())v.state.nextBonus=u.param('show','20',memberCount(b)-1)*(u.rank>=4?2:1)
   b.note('全队下次攻击附带对应属性欢愉伤害');b.energy(u,5)
 }}
})
}
