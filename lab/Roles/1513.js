{
const cheers='举杯！敬炽烈一夏'
const allIn='All in！敬炽烈一夏'
const extraName='旧梦淘金'
const talent=(u,i)=>u.param('talent','04',i)
const ascTrace=(b,u,i)=>u.param('show','29',i,b.world.ascTier>=2?[0,.25,2,2][i]:[0,.15,1,1][i])
const ascSolo=(b,u)=>b.world.asc&&u.wave.partners.length===1&&u.wave.partners[0].id==='1511'
const followMode=(b,u)=>u.wave.partners.length===0||ascSolo(b,u)
const alwaysEnhanced=u=>u.rank>=6&&u.state.shows>=2
const basicTriggered=tag=>['普攻','强化普攻','战技','强化战技','终结技'].includes(tag)

function gainHeat(b,u,n){
 const s=u.state,before=s.heat
 const max=u.rank>=2?50:talent(u,3)
 s.heat=Math.min(max,s.heat+n)
 if(s.heat>before)b.note('热意 +'+(s.heat-before))
 const step=talent(u,0),last=u.rank>=1?max:step
 for(let threshold=step;threshold<=last;threshold+=step){
   if(before>=threshold||s.heat<threshold)continue
   b.enqueue(u,'欢愉技',cheers,()=>waveShow(b,u,talent(u,4),true),4)
 }
}

function waveShow(b,u,n,extra=false){
 const s=u.state
 const enhanced=alwaysEnhanced(u)||(!extra&&s.upgrade>0)
 const label=enhanced?allIn:cheers,code=enhanced?'21':'20'
 const param=i=>u.param('show',code,i)
 const bounces=param(enhanced?2:1)
 const heat=enhanced?s.heat:0
 if(enhanced&&!extra){s.upgrade=0;s.heat=0}
 b.action.label=label
 if(extra)b.emit('showStart',{unit:u,n})
 b.emit('waveShow',{unit:u,enhanced})
 b.strike(u,followMode(b,u)?'欢愉追击':'欢愉技',()=>{
   for(const e of b.targets())elHit(b,u,e,param(0),label,{points:n,breakPower:enhanced?20:10})
   for(let i=0;i<bounces&&b.targets().length;i++)
     elHit(b,u,b.pick(b.targets(),'欢愉技弹射'),param(enhanced?3:2),label+' · 弹射',{points:n,breakPower:enhanced?5:10/3})
   for(let i=0;i<heat&&b.targets().length;i++)
     elHit(b,u,b.pick(b.targets(),'热意弹射'),param(1),label+' · 热意',{points:n,breakPower:5})
 })
 b.energy(u,5)
 if(extra)s.upgrade=1
 s.shows=Math.min(2,s.shows+1)
 if(u.rank>=2)gainHeat(b,u,4)
}

defineRole({
 id:'1513',name:'砂金·戏浪',path:'欢愉',element:'量子',rank:0,maxRank:6,order:156,
 kit:kits['1513'],traces:maxTraces,energy:130,start:65,extraGoodTurns:1,
 stats:{hp:3331,atk:1856,def:1218,spd:160.2,cr:92,cd:124,dmg:38.8,el:10,err:119.4},
 techName:'于静水掀起风浪',
 coverage:'按每次完整攻击计算热意和阿哈加速。同一波跨过多个星魂阈值时依次排入天赋欢愉技。三赌牌局复用全队升格的爽点结算，秘技按主动开战处理。',
 fields:{heat:['热意',50],upgrade:['强化欢愉技待用',1],gold:['旧梦淘金触发次数',6],shows:['六魂预热次数',2]},
 state:{heat:0,upgrade:0,gold:0,shows:0},
 setup(b,u){
   u.wave={partners:b.party.filter(v=>v!==u&&v.role.path==='欢愉')}
 },
 modifiers(b,u,v,p){
   if(u.wave?.partners.length)p.el+=20
   if(u.wave&&ascSolo(b,u))p.spd+=v.white.spd*ascTrace(b,u,1)
   if(v===u){
     if(u.wave?.partners.length)p.el+=80
     if(p.spd>=140)p.el+=30+Math.min(200,Math.floor(p.spd-140))
     p.cd+=48
     if(u.rank>=1)p.pen+=24
     if(u.rank>=6)p.amplify+=25
   }
 },
 onDefeat(b,u){b.world.ahaExtraSpeed=0},
 on(b,u,event,x){
   if(event==='boot'&&u.tech)b.enqueue(u,'秘技',u.role.techName,()=>{
     b.strike(u,'秘技',()=>{
       for(const e of b.targets())b.deal(u,e,u.param('tech','07',0,1),{label:u.role.techName,breakPower:20})
     })
     gainHeat(b,u,u.param('tech','07',1,2))
     b.charge(b,u,u.param('tech','07',2,20))
   },0)
   if(event==='showEnd')b.world.ahaExtraSpeed=0
   if(x.unit===u||!b.party.includes(x.unit))return
   // 非攻击型技能只触发旧梦淘金，不触发「队友施放攻击后」。
   const cast=event==='ultimateEnd'?'终结技':event==='moveEnd'?x.move.kind:null
   if(cast&&basicTriggered(cast)&&u.state.gold<6&&!b.action.attacks.some(a=>a.actor===x.unit.name&&a.tag===cast)){
     u.state.gold++
     for(const v of b.living())b.buff(v,extraName,3,{cd:48},u)
     gainHeat(b,u,2)
   }
   if(event!=='attackEnd')return
   const s=u.state,solo=followMode(b,u),asc=ascSolo(b,u)
   const gold=s.gold<6&&(basicTriggered(x.tag)||b.isFollow(x.tag))
   if(gold){
     s.gold++
     for(const v of b.living())b.buff(v,extraName,3,{cd:48},u)
   }
   gainHeat(b,u,talent(u,6)+(gold?2:0)+(asc?ascTrace(b,u,2):0))
   b.joy(talent(u,6)+(solo?1:0)+(asc?ascTrace(b,u,3):0))
   if(solo){
     b.charge(b,u,2)
     b.world.ahaExtraSpeed=(b.world.ahaExtraSpeed||0)+25
   }
 },
 basic:basicAttack('激流，正中红心'),
 skill:{kind:'战技',name:'绝杀，热砂沸腾',run(b,u){
   b.pay(u);u.state.gold=0
   if(u.rank>=4)for(const v of b.living())b.buff(v,'四魂 · 无视防御',3,{ignore:18},u)
   b.strike(u,'战技',()=>{
     for(const e of b.targets())b.deal(u,e,u.param('skill','02'),{label:'绝杀，热砂沸腾',breakPower:10})
     if(u.state.good>0)for(const e of b.targets())elHit(b,u,e,talent(u,1),'抛注，听深渊回响')
   })
   b.joy(u.param('skill','02',1));gainHeat(b,u,u.param('skill','02',2))
   b.energy(u,30)
 }},
 ultimate:{name:'胜局，凌越飓浪之上',run(b,u){
   b.buff(u,'凌越飓浪',u.param('ultimate','03',4),{spd:u.white.spd*u.param('ultimate','03',3)})
   b.strike(u,'终结技',()=>{
     for(const e of b.targets())b.deal(u,e,u.param('ultimate','03'),{label:'胜局，凌越飓浪之上',breakPower:20})
     if(u.state.good>0)for(const e of b.targets())elHit(b,u,e,talent(u,2),'抛注，听深渊回响')
   })
   b.joy(u.param('ultimate','03',2));gainHeat(b,u,u.param('ultimate','03',1))
   b.energy(u,5)
 }},
 show:{name:(b,u)=>alwaysEnhanced(u)||u.state.upgrade?allIn:cheers,run:(b,u,n)=>waveShow(b,u,n)}
})
}
