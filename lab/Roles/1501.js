{
function interact(b,u){
 const s=u.state,k=b.cfg.rates
 let count=0,wins=0
 while(count<20&&(s.spark>0||b.world.sp>0)&&b.targets().length){
   count++
   const use=s.spark?'爆点':'战技点'
   b.pay(u,'spark')

   // Each enhanced basic draws without replacement. Only the pity count carries over.
   const remaining=k.pool-count+1,hard=s.misses+1>=k.pity
   const p=wins>=k.cap?0:k.model==='curve'?k.curve[Math.min(k.curve.length-1,s.misses)]
     :hard?100:100*(k.cap-wins)/remaining
   const red=b.random('互动 '+count+' · 红红火火 '+Number(p.toFixed(3))+'%'+(p===100?' · 保底':''))*100<p
   if(red){wins++;s.misses=0;b.sp(2)}
   else if(wins<k.cap)s.misses++
   const gain=red?2+(b.world.asc?Math.min(b.world.ascTier===2?12:8,Math.floor(s.good/10)):0):1
   b.joy(gain)
   b.note('第 '+count+' 次 · '+use+' → '+(red?'红红火火':'恍恍惚惚')+' +'+gain+' · 剩 '+b.world.sp+' 点')
 }
 return count
}
defineRole({
 techName:'流量变现',kit:kits['1501'],maxRank:6,traces:maxTraces,
 id:'1501',name:'火花',element:'火',path:'欢愉',rank:0,order:144,energy:160,start:80,
 stats:{hp:kits['1501'].white[0],atk:kits['1501'].white[1],def:kits['1501'].white[2],spd:kits['1501'].white[3]},
 coverage:'互动抽取分布及同帧伤害顺序按当前概率模型估算。',
 state:{spark:0,misses:4},fields:{spark:['爆点',30],misses:['保底计数',100]},
 on(b,u,event,x){
   if(event==='boot'&&u.tech)b.enqueue(u,'秘技','流量变现',()=>{
     const old=b.world.sp
     b.strike(u,'秘技',()=>{for(const t of b.targets())b.deal(u,t,.5,{label:'拉黑 · 火属性直伤'})})
     b.sp(2);b.note('主动攻击被拉黑目标 · 恢复 '+(b.world.sp-old)+' 战技点，溢出 '+(old+2-b.world.sp))
   },0)
   if(event==='showEnd'&&u.rank>=1){
     b.joy(5);b.note('火花一魂 · 笑点 +5')
     if(u.rank>=2){u.state.spark+=2;b.extraTurn(u,'火花二魂');b.note('火花二魂 · 爆点 +2，获得额外回合')}
   }
   if(event==='spent'&&x.unit===u&&u.rank>=2&&x.used==='spark'){
     const old=u.buffs.find(f=>f.name==='观众的眼睛是雪亮的')
     b.buff(u,'观众的眼睛是雪亮的',2,{cd:Math.min(40,(old?.mods.cd||0)+10)})
   }
 },
 modifiers(b,u,v,p){
   if(u.rank>=1)p.pen+=Math.min(15,1.5*b.world.joy)
   p.cd+=Math.min(80,8*b.world.joy)
   if(b.world.asc)p.ignore+=b.world.ascTier===2?20:15
   if(v===u){
     if(u.rank>=6)p.pen+=20
     p.el+=(u.gear.pairs?0:28)+Math.max(0,Math.min(80,5*Math.floor((p.atk-2000)/100)))

   }
 },
 basic:basicAttack('哑火了吗'),
 skill:{name:'百花齐放，胜者独享！',kind:'强化普攻',ready:(b,u)=>b.world.sp||u.state.spark,run(b,u){
   const count=interact(b,u),main=b.main(),ts=b.targets().filter(e=>Math.abs(e.slot-main.slot)<=1)
   b.strike(u,'强化普攻',()=>{
     for(const e of ts)b.deal(u,e,u.param('basic','08',e===main?0:1)+count*u.param('skill','09',e===main?3:4),{label:'直播连线',breakPower:e===main?10:5})
     if(u.state.good){
       for(const e of ts)elHit(b,u,e,u.param('talent','04',e===main?2:3),'幕后花手')
       for(let i=0;i<count;i++)elHit(b,u,b.pick(ts.filter(t=>t.hp>0)),u.param('talent','04',0),'互动追加',{breakPower:5})
     }
   });b.sp(1);b.energy(u,40)
 }},
 ultimate:{name:'万我狂欢，镜头不要停',run(b,u){
   if(u.rank>=4){b.joy(5);b.buff(u,'顶级表情管理',3,{el:36})}
   const n=memberCount(b)
   b.joy(n>=3?10:n===2?6:4);u.state.spark+=n>=3?4:1
   b.strike(u,'终结技',()=>{
     for(const t of b.targets())b.deal(u,t,u.param('ultimate','03',1)+u.param('ultimate','03',2)*b.stat(u).el/100,{label:'终结技直伤',breakPower:20})
     if(u.state.good)for(const t of b.targets())elHit(b,u,t,u.param('talent','04',1),'幕后花手')
   });b.energy(u,5)
 }},
 show:{name:'信号溢出：好戏返场！',run(b,u,n){
   const m=b.world.asc?(b.world.ascTier===2?2.2:1.5):1
   b.strike(u,'欢愉技',()=>{
     for(const e of b.targets())elHit(b,u,e,u.param('show','20',1)*m,'好戏返场',{points:n,breakPower:20/3})
     for(let i=0;i<(u.rank>=6?Math.min(40,20+Math.floor(n)):20)&&b.targets().length;i++)elHit(b,u,b.pick(b.targets()),u.param('show','20',0)*m,'随机追加',{points:n,breakPower:5/3})
   });u.state.spark+=2;b.energy(u,5)
 }}
})
}
