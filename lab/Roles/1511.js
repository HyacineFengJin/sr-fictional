{
function applyDebt(e,ratio){
 e.debt=e.base.hp*Math.min(1,ratio)
 e.hp=Math.max(0,Math.min(e.hp,e.base.hp-e.debt-(e.corrosion?.suppressed||0)))
}
const wish=u=>{u.state.wish=Math.min(10,u.state.wish+1)}
defineRole({
 globalSkill:{
   triggered(b){return !!b.aha},
   status(b){return b.aha?'阿哈时刻的基础速度为 '+b.world.ahaBase+'。实际速度为 '+Number(b.aha.speed().toFixed(3))+'。':'获得笑点时生成阿哈时刻，暂无可参演单位时施放要有笑声。'},
   name:'阿哈时刻在',desc:'将阿哈时刻的基础速度从 80 提高至星神★阿哈的基础速度。出战时读出战实例，场外可选择仓库实例。',
   setup(b,owner){
     b.world.ahaBase=owner?.whiteSpeed??whiteSpeed('1511',b.cfg.ahaReserve?.gear||{})
   }
 },
 techName:'ABRACADABRA！',kit:kits['1511'],maxRank:6,traces:maxTraces,
 id:'1511',name:'星神★阿哈',path:'欢愉',element:'量子',rank:0,order:Infinity,
 stats:{hp:kits['1511'].white[0],atk:kits['1511'].white[1],def:kits['1511'].white[2],spd:kits['1511'].white[3]},
 coverage:'全队实际伤害的 25% 记为欢愉负债，转阶段最多保留 10%，六魂保底 20%。污染血条按保留原负债比例试算。',
 fields:{wish:['愿力',10]},state:{wish:0},
 setup(b,u){b.world.ascTier=u.rank>=2?2:1;b.advance(u,30);if(u.rank>=1)u.state.wish=Math.min(10,u.state.wish+5)},
 modifyHit(b,u,{u:dealer,o,type}){
   if(u===dealer&&u.rank>=4&&type==='欢愉')o.extraPoints=b.living().reduce((sum,v)=>sum+(v!==u?v.state.good||0:0),0)
 },
 modifiers(b,u,v,p){
   if(u.rank>=1)p.amplify+=15
   if(u===v){
     p.el+=(p.spd>=150?150:p.spd>=125?120:0)
     if(b.world.asc){p.cr+=u.rank>=2?20:12;p.ignore+=u.rank>=2?60:30}
   }
 },
 on(b,u,event,x){
   const g=b.world,s=u.state
   const floor=u.rank>=6?.2:0
   if(event==='boot'||event==='waveStart'||event==='phaseStart'){
     for(const e of x.enemies||b.targets()){
       const carry=event==='phaseStart'?Math.min(.1,x.carriedDebt):0
       applyDebt(e,Math.max(floor,carry))
     }
   }
   if(event==='damagedHP'&&x.unit?.role&&x.taken>0){
     const e=x.enemy,before=e.debt||0
     applyDebt(e,(before+.25*x.taken)/e.base.hp)
     x.debtAdded=e.debt-before
   }
   if(event==='boot'&&u.tech)performance(b,20)
   if(event==='turnStart'&&!x.extra){
     if(x.unit===u&&g.asc>0)g.asc--
     if(x.unit.uid===s.envoy)wish(u)
   }
   if((event==='healed'||event==='shield')&&x.unit===u&&!s.received&&x.from!==u){
     s.received=true;wish(u);b.note('星神受到治疗或护盾 · 愿力 +1')
   }
   if(event==='joy'&&g.joy>=40&&!g.threshold){
     g.threshold=true
     b.enqueue(u,'天赋','与祂共演，奇迹新篇',()=>{
       wish(u);for(const v of b.living())b.buff(v,'奇迹新篇',3,{cd:u.param('talent','04',8)*100},u)
     },12)
   }
 },
 basic:{kind:'普攻',name:'点星，开幕！',run(b,u){
   b.strike(u,'普攻',()=>elHit(b,u,b.main(),u.param('basic','01'),'开幕',{breakPower:10}));b.sp(1);wish(u)
 }},
 skill:{kind:'战技',name:'此乃令使，阿哈认证™',ready:(b,u)=>b.world.sp>0&&b.first(u),run(b,u){
   const v=b.first(u);b.pay(u)
   for(const a of b.party)a.buffs=a.buffs.filter(t=>t.name!=='欢愉令使')
   u.state.envoy=v.uid;b.buff(v,'欢愉令使',9999,{el:u.param('skill','02')*100},u)
   b.emit('targetAlly',{unit:u,target:v,kind:'战技'});wish(u)
   b.enqueue(u,'追加攻击','愚弄众神的玩笑',()=>{
     b.strike(u,'追加攻击',()=>{
       const ts=b.targets()
       for(const e of ts)elHit(b,u,e,u.param('skill','02',1),'星神追击',{breakPower:10})
       if(v.hp>0)for(const e of ts)elHit(b,v,e,.2,'令使附伤')
     })
     b.sp(1);b.note('令使附伤不另计攻击 · 战技点 +1')
   },5)
 }},
 ultimate:{name:'啊哈！宇宙笑点大爆炸',ready:(b,u)=>u.state.wish>=8,run(b,u){
   u.state.wish-=8;u.state.received=false;b.world.asc=3;b.advance(b.aha,20)
   b.note('欢愉升格 · 持续 3 个星神回合')
   b.strike(u,'终结技',()=>{
     for(const e of b.targets())elHit(b,u,e,u.param('ultimate','03',1),'宇宙笑点大爆炸',{breakPower:20})
     for(let i=0;i<5&&b.targets().length;i++)elHit(b,u,b.pick(b.targets()),u.param('ultimate','03',3),'星神弹射',{breakPower:5})
   })
   if(u.rank>=6&&!u.state.firstUltimate){u.state.firstUltimate=true;b.advance(b.aha,100);b.joy(100)}
 }},
 show:{name:'满月，是神在的时间',run(b,u,n){

   b.strike(u,'欢愉技',()=>{
     for(const t of b.targets())elHit(b,u,t,u.param('show','20'),'满月',{points:n,breakPower:10})
     const pool=b.world.stageDamage,ts=b.targets()
     for(const t of ts)b.deal(u,t,u.param('show','20',1)*(u.rank>=4?1.25:1)/ts.length,{type:'真实',label:'满月 · 全队非真实伤害结算',base:pool})
   });wish(u)
 }}
})
}
