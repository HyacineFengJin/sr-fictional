{
const skillName='虹光为你闪耀'
const enhancedName='高歌，倾落华彩'
const danceName='共舞，跃动轻音'
const concert='星夜的安可曲'
const linkName='零号连线'
const isBasic=tag=>tag==='普攻'||tag==='强化普攻'

function addSync(u,n){
 const s=u.state
 s.sync=Math.min(u.param('talent','04',2),s.sync+n)
 s.syncTurns=u.param('talent','04',1)
}
function teamAttack(b,u){
 u.state.chorus=u.param('skill','02',1)
 b.energy(u,30)
}
function enhanced(b,u,linked=false){
 const power=u.param('basic','08')*(u.rank>=4?1.6:1)
 b.strike(u,'强化普攻',()=>{
   for(const e of b.targets())b.deal(u,e,power,{label:enhancedName,breakPower:20})
 })
 b.energy(u,30+(u.rank>=1?20:10))
 if(!linked)b.sp(1)
}
function dance(b,u,ellen){
 const e=ellen.role.linkTarget(b,ellen)
 if(!e)return
 const neighbors=b.targets().filter(t=>Math.abs(t.slot-e.slot)===1)
 b.strike(u,'普攻',()=>{
   b.deal(u,e,u.param('basic','12'),{label:danceName,breakPower:20})
   for(const t of neighbors)b.deal(u,t,u.param('basic','12',1),{label:danceName,breakPower:10})
 })
 b.energy(u,10)
}
function settleEncore(b,u,x){
 const alive=[...x.enemies].filter(b.targetable)
 const highest=alive.reduce((high,e)=>!high||e.hp>high.hp?e:high,null)
 if(u.rank>=1){
   const sum=b.action.hits.reduce((n,h)=>h.attack===x.id&&isBasic(h.tag)&&h.type==='直伤'?n+h.value:n,0)
   if(sum>0)b.deal(u,highest,.24,{type:'真实',label:'用鼓点，让群星律动',base:sum,additional:true})
 }
 for(const e of alive)b.deal(u,e,u.param('ultimate','03',3),{label:concert+' · 附加伤害',additional:true})
}

defineRole({
 id:'1515',name:'耀嘉音',path:'同谐',element:'量子',kit:kits['1515'],rank:0,maxRank:6,
 traces:{basic:6,skill:10,ultimate:10,talent:10},energy:240,start:120,
 stats:{hp:3400,atk:3740,def:1050,spd:147.4,cr:22.2,cd:88.5,dmg:16,err:124.4},
 techName:'游梦序曲',
 coverage:'幻想音阶和虹光动态读取耀嘉音可转化的攻击力。切分音共用持续回合数。连线普攻沿用公开测试版的战技点规则，策略模式允许在连线额外回合前插入终结技。',
 fields:{chorus:['虹光回合',3],zone:['安可曲回合',4],sync:['切分音',10],syncTurns:['切分音回合',3],encores:['终结技次数',99]},
 state:{chorus:0,zone:0,sync:0,syncTurns:0,encores:0},
 auto:{
   move(b,u){
     if(!u.state.chorus||u.state.chorus===1&&b.world.sp>=2&&u.energy+30*b.stat(u).err/100<u.maxEnergy)return {move:'skill',reason:'补充全队虹光增益'}
     if(!b.action.cause&&b.world.sp>=3&&u.state.chorus<=2&&!u.state.zone&&u.energy+50*b.stat(u).err/100<u.maxEnergy)
       return {move:'skill',reason:'战技点充足，刷新虹光给后续连携留出增益回合'}
   },
   ultimate(b,u){
     // 舞舞舞提前 24%。队友临近自然行动时先让它行动，避免提前量被截断。
     const partner=b.available().find(v=>v.role.linkDive)
     const wait=partner&&!partner.paused&&partner.gauge<2400&&u.gear.cone==='21018'&&partner.state.bite>=3
     return {order:30,hold:!!wait,reason:'展开易伤结界并触发连携，尽量保留行动提前量'}
   }
 },
 setup(b,u){
   if(u.rank>=6)addSync(u,10)
 },
 share(b,u,v,p,mark){
   if(v!==u&&u.state.chorus<=0)return
   // Both conversions read the same eligible ATK, before converted buffs.
   const atk=b.stat(u,true).atk
   if(v===u){
     p.cd+=Math.max(0,Math.min(200,20*Math.floor((atk-2000)/200)))
     mark?.('幻想音阶',u,undefined,'可参与转化的攻击力 '+Math.floor(atk)+'。超过 2000 的部分每满 200 点，暴击伤害提高 20%，上限 200%。')
   }
   if(u.state.chorus<=0)return
   const ratio=u.param('skill','02')+(u.rank>=2?.12:0)
   p.atk+=atk*ratio+u.param('skill','02',2)
   mark?.(skillName,u,u.state.chorus,'随耀嘉音的可转化攻击力变化。')
 },
 modifiers(b,u,v,p,mark){
   const s=u.state
   if(v===u){p.cr+=50;mark?.('幻想音阶 · 暴击率',u)}
   if(s.sync>0){p.dmg+=40;if(u.rank>=2)p.cd+=4*s.sync}
   if(s.sync>0)mark?.('切分音',u,s.syncTurns,'普攻直伤额外提高 '+Number((100*s.sync*u.param('talent','04')).toFixed(3))+'%。',s.sync)
   if(s.zone>0){
     p.vul=(p.vul||0)+100*u.param('ultimate','03',2)
     if(u.rank>=6)p.pen+=20
     mark?.(concert,u,s.zone)
   }
 },
 modifyHit(b,u,x){
   if(x.type!=='直伤')return
   if(isBasic(x.tag))x.s.dmg+=100*u.state.sync*u.param('talent','04')
 },
 on(b,u,event,x){
   const s=u.state
   if(event==='boot'&&u.tech)b.enqueue(u,'秘技','游梦序曲',()=>teamAttack(b,u),1)
   if(event==='turnStart'&&x.unit===u&&!x.extra){
     if(s.chorus>0)s.chorus--
     if(s.zone>0)s.zone--
     if(s.syncTurns>0&&--s.syncTurns===0)s.sync=0
   }
   if(event==='attackStart'&&b.party.includes(x.unit))addSync(u,isBasic(x.tag)?2:1)
   if(event==='attackEnd'&&s.zone>0&&isBasic(x.tag)&&b.party.includes(x.unit))settleEncore(b,u,x)
 },
 linkDance:dance,
 basic:basicAttack('旋足，跃动轻音'),
 enhanced:{alternate:'basic',kind:'强化普攻',name:enhancedName,ready:(b,u)=>u.state.chorus>0,run:(b,u)=>enhanced(b,u)},
 skill:{kind:'战技',name:skillName,run(b,u){b.pay(u);teamAttack(b,u)}},
 ultimate:{name:concert,run(b,u){
   const s=u.state
   s.zone=u.param('ultimate','03',1)
   b.strike(u,'终结技',()=>{
     const power=u.param('ultimate','03')*(u.rank>=4?2:1)
     for(const e of b.targets())b.deal(u,e,power,{label:concert,breakPower:20})
   })
   b.energy(u,5)
   if(u.rank>=6&&s.encores%4===0)b.energy(u,240,true)
   s.encores++
   const ellen=b.available().find(v=>v.id==='1514')
   if(!ellen){b.energy(u,u.param('talent','05',0,40));return}
   ellen.buffs=ellen.buffs.filter(f=>!f.control)
   b.enqueue(u,'强化普攻',linkName+' · '+enhancedName,()=>enhanced(b,u,true),5)
   b.enqueue(ellen,'普攻',linkName+' · 利齿修剪法',()=>ellen.role.linkNormal(b,ellen),5)
   b.enqueue(ellen,'强化普攻',linkName+' · 冰海潜游式',()=>{
     ellen.role.linkDive(b,ellen)
     ellen.role.linkEnd(b,ellen)
   },5)
 }}
})
}
