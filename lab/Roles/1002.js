defineRole({
 id:'1002',name:'丹恒',path:'巡猎',element:'风',rank:0,maxRank:6,kit:kits['1002'],traces:{basic:6,skill:10,ultimate:10,talent:10},
 energy:100,start:50,stats:{hp:2950,atk:2700,def:850,spd:134,cr:68,cd:135,dmg:38.8},
 techName:'破敌锋芒',state:{penReady:false,penActive:false,nextPen:0},
 coverage:'战技合并为一段，只判定一次暴击与减速。穿透由支持目标事件的我方技能触发，冷却按丹恒通常回合计。终结技击杀的立即行动以100%行动提前模拟。',
 hit(b,u,e,n,o){b.deal(u,e,n,{...o,cr:u.rank>=1&&e?.hp>=e.base.hp*.5?12:0})},
 setup(b,u){if(u.tech)b.buff(u,'破敌锋芒',3,{atk:u.white.atk*.4})},
 modifiers(b,u,v,p){
  if(v!==u)return
  if(u.state.penActive)p.pen+=u.param('talent','04')*100
  if(u.hp<=u.base.hp*.5)p.aggro=(p.aggro||0)-50
 },
 on(b,u,event,x){
  const s=u.state
  if(event==='targetAlly'&&x.target===u&&u.turn>=s.nextPen){
   s.penReady=true;s.nextPen=u.turn+u.param('talent','04',1)-(u.rank>=2?1:0)
   b.note('寸长寸强 · 下一次攻击提高风抗穿透')
  }
  if(x.unit!==u)return
  if(event==='attackStart'&&s.penReady){s.penReady=false;s.penActive=true}
  if(event==='attackEnd'){
   if(u.rank>=4&&x.tag==='终结技'&&[...x.enemies].some(e=>e.hp<=0))b.advance(u,100)
   s.penActive=false
   if(b.random('绝影')<.5)b.buff(u,'绝影',2,{spd:u.white.spd*.2})
  }
 },
 basic:{name:'云骑枪术•朔风',kind:'普攻',run(b,u){
  b.strike(u,'普攻',()=>{
   const e=b.main(),slow=e?.buffs.some(s=>s.mods.slow>0)
   u.role.hit(b,u,e,u.param('basic','01'),{label:'云骑枪术•朔风',dmg:slow?40:0,breakPower:10})
  });b.energy(u,20);b.sp(1)
 }},
 skill:{name:'云骑枪术•疾雨',kind:'战技',run(b,u){
  b.pay(u);const e=b.main(),p=i=>u.param('skill','02',i)
  b.strike(u,'战技',()=>{
   const index=b.action.hits.length
   u.role.hit(b,u,e,p(0),{label:'云骑枪术•疾雨',breakPower:20})
   const hit=b.action.hits[index]
   if(e?.hp>0&&hit?.roll*100<Math.min(100,hit.cr)&&
      b.random('疾雨减速')<p(3)*(1+(b.stat(u).ehr||0)/100)*(1-(e.effectRes||0)/100))
    b.buff(e,'疾雨减速',p(2),{slow:p(1)*100+(u.rank>=6?8:0)},u)
  });b.energy(u,30)
 }},
 ultimate:{name:'洞天幻化，长梦一觉',run(b,u){
  b.strike(u,'终结技',()=>{
   const e=b.main(),slow=e?.buffs.some(s=>s.mods.slow>0)
   u.role.hit(b,u,e,u.param('ultimate','03')+(slow?u.param('ultimate','03',1):0),{label:'洞天幻化，长梦一觉',breakPower:30})
  });b.energy(u,5)
 }}
})
