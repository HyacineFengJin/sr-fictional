// Standalone example: one reaction per enemy when its HP crosses the threshold.
defineRole({
 kit:kits['1013'],maxRank:6,traces:{basic:6,skill:10,ultimate:10,talent:10},
 coverage:'追击按各敌人首次从半血以上降至半血及以下触发。未模拟控制抵抗和转阶段重置。',
 techName:'可以优化一下',
 id:'1013',name:'黑塔',path:'智识',element:'冰',rank:0,energy:110,start:55,
 stats:{hp:3100,atk:3200,def:1000,spd:135,cr:70,cd:145,dmg:38.8},
 state:{spinCritStacks:0},
 modifiers(b,u,v,p){if(v===u&&u.rank>=2)p.cr+=3*u.state.spinCritStacks},
 setup(b,u){if(u.tech)b.buff(u,'可以优化一下',3,{atk:u.white.atk*.4})},
 on(b,u,event,x){
   if(event!=='damage'||!x.hit.attack)return
   const t=x.enemy
   if(x.old>t.base.hp*.5&&t.hp<=t.base.hp*.5){
     if(u.rank>=2)u.state.spinCritStacks=Math.min(5,u.state.spinCritStacks+1)
     b.enqueue(u,'追加攻击','还是我来吧',()=>{
       b.note(t.name+' 生命降至 50% 以下或等于 50%')
       b.strike(u,'追加攻击',()=>{for(const e of b.targets())b.deal(u,e,u.param('talent','04',1),{label:'转圈',breakPower:5,dmg:u.rank>=4?10:0})})
       b.energy(u,5)
     },5)
   }
 },
 basic:{kind:'普攻',name:'看什么看',run(b,u){
   const e=b.main(),extra=u.rank>=1&&e?.hp<=e.base.hp*.5
   b.strike(u,'普攻',()=>{
     b.deal(u,e,u.param('basic','01'),{label:'看什么看',breakPower:10})
     if(extra)b.deal(u,e,.4,{label:'落井当下石',additional:true})
   })
   b.energy(u,20);b.sp(1)
 }},
 skill:{kind:'战技',name:'一锤子买卖',run(b,u){
   b.pay(u);b.strike(u,'战技',()=>{
     for(const e of b.targets())b.deal(u,e,u.param('skill','02'),{label:'一锤子买卖',dmg:e.hp>=e.base.hp/2?25+u.param('skill','02',2)*100:0,breakPower:10})
   });b.energy(u,30)
 }},
 ultimate:{name:'是魔法，我加了魔法',run(b,u){
   b.strike(u,'终结技',()=>{for(const e of b.targets())b.deal(u,e,u.param('ultimate','03'),{label:'冰属性群攻',dmg:e.frozen?20:0,breakPower:20})})
   if(u.rank>=6)b.buff(u,'世上没人能负我',1,{atk:u.white.atk*.25})
   b.energy(u,5)
 }}
})
