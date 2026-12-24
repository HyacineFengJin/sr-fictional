{
const mark='咬痕'
const diveName='冰海潜游式'
const linkName='零号连线'
const biteCap=6
const hasMark=(u,e)=>e.buffs.some(t=>t.name===mark&&t.by===u.uid)
const marked=(b,u)=>b.targets().find(e=>hasMark(u,e))
const partyAstra=b=>b.available().find(v=>v.id==='1515')

function bite(b,u,n){
 const s=u.state
 const overflow=Math.min(2-s.overflow,Math.max(0,s.bite+n-biteCap))
 s.bite=Math.min(biteCap,s.bite+n)
 if(overflow>0){s.overflow+=overflow;b.advance(u,10*overflow,u)}
}
function setMark(b,u,e){
 if(!e||hasMark(u,e))return
 for(const f of b.foes)f.buffs=f.buffs.filter(t=>t.name!==mark||t.by!==u.uid)
 b.buff(e,mark,9999,{},u)
}
function ensureMark(b,u){
 if(marked(b,u))return
 const target=b.targets().reduce((high,e)=>!high||e.hp>high.hp?e:high,b.targets().find(e=>!e.passive))
 setMark(b,u,target)
}
function blast(b,u,target,n,side,label){
 if(!target)return
 const neighbors=b.targets().filter(e=>Math.abs(e.slot-target.slot)===1)
 b.deal(u,target,n,{breakPower:20,label})
 for(const e of neighbors)b.deal(u,e,side,{breakPower:10,label})
}
function sharkAttack(b,u){
 ensureMark(b,u)
 b.strike(u,'追加攻击',()=>{
   b.deal(u,marked(b,u)||b.main(),u.param('talent','04',1),{label:'鲨牙布',breakPower:10})
 },{summon:true})
 bite(b,u,u.rank>=2?2:1)
 b.energy(u,5)
 if(u.rank>=2)u.state.sharp=1
}
function normal(b,u,linked=false){
 ensureMark(b,u)
 if(linked)bite(b,u,1)
 b.strike(u,'普攻',()=>b.deal(u,linked?(marked(b,u)||b.main()):b.main(),u.param('basic','01'),{label:'利齿修剪法',breakPower:10}))
 b.energy(u,20)
 if(!linked)b.sp(1)
}
function dive(b,u,linked=false){
 ensureMark(b,u)
 const s=u.state,target=(linked?marked(b,u):b.main())||b.main()
 const cost=linked?0:s.bite
 const main=u.param('basic','08'),side=u.param('basic','08',1)
 const bounces=linked?3:Math.max(0,cost-3)
 const bounce=linked?2:u.param('basic','08',2)
 if(!linked)s.bite=0
 setMark(b,u,target)
 u.ellen.dive={crit:s.sharp?40:0}
 s.sharp=0
 b.strike(u,'强化普攻',()=>{
   blast(b,u,target,main,side,diveName)
   for(let i=0;i<bounces;i++){
     const all=b.targets(),near=all.filter(e=>Math.abs(e.slot-target.slot)<=1)
     const e=b.pick(near.length?near:all,diveName+' · 弹射')

     b.deal(u,e,bounce,{label:diveName+' · 弹射',breakPower:5})
   }
 },{ellenDive:true})
 delete u.ellen.dive
 b.energy(u,20)
 if(u.rank>=1&&cost===biteCap)b.advance(u,25,u)
 // During Zero Link, finish the scripted dance before the shark follows up.
 if(u.rank>=2)b.enqueue(u,'追加攻击','鲨牙布 · 冰海潜游式',()=>sharkAttack(b,u),linked?5:4)
}
function feast(b,u){
 if(u.state.feast<=0||u.hp<=0)return
 u.state.feast--
 bite(b,u,6)
 b.extraTurn(u,'狂宴时刻')
}

defineRole({
 id:'1514',name:'艾莲',path:'毁灭',element:'冰',kit:kits['1514'],rank:0,maxRank:6,
 traces:{basic:6,skill:10,ultimate:10,talent:10},energy:240,start:120,
 stats:{hp:3500,atk:2390,def:1075,spd:134.6,cr:85.1,cd:158.3,dmg:53.2,err:131.4},
 techName:'狩猎巡游',
 coverage:'鲨牙布以独立的200速行动，伤害归艾莲。弹射按连线实测每次削韧 5，普通强普沿用此值。漫游模式统计可见的队友增益与队伍光环。零号连线的普攻沿用公开测试版的战技点规则，按顺序结算，策略模式允许耀嘉音在该额外回合前插入终结技。',
 fields:{bite:['咬合力',6],overflow:['溢出拉条次数',2],sharp:['鲨牙布暴伤待用',1],feast:['狂宴时刻',2]},
 state:{bite:0,overflow:0,sharp:0,feast:0},
 auto:{
   ultimate(b,u){
     const astra=partyAstra(b)
     const imminent=astra&&astra.gauge<1&&astra.state.chorus&&astra.energy<astra.maxEnergy
     return {order:astra?.state.zone?35:0,hold:!!imminent,reason:astra?'利用零号连线的额外回合衔接终结技':'能量已满'}
   }
 },
 setup(b,u){
   u.ellen={};u.summonActive=true
   const shark={gauge:10000,get hp(){return u.hp},speed:()=>u.param('talent','04')}
   b.addClock(shark,()=>({unit:u,kind:'追加攻击',label:'鲨牙布',fn(){
     shark.gauge=10000;sharkAttack(b,u)
   }}))
   bite(b,u,3)
 },
 modifiers(b,u,v,p){
   if(v!==u)return
   const active=new Set(u.buffs.filter(t=>t.by!==u.uid&&Object.values(t.mods).some(x=>x>0)).map(t=>t.by))
   for(const a of b.living()){
     if(a.id==='1515'&&(a.state.sync>0||a.state.chorus>0))active.add(a.uid)
     if(a.id==='1512'&&(a.state.members>0||a.rank>=2))active.add(a.uid)
   }
   p.cd+=64*Math.min(2,active.size)
   if(active.size>=2)p.dmg+=48
 },
 modifyHit(b,u,x){
   if(x.type!=='直伤')return
   if(['普攻','强化普攻'].includes(x.tag)&&hasMark(u,x.e))x.o.vul=(x.o.vul||0)+100*u.param('skill','02',4)
   const dive=u.ellen?.dive
   if(x.u!==u||x.tag!=='强化普攻'||!dive)return
   x.s.cd+=dive.crit
   if(u.rank>=1)x.s.pen+=20
   if(u.rank>=4)x.p.ignore+=24
   if(u.rank>=6)x.s.pen+=20
 },
 on(b,u,event,x){
   if(event==='boot'&&u.tech)b.enqueue(u,'秘技','狩猎巡游',()=>{
     bite(b,u,3)
     b.strike(u,'秘技',()=>{for(const e of b.targets())b.deal(u,e,.5,{label:'狩猎巡游',breakPower:20})})
     b.energy(u,10)
   },2)
   if(event==='turnStart'){
     ensureMark(b,u)
     if(x.unit===u&&u.rank>=1)bite(b,u,4)
   }
   if(event==='attackStart'&&b.party.includes(x.unit)){
     ensureMark(b,u)
     if(!x.ellenDive&&!x.summon&&['普攻','强化普攻','战技','终结技'].includes(x.tag))
       bite(b,u,u.param('talent','04',2))
   }
   if(event==='turnEnd'&&x.unit===u){
     if(x.extra)u.state.overflow=0
     feast(b,u)
   }
 },
 afterTurn(b,u){u.state.overflow=0},
 linkNormal:(b,u)=>normal(b,u,true),
 linkDive:(b,u)=>dive(b,u,true),
 linkEnd:feast,
 linkTarget:(b,u)=>marked(b,u)||b.main(),
 basic:{kind:'普攻',name:'利齿修剪法',run:(b,u)=>normal(b,u)},
 enhanced:{alternate:'basic',kind:'强化普攻',name:diveName,ready:(b,u)=>u.state.bite>=3,run:(b,u)=>dive(b,u)},
 skill:{kind:'战技',name:'暴风雪特调',run(b,u){
   b.pay(u);bite(b,u,u.param('skill','02',2))
   const target=b.main()
   setMark(b,u,target)
   b.strike(u,'战技',()=>blast(b,u,target,u.param('skill','02'),u.param('skill','02',1),'暴风雪特调'))
   b.energy(u,30)
 }},
 ultimate:{name:'欢迎来到冰河纪',run(b,u){
   ensureMark(b,u)
   b.strike(u,'终结技',()=>{
     for(const e of b.targets()){
       const power=u.param('ultimate','03')+(hasMark(u,e)?u.param('ultimate','03',1):0)
       b.deal(u,e,power,{label:'欢迎来到冰河纪',breakPower:20})
     }
   })
   b.energy(u,5)
   if(u.rank>=6)u.state.feast=Math.min(2,u.state.feast+1)
   const astra=partyAstra(b)
   if(!astra)return
   astra.buffs=astra.buffs.filter(f=>!f.control)
   b.enqueue(u,'强化普攻',linkName+' · '+diveName,()=>dive(b,u,true),5)
   b.enqueue(astra,'普攻',linkName+' · 共舞，跃动轻音',()=>astra.role.linkDance(b,astra,u),5)
   b.enqueue(u,'连携',linkName+' · 完成',()=>{
     if(astra.hp>0)b.extraTurn(astra,linkName,{allowUltimate:true})
     feast(b,u)
   },5)
 }}
})
}
