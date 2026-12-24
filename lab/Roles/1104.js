defineRole({
 id:'1104',name:'杰帕德',path:'存护',element:'冰',rank:0,maxRank:6,kit:kits['1104'],traces:{basic:6,skill:10,ultimate:10,talent:10},
 energy:100,start:50,stats:{hp:3600,atk:1550,def:3000,spd:121,cr:5,cd:50,dmg:22.4,ehr:25,err:119.4},
 techName:'有情之证',state:{revived:false,defToAtk:0},
 coverage:'护盾覆盖统一护盾池，并按受盾角色通常回合计时。战意在各次杰帕德回合开始时取当时防御力。六魂立即行动以100%行动提前模拟。',
 shieldAll(b,u,n,flat,turns){
  const p=b.stat(u),amount=(p.def*n+flat)*(1+(p.shieldBonus||0)/100)
  for(const v of b.living()){
   v.state.marchTaunt=false;v.state.marchSkillOwner=null;v.state.shieldTurns=0;v.shield=amount;v.state.gepShieldUntil=v.turn+turns
   b.emit('shield',{unit:v,from:u})
  }
 },
 setup(b,u){if(u.tech)u.role.shieldAll(b,u,.24,150,2)},
 modifiers(b,u,v,p){
  if(u.rank>=4)p.effectRes+=20
  if(v!==u)return
  p.aggro=(p.aggro||0)+300;p.atk+=u.state.defToAtk
 },
 on(b,u,event,x){
  if(event==='thaw'&&u.rank>=2&&x.freeze?.unit===u&&x.unit.hp>0)b.buff(x.unit,'余寒',1,{slow:20},u)
  if(event==='turnStart'&&x.unit===u)u.state.defToAtk=b.stat(u).def*.35
  if(event==='turnEnd'&&!x.extra&&x.unit.state.gepShieldUntil===x.unit.turn){
   delete x.unit.state.gepShieldUntil;x.unit.shield=0
  }
  if(event==='lethal'&&x.unit===u&&!u.state.revived){
   u.state.revived=true;x.prevent=true;x.restore=u.base.hp*(u.param('talent','04')+(u.rank>=6?.5:0));x.source=u
   if(u.rank>=6)b.advance(u,100)
   b.energy(u,u.maxEnergy,true)
  }
 },
 basic:basicAttack('一意之拳'),
 skill:{name:'震慑之击',kind:'战技',run(b,u){
  b.pay(u);const e=b.main();b.strike(u,'战技',()=>{
   b.deal(u,e,u.param('skill','02'),{label:'震慑之击',breakPower:20})
   if(e?.hp>0&&b.random('冻结')<(u.param('skill','02',1)+(u.rank>=1?.35:0))*(1+(b.stat(u).ehr||0)/100)*(1-(e.effectRes||0)/100)){
    e.frozen=true;e.freezeHit={unit:u,n:u.param('skill','02',3)}
   }
  });b.energy(u,30)
 }},
 ultimate:{name:'永屹之壁',allies:true,run(b,u){
  for(const v of b.living())b.emit('targetAlly',{unit:u,target:v,kind:'终结技',group:true})
  u.role.shieldAll(b,u,u.param('ultimate','03'),u.param('ultimate','03',2),u.param('ultimate','03',1));b.energy(u,5)
 }}
})
