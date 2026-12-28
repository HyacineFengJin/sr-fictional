// Silver Wolf owns both the drop model and the scoring thresholds.
{
function reward(b,u){
 const s=u.state,k=b.cfg.rates
 // Relative weights are editable hypotheses. The character text only specifies the direction of the bias.
 const weights=[k.sword,k.bomb*(1+k.lowSP*(1-b.world.sp/b.world.spMax)),k.bean*(1+k.lowScore*Math.max(0,1-s.score/60))]
 const total=weights.reduce((a,x)=>a+x,0)
 if(!total)throw Error('银狼盲盒的三项权重不能全为 0')
 const n=b.random('盲盒 · 剑 / 蛋 / 豆 '+weights.map(x=>(x/total*100).toFixed(1)+'%').join(' / '))*total
 return n<weights[0]?'超超超大剑':n<weights[0]+weights[1]?'爆爆爆炸蛋':'怪怪怪味豆'
}
function box(b,u,mult=1,opening=false){
 const result=opening?'怪怪怪味豆':reward(b,u),ts=b.targets()
 if(!ts.length)return
 b.note('头号补给盲盒 · '+result)
 if(result==='怪怪怪味豆')b.joy(3)
 const before=b.total
 for(const e of ts)elHit(b,u,e,u.param('ultimate','03',2)/ts.length,result,{points:opening?99:u.state.good,mult,breakPower:10})
 if(result==='超超超大剑')b.deal(u,b.targets().sort((a,c)=>c.hp-a.hp)[0],.2,{label:'大剑追加',type:'真实',base:b.total-before})
 if(result==='爆爆爆炸蛋')b.sp(2)
}
function add(b,u,n){
 const s=u.state,g=b.world
 s.score=Math.min(g.asc?(g.ascTier===2?999:360):300,s.score+n)
 if(u.rank>=2&&s.remaining>0){
   s.milestones??=0
   while(s.score>=(s.milestones+1)*120){
     s.milestones++;s.remaining++
     b.extraTurn(u,'银狼二魂 · '+s.milestones*120+' 分')
     b.note('银狼二魂 · 达到 '+s.milestones*120+' 分，强化普攻次数 +1，获得额外回合')
   }
 }
}
function ordinary(b,u,skill){
 if(skill){b.pay(u);b.joy(5)}
 const ts=skill?b.targets():[b.main()]
 b.strike(u,skill?'战技':'普攻',()=>{
   for(const t of ts)b.deal(u,t,skill?u.param('skill','02'):u.param('basic','01'),{label:skill?'战技直伤':'普攻直伤',breakPower:10})
   if(u.state.good>0)for(const t of ts)elHit(b,u,t,u.param('talent','04',2),'顺风局')
 })
 if(!skill)b.sp(1)
}
defineRole({
 globalSkill:{
   triggered(b,s){return s.wave!=null},
   status(b,s){return (s.wave===b.wave?'本波已触发。':'本波还可触发 1 次。')+this.desc},
   name:'999安全卫士',desc:'敌方首次成功施加控制时，全队获得 1 回合防火墙，抵挡本次和期间的控制。每波一次。',
   on(b,event,x,s){
     if(event!=='beforeControl'||x.prevent||!b.foes.includes(x.from))return
     if(x.unit.buffs.some(f=>f.firewall)){x.prevent=true;return}
     if(s.wave===b.wave)return
     s.wave=b.wave;x.prevent=true
     b.note('999安全卫士 · 第 '+b.wave+' 波首次控制')
     for(const v of b.living())Object.assign(b.buff(v,'防火墙',1),{firewall:true,source:'银狼 LV.999 · 仓库技'})
   }
 },
 techName:'怪怪怪味豆',kit:kits['1506'],maxRank:6,traces:maxTraces,
 id:'1506',name:'银狼 LV.999',element:'虚数',path:'欢愉',rank:0,order:999,
 stats:{hp:kits['1506'].white[0],atk:kits['1506'].white[1],def:kits['1506'].white[2],spd:kits['1506'].white[3]},
 coverage:'盲盒掉率采用可调权重，六魂弱点按每波敌方配置结算。',
 state:{score:0,remaining:0,proc:100},fields:{score:['隐藏分',300],remaining:['强化普攻',3],proc:['盲盒触发率',100]},
 on(b,u,event,x){
   const s=u.state
   if(event==='boot'||event==='waveStart'){
     if(u.rank>=6)for(const e of b.targets()){
       e.weak=['物理','火','冰','雷','风','量子','虚数'];e.res={...e.res}
       for(const element of e.weak)e.res[element]=(e.res[element]??e.res.all??0)===0?-20:0
     }
     if(event==='waveStart')return
     add(b,u,b.world.joy)
     if(u.tech)b.enqueue(u,'秘技','怪怪怪味豆',()=>box(b,u,1,true),0)
   }
   if(event==='joy')add(b,u,x.amount)
   if(event==='charged'&&x.unit===u&&b.world.asc)add(b,u,Math.floor(x.amount*(b.world.ascTier===2?.4:.2)))
   if(event==='spent'&&s.remaining&&s.good&&b.targets().length){
     if(b.random('结界触发 · '+s.proc.toPrecision(3)+'%')*100<s.proc){
       s.proc*=.2
       b.strike(u,'特殊攻击',()=>box(b,u))
     }
   }
 },
 modifyHit(b,u,{u:dealer,s,tag,type}){
   if(u===dealer&&u.rank>=6&&tag==='强化普攻'&&type==='欢愉')s.amplify+=50
 },
 modifiers(b,u,v,p,mark){
   const s=u.state
   if(s.remaining&&u.rank>=1)p.vul=(p.vul||0)+20
   mark?.('无敌玩家',u,undefined)
   if(v!==u)return
   p.el+=(u.gear.pairs?0:10)+(p.spd>=160?50+2*Math.min(100,Math.floor(p.spd-160)):0)
   const rate=u.param('talent','04',3)*100
   const used=Math.min(s.score,Math.max(0,Math.ceil((100-p.cr)/rate-1e-9)))
   p.cr+=used*rate;p.cd+=(s.score-used)*u.param('talent','04',5)*100+(b.world.asc?40:0)
 },
 basic:{name:'拳头硬了！',kind:'普攻',run:(b,u)=>ordinary(b,u,false)},
 skill:{name:'Shoot属性大爆发',kind:'战技',run:(b,u)=>ordinary(b,u,true)},
 ultimate:{name:'无敌玩家，启动！',ready:(b,u)=>u.state.score>=60&&!u.state.remaining,run(b,u){
   const s=u.state
   s.score-=60;s.remaining=3;s.proc=100;s.milestones=0
   if(u.rank>=2){
     for(const status of u.buffs)if(!status.control&&status.turns<999)status.turns++
     for(const part of u.goodParts)part.left++
     b.note('银狼二魂 · 已有增益与好活延长 1 回合')
   }
   add(b,u,20);b.emit('selfUltimate',{unit:u});b.advance(u,100)
   if(u.rank>=1)b.note('无敌玩家 · 结界内敌方受到伤害提高 20%')
 }},
 enhanced:{name:'奖励关：狼尊时刻',kind:'强化普攻',ready:(b,u)=>u.state.remaining>0,run(b,u){
   const s=u.state,mult=1+.15*Math.min(2,Math.floor(s.score/60))
   b.note('隐藏分加成 ×'+mult+' · '+(s.good?'欢愉伤害':'攻击力直伤'))
   b.strike(u,'强化普攻',()=>{
     const type=s.good?'欢愉':'直伤'
     for(let i=1;i<=100&&b.targets().length;i++){
       b.deal(u,b.pick(b.targets(),'弹射 '+i),u.param('basic','08')/100,{label:'弹射',type,mult,breakPower:.1})
       if([33,66,99].includes(i))box(b,u,mult)
     }
     const ts=b.targets()
     for(const e of ts)b.deal(u,e,u.param('basic','08',3)/ts.length,{label:'最后一击',type,mult,breakPower:10})
   })
   if(!--s.remaining){s.score=u.rank>=1?Math.floor(s.score*.2):0;s.milestones=0;b.note(u.rank>=1?'结界结束 · 一魂保留 20% 隐藏分':'结界结束 · 清空隐藏分')}
 }},
 show:{name:(b,u)=>u.state.remaining?'崩坏级伤害演示':'殿堂级操作回放',run(b,u,n){
   if(u.state.remaining){
     b.strike(u,'欢愉技',()=>{for(let i=0;i<6&&b.targets().length;i++)elHit(b,u,b.pick(b.targets()),u.param('show','21'),'崩坏级演示',{points:n*(u.rank>=4?6:1),breakPower:10})})
     u.state.proc=100
   }else add(b,u,15)
   add(b,u,Math.min(2,Math.floor(n/20))*20)
 }}
})
}
