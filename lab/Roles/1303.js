// 阮·梅 0–6 魂。战技「弦外音」全队增伤与 +50% 弱点击破效率，终结技结界全属性抗穿与一魂无视防御。
const trace=(u,k)=>!u.disabledTraces?.includes(k)
function castSkill(b,u,free=false){
 if(!free)b.pay(u)
 u.state.overtone=u.param('skill','02',2)
 b.energy(u,30)
 b.note('阮·梅 · 弦外音持续 '+u.state.overtone+' 回合')
}
defineRole({
 ...importedProfiles['1303'],
 traceNodes:['物体呼吸中','日消遐思长','落烛照水燃'],
 stats:{hp:3900,atk:1800,def:1200,spd:150,cr:5,cd:50,be:180,err:119.4},
 techName:'拭琴抚罗袂',
 coverage:'涵盖全队 20% 击破特攻、弦外音增伤与 +50% 弱点击破效率、天赋 10% 提速与弱点击破冰附伤、结界 25% 全属性抗穿、残梅绽与 1/2/4/6 魂效果。',
 state:{overtone:0,field:0},
 fields:{overtone:['弦外音',3],field:['结界',3]},
 setup(b,u){
   if(u.tech)b.enqueue(u,'秘技',u.role.techName,()=>castSkill(b,u,true),0)
 },
 modifiers(b,u,v,p,mark){
   if(trace(u,'物体呼吸中'))p.be+=20
   if(v!==u)p.spd+=v.white.spd*u.param('talent','04',0)
   if(u.state.overtone>0){
     const base=u.param('skill','02',0)*100
     let extra=0
     if(trace(u,'落烛照水燃')){
       let be=p.be
       if(v!==u&&!u._rm){u._rm=true;be=b.stat(u,true).be;u._rm=false}
       extra=Math.min(36,Math.max(0,Math.floor((be-120)/10))*6)
     }
     p.dmg+=base+extra
     p.efficiency=(p.efficiency||0)+u.param('skill','02',1)*100
     mark?.('弦外音',u)
   }
   if(u.state.field>0){
     p.pen+=u.param('ultimate','03',0)*100
     if(u.rank>=1)p.ignore+=20
     mark?.('摇花缎水',u)
   }
 },
 modifyHit(b,u,{e,o,v}){
   if(u.rank>=2&&e.tough<=0&&o.type==='直伤'){
     // E2: +40% ATK when attacking weakness-broken enemies (approximated via atk buff)
     o.extraAtk=(o.extraAtk||0)+v.white.atk*.4
   }
 },
 on(b,u,event,x){
   if(event==='turnStart'&&x.unit===u&&!x.extra){
     if(u.state.overtone>0)u.state.overtone--
     if(u.state.field>0)u.state.field--
     if(trace(u,'日消遐思长'))b.energy(u,5,false,'日消遐思长')
   }
   if(event==='attackEnd'&&u.state.field>0&&b.living().includes(x.unit)){
     for(const e of x.enemies||[])if(e.hp>0&&!e.state.plum){
       e.state.plum=true
       b.buff(e,'残梅绽',999,{},u)
     }
   }
   if(event==='enemyTurnStart'&&x.unit.state?.plum&&x.unit.tough<=0){
     const e=x.unit
     e.state.plum=false
     e.buffs=e.buffs.filter(t=>t.name!=='残梅绽')
     const p=b.stat(u)
     b.advance(e,-(10+20*(p.be/100)))
     const mult=u.param('ultimate','03',4)
     b.deal(u,e,mult,{type:'击破',label:'残梅绽',element:'冰',additional:true,base:3767.5533*(.5+e.maxTough/40)*(1+p.be/100)})
   }
   if(event==='weaknessBroken'&&x.enemy){
     if(u.rank>=4)b.buff(u,'阮·梅 · 四魂',3,{be:100},u)
     const e=x.enemy,p=b.stat(u)
     const mult=u.param('talent','04',1)+(u.rank>=6?2:0)
     b.deal(u,e,mult,{type:'击破',label:'分型的螺旋',element:'冰',additional:true,base:3767.5533*(.5+e.maxTough/40)*(1+p.be/100)})
   }
 },
 auto:{
   move(b,u){
     if(u.state.overtone<=0&&b.world.sp>=1)return {move:'skill',reason:'续弦外音'}
     return {move:'basic',reason:'弦外音充足，普攻产点'}
   },
   ultimate(b,u){
     if(u.state.field>0)return {hold:true,reason:'结界仍在持续，保留终结技'}
     return {order:85,reason:'展开结界提供抗穿与一魂减防'}
   }
 },
 basic:{name:'一针幽兰',kind:'普攻',run(b,u){
   b.strike(u,'普攻',()=>b.deal(u,b.main(),u.param('basic','01',0),{label:'一针幽兰',breakPower:10}))
   b.energy(u,20);b.sp(1)
 }},
 skill:{name:'慢捻抹复挑',kind:'战技',allies:true,run(b,u){
   castSkill(b,u,false)
 }},
 ultimate:{name:'摇花缎水，沾衣不摘',allies:true,run(b,u){
   u.state.field=u.param('ultimate','03',1)+(u.rank>=6?1:0)
   for(const v of b.living())b.emit('targetAlly',{unit:u,target:v,kind:'终结技',group:true})
   b.energy(u,5)
   b.note('阮·梅 · 结界持续 '+u.state.field+' 回合')
 }}
})
