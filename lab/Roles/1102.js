defineRole({
 id:'1102',name:'希儿',path:'巡猎',element:'量子',rank:0,maxRank:6,kit:kits['1102'],traces:{basic:6,skill:10,ultimate:10,talent:10},
 energy:120,start:60,stats:{hp:3100,atk:3000,def:820,spd:115,cr:75,cd:150,dmg:38.8},
 techName:'幻身',state:{resurgence:false},
 coverage:'使用未加强版；再现额外回合沿用引擎额外回合规则，且该额外回合内的击杀不触发再现。多段伤害合并结算；二魂两层加速共享刷新后的持续时间。',
 hit(b,u,e,n,o){b.deal(u,e,n,{...o,cr:u.rank>=1&&e?.hp<=e.base.hp*.8?15:0})},
 amplify(b,u){b.buff(u,'增幅',u.param('talent','04',1),{dmg:u.param('talent','04')*100,pen:20})},
 setup(b,u){if(u.tech)u.role.amplify(b,u)},
 modifiers(b,u,v,p){if(v===u&&u.hp<=u.base.hp*.5)p.aggro=(p.aggro||0)-50},
 onDefeat(b,u){
  for(const e of b.targets())e.buffs=e.buffs.filter(z=>z.by!==u.uid||z.name!=='乱蝶')
 },
 on(b,u,event,x){
  if(event==='attackEnd'&&u.rank>=6){
   for(const e of x.enemies){
    if(e.hp<=0||!e.buffs.some(s=>s.by===u.uid&&s.name==='乱蝶'))continue
    u.state.butterflyFromAlly=x.unit!==u
    u.role.hit(b,u,e,u.param('ultimate','03')*.15,{label:'离析',additional:true,damageTag:'终结技'})
    u.state.butterflyFromAlly=false
   }
  }
  if(x.unit!==u)return
  if(event==='attackStart')u.state.resurgence=b.action?.cause!=='再现'&&['普攻','战技','终结技'].includes(x.tag)
  if(event==='attackEnd')u.state.resurgence=false
  if(event==='kill'&&u.rank>=4)b.energy(u,15)
  if(event==='kill'&&u.state.resurgence&&!u.state.butterflyFromAlly){
   u.state.resurgence=false
   u.role.amplify(b,u)
   b.extraTurn(u,'再现')
  }
 },
 basic:{name:'强袭',kind:'普攻',run(b,u){
  b.strike(u,'普攻',()=>u.role.hit(b,u,b.main(),u.param('basic','01'),{label:'强袭',breakPower:10}))
  b.energy(u,20);b.sp(1);b.advance(u,20)
 }},
 skill:{name:'归刃',kind:'战技',run(b,u){
  b.pay(u)
  const old=u.buffs.find(s=>s.by===u.uid&&s.name==='归刃')
  const n=u.rank>=2&&old?2:1
  b.buff(u,'归刃',u.param('skill','02',2),{spd:n*u.white.spd*u.param('skill','02',1)})
  b.strike(u,'战技',()=>u.role.hit(b,u,b.main(),u.param('skill','02'),{label:'归刃',breakPower:20}))
  b.energy(u,30)
 }},
 ultimate:{name:'乱蝶',run(b,u){
  u.role.amplify(b,u)
  const e=b.main()
  b.strike(u,'终结技',()=>u.role.hit(b,u,e,u.param('ultimate','03'),{label:'乱蝶',breakPower:30}))
  if(u.rank>=6&&e?.hp>0)b.buff(e,'乱蝶',1,{},u)
  b.energy(u,5)
 }}
})
