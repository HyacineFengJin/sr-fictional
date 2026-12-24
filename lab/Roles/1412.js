const bearer=(b,u)=>b.living().find(v=>v.slot===u.state.holder-1)
function gain(b,u,n){
 const s=u.state,prior=s.charge
 s.charge=Math.min(8,s.charge+n)
 const v=bearer(b,u)
 if(v&&s.charge>=6&&prior<6){
   v.buffs=v.buffs.filter(t=>!t.control)
   b.note('爵位 · '+v.name)
 }
}
function grant(b,u,v){
 if(u.state.holder&&u.state.holder!==v.slot+1)u.state.charge=0
 u.state.holder=v.slot+1
}
function skill(b,u,v){
 grant(b,u,v);gain(b,u,1)
 for(const t of new Set([v,u]))b.buff(t,'升变，士皆可帅',3,{spd:20},u)
 if(u.rank>=1)b.energy(v,2)
 b.energy(u,30)
}
defineRole({
 ...importedProfiles['1412'],techName:'先手优势',
 state:{holder:0,charge:0,count:20,used:0},fields:{holder:['军功席位',4],charge:['充能',8],count:['附伤余次',20],used:['终结技充能已用',1]},
 coverage:'秘技默认给首位。奇袭重复对敌战技的攻击段，不重复付费。攻击段外的回能、叠层及非攻击操作不复制。多目标附伤按首个受击目标。',
 share(b,u,v,p){
   const m=bearer(b,u)
   if(v===m){
     p.atk+=b.stat(u,true).atk*u.param('talent','04',1)
     if(u.rank>=1)p.ignore+=16
     if(u.rank>=2)p.dmg+=40
     if(u.rank>=6)p.pen+=20
   }
   if(v===u){
     p.cr+=100;p.cd+=Math.max(0,Math.min(360,Math.floor((p.atk-2000)/100)*18))
     if(m&&u.rank>=2)p.dmg+=160
     if(m&&u.rank>=6)p.pen+=20
   }
 },
 modifyHit(b,u,{u:v,tag,s,p}){
   if(v===bearer(b,u)&&u.state.charge>=6&&['战技','强化战技'].includes(tag)){
     s.cd+=u.param('skill','02')*100;s.pen+=u.param('skill','02',4)*100
     if(u.rank>=1)p.ignore+=20
   }
 },
 on(b,u,event,x){
   if(event==='boot'&&u.tech)b.enqueue(u,'秘技','先手优势',()=>skill(b,u,b.available()[0]),0)
   const m=bearer(b,u),s=u.state
   if(!m||x.unit!==m)return
   if(event==='ultimate'&&!s.used&&s.charge<8){s.used=1;gain(b,u,1)}
   if(event==='beforeStrike'&&s.charge>=6&&['战技','强化战技'].includes(x.tag)){
     b.note('爵位 · 奇袭');x.repeat();s.charge-=6
   }
   if(event==='attackEnd'&&x.enemies.size){
     if(!x.copy&&['普攻','战技','强化普攻','强化战技'].includes(x.tag)){
       gain(b,u,1);b.energy(u,5,false,'军功 · 行迹')
     }
     const target=[...x.enemies].find(e=>e.hp>0)
     if(s.count&&target){
       s.count--
       b.deal(u,target,u.param('talent','04',2)+(u.rank>=6?3:0),{label:'荣光属于凯撒',additional:true})
     }
   }
   if(event==='moveEnd'&&['战技','普攻'].includes(x.move.kind)&&!b.action.attacks.length){
     gain(b,u,1);b.energy(u,5,false,'军功 · 行迹')
   }
 },
 basic:basicAttack('易位，兵贵神速'),
 skill:{kind:'战技',name:'升变，士皆可帅',run(b,u){
   b.pay(u);skill(b,u,b.chooseAlly(b.available(),bearer(b,u)||b.available()[0]))
 }},
 ultimate:{name:'世事如棋，四步堪杀',run(b,u){
   if(!bearer(b,u))grant(b,u,b.available()[0])
   gain(b,u,2);u.state.count=20
   b.strike(u,'终结技',()=>{for(const e of b.targets())b.deal(u,e,u.param('ultimate','03')+(u.rank>=4?2.4:0),{label:'世事如棋，四步堪杀',breakPower:20})})
   b.energy(u,5)
 }}
})
