defineRole({
 id:'1222',name:'灵砂',path:'丰饶',element:'火',rank:0,maxRank:6,kit:kits['1222'],
 traces:{basic:6,skill:10,ultimate:10,talent:10},energy:110,start:55,
 stats:{hp:3840,atk:2280,def:1190,spd:151,cr:12,cd:62,be:167,healing:34.56,err:119.4},
 techName:'流翠散云',
 coverage:'浮元按独立行动条结算，剩余次数不超过2或战技点充足时施放战技。未模拟负面效果驱散。额外单体按削韧5估算，一魂减防按持续至本波结束处理。',
 state:{rabbit:0,cool:0},
 setup(b,u){
  const s=u.state
  u.rabbitClock={name:'浮元',gauge:10000,get hp(){return u.hp},get paused(){return !s.rabbit},speed:()=>u.param('talent','04')}
  b.addClock(u.rabbitClock,()=>({unit:u,kind:'追加攻击',label:'浮元',fn:()=>{
   u.rabbitClock.gauge=10000;u.role.rabbit(b,u)
   if(!--s.rabbit)b.emit('dismiss',{unit:u})
  }}))
  if(u.tech)b.enqueue(u,'秘技',u.role.techName,()=>{u.role.call(b,u);u.role.drunk(b,u)},0)
 },
 call(b,u){
  const s=u.state
  if(!s.rabbit){u.rabbitClock.gauge=10000;b.emit('summon',{unit:u})}
  s.rabbit=Math.min(u.param('talent','04',4),s.rabbit+u.param('talent','04',6))
 },
 drunk(b,u){
  const n=100*u.param('ultimate','03',3)
  for(const e of b.targets())b.buff(e,'醇醉',u.param('ultimate','03',4),{击破易伤:n,超击破易伤:n},u)
 },
 modifiers(b,u,v,p){
  if(u.rank>=6&&u.state.rabbit)p.pen+=20
  if(u===v){
   if(u.rank>=1)p.efficiency=(p.efficiency||0)+50
   const be=Math.min(200,p.be)
   p.atk+=u.white.atk*be*.0025
   p.healing+=be*.1
  }
 },
 on(b,u,event,x){
  if(event==='break'&&u.rank>=1)b.buff(x.enemy,'灵砂 · 防御降低',999,{defDown:20},u)
  if(event==='turnStart'&&x.unit===u&&!x.extra&&u.state.cool)u.state.cool--
  if((event==='hurt'||event==='hpLoss')&&x.loss>0&&u.state.rabbit&&!u.state.cool&&b.living().some(v=>v.hp<=b.stat(v).hp*.6)){
   u.state.cool=2
   b.enqueue(u,'追加攻击','遗爇',()=>{if(u.state.rabbit)u.role.rabbit(b,u)},4)
  }
 },
 heal(b,u,k,flat){
  const p=b.stat(u)
  for(const v of b.living())b.heal(v,(p.atk*k+flat)*(1+p.healing/100),u)
 },
 rabbit(b,u){
  const p=i=>u.param('talent','04',i)
  b.strike(u,'追加攻击',()=>{
   for(const e of b.targets())b.deal(u,e,p(1),{label:'浮元',breakPower:10})
   for(let i=0;i<(u.rank>=6?5:1)&&b.targets().length;i++){
    const list=b.targets().filter(e=>e.tough>0&&e.weak.includes('火'))
    const t=b.pick(list.length?list:b.targets(),'浮元额外攻击')
    b.deal(u,t,i?.5:p(7),{label:'浮元 · 额外攻击',breakPower:5})
   }
  })
  u.role.heal(b,u,p(2),p(3))
  if(u.rank>=4){
   const v=b.living().sort((a,c)=>a.hp-c.hp)[0],z=b.stat(u)
   b.heal(v,z.atk*.4*(1+z.healing/100),u)
  }
 },
 basic:{name:'肃香',kind:'普攻',run(b,u){basicAttack('肃香').run(b,u);b.energy(u,10)}},
 skill:{name:'识烟飞彩',kind:'战技',prefer:(b,u)=>u.state.rabbit<=2||b.world.sp>=4,run(b,u){
  b.pay(u);u.role.call(b,u)
  const p=i=>u.param('skill','02',i)
  b.strike(u,'战技',()=>{for(const e of b.targets())b.deal(u,e,p(0),{label:'识烟飞彩',breakPower:10})})
  u.role.heal(b,u,p(1),p(2));b.advance(u.rabbitClock,100*p(3));b.energy(u,30)
 }},
 ultimate:{name:'幔亭缭霞',run(b,u){
  u.role.drunk(b,u)
  if(u.rank>=2)for(const v of b.living())b.buff(v,'灵砂 · 击破特攻',3,{be:40},u)
  const p=i=>u.param('ultimate','03',i)
  b.strike(u,'终结技',()=>{for(const e of b.targets())b.deal(u,e,p(0),{label:'幔亭缭霞',breakPower:20})})
  u.role.heal(b,u,p(1),p(2))
  if(u.state.rabbit)b.advance(u.rabbitClock,100*p(5))
  b.energy(u,5)
 }}
})
