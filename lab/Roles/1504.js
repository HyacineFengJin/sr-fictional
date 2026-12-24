{
const talent=(u,i)=>u.param('talent','04',i),ult=(u,i)=>u.param('ultimate','03',i)
function bait(b,u){
 const e=b.targets().find(t=>t.uid===u.state.bait)||b.targets().sort((a,c)=>a.hp-c.hp)[0]
 u.state.bait=e?.uid||''
 return e
}
function hunger(u,n){
 const s=u.state
 s.hunger=Math.min(u.rank>=2?18:12,s.hunger+n)
 s.lifetime=Math.min(30,s.lifetime+n)
}
function follow(b,u,enhanced){
 const s=u.state
 b.strike(u,'追加攻击',()=>{
   const before=s.hunger
   b.deal(u,bait(b,u),talent(u,3),{label:'宿怨，切齿奉还',breakPower:5})
   let spent=0
   while(enhanced&&s.hunger>=ult(u,2)&&b.targets().length){
     spent+=ult(u,2);s.hunger-=ult(u,2)
     b.deal(u,bait(b,u),ult(u,3),{label:'婪酣 · 追猎',dmg:(before-s.hunger)*10})
   }
   if(spent&&u.rank>=2)hunger(u,Math.round(spent*.35))
 })
 hunger(u,talent(u,4))
 b.energy(u,5)
}
defineRole({
 id:'1504',name:'不死途',element:'雷',path:'巡猎',kit:kits['1504'],traces:{basic:6,skill:10,ultimate:10,talent:10},rank:0,maxRank:6,
 techName:'吃吧，可憎的手',energy:150,start:75,
 stats:{hp:3058,atk:3269,def:914,spd:136,cr:83.5,cd:145.6,dmg:38.8,be:11.7},
 state:{bait:'',charge:2,hunger:0,lifetime:0},fields:{charge:['充能',3],hunger:['婪酣',18],lifetime:['累计婪酣',30]},
 coverage:'自动锁定饲饵，击杀后转向最低生命值。强化追击按起手层数计算增伤，二魂返还按总消耗四舍五入，六魂按获得量累计（含溢出）。',
 on(b,u,event,x){
   const s=u.state
   if(event==='waveStart')bait(b,u)
   if(event==='boot'){
     bait(b,u)
     if(u.tech)b.enqueue(u,'秘技','吃吧，可憎的手',()=>{
       s.charge=Math.min(3,s.charge+1)
       b.strike(u,'秘技',()=>{for(const e of b.targets())b.deal(u,e,1,{label:'吃吧，可憎的手'})})
     },0)
   }
   if(event==='damage'&&x.hit.attack&&x.enemy.uid===s.bait&&x.unit!==u)u.baitHits.add(x.hit.attack)
   if(event==='kill'){
     if(x.unit===u&&b.action.hits.at(-1)?.tag==='追加攻击')hunger(u,1)
     bait(b,u)
   }
   if(event==='attackEnd'&&u.baitHits.delete(x.id)&&x.unit!==u){
     b.energy(u,talent(u,6),true)
     if(s.charge&&b.targets().length){
       s.charge--
       b.enqueue(u,'追加攻击','宿怨，切齿奉还',()=>follow(b,u,false))
     }
   }
 },
 setup(b,u){u.baitHits=new Set()},
 modifiers(b,u,v,p){
   p.cd+=40
   if(u.state.bait){
     p.ignore+=100*u.param('skill','02',3)
     if(u.rank>=6)p.pen+=20
   }
   if(v===u&&u.rank>=6)p.dmg+=4*u.state.lifetime
 },
 modifyHit(b,u,c){
   if(u.rank>=1)c.p.vul=(c.p.vul||0)+(c.e.hp<=.5*c.e.base.hp?36:24)
   if(b.isFollow(c.tag)){
     c.s.cd+=80
     if(c.u===u)c.s.dmg+=80+10*u.state.hunger
   }
 },
 basic:{name:'利爪，授以礼仪',kind:'普攻',run(b,u){
   b.strike(u,'普攻',()=>b.deal(u,bait(b,u),u.param('basic','01'),{label:'利爪，授以礼仪',breakPower:10}))
   b.sp(1);b.energy(u,20)
 }},
 skill:{name:'鞭哨，逐尽恶兽',kind:'战技',run(b,u){
   const e=bait(b,u)
   b.pay(u);hunger(u,1)
   b.strike(u,'战技',()=>{
     b.deal(u,e,u.param('skill','02'),{label:'鞭哨，逐尽恶兽',breakPower:20})
     b.deal(u,e,u.param('skill','02',1),{label:'饲饵'})
   })
   b.sp(1);b.energy(u,30)
 }},
 ultimate:{name:'飨宴，自始无终',run(b,u){
   if(u.rank>=4)b.buff(u,'切记，不必咀嚼真相',3,{atk:.4*u.white.atk})
   hunger(u,2)
   b.strike(u,'终结技',()=>b.deal(u,bait(b,u),ult(u,0),{label:'飨宴，自始无终',breakPower:30}))
   u.state.charge=3
   b.energy(u,5)
   if(b.targets().length)follow(b,u,true)
 }}
})
}
