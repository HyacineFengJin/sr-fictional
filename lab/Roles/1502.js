{
function field(b,u,free){
 if(!free)b.pay(u)
 u.state.field=u.param('skill','02');b.joy(u.param('skill','02',2));b.energy(u,30)
}
defineRole({
 id:'1502',name:'爻光',element:'物理',path:'欢愉',kit:kits['1502'],rank:0,maxRank:6,
 traces:maxTraces,order:116,extraGoodTurns:1,techName:'浮光过隙，百无禁忌',
 energy:180,start:90,stats:{hp:3450,atk:2020,def:1150,spd:178,cr:68,cd:112,err:119.4},
 coverage:'结界按不重复转化处理。大吉大利取攻击者好活和双暴，欢愉度取较高值。秘技自动战技按基础回能 30 处理。上述取值及同帧附伤顺序待实测。',
 state:{field:0},fields:{field:['结界剩余回合',3]},
 modifiers(b,u,v,p){
   if(u.rank>=6)p.amplify+=25
   if(u.rank>=1)p.eIgnore+=20
   if(u.state.field&&u.rank>=2){p.spd+=v.white.spd*.12;p.el+=16}
   if(v===u){p.el+=(u.gear.pairs?0:10);p.cd+=60}
 },
 share(b,u,v,p,mark){
   if(u.state.field)p.el+=b.stat(u,true).el*u.param('skill','02',1)
   mark?.('爻光 · 结界',u,u.state.field)
   if(v===u&&p.spd>=120)p.el+=30+Math.min(200,Math.floor(p.spd-120))
 },
 on(b,u,event,x){
   if(event==='boot'&&u.tech)b.enqueue(u,'秘技','十方光映 · 自动战技',()=>field(b,u,true),0)
   if(event==='turnStart'&&x.unit===u&&!x.extra&&u.state.field)u.state.field--
   if(event!=='attackEnd'||!u.state.good||!x.enemies.size)return
   const v=x.unit,n=u.param('talent','04')*(b.world.asc?(b.world.ascTier===2?1.4:1.2):1)
   const times=b.action.paidBy[v.uid]?2:1
   for(let i=0;i<times;i++){
     const t=b.pick([...x.enemies].filter(e=>e.hp>0),'大吉大利 · 已击中目标')
     if(t)elHit(b,v,t,n,'大吉大利',{minEl:b.stat(u).el,additional:true})
   }
 },
 basic:{name:'雀翎鸣镝，过招有喜',kind:'普攻',run(b,u){
   const t=b.main()
   b.strike(u,'普攻',()=>{for(const e of b.targets())if(Math.abs(e.slot-t.slot)<=1)
     b.deal(u,e,u.param('basic','01',e===t?0:1),{label:'雀翎鸣镝',breakPower:e===t?10:5})})
   if(u.state.field)b.joy(u.param('skill','02',2))
   b.sp(1);b.energy(u,30)
 }},
 skill:{name:'十方光映，万法皆明',kind:'战技',run:(b,u)=>field(b,u,false)},
 ultimate:{name:'霓裳铁羽，六爻皆吉',allies:true,run(b,u){
   b.joy(u.param('ultimate','03'))
   for(const v of b.living())b.buff(v,'六爻皆吉',u.param('ultimate','03',2),{pen:100*u.param('ultimate','03',1)},u)
   performance(b,u.rank>=1?40:u.param('ultimate','03',3),'爻光终结技',u.rank>=4?1.5:1)
   b.energy(u,5)
   if(b.world.asc){b.energy(u,b.world.ascTier===2?30:12,true);b.joy(10)}
 }},
 show:{name:'赠君一卦，火树银花',run(b,u,n){
   for(const t of b.targets())b.buff(t,'凶星低语',u.param('show','20',3),{vul:100*u.param('show','20',2)},u)
   b.strike(u,'欢愉技',()=>{
     for(const e of b.targets())elHit(b,u,e,u.param('show','20',1)*(u.rank>=6?2:1),'火树银花',{points:n,breakPower:20})
     for(let i=0;i<u.param('show','20',4)&&b.targets().length;i++)
       elHit(b,u,b.pick(b.targets()),u.param('show','20',5)*(u.rank>=6?2:1),'火树银花 · 弹射',{points:n,breakPower:5})
   })
   b.sp(1);b.energy(u,5)
 }}
})
}
