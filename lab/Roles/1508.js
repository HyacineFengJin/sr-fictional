function haste(b,u){b.buff(u,'远坂凛 · 加速',3,{spd:u.white.spd*.2})}
defineRole({
 id:'1508',name:'远坂凛',element:'量子',path:'智识',rank:0,maxRank:6,energy:160,start:80,
 kit:kits['1508'],traces:{basic:6,skill:10,ultimate:10,talent:10},techName:'转换充能',
 stats:{hp:3000,atk:3000,def:1000,spd:100,cr:70,cd:150},
 coverage:'按实际恢复的战技点结算宝石。未接入 Archer 连携与影子宝石以外的特殊战技点替代物。',
 state:{gems:0,shadow:0},
 setup(b,u){
  b.world.spMax+=2
  u.state.gems=u.param('talent','04')+(u.tech?10:0)
  haste(b,u)
 },
 modifiers(b,u,v,p){
  if(v===u||v.name==='Archer'){p.atk+=v.white.atk*1.5;p.pen+=15}
  if(v===u&&u.rank>=6)p.pen+=20
 },
 modifyHit(b,u,{tag,s,o,u:v}){
  if(u.rank>=2&&tag==='战技'){if(v===u)s.dmg+=30;o.mult=(o.mult??1)*1.3}
 },
 on(b,u,event,x){
  if(event==='spent'&&x.used==='sp'||event==='spGain'&&x.unit){
   const v=x.unit
   u.state.gems+=event==='spent'?1:x.amount
   const layers=v===u&&u.rank>=4&&v.buffs.some(z=>z.name==='宝石魔术'&&z.by===u.uid)?2:1
   b.buff(v,'宝石魔术',2,{cd:layers*100*u.param('talent','04',2)},u)
  }
 },
 basic:basicAttack('八极拳'),
 skill:{name:'宝石剑•泽尔里奇',kind:'战技',run(b,u){
  b.pay(u)
  b.strike(u,'战技',()=>b.deal(u,b.main(),u.param('skill','02'),{label:'宝石剑',breakPower:20}))
  b.energy(u,30)
 }},
 enhanced:{name:'第二魔法实验',kind:'战技',ready:(b,u)=>u.state.shadow>0||u.state.gems>=15||b.world.sp>=7,run(b,u){
  const s=u.state,p=i=>u.param('skill','09',i),shadow=s.shadow
  if(!shadow)while(b.world.sp>p(3)){b.pay(u);s.gems+=p(4)}
  let spent=0
  b.strike(u,'战技',()=>{
   for(const e of b.targets())b.deal(u,e,p(0),{label:'第二魔法实验',breakPower:20})
   for(let i=0;i<p(5)&&spent+p(1)<=(shadow||s.gems)&&b.targets().length;i++){
    spent+=p(1)
    b.deal(u,b.pick(b.targets()),p(2),{label:shadow?'影子宝石':'宝石能量',breakPower:2})
   }
  })
  if(!shadow)s.gems-=spent
  s.shadow=!shadow&&u.rank>=1&&spent>=30?spent:0
  b.note('消耗'+(shadow?'影子宝石':'宝石能量')+' '+spent+'，剩余宝石能量 '+s.gems)
  haste(b,u);b.energy(u,30)
 }},
 ultimate:{name:'山脉震撼•明星之薪',run(b,u){
  u.state.gems+=12+(u.rank>=6?24:0)
  b.sp(1)
  const main=b.main(),p=i=>u.param('ultimate','03',i)
  b.strike(u,'终结技',()=>{
   for(const e of b.targets()){
    b.buff(e,'明星之薪',3,{vul:p(4)*100},u)
    b.deal(u,e,p(e===main?0:1),{label:'明星之薪',breakPower:e===main?30:20})
   }
  })
  b.energy(u,5)
  if(u.rank>=6)b.extraTurn(u,'这次没掉链子！')
 }}
})
defineSystem({
 on(b,event,x){
  if(!['turnStart','spent'].includes(event)||!b.party.some(a=>a.gear.cone==='23061'))return
  if(event==='turnStart')x.unit.state.crownSpent=0
  if(event==='spent'&&x.used==='sp'){
   const s=x.unit.state
   s.crownSpent=(s.crownSpent||0)+1
   for(const v of b.living())if(v.gear.cone==='23061'&&s.crownSpent>=v.lc[2])b.buff(v,'闪耀王冠',v.lc[3],{crown:1})
  }
 },
 stats(b,v,p){
  const holders=b.living().filter(a=>a.gear.cone==='23061'&&a.buffs.some(f=>f.mods.crown))
  if(holders.length)p.ignore+=100*Math.max(...holders.map(a=>a.lc[4]))
 },
 hit(b,{u,tag,s}){if(tag==='战技'&&u.gear.cone==='23061'&&u.buffs.some(f=>f.mods.crown))s.dmg+=100*u.lc[1]}
})
