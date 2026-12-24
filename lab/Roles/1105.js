defineRole({
 id:'1105',name:'娜塔莎',path:'丰饶',element:'物理',rank:0,maxRank:6,kit:kits['1105'],traces:{basic:6,skill:10,ultimate:10,talent:10},
 energy:90,start:45,stats:{hp:5500,atk:1600,def:1100,spd:134,cr:5,cd:50,healing:34.5,err:119.4},
 techName:'催眠研习',
 coverage:'战技自动选择生命比例最低的队友并在其通常回合开始时结算持续治疗；我方负面效果驱散未模拟。秘技在首个正常行动前结算。',
 state:{selfHealUsed:false},
 healAmount(b,u,v,n,flat){
  const lowHp=v.hp/v.base.hp<=u.param('talent','04')
  const bonus=(b.stat(u).healing||0)/100+.1+(lowHp?u.param('talent','04',1):0)
  return (u.base.hp*n+flat)*(1+bonus)
 },
 setup(b,u){
  if(u.tech)b.enqueue(u,'秘技','催眠研习',()=>{
   const enemies=b.targets(),e=b.pick(enemies,'催眠研习目标')
   b.deal(u,e,.8,{label:'催眠研习',breakPower:20})
   for(const v of enemies)if(v.hp>0&&b.random('虚弱 · '+v.name)<
    (1+(b.stat(u).ehr||0)/100)*(1-(v.effectRes||0)/100))
    b.buff(v,'虚弱',1,{natWeaken:30},u)
  })
 },
 on(b,u,event,x){
  if(event==='beforeHurt'){
   const weaken=x.from?.buffs.find(s=>s.by===u.uid&&s.mods.natWeaken)
   if(weaken)x.amount*=1-weaken.mods.natWeaken/100
  }
  if(event==='hurt'&&x.unit===u){
   if(u.rank>=4)b.energy(u,5)
   if(u.rank>=1&&!u.state.selfHealUsed&&u.hp<=u.base.hp*.3){
    u.state.selfHealUsed=true
    b.heal(u,u.role.healAmount(b,u,u,.15,400),u)
   }
  }
  if(event==='turnStart'&&!x.extra){
   const v=x.unit
   for(const key of ['natHot','natUltHot']){
    const h=v.state[key]
    if(h?.owner!==u.uid)continue
    b.heal(v,u.role.healAmount(b,u,v,h.n,h.flat),u)
    if(h.turns===1)delete v.state[key];else v.state[key]={...h,turns:h.turns-1}
   }
  }
 },
 basic:{kind:'普攻',name:'仁慈的背面',run(b,u){
  b.strike(u,'普攻',()=>{
   const e=b.main()
   const base=b.stat(u).atk*u.param('basic','01')+(u.rank>=6?u.base.hp*.4:0)
   b.deal(u,e,1,{label:'仁慈的背面',base,breakPower:10})
  })
  b.energy(u,20);b.sp(1)
 }},
 skill:{name:'爱，救护与抉择',kind:'战技',run(b,u){
  b.pay(u)
  const v=b.chooseAlly(b.available(),b.available().sort((a,c)=>a.hp/a.base.hp-c.hp/c.base.hp)[0]),p=i=>u.param('skill','02',i)
  b.emit('targetAlly',{unit:u,target:v,kind:'战技'})
  b.heal(v,u.role.healAmount(b,u,v,p(0),p(3)),u)
  v.state.natHot={owner:u.uid,n:p(1),flat:p(4),turns:p(2)+1};b.energy(u,30)
 }},
 ultimate:{name:'新生之礼',allies:true,run(b,u){
  for(const v of b.living()){
   b.emit('targetAlly',{unit:u,target:v,kind:'终结技',group:true})
   if(u.rank>=2&&v.hp<=v.base.hp*.3)v.state.natUltHot={owner:u.uid,n:.06,flat:160,turns:1}
   b.heal(v,u.role.healAmount(b,u,v,u.param('ultimate','03'),u.param('ultimate','03',1)),u)
  }
  b.energy(u,5)
 }}
})
