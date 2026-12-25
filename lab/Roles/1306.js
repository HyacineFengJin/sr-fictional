// 花火（4.0 加强）0–6 魂。战技 50% 拉条、2 回合暴伤拐与 10% 全属性抗穿，终结技回 6/7 点战技点并储存溢出（上限 10），天赋耗点叠层提供敌方全体易伤与二魂减防。
const trace=(u,k)=>!u.disabledTraces?.includes(k)
const hasFish=v=>v.buffs.some(t=>t.name==='梦游鱼'||t.name==='梦游鱼 · 六魂')
defineRole({
 ...importedProfiles['1306'],
 traceNodes:['岁时记','人造花','夜想曲'],
 stats:{hp:4200,atk:1600,def:1150,spd:160,cr:5,cd:210,err:119.4},
 techName:'不可靠叙事者',
 coverage:'按 4.0 加强版（enhance=1）实装：秘技回 3 战技点与 20 能量、天赋战技点上限 +2/+3 与耗点叠层敌方全易伤（满层含谜诡 30%/32.64%）、战技 2 回合暴伤拐与 50% 拉条、行迹全队 45% 攻击与 10% 全属性抗穿、耗点回能与免耗战技、终结技回 6/7 点并记录溢出战技点（上限 10）、1/2/4/6 魂完整效果。',
 state:{cipher:0,trick:0,trickTurns:0,bank:0,freeSkill:false,turnSpent:0},
 fields:{cipher:['谜诡',3],trick:['幻相',3],bank:['溢出战技点',10]},
 setup(b,u){
   const bonusCap=u.param('talent','04',2)+(u.rank>=4?1:0)
   b.world.spMax=(b.world.spMax||b.cfg.spMax||5)+bonusCap
   if(u.rank>=1)b.buff(u,'悬置怀疑',2,{spd:u.white.spd*.15},u)
   if(u.tech)b.enqueue(u,'秘技',u.role.techName,()=>{b.sp(3);b.energy(u,20,false,'不可靠叙事者')},0)
 },
 modifiers(b,u,v,p,mark){
   if(trace(u,'夜想曲')){
     p.atk+=v.white.atk*.45
     if(hasFish(v)){
       p.pen+=10
       mark?.('夜想曲 · 抗穿',u)
     }
   }
   if(u.state.trick>0){
     const per=u.param('talent','04',1)+(u.state.cipher>0?u.param('ultimate','03',2):0)
     p.vul+=u.state.trick*per*100
     if(u.rank>=2)p.ignore+=u.state.trick*10
     mark?.('叙述性诡计',u)
   }
   if(u.state.cipher>0&&u.rank>=1){
     p.atk+=v.white.atk*.4
     mark?.('谜诡 · 一魂',u)
   }
 },
 on(b,u,event,x){
   if(event==='turnStart'&&x.unit){
     u.state.turnSpent=0
     if(x.unit===u&&!x.extra){
       if(u.state.cipher>0)u.state.cipher--
       if(u.state.trickTurns>0&&!--u.state.trickTurns)u.state.trick=0
     }
   }
   if(event==='spent'&&x.used>0){
     const maxStacks=u.param('talent','04',3)
     u.state.trick=Math.min(maxStacks,u.state.trick+x.used)
     u.state.trickTurns=u.param('talent','04',0)
     u.state.turnSpent+=x.used
     if(trace(u,'岁时记')&&x.unit&&hasFish(x.unit))b.energy(u,x.used,false,'岁时记')
     if(trace(u,'人造花')&&u.state.turnSpent>=3)u.state.freeSkill=true
   }
   if(event==='turnEnd'&&x.unit&&b.living().includes(x.unit)&&u.state.bank>0){
     const need=(b.world.spMax||5)-b.world.sp
     if(need>0){
       const give=Math.min(u.state.bank,need)
       u.state.bank-=give
       b.sp(give)
       b.note('花火 · 返还溢出战技点 +'+give)
     }
   }
 },
 auto:{
   move(b,u){
     if(u.state.freeSkill||b.world.sp>=1)return {move:'skill',reason:'战技拉条并提供暴伤与抗穿'}
     return {move:'basic',reason:'战技点不足，普攻回能产点'}
   },
   ultimate(b,u){
     if(b.world.sp<=3||u.state.cipher<=0)return {order:90,reason:'回复战技点并续谜诡'}
     return {order:60,reason:'保持谜诡与能量循环'}
   }
 },
 basic:{name:'独角戏',kind:'普攻',run(b,u){
   b.strike(u,'普攻',()=>b.deal(u,b.main(),u.param('basic','01',0),{label:'独角戏',breakPower:10}))
   b.energy(u,20+(trace(u,'岁时记')?10:0));b.sp(1)
 }},
 skill:{name:'梦游鱼',kind:'战技',allies:true,run(b,u){
   if(u.state.freeSkill){
     u.state.freeSkill=false
     b.note('花火 · 人造花免消耗战技点')
   }else b.pay(u)
   const v=b.first(u)||u
   const ratio=u.param('skill','02',0)+(u.rank>=6?.3:0)
   const cd=b.stat(u,true).cd*ratio+u.param('skill','02',1)*100
   const dur=u.param('skill','02',2)
   b.emit('targetAlly',{unit:u,target:v,kind:'战技'})
   b.buff(v,'梦游鱼',dur,{cd},u,['cd'])
   if(u.rank>=1)b.buff(u,'悬置怀疑',2,{spd:u.white.spd*.15},u)
   if(u.rank>=6&&u.state.cipher>0){
     for(const t of b.living())if(t!==v)b.buff(t,'梦游鱼 · 六魂',dur,{cd},u,['cd'])
   }
   if(v!==u)b.advance(v,u.param('skill','02',3)*100)
   b.energy(u,30)
 }},
 ultimate:{name:'一人千役',allies:true,run(b,u){
   const gain=u.param('ultimate','03',1)+(u.rank>=4?1:0)
   const cap=b.world.spMax||5
   const overflow=Math.max(0,b.world.sp+gain-cap)
   b.sp(gain)
   if(overflow>0){
     const maxBank=u.param('ultimate','03',4)
     u.state.bank=Math.min(maxBank,u.state.bank+overflow)
   }
   u.state.cipher=u.param('ultimate','03',3)
   if(u.rank>=6){
     const holder=b.living().find(t=>t.buffs.some(f=>f.name==='梦游鱼'))
     if(holder){
       const f=holder.buffs.find(f=>f.name==='梦游鱼')
       for(const t of b.living())if(t!==holder&&!hasFish(t))b.buff(t,'梦游鱼 · 六魂',f.turns,{cd:f.mods.cd},u,['cd'])
     }
   }
   for(const v of b.living())b.emit('targetAlly',{unit:u,target:v,kind:'终结技',group:true})
   b.energy(u,5)
 }}
})
