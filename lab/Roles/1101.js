defineRole({
 id:'1101',name:'布洛妮娅',path:'同谐',element:'风',rank:0,maxRank:6,kit:kits['1101'],traces:{basic:6,skill:10,ultimate:10,talent:10},
 energy:120,start:60,stats:{hp:3800,atk:1750,def:1200,spd:134,cr:5,cd:170,dmg:22.4,err:119.4},
 techName:'在旗帜下',
 coverage:'战技默认选择首位其他队友，单人时选择自身。立即行动以100%行动提前模拟；我方负面效果驱散未模拟。二魂加速在目标回合结束时生效。',
 state:{refundReady:0,followUsed:false},
 on(b,u,event,x){
  const s=u.state
  if(event==='turnStart'&&x.unit===u&&!x.extra)s.followUsed=false
  if(event==='turnEnd'&&x.unit.state.bronyaSpeedOwner===u.uid){
   b.buff(x.unit,'快速行军',1,{spd:x.unit.white.spd*.3},u)
   delete x.unit.state.bronyaSpeedOwner
  }
  if(u.rank>=4&&event==='attackEnd'&&x.unit!==u&&x.tag==='普攻'&&!s.followUsed){
   const e=[...x.enemies].find(t=>t.hp>0&&t.weak.includes('风'))
   if(e){
    s.followUsed=true
    b.enqueue(u,'追加攻击','攻其不备',()=>{
     if(e.hp<=0)return
     b.strike(u,'追加攻击',()=>b.deal(u,e,u.param('basic','01')*.8,{label:'攻其不备',breakPower:10}))
     b.energy(u,5)
    },5)
   }
  }
 },
 setup(b,u){
  for(const v of b.living()){
   b.buff(v,'阵地',2,{def:v.white.def*.2},u)
   if(u.tech)b.buff(v,'在旗帜下',2,{atk:v.white.atk*.15},u)
  }
 },
 modifiers(b,u,v,p){
  p.dmg+=10
  if(v===u&&u.state.basicCrit)p.cr=Math.max(100,p.cr)
 },
 basic:{name:'驭风的子弹',kind:'普攻',run(b,u){
  u.state.basicCrit=true
  b.strike(u,'普攻',()=>b.deal(u,b.main(),u.param('basic','01'),{label:'驭风的子弹',breakPower:10}))
  u.state.basicCrit=false
  b.energy(u,20);b.sp(1);b.advance(u,u.param('talent','04')*100)
 }},
 skill:{name:'作战再部署',kind:'战技',run(b,u){
  b.pay(u);const v=b.first(u)||u
  if(u.rank>=1&&u.turn>=u.state.refundReady&&b.random('养精蓄锐')<.5){
   b.sp(1);u.state.refundReady=u.turn+2
  }
  if(u.rank>=2)v.state.bronyaSpeedOwner=u.uid
  b.emit('targetAlly',{unit:u,target:v,kind:'战技'})
  b.buff(v,'作战再部署',u.param('skill','02',2)+(u.rank>=6?1:0),{dmg:u.param('skill','02')*100},u)
  if(v!==u)b.advance(v,100)
  b.energy(u,30)
 }},
 ultimate:{name:'贝洛伯格进行曲',allies:true,run(b,u){
  const atk=u.param('ultimate','03'),cd=b.stat(u,true).cd/100*u.param('ultimate','03',1)+u.param('ultimate','03',2)
  for(const v of b.living()){
   b.emit('targetAlly',{unit:u,target:v,kind:'终结技',group:true})
   b.buff(v,'贝洛伯格进行曲',u.param('ultimate','03',3),{atk:v.white.atk*atk,cd:cd*100},u,['cd'])
  }
  b.energy(u,5)
 }}
})
