{
const talent=(u,i)=>u.param('talent','04',i)
const choir=(u,i)=>u.param('memoTalent','m03',i)
const atmosphereCap=u=>talent(u,4)+(u.rank>=2?20:0)
const guestName='特邀嘉宾'
const memoName='叽叽啾啾四重奏'

function join(b,u,member,name){
 const s=u.state
 s.members=member
 b.energy(u,u.param('memoTalent','m05',0,20))
 b.note('晴空乐手 · '+name+'登台')
 if(member===1)b.emit('summon',{unit:u})
}
function updateBand(b,u){
 const s=u.state
 if(s.members===1&&s.atmosphere>=talent(u,5))join(b,u,2,'啾米')
 if(!u.capturedBy&&s.members===2&&s.atmosphere>=talent(u,6)){
   join(b,u,3,'派丁')
   s.fever=1
   u.paused=true
   u.robin.band.gauge=u.robin.countdown.gauge=10000
   if(u.rank>=4)s.atmosphere=Math.min(atmosphereCap(u),s.atmosphere+12)
   if(u.rank>=6&&!u.robin.firstFever)b.energy(u,140,true)
   u.robin.firstFever=true
   b.note('Fever · 全员登台')
 }
}
function gain(b,u,n,source,fromSkill){
 const s=u.state,r=u.robin,turn=b.turnIndex
 if(fromSkill&&u.rank>=2&&r.lastBonus!==turn){
   r.lastBonus=turn
   n+=2
 }
 // At cap the counter stops rising. The trigger still refreshes the buff
 // in the video fit. Keep this assumption separate from the cap itself.
 const amount=Math.min(n,atmosphereCap(u)-s.atmosphere)
 if(n<=0)return
 s.atmosphere+=amount
 if(amount>0)b.note('气氛值 +'+amount)
 if(r.lastRhythm!==turn){
   r.lastRhythm=turn
   if(s.rhythm>0){s.rhythm--;b.energy(u,3,true)}
 }
 if(source){
   const singer=b.stat(u),ally=b.stat(source)
   const mods=ally.atk>singer.atk?{atk:singer.hp*(.16+.004*s.atmosphere)}:{cd:40+1.5*s.atmosphere}
   b.buff(source,'偏离和弦',2,mods,u,['atk']).info='施加时有 '+s.atmosphere+' 点气氛值。'+(mods.atk?'目标攻击力较高，按施加者生命上限的 '+Number((16+.4*s.atmosphere).toFixed(2))+'% 提高攻击力。':'目标攻击力未高于施加者，暴击伤害提高 40% 加每点气氛值 1.5%。')
 }
 updateBand(b,u)
}
function bandAttack(b,u){
 const s=u.state
 const power=u.param('memoSkill','m01',1)*(u.rank>=6?2:1)
 b.strike(u,'忆灵技',()=>{
   const hp=b.stat(u).hp*talent(u,0)
   for(const e of b.targets())b.deal(u,e,power,{base:hp,label:memoName,breakPower:10})
   if(u.rank>=1&&s.record>0){
     const target=b.targets().reduce((highest,e)=>!highest||e.hp>highest.hp?e:highest,null)
     b.deal(u,target,.11+.001*s.atmosphere,{type:'真实',base:s.record,label:'夏日离群飞鸟',additional:true})
     s.record*=.5
   }
 })
 b.energy(u,20)
}
function countdownTurn(b,u){
 const s=u.state
 const loss=Math.min(s.atmosphere,Math.max(choir(u,5),Math.ceil(s.atmosphere*choir(u,9))))
 s.atmosphere-=loss
 b.note('Fever 倒计时 · 气氛值 −'+loss)
 if(u.rank>=6)b.energy(u,140,true)
 if(s.atmosphere===0){
   s.fever=0;s.members=0;u.paused=false
   u.energy=Math.min(u.energy,u.maxEnergy)
   b.emit('dismiss',{unit:u})
   b.advance(u,100*u.param('memoTalent','m06',0,.5),u)
   b.note('Fever 结束 · 晴空乐手退场')
 }
}

defineRole({
 id:'1512',name:'知更鸟·晴歌',path:'记忆',element:'风',rank:0,maxRank:6,kit:kits['1512'],
 energy:140,start:70,energyCap:(b,u)=>u.rank>=6&&u.state.fever?280:140,ultCost:()=>140,
 stats:{hp:6846.345,atk:1536.444,def:937,spd:143.2,cr:48,cd:83.7,err:119.4},
 traces:{basic:6,skill:10,ultimate:10,talent:10,memoSkill:6,memoTalent:6},
 techName:'我们自成旋律',
 coverage:'晴空乐手共用一条忆灵行动轴，按晴歌面板计算，扣除只作用于本体的均衡速度调整。全体攻击命中忆灵时回能归本体，忆灵可被全队拉条。满气氛值仍触发偏离和弦和律动暂按估算处理，待核。独立生命、受控和治疗目标尚未模拟。倒计时扣除的气氛值向上取整，终结技可指定优先位置，或按行动条和能量缺口选队友。追击与追加队列的治疗、律动及二魂限次沿用最近的目标回合，忆灵回合单独计入。',
 fields:{atmosphere:['气氛值',70],members:['晴空乐手人数',3],fever:['Fever',1],rhythm:['律动',12],record:['记录伤害',1000000000]},
 state:{atmosphere:0,members:0,fever:0,rhythm:0,record:0},
 auto:{
   support(b,u,list){
     // Prefer a fresh action gauge, a useful 20% refill, and a second attack that can fund an ultimate.
     const score=v=>{
       const gap=v.maxEnergy-v.energy
       const charge=Math.min(v.maxEnergy*.2,gap)
       const swing=v.role.enhanced?.ready?.(b,v)&&gap>0?12:0
       return (v.paused?-200:0)+v.gauge/100+charge+swing
     }
     return list.slice().sort((a,t)=>score(t)-score(a))[0]
   },
   ultimate(b,u,{target}){
     if(!target)return {hold:true}
     const soon=target.gauge<2000&&!target.paused&&!target.buffs.some(f=>f.control&&f.skip)
     const settling=!u.state.fever&&u.state.members>0&&u.state.atmosphere<talent(u,6)&&u.turn===1
     const immediate=b.available().some(v=>v!==u&&v.gauge<1&&!v.paused)
     return {order:40,hold:!target.paused&&(immediate||settling||soon&&target.energy<target.maxEnergy*.8),reason:'为队友行动提前并固定回能'}
   }
 },
 setup(b,u){
   const s=u.state
   const band={name:'晴空乐手',uid:u.uid+'-band',gauge:10000,get hp(){return u.hp},get paused(){return !s.fever},speed(){
     const base=talent(u,1)
     const bonus=u.rank>=4?.2+.005*s.atmosphere:0
     // 均衡只选择开场角色。之后召唤的忆灵单独享受全队速度光环。
     const individual=u.buffs.reduce((sum,f)=>sum+(f.ownerOnly?f.mods.spd||0:0),0)
     return base*(b.stat(u).spd-individual+bonus*u.white.spd)
   }}
   const countdown={gauge:10000,get hp(){return u.hp},get paused(){return !s.fever},speed:()=>choir(u,8)}
   Object.assign(u.robin??={healers:new Set()},{band,countdown})
   u.memosprite={unit:band,get active(){return s.members>0}}
   u.paused=!!s.fever
   b.addClock(band,()=>({unit:u,kind:'忆灵技',label:memoName,fn(){
     band.gauge=10000
     resetTurnLimits(u)
     bandAttack(b,u)
   }}))
   b.addClock(countdown,()=>({unit:u,kind:'倒计时',label:'Fever 倒计时',fn(){
     countdown.gauge=10000
     resetTurnLimits(u)
     countdownTurn(b,u)
   }}))
 },
 modifiers(b,u,v,p,mark){
   const {fever,atmosphere,members}=u.state
   if(u.rank>=2)p.pen+=18
   mark?.(u.name+' · 二魂',u)
   if(members>0)p.vul=(p.vul||0)+100*choir(u,1+members)
   mark?.('晴空乐手',u,undefined,undefined,members)
   if(fever)p.ignore+=100*(talent(u,7)+talent(u,8)*atmosphere)
   mark?.('Fever',u)
   if(v===u){
     p.cr+=50
     if(fever)p.dmg+=100*(choir(u,0)+choir(u,1)*atmosphere)
   }
 },
 on(b,u,event,x){
   const s=u.state,r=u.robin??={healers:new Set()}
   if(event==='boot'&&u.tech){
     gain(b,u,u.param('tech','07',0,6),null,false)
     b.advance(u,u.param('tech','07',2,.2)*100,u)
     for(const v of b.living())b.buff(v,u.role.techName,2,{dmg:u.param('tech','07',1,.3)*100},u)
   }
   if(event==='turnStart'){
     const guest=x.unit.buffs.find(t=>t.name===guestName&&t.by===u.uid)
     if(guest&&--guest.turns<=0)x.unit.buffs=x.unit.buffs.filter(t=>t!==guest)
     else if(guest)guest.born=x.unit.turn
   }
   if(event==='release'&&x.unit===u)updateBand(b,u)
   if(event===(x.tag==='秘技'?'attackEnd':'attackStart')&&b.party.includes(x.unit)){
     const extra=x.unit.buffs.some(t=>t.name===guestName&&t.by===u.uid)?u.param('ultimate','03',1):0
     gain(b,u,1+extra,x.unit,true)
   }
   if((event==='healed'||event==='shield')&&b.party.includes(x.from)){
     if(x.unit===u&&x.from!==u)s.rhythm=12
     if(r.healTurn!==b.turnIndex){r.healTurn=b.turnIndex;r.healers.clear()}
     if(!r.healers.has(x.from.uid)){
       r.healers.add(x.from.uid)
       gain(b,u,1,x.from,true)
     }
   }
   if(event==='damage'&&u.rank>=1&&b.party.includes(x.unit)&&x.hit.type!=='真实')s.record+=x.hit.value
 },
 basic:{kind:'普攻',name:'音浪，为海风定调',run(b,u){
   b.strike(u,'普攻',()=>b.deal(u,b.main(),u.param('basic','01'),{base:b.stat(u).hp,breakPower:10,label:'音浪，为海风定调'}))
   b.energy(u,20);b.sp(1)
 }},
 skill:{kind:'战技',name:'盛夏是灵魂的乐手',run(b,u){
   b.pay(u)
   if(u.state.members===0){
     join(b,u,1,'贝茜')
     updateBand(b,u)
   }else{
     b.note('晴空乐手 · 战技治疗')
     gain(b,u,u.param('skill','02',1),u,true)
   }
   b.energy(u,30)
 }},
 ultimate:{name:'跃入这片蔚蓝狂想',ready:(b,u)=>u.energy>=u.maxEnergy&&!!b.first(u),run(b,u){
   const v=b.first(u)
   b.decide('拉条目标',v.name,'行动提前 100%，固定恢复 '+(v.maxEnergy*.2).toFixed(1)+' 点能量')
   b.advance(v,100*u.param('ultimate','03'),u)
   b.energy(v,v.maxEnergy*u.param('ultimate','03',2),true)
   b.buff(v,guestName,2,{},u).info='攻击时额外获得 '+u.param('ultimate','03',1)+' 点气氛值。对其他单位的行动提前无效。'
   b.emit('targetAlly',{unit:u,target:v,kind:'终结技'})
   b.energy(u,5)
 }}
})
function resetTurnLimits(u){
 const r=u.robin
 r.healTurn=r.lastBonus=r.lastRhythm=undefined
}
}
