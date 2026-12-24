// 加强版 4.7.55
const tal=(u,i)=>u.param('talent','04',i)
const ratio=(b,t)=>t.hp/b.stat(t).hp
function ward(u,n){u.state.ward=n+(u.rank>=1?1:0);u.state.cleanse=tal(u,6)}
function cleanse(b,v){
 const f=v.buffs.find(s=>s.control||s.debuff)
 if(!f)return false
 v.buffs.splice(v.buffs.indexOf(f),1);b.note(v.name+' · 解除'+f.name);return true
}
function treat(b,u,t,amount,passive=false){
 const bonus=b.stat(u).healing+(u.rank>=4?80*Math.max(0,1-ratio(b,t)):0)
 b.heal(t,amount*(1+bonus/100),u)
 if(u.rank>=6)b.buff(t,'同休共戚',2,{dmg:50},u)
 if(passive){
   if(u.state.cleanse&&cleanse(b,t))u.state.cleanse--
   b.energy(u,1,false,'禳命 · 治疗回能')
 }
}
function pulse(b,u,v){
 const base=b.stat(u).hp*tal(u,2)+tal(u,4)
 const lowest=b.available().filter(t=>t!==v).sort((a,d)=>ratio(b,a)-ratio(b,d)||a.slot-d.slot)[0]
 for(const t of new Set([v,lowest]))if(t)treat(b,u,t,base,true)
 for(const t of b.available().filter(t=>ratio(b,t)<=tal(u,5)))treat(b,u,t,base,true)
}
defineRole({
 ...importedProfiles['1217'],techName:'凶煞•劾压鬼物',
 stats:{hp:6458,atk:1377,def:1361,spd:170,cr:5,cd:50},
 fields:{ward:['禳命',4],cleanse:['可解控次数',6],rescued:['免死次数',2]},
 state:{ward:0,cleanse:0,rescued:0},
 coverage:'加强版。终结技固定回能。禳命先治疗当前角色，再治疗其余队友中生命比例最低者，解控限脚本标记的状态。四魂按已损生命比例估算。',
 auto:{
   move(b,u,{available}){
     const urgent=available.some(v=>ratio(b,v)<.55||v.buffs.some(f=>f.control&&f.skip))
     if(urgent||!u.state.ward||u.turn===1&&available.some(v=>ratio(b,v)<.8))return {move:'skill',reason:'补充禳命、解控或救急'}
     const gap=(u.maxEnergy-u.energy)*100/b.stat(u).err
     if(b.world.sp>=3&&gap>20)return {move:'skill',reason:'战技点有余，优先为全队补能'}
     if(gap>20&&gap<=34)return {move:'skill',reason:'争取本回合充满能量'}
     return {move:'basic',reason:'禳命仍在，普攻补点'}
   },
   ultimate(b,u,{ready}){
     const waiting=ready.some(t=>t!==u&&t.maxEnergy&&t.energy>=t.maxEnergy)
     return {order:waiting?-10:50,reason:'为队友补能并提高攻击力'}
   }
 },
 setup(b,u){
   ward(u,2);b.energy(u,30,false,'进战 · 禳命')
   if(u.tech)for(const e of b.targets())if(b.random('魄散 · '+e.name)<(1+b.stat(u).ehr/100)*(1-(e.effectRes||0)/100))b.buff(e,'魄散',2,{fatigue:25},u)
 },
 modifiers(b,u,v,p,mark){
   if(u.state.ward<=0)return
   if(u.rank>=1){p.spd+=.12*v.white.spd;if(v===u)p.healing+=20}
   mark?.('禳命',u,u.state.ward,'回合开始或施放终结技时治疗。剩余解控 '+u.state.cleanse+' 次。')
 },
 on(b,u,event,x){
   const v=x.unit,s=u.state
   if(event==='beforeControl'&&u===v&&b.random('藿藿 · 抵抗控制')<.35)x.prevent=true
   if(event==='turnStart'&&u===v&&!x.extra&&s.ward>0)s.ward--
   if(s.ward>0&&['turnStart','ultimate'].includes(event)&&b.available().includes(v))pulse(b,u,v)
   if(event==='lethal'&&!x.prevent&&u.rank>=2&&s.ward>0&&s.rescued<2&&b.party.includes(v)){
     x.prevent=true;x.source=u;x.restore=.5*b.stat(v).hp;s.ward--;s.rescued++
   }
 },
 basic:{name:'令旗•征风召雨',kind:'普攻',run(b,u){
   b.strike(u,'普攻',()=>b.deal(u,b.main(),u.param('basic','01'),{base:b.stat(u).hp,label:'令旗•征风召雨',breakPower:10}))
   b.energy(u,20);b.sp(1)
 }},
 skill:{name:'灵符•保命护身',kind:'战技',run(b,u){
   b.pay(u)
   const list=b.available(),n=i=>u.param('skill','02',i),base=b.stat(u).hp
   const score=v=>list.reduce((sum,t)=>sum+(Math.abs(t.slot-v.slot)<=1?(1-ratio(b,t))*(v===t?1:.8):0),v.buffs.some(f=>f.control)?5:0)
   const v=b.chooseAlly(list,list.slice().sort((a,d)=>score(d)-score(a)||a.slot-d.slot)[0])
   b.decide('治疗目标',v.name,'优先解控，再比较主目标和相邻位置的生命缺口')
   cleanse(b,v)
   for(const t of list)if(Math.abs(t.slot-v.slot)<=1)treat(b,u,t,t===v?base*n(0)+n(1):base*n(2)+n(3))
   ward(u,tal(u,0));b.energy(u,30)
 }},
 ultimate:{name:'尾巴•遣神役鬼',allies:true,run(b,u){
   const n=i=>u.param('ultimate','03',i)
   for(const t of b.available())if(t!==u){
     b.energy(t,n(0)*t.maxEnergy,true,'尾巴•遣神役鬼')
     b.buff(t,'尾巴•遣神役鬼',n(2),{atk:t.white.atk*(n(1)+(t.maxEnergy>=160?.24:0))},u)
   }
   ward(u,tal(u,0));b.energy(u,5)
 }}
})
