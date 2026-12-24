defineRole({
 id:'1106',name:'佩拉',path:'虚无',element:'冰',rank:0,maxRank:6,kit:kits['1106'],traces:{basic:6,skill:10,ultimate:10,talent:10},
 energy:110,start:55,stats:{hp:3400,atk:1900,def:1000,spd:143,cr:12,cd:70,dmg:22.4,ehr:57,err:119.4},
 techName:'先发制人',
 coverage:'敌方负面效果按冻结与减益状态判定。战技只驱散脚本显式标记为可驱散的敌方增益，内置训练敌人没有该类增益。秘技在首个正常行动前结算。',
 debuffed(e){return e&&(e.frozen||e.buffs.some(s=>!s.beneficial))},
 damage(b,u,e,mult,label,breakPower,additional=false){
  b.deal(u,e,mult,{label,breakPower,additional,dmg:(u.state.pursuit?20:0)+(u.role.debuffed(e)?20:0)})
 },
 setup(b,u){
  if(u.tech)b.enqueue(u,'秘技','先发制人',()=>{
   const enemies=b.targets(),e=b.pick(enemies,'先发制人目标')
   u.role.damage(b,u,e,.8,'先发制人',20)
   for(const v of enemies)if(v.hp>0&&b.random('先发制人减防 · '+v.name)<
    (1+(b.stat(u).ehr||0)/100)*(1-(v.effectRes||0)/100))
    b.buff(v,'先发制人',2,{defDown:20},u)
  })
 },
 modifiers(b,u,v,p){p.ehr=(p.ehr||0)+10},
 on(b,u,event,x){
  if(event==='kill'&&u.rank>=1)b.energy(u,5)
  if(event==='attackEnd'&&x.unit===u){
   const targets=[...x.enemies].filter(e=>u.role.debuffed(e))
   if(targets.length)b.energy(u,u.param('talent','04'))
   if(u.rank>=6)for(const e of targets)u.role.damage(b,u,e,.4,'疲弱追击',0,true)
   u.state.pursuit=false
  }
 },
 basic:{name:'冰点射击',kind:'普攻',run(b,u){
  b.strike(u,'普攻',()=>u.role.damage(b,u,b.main(),u.param('basic','01'),'冰点射击',10))
  b.energy(u,20);b.sp(1)
 }},
 skill:{name:'低温妨害',kind:'战技',run(b,u){
  b.pay(u)
  const e=b.main()
  let removed=0
  b.strike(u,'战技',()=>{
   e.buffs=e.buffs.filter(s=>{
    if(!s.beneficial||s.dispellable===false||removed>=u.param('skill','02',1))return true
    removed++;return false
   })
   if(removed&&u.rank>=2)b.buff(u,'疾进不止',2,{spd:u.white.spd*.1})
   if(u.rank>=4&&b.random('完全剖析')<(1+b.stat(u).ehr/100)*(1-(e.effectRes||0)/100))
    b.buff(e,'完全剖析',2,{冰ResDown:12},u)
   u.role.damage(b,u,e,u.param('skill','02'),'低温妨害',20)
  })
  if(removed)u.state.pursuit=true
  b.energy(u,30)
 }},
 ultimate:{name:'领域压制',run(b,u){
  b.strike(u,'终结技',()=>{for(const e of b.targets()){
   if(b.random('通解 · '+e.name)<u.param('ultimate','03')*(1+(b.stat(u).ehr||0)/100)*(1-(e.effectRes||0)/100))
    b.buff(e,'通解',u.param('ultimate','03',2),{defDown:u.param('ultimate','03',1)*100},u)
   u.role.damage(b,u,e,u.param('ultimate','03',3),'领域压制',20)
  }});b.energy(u,5)
 }}
})
