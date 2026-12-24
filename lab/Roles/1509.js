function interest(u,n){
 const s=u.state
 s.earned+=n;s.interest=Math.min(10,s.interest+n)
 if(s.interest>=10)s.excited=true
}
defineRole({
 id:'1509',name:'吉尔伽美什',path:'毁灭',element:'雷',rank:0,maxRank:6,energy:360,start:180,
 kit:kits['1509'],traces:{basic:6,skill:10,ultimate:10,talent:10},techName:'天之锁',
 stats:{hp:3200,atk:3000,def:1000,spd:100,cr:70,cd:150},
 coverage:'兴致按普攻、战技、终结技和追加攻击计数，按10点封顶。未接入 Saber 连携。秘技按领域覆盖全体。',
 state:{earned:0,interest:0,excited:false,gold:0},
 setup(b,u){
  if(u.rank>=2)interest(u,5)
  if(u.tech)b.enqueue(u,'秘技','天之锁',()=>{
   interest(u,3)
   for(const e of b.targets())b.deal(u,e,2,{label:'天之锁',breakPower:20})
  })
 },
 modifiers(b,u,v,p){
  const bonus=20+cap(v.maxEnergy-140,0,100)
  p.atk+=v.white.atk*bonus/100;p.cd+=bonus
  if(u.rank>=6)p.pen+=20
  if((v===u||u.rank>=1)&&u.buffs.some(z=>z.mods.recognition)){
   p.ignore+=100*u.param('skill','02',4)
   if(v===u&&u.rank>=1)p.atk+=.6*u.white.atk
  }
  if(v===u){
   p.spd+=u.white.spd*u.state.interest*u.param('talent','04',3)
   p.cd+=25*Math.min(6,u.state.earned)
   if(u.rank>=4)p.err+=20
  }
 },
 on(b,u,event,x){
  if(event==='moveStart'&&x.unit!==u||event==='attackStart'&&x.unit!==u&&b.isFollow(x.tag)&&x.tag!=='终结技')interest(u,1)
  if(event==='ultimate'){
   if(x.unit===u)interest(u,u.rank>=2?7:2)
   else{
    interest(u,3)
    b.energy(u,.3*x.unit.energyPaid,true,'尽情取悦本王吧')
    b.buff(u,'王来背负',3,{kingUlt:100*u.param('talent','04',2)})
    if(u.rank>=6)u.state.gold=Math.min(3,u.state.gold+1)
   }
  }
 },
 modifyHit(b,u,{u:v,tag,s}){
  if(u===v&&tag==='终结技'){s.dmg+=s.kingUlt||0;s.cd+=100*u.state.gold}
 },
 basic:basicAttack('漫不经心'),
 skill:{name:'王之财宝',kind:'战技',ready:(b,u)=>u.state.excited,run(b,u){
  b.buff(u,'王来承认',3,{recognition:1})
  const main=b.main()
  b.strike(u,'战技',()=>{
   for(const e of b.targets())if(Math.abs(e.slot-main.slot)<=1){
    const center=e===main
    b.deal(u,e,u.param('skill','02',center?0:1)+(u.rank>=2?(center?1:.5):0),{label:'王之财宝',breakPower:center?20:10})
   }
  })
  u.state.interest=0;b.energy(u,30)
  if(u.rank>=1)b.energy(u,40,true,'见证一切之人')
 }},
 ultimate:{name:'天地乖离•开辟之星',run(b,u){
  b.strike(u,'终结技',()=>{
   for(const e of b.targets())b.deal(u,e,u.param('ultimate','03'),{label:'天地乖离',breakPower:40})
   for(let i=0;i<10&&b.targets().length;i++)b.deal(u,b.pick(b.targets()),u.param('ultimate','03',1)+(u.rank>=6?.8:0),{label:'开辟之星',breakPower:2})
  })
  u.state.gold=0;b.energy(u,5)
 }}
})
defineSystem({
 ready(b){for(const v of b.living())if(v.gear.cone==='23062')b.buff(v,'王之娱乐',v.lc[3],{kingCd:100*v.lc[4]})},
 on(b,event,{unit:v}){if(event==='ultimate'&&v.gear.cone==='23062')b.buff(v,'王之娱乐',v.lc[3],{kingCd:100*v.lc[4]})},
 stats(b,v,p){p.cd+=Math.max(0,...b.living().map(a=>a.buffs.find(f=>f.mods.kingCd)?.mods.kingCd||0))},
 hit(b,{u,tag,s}){if(tag==='终结技'&&u.gear.cone==='23062')s.dmg+=100*Math.min(u.lc[5],u.lc[2]*u.energyPaid)}
})
