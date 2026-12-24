function chooseDancer(b,u){
 const others=b.living().filter(v=>v!==u)
 u.partner=others.find(v=>v.tech&&v.role.attackTech)||others.sort((a,c)=>b.stat(c).be-b.stat(a).be)[0]
 u.state.dancer=u.partner?.uid||null
}
function partner(u,v){return u===v||u.partner===v}
function field(b,u){b.world.preBreak=true;u.state.field=u.param('skill','02',1)}
function implant(b,u,turns){
 for(const e of b.targets()){
  b.buff(e,'败谢',turns,{defDown:100*u.param('ultimate','03',2)},u)
  for(const element of new Set([u.element,u.partner?.element].filter(Boolean)))b.implant(u,e,element,turns,'败谢')
 }
}
function grant(b,u,turns){
 const amount=.24*b.stat(u,true).be+50
 for(const v of b.living())if(v!==u)b.buff(v,'又一场葬礼',turns,{be:amount},u,['be'])
}
function volley(b,u){
 b.enqueue(u,'追加攻击','谁在害怕康士坦丝？',()=>{
  if(!(u.state.volleyCount++%2))b.sp(1)
  if(u.rank>=4)for(const e of b.targets())b.buff(e,'大丽花 · 易伤',2,{vul:12},u)
  if(u.rank>=6)for(const v of b.living())if(partner(u,v))b.advance(v,20)
  const p=i=>u.param('talent','04',i)
  b.strike(u,'追加攻击',()=>{
   for(let i=0;i<p(1)+(u.rank>=4?5:0)&&b.targets().length;i++)
    b.deal(u,b.pick(b.targets()),p(0),{label:'大丽花弹射',breakPower:3,superBreak:p(2)*100})
  })
  b.energy(u,2)
 },7)
}
defineRole({
 id:'1321',name:'大丽花',element:'火',path:'虚无',rank:0,maxRank:6,kit:kits['1321'],traces:{basic:6,skill:10,ultimate:10,talent:10},
 energy:130,start:65,stats:{hp:3920,atk:2020,def:1250,spd:160,cr:10,cd:68,be:240,err:119.4},
 techName:'心，是最好的坟茔',coverage:'共舞者优先主动开战的流萤，否则选择击破特攻最高的队友。固定削韧独立记账，未模拟多波重置。追击次数和受治疗刷新按各自的回合限制。',
 state:{field:0,dancer:null,volleyCount:0},
 setup(b,u){
  u.seen=new Set();u.implants=new Map()
  chooseDancer(b,u);b.energy(u,u.param('talent','04',3));grant(b,u,1)
  if(u.tech)field(b,u)
  if(u.rank>=2)implant(b,u,3)
 },
 onDefeat(b,u){b.world.preBreak=false},
 modifiers(b,u,v,p){
  if(u.rank>=2)p.pen+=20
  if(u.state.field)p.efficiency=(p.efficiency||0)+100*u.param('skill','02',2)
  if(u.rank>=1||partner(u,v))p.superBreak=(p.superBreak||0)+100*u.param('talent','04',4)+(u.rank>=1&&partner(u,v)?40:0)
  if(u.rank>=6&&partner(u,v))p.be+=150
 },
 on(b,u,event,x){
  const v=x.unit,s=u.state
  if(event==='death'&&v===u.partner)chooseDancer(b,u)
  if(event==='turnStart'&&v===u&&!x.extra){
   u.triggered=false
   if(s.field&&!--s.field)b.world.preBreak=false
  }
  if(['healed','shield'].includes(event)&&v===u&&x.from!==u&&u.lastGrant!==b.turnIndex){
   u.lastGrant=b.turnIndex;grant(b,u,3)
  }
  if(event==='attackStart')u.implants.set(v,new Set())
  if(event==='weakness'){
   b.buff(v,'弃旧，恋新',2,{spd:v.white.spd*.3},u)
   if(v.element==='火')u.implants.get(v)?.add(x.enemy)
  }
  if(event!=='attackEnd')return
  const added=u.implants.get(v)
  if(added?.size){
   for(const e of added)b.shave(v,e,20,{fixed:true,element:'火'})
   b.energy(v,Math.max(0,Math.min(v.maxEnergy*.1,v.maxEnergy*.5-v.energy)),true)
  }
  u.implants.delete(v)
  if(u.rank>=1&&partner(u,v))for(const e of x.enemies)if(!u.seen.has(e)){
   u.seen.add(e);b.shave(v,e,Math.max(10,Math.min(300,e.maxTough*.25)),{fixed:true,ignoreWeakness:true})
  }
  if(v===u.partner&&x.enemies.size&&!u.triggered){u.triggered=true;volley(b,u)}
 },
 basic:basicAttack('拨弄…记忆绽开裂隙'),
 skill:{name:'舔舐…背叛伸出火舌',kind:'战技',run(b,u){
  b.pay(u);field(b,u);const t=b.main()
  b.strike(u,'战技',()=>{for(const e of b.targets())if(Math.abs(t.slot-e.slot)<=1)b.deal(u,e,u.param('skill','02'),{label:'背叛伸出火舌',breakPower:10})})
  b.energy(u,30)
 }},
 ultimate:{name:'沉溺…飞灰邀入墓床',run(b,u){
  b.strike(u,'终结技',()=>{
   implant(b,u,u.param('ultimate','03',1))
   const ts=b.targets()
   for(const e of ts)b.deal(u,e,u.param('ultimate','03')/ts.length,{label:'飞灰邀入墓床',breakPower:20})
  });b.energy(u,5)
 }}
})
