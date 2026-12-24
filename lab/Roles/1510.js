{
const capacity=u=>u.rank>=2?2:1
const protocol=v=>/^80\d\d$/.test(v.id)||['1002','1213','1414','1313'].includes(v.id)?25:['1001','1003','1004','1224','1415'].includes(v.id)?26:0
const team=(u,i)=>u.param('talent','22',i)
function flag(b,u){
 u.state.flag=u.param('skill','02',1)
 u.state.uses=capacity(u)
 b.energy(u,30)
}
function fire(b,u,n,label,power,count=0,assist=false){
 const o={label,breakPower:power,assist,ignoreWeakness:true,mult:u.rank>=2?1.3:1}
 if(!count)for(const e of b.targets())b.deal(u,e,n,o)
 else for(let i=0;i<count&&b.targets().length;i++)b.deal(u,b.pick(b.targets(),label+' · 弹射'),n,{...o})
}
function assist(b,u,v,free=false){
 const s=u.state,self=v===u,code=protocol(v)
 if(!self){
   s.uses--
   if(code)s.protocol=code
   b.energy(v,u.param('talent','04',2))
 }
 s.active=1
 if(u.rank>=6)s.power=Math.min(6,s.power+1)
 b.emit('assist',{unit:u,user:v,free})
 b.strike(u,'战技',()=>{
   fire(b,u,team(u,self?3:0),'开拓，与你同行',10,0,true)
   fire(b,u,team(u,self?5:2),'开拓，与你同行 · 弹射',5,team(u,self?4:1)+(u.rank>=1?1:0),true)
 },{skill:true,assist:true,free})
 b.energy(u,18)
 if(!self&&(code||u.rank>=2))b.extraTurn(v,'列车的脉搏在轰鸣',{allowUltimate:true})
}
function check(b,u,n){
 const s=u.state
 if(s.used>=2+(u.rank>=1?1:0))return
 s.progress+=n
 if(s.progress<(s.protocol===25?(u.rank>=1?1:2):(u.rank>=1?6:9)))return
 s.used++;s.progress=0
 b.enqueue(u,'助战技',s.protocol===25?'同行协议：裁决':'同行协议：歼破',()=>assist(b,u,u,true),5)
}
function giant(b,u){
 const s=u.state,cap=u.rank>=6?6:3
 const p=i=>u.param('ultimate','03',i)
 s.power=Math.min(cap,s.power+3)
 function pulse(){
   const count=s.power
   fire(b,u,p(2),'轨道歼灭脉冲',2)
   if(count>1)fire(b,u,p(4)+(count>=3?.3:0),'轨道歼灭脉冲 · 弹射',2,count)
   if(count>=6)fire(b,u,1.6,'铭记，终抵群星的誓约',0)
   s.power=0
 }
 b.strike(u,'终结技',()=>{
   for(let i=0;i<6&&b.targets().length;i++){
     if(s.power+(u.rank>=6?2:1)>cap)pulse()
     fire(b,u,p(0),'超频粒子光束',2)
     s.power+=u.rank>=6?2:1
   }
   pulse()
   fire(b,u,p(6),'拓星者 · 最后一击',4,p(7))
 })
 s.used=0
 b.energy(u,5)
}
defineRole({
 id:'1510',name:'姬子•启行',path:'智识',element:'火',kit:kits['1510'],traces:{basic:6,skill:10,ultimate:10,talent:10},rank:0,maxRank:6,
 techName:'拓星巡航',energy:150,start:75,
 stats:{hp:3198,atk:3415,def:1047,spd:109,cr:78.3,cd:156.4,dmg:38.8,err:119.4,be:11.7},
 state:{uses:1,flag:0,active:0,protocol:0,progress:0,used:0,power:0},
 fields:{uses:['助战次数',2],flag:['领航旗语',3],protocol:['协议 25裁决 / 26歼破',26],progress:['协议进度',9],used:['额外助战已用',3],power:['源能',6]},
 coverage:'单波次。按姬子自己的回合恢复助战次数和满次回能。自动补领航，姬子和可获额外回合的队友优先助战，允许改用原行动，额外回合前允许该角色插入终结技，再执行原行动。协议追击按姬子自身倍率，歼破按每次攻击触及的目标数。终结技按满源能发炮，行迹按弹射倍率加30个百分点，削韧分段近似，弹射随机。',
 on(b,u,event,x){
   const s=u.state
   if(event==='boot'&&u.tech)b.enqueue(u,'秘技','拓星巡航',()=>flag(b,u),0)
   if(event==='turnStart'&&x.unit===u&&!x.extra){
     if(s.flag)s.flag--
     if(s.flag)s.uses=capacity(u)
     if(s.uses===capacity(u))b.energy(u,5)
   }
   if(event==='chooseMove'&&!x.extra){
     const v=x.unit
     if(v===u&&!s.flag&&b.world.sp>=1)return
     if(s.uses&&(v===u||protocol(v)||u.rank>=2)){
       x.move={kind:'助战技',name:'开拓，与你同行',run(){assist(b,u,v)}}
       x.offer={id:'support',move:x.move}
     }
   }
   if(event==='ultimateEnd'&&s.protocol===25&&x.unit!==u)check(b,u,1)
   if(event==='attackEnd'&&s.protocol===26&&!x.free)check(b,u,x.enemies.size)
 },
 modifiers(b,u,v,p,mark){
   const s=u.state
   if(s.flag)p.dmg+=100*u.param('skill','02')
   mark?.('领航旗语',u,s.flag)
   if(s.active&&(v===u||u.rank>=4))p.pen+=100*u.param('talent','04',1)
   if(s.protocol===26)p.cd+=100*u.param('talent','26',7)
   if(v!==u)return
   if(s.active){
     p.cd+=100*u.param('talent','04')
     if(u.rank>=4)p.pen+=10
   }
   if(s.protocol===25)p.dmg+=100*u.param('talent','25',7)
   if(u.rank>=6)p.pen+=20
 },
 modifyHit(b,u,c){
   if(u.state.protocol===26&&c.tag==='战技')c.s.cd+=100*u.param('talent','26',9)
   if(c.u!==u)return
   if(u.state.active)c.o.ignoreWeakness=true
   if(c.tag==='终结技'&&u.state.protocol===25)c.s.dmg+=100*u.param('talent','25',9)
   if(c.o.assist&&u.rank>=6)c.s.dmg+=75
 },
 basic:basicAttack('点燃第一里航标'),
 skill:{name:'升起领航的烽火',kind:'战技',prefer:(b,u)=>!u.state.flag,run(b,u){b.pay(u);flag(b,u)}},
 ultimate:{name:'我们，亦是逐星的巨人',run:giant}
})
}
