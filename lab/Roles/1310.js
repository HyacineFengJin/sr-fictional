// 加强版。完全燃烧倒计时有独立行动条。
function enhanced(b,u,skill){
 const p=i=>u.param(skill?'skill':'basic',skill?'09':'08',i)
 const t=b.main(),s=u.state
 if(skill&&u.rank<1)b.pay(u)
 b.heal(u,b.stat(u).hp*(skill?.25:p(1)),u)
 s.overload=skill
 b.strike(u,skill?'强化战技':'强化普攻',()=>{
  const targets=b.targets().filter(e=>Math.abs(e.slot-t.slot)<=(skill?1:0))
  if(skill)for(const e of targets)b.implant(u,e,'火',2,'死星过载')
  for(const e of targets){
   const k=e===t?0:1,be=skill?Math.min(p(6),b.stat(u).be/100):0
   const n=skill?p(k)+p(4+k)*be:p(0)
   b.deal(u,e,n,{label:skill?'死星过载':'底火斩击',breakPower:skill&&!k?30:15})
  }
 },{skill})
 s.overload=false
 if(!skill)b.sp(1)
}
defineRole({
 id:'1310',name:'流萤',element:'火',path:'毁灭',rank:0,maxRank:6,kit:kits['1310'],traces:{basic:6,skill:10,ultimate:10,talent:10},
 energy:240,start:120,stats:{hp:3340,atk:2590,def:1040,spd:154,cr:5,cd:50,be:230},
 techName:'Δ指令-焦土陨击',attackTech:true,
 coverage:'采用加强版。强化战技给主目标与相邻目标添加弱点。每个目标合并伤害段，初次破韧时超击破按剩余削韧估算。未模拟满能量驱散。',
 state:{burn:false,delays:0,extraUsed:false},
 setup(b,u){
  const timer=u.timer={uid:u.uid+'timer',name:'完全燃烧',hp:1,speed:u.param('ultimate','03',3),gauge:10000,paused:true}
  b.addClock(timer,()=>({unit:u,kind:'倒计时',label:'完全燃烧结束',fn(){u.state.burn=false;timer.paused=true}}))
  u.energy=Math.max(u.energy,u.maxEnergy*u.param('talent','04',1))
  u.role.techWave(b,u)
 },
 techWave(b,u){
  if(u.tech)b.enqueue(u,'秘技',u.role.techName,()=>{
   b.strike(u,'秘技',()=>{
    for(const e of b.targets()){b.implant(u,e,'火',2,'焦土陨击');b.deal(u,e,2,{breakPower:20,label:'焦土陨击'})}
   })
  },0)
 },
 onDefeat(b,u){u.timer.paused=true},
 on(b,u,event,x){
  if(event==='waveStart')u.role.techWave(b,u)
  if(x.unit!==u)return
  const s=u.state
  if(event==='beforeHurt')x.amount*=1-u.param('talent','04')*(s.burn?1:Math.min(1,(1-u.hp/b.stat(u).hp)/(1-u.param('talent','04',2))))
  if(event==='turnStart'&&!x.extra)s.extraUsed=false
  if(!s.burn||!['强化普攻','强化战技'].includes(b.action?.moveKind))return
  if(event==='break'&&s.delays<3){s.delays++;b.advance(u.timer,-10)}
  if(['break','kill'].includes(event)&&u.rank>=2&&!s.extraUsed){s.extraUsed=true;b.extraTurn(u,'流萤二魂')}
 },
 modifiers(b,u,v,p){
  if(u!==v||!u.state.burn)return
  p.spd+=u.param('ultimate','03',2);p.be+=25
  p.effectRes+=100*u.param('talent','04',3)+(u.rank>=4?50:0)
  p.pen+=u.rank>=6?20:0
  if(['强化普攻','强化战技'].includes(b.action?.moveKind)){
   p.efficiency=(p.efficiency||0)+100*u.param('ultimate','03',1)+(u.rank>=6?50:0)
   if(u.rank>=1&&u.state.overload)p.ignore+=15
  }
 },
 share(b,u,v,p){
  if(v!==u)return
  p.be+=Math.max(0,Math.floor((b.stat(u,true).atk-1800)/10))*.8
  if(u.state.burn)p.superBreak=(p.superBreak||0)+(p.be>=300?150:p.be>=150?100:0)
 },
 modifyHit(b,u,x){
  if(x.u===u&&u.state.burn&&['击破','超击破'].includes(x.type)&&['强化普攻','强化战技'].includes(b.action?.moveKind))
    x.o.vul=(x.o.vul||0)+u.param('ultimate','03')*100
 },
 actions(b,u){
   return u.state.burn?['fire',...(b.world.sp>=1||u.rank>=1?['burst']:[])]:['basic',...(b.world.sp>=1?['skill']:[])]
 },
 choose(b,u){
  const pay=b.world.sp>=1
  if(!u.state.burn)return pay?u.role.skill:u.role.basic
  return pay||u.rank>=1?u.role.burst:u.role.fire
 },
 basic:basicAttack('指令-闪燃推进'),
 skill:{name:'指令-天火轰击',kind:'战技',run(b,u){
  b.pay(u);b.drain(u,b.stat(u).hp*u.param('skill','02',1),u);b.energy(u,u.maxEnergy*u.param('skill','02',2),true)
  b.strike(u,'战技',()=>b.deal(u,b.main(),u.param('skill','02'),{label:'天火轰击',breakPower:20}));b.advance(u,25)
 }},
 burst:{name:'火萤Ⅳ型-死星过载',kind:'强化战技',run:(b,u)=>enhanced(b,u,true)},
 fire:{name:'火萤Ⅳ型-底火斩击',kind:'强化普攻',run:(b,u)=>enhanced(b,u,false)},
 ultimate:{name:'火萤Ⅳ型-完全燃烧',ready:(b,u)=>!u.state.burn&&u.energy>=u.maxEnergy,run(b,u){
  u.state.burn=true;u.state.delays=0;u.timer.paused=false;u.timer.gauge=10000;b.advance(u,100);b.energy(u,5)
 }}
})
