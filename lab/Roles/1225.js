defineRole({
 id:'1225',name:'忘归人',path:'虚无',element:'火',rank:0,maxRank:6,kit:kits['1225'],
 traces:{basic:6,skill:10,ultimate:10,talent:10},energy:130,start:65,
 stats:{hp:3890,atk:1850,def:1150,spd:161,cr:12,cd:62,be:191,ehr:67,err:119.4},
 techName:'炤炤彻旷',
 coverage:'狐祈自动选择首位其他队友，强化普攻持续至炽灼结束。减防在攻击结束时判定，玑星太素叠层共同刷新持续时间。默认面板不含涂山玄设的战斗中30%击破特攻。',
 state:{blaze:0,target:null,refunded:false},
 setup(b,u){
  b.world.exoOwner=u.uid
  for(const e of b.foes)e.exo=e.maxExo=e.maxTough*u.param('talent','04',1)
  if(u.tech)b.enqueue(u,'秘技',u.role.techName,()=>{
   b.advance(u,40)
   for(const e of b.targets())u.role.weaken(b,u,e)
  },0)
 },
 weaken(b,u,e){
  const p=i=>u.param('skill','02',i)
  if(e.hp>0&&b.random('狐祈减防')<p(2)*(1+b.stat(u).ehr/100)*(1-(e.effectRes||0)/100))
   b.buff(e,'狐祈减防',p(4),{defDown:p(3)*100},u)
 },
 blessed(u,v){return u.state.blaze&&(u.rank>=6||u.state.target===v.uid)},
 modifiers(b,u,v,p){
  p.superBreak=(p.superBreak||0)+100*u.param('talent','04')
  if(v===u){
   p.be+=30
   if(u.rank>=6)p.efficiency=(p.efficiency||0)+50
  }
  if(u.role.blessed(u,v)){
   p.be+=100*u.param('skill','02',1)
   p.rainbow=Math.max(p.rainbow||0,u.param('skill','02',5))
   if(u.rank>=1)p.efficiency=(p.efficiency||0)+50
   if(u.rank>=4)p.breakBonus=(p.breakBonus||0)+20
  }
 },
 on(b,u,event,x){
  if(event==='waveStart')for(const e of b.foes)e.exo=e.maxExo=e.maxTough*u.param('talent','04',1)
  if(event==='turnStart'&&x.unit===u&&!x.extra&&u.state.blaze)u.state.blaze--
  if(event==='attackEnd'&&u.role.blessed(u,x.unit))for(const e of x.enemies)u.role.weaken(b,u,e)
  if(event==='break'){
   b.advance(x.enemy,-15)
   if(u.rank>=2)b.energy(u,3)
   const bonus=b.stat(u).be>=220?18:6
   for(const v of b.living())if(v!==u){
    const layers=Math.min(2,1+(v.buffs.find(z=>z.name==='玑星太素')?.mods.foxStacks||0))
    b.buff(v,'玑星太素',2,{be:bonus*layers,foxStacks:layers},u)
   }
  }
 },
 basic:basicAttack('焕焕辰尾'),
 enhanced:{alternate:'basic',name:'冉冉方炽',kind:'普攻',ready:(b,u)=>u.state.blaze>0,run(b,u){
  const t=b.main()
  b.strike(u,'普攻',()=>{for(const e of b.targets())if(Math.abs(e.slot-t.slot)<=1)
   b.deal(u,e,u.param('basic','08',e===t?0:1),{label:'冉冉方炽',breakPower:e===t?10:5})})
  b.sp(1);b.energy(u,20)
 }},
 skill:{name:'有道祥见，衔书摇风',kind:'战技',run(b,u){
  const v=b.first(u)||u
  b.pay(u);u.state.target=v.uid;u.state.blaze=u.param('skill','02')
  b.note('狐祈 · '+v.name)
  b.emit('targetAlly',{unit:u,target:v,kind:'战技'})
  if(!u.state.refunded){u.state.refunded=true;b.sp(1)}
  b.energy(u,30)
 }},
 ultimate:{name:'阳极照世，离火满缀',run(b,u){
  b.strike(u,'终结技',()=>{for(const e of b.targets())b.deal(u,e,u.param('ultimate','03'),{label:'阳极照世，离火满缀',breakPower:20,ignoreWeakness:true})})
  if(u.rank>=2)for(const v of b.living())b.advance(v,24)
  b.energy(u,5)
 }}
})
