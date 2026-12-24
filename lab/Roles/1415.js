defineRole({
 id:'1415',name:'昔涟',path:'记忆',element:'冰',rank:0,maxRank:6,kit:kits['1415'],
 traces:{basic:6,skill:10,ultimate:10,talent:10,memoSkill:6,memoTalent:6},
 energy:0,start:0,stats:{hp:6710,atk:1480,def:1170,spd:181,cr:49,cd:147},
 techName:'西风尽头，宁谧永恒',
 coverage:'追忆按队友行动及忆灵技能事件累计。德谬歌依次赐福遐蝶、长夜月、风堇、昔涟，之后自动攻击。其余角色仅使用通用增伤。结界真伤归原输出者，忽略溢出击杀伤害的追加。未模拟领域冲突与驱散。',
 state:{memory:0,field:0,demi:0,story:0,songs:0,dances:0,poems:0},
 fields:{memory:['追忆',27]},
 setup(b,u){
  u.future=new Set(b.party);u.voices=new Set();u.poets=new Set()
  const n=b.party.filter(v=>v!==u&&(v.role.path==='记忆'||Number(v.id)>=1400&&Number(v.id)<=1415)).length
  u.role.gain(u,[0,2,3,6][Math.min(3,n)]+(u.rank>=2?12:0))
  if(u.tech)u.state.field=u.param('skill','02',1)
 },
 gain(u,n){u.state.memory=Math.min(27,u.state.memory+n)},
 modifiers(b,u,v,p,mark){
  if(u.state.field)mark?.('来世的乐土',u,u.state.field,'对仍存活的目标追加本段非真实伤害的 '+Number(((u.param('skill','02')+(u.rank>=2?.06*Math.min(4,u.state.poems):0))*100).toFixed(3))+'% 真实伤害。')
  p.dmg+=100*u.param('talent','04',1)
  if(u.rank>=6&&u.state.songs)p.ignore+=20
  if(v===u&&u.state.demi){
   p.cr+=100*u.param('ultimate','03',2)
   p.hp+=v.white.hp*u.param('memoTalent','m03')
  }
 },
 share(b,u,v,p){
  const spd=b.stat(u,true).spd
  if(spd>=180){
   p.dmg+=20
   if(u===v)p.pen+=Math.min(60,Math.floor(spd-180))*2
  }
 },
 on(b,u,event,x){
  const s=u.state,v=x.unit
  if(event==='damage'&&s.field&&x.hit.type!=='真实'&&x.enemy.hp>0&&x.hit.value>0){
   b.deal(v,x.enemy,u.param('skill','02')+(u.rank>=2?.06*Math.min(4,s.poems):0),
    {type:'真实',base:x.hit.value,label:'来世的乐土',additional:true})
  }
  if(v===u){
   if(event==='turnStart'&&!x.extra&&!s.demi&&s.field)s.field--
   if(event==='moveEnd'||event==='ultimateEnd')u.future=new Set(b.living())
   return
  }
  if(!b.party.includes(v))return
  const memo=event==='memoAction'||event==='attackStart'&&x.tag==='忆灵技'
  if(memo||((event==='moveStart'||event==='ultimate')&&u.future.delete(v))){
   u.role.gain(u,u.param('talent','04'))
   u.voices.add(v.uid+(memo?'忆灵':'角色'))
  }
 },
 dance(b,u,story){
  const s=u.state
  if(story){
   s.songs++
   if(u.rank>=1)u.role.gain(u,6)
   if(u.rank>=6&&s.songs>=2)for(const v of b.living())b.advance(v,24)
  }
  const base=b.stat(u).hp,extra=story&&u.rank>=1?12:0
  b.strike(u,'忆灵技',()=>{
   for(const e of b.targets())b.deal(u,e,u.param('memoSkill','m01'),{base,label:'花与箭的舞曲',breakPower:10})
   if(s.selfPoem)for(let i=0;i<u.voices.size+extra&&b.targets().length;i++){
    const n=u.param('memoSkill','m26')+(u.rank>=4?.06*Math.min(24,s.dances):0)
    b.deal(u,b.pick(b.targets(),'真我弹射'),n,{base,label:'献予「真我」之诗',breakPower:5})
   }
  })
  s.dances++
 },
 poem(b,u){
  const s=u.state,order=['1407','1413','1409','1415']
  const list=b.available(),targets=list.filter(t=>!u.poets.has(t))
  const v=b.chooseAlly(targets,order.map(id=>targets.find(t=>t.id===id)).find(Boolean)||targets[0])
  for(const t of list)if(t.id==='1409'&&u.poets.has(t))t.state.sky=2
  if(!v){u.role.dance(b,u,false);return}
  u.poets.add(v);s.poems=u.poets.size
  b.note('德谬歌赐福 · '+v.name)
  if(v.id==='1407')v.state.lifePoem=true
  else if(v.id==='1413')v.state.years=true
  else if(v.id==='1409'){v.state.sky=2;b.energy(v,24,true)}
  else if(v===u)s.selfPoem=true
  else b.buff(v,'此诗，献予一切生命',2,{dmg:100*u.param('memoSkill','m02',1)},u)
  b.emit('memoAction',{unit:u})
 },
 basic:{kind:'普攻',name:'看，希望的起始！',run(b,u){
  u.role.gain(u,1)
  b.strike(u,'普攻',()=>b.deal(u,b.main(),u.param('basic','01'),{base:b.stat(u).hp,label:'看，希望的起始！',breakPower:10}))
  b.sp(1)
 }},
 skill:{kind:'战技',name:'盛放吧，来世的乐土',run(b,u){
  b.pay(u);u.role.gain(u,u.param('skill','02',2));u.state.field=u.param('skill','02',1)
 }},
 enhanced:{kind:'普攻',name:'向着爱与明天♪',ready:(b,u)=>!!u.state.demi,run(b,u){
  const p=i=>u.param('basic','08',i),base=b.stat(u).hp
  u.role.gain(u,p(1))
  b.strike(u,'普攻',()=>{
   b.deal(u,b.main(),p(2),{base,label:'向着爱与明天♪',breakPower:10})
   for(const e of b.targets())b.deal(u,e,p(0),{base,label:'向着爱与明天♪',breakPower:10})
  })
 }},
 ultimate:{name:'诗的「◦」誓约的「∞」',ready:(b,u)=>u.state.memory>=(u.state.demi?12:24),run(b,u){
  const s=u.state,first=!s.demi
  s.memory-=first?24:12
  if(first){
   s.demi=1;s.field=1;s.story++
   b.emit('summon',{unit:u})
   for(const v of b.living()){
    if(u.rank>=6)b.advance(v,100)
    if(v===u)continue
    if(v.id==='1407')v.state.bud=Math.max(v.state.bud,34000)
    else if(v.maxEnergy)b.energy(v,v.maxEnergy,true)
   }
  }else b.action.label='一如初见的重逢'
  s.story++
  b.enqueue(u,'忆灵技','此诗，献予一切生命',()=>{
   u.role.poem(b,u)
   if(s.story>=3&&s.selfPoem){
    s.story=0
    b.enqueue(u,'忆灵技','献予「真我」之诗',()=>u.role.dance(b,u,true),2)
   }
  },1)
 }}
})
