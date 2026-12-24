const master=(b,u)=>b.living().find(v=>v.slot===u.state.master-1)
function charge(b,u){
 const s=u.state
 s.charge=Math.min(10,s.charge+1)
 if(s.charge===7)b.advance(u,100,u)
}
function cut(b,u,e,n,power,label){
 const m=master(b,u),support=m&&['同谐','虚无','存护','丰饶'].includes(m.role.path)
 b.deal(u,e,n,{label,breakPower:power*(support?2:1),ignoreWeakness:m&&e.weak.includes(m.element)})
 if(m&&!support)b.deal(u,e,u.param('skill','02',1),{label:'师父，请喝茶！',element:m.element,additional:true})
}
defineRole({
 ...importedProfiles['1224'],techName:'一气化三餐',
 state:{master:0,charge:0,boost:0,follow:0},fields:{master:['师父席位',4],charge:['充能',10],boost:['强化增幅',1],follow:['追击已用',1]},
 coverage:'巡猎。师父按席位绑定，攻击型终结技计一次。秘技按勾选队友数计。立即行动按拉条100%处理，并发插队和助战技的归属待核。',
 modifiers(b,u,v,p){
   const m=master(b,u)
   if(v===m)p.spd+=v.white.spd*u.param('skill','02')
   if(u===v&&m&&u.rank>=1)p.spd+=.1*u.white.spd
   if(v===u&&u.state.charge>=7)p.dmg+=u.param('talent','04',1)*100
 },
 modifyHit(b,u,{u:v,s,tag}){if(u===v&&tag==='强化普攻'&&u.rank>=6&&u.state.boost)s.cd+=50},
 on(b,u,event,x){
   const s=u.state
   if(event==='boot'){
     b.advance(u,25,u)
     s.charge=Math.min(3,s.charge+b.party.filter(t=>t!==u&&t.tech).length)
     if(u.tech)b.energy(u,30,false,'一气化三餐')
   }
   if(event==='turnStart'&&x.unit===u&&!x.extra){
     s.follow=0
     if(u.rank>=4)b.energy(u,5,false,'龙飞凤舞不窝囊')
   }
   const m=master(b,u)
   if(!m||x.unit!==m)return
   if(event==='ultimateEnd')charge(b,u)
   if(event!=='attackEnd'||!x.enemies.size||x.tag==='终结技')return
   charge(b,u)
   if(u.rank<2||s.follow||!['普攻','强化普攻','战技','强化战技'].includes(x.tag))return
   s.follow=1
   const target=[...x.enemies][0]
   b.enqueue(u,'追加攻击','白刃耀雪舞骇浪',()=>{
     const e=target.hp>0?target:b.pick(b.targets(),'三月七 · 追击')
     if(!e)return
     b.strike(u,'追加攻击',()=>cut(b,u,e,.6,5,'白刃耀雪舞骇浪'))
     b.energy(u,5);charge(b,u)
   })
 },
 basic:{kind:'普攻',name:'荡涤妖邪琉璃剑',run(b,u){
   b.strike(u,'普攻',()=>cut(b,u,b.main(),u.param('basic','01'),10,this.name))
   charge(b,u);b.energy(u,20);b.sp(1)
 }},
 skill:{kind:'战技',name:'师父，请喝茶！',ready:(b,u)=>b.world.sp>=1&&b.available().some(v=>v!==u),prefer:(b,u)=>!master(b,u),run(b,u){
   const list=b.available().filter(v=>v!==u)
   b.pay(u);u.state.master=b.chooseAlly(list,list[0]).slot+1;b.energy(u,30)
 }},
 enhanced:{kind:'强化普攻',name:'一扎眉攒，二扎心',ready:(b,u)=>u.state.charge>=7,run(b,u){
   const n=i=>u.param('basic','08',i),s=u.state
   b.strike(u,'强化普攻',()=>{
     const e=b.main()
     for(let i=0;i<n(3)+(s.boost?2:0);i++)cut(b,u,e,n(0),5,this.name)
     for(let i=0;i<n(2)&&b.random('一扎眉攒，二扎心')<n(1)+(s.boost?.2:0);i++)cut(b,u,e,n(0),5,this.name)
   })
   s.charge-=7;s.boost=0;b.energy(u,30)
   const m=master(b,u)
   if(m)b.buff(m,'师父，我悟了！',2,{cd:60,be:36},u)
 }},
 ultimate:{name:'盖世女侠三月七',run(b,u){
   const e=b.main()
   b.strike(u,'终结技',()=>b.deal(u,e,u.param('ultimate','03'),{label:'盖世女侠三月七',breakPower:30,ignoreWeakness:e.weak.includes(master(b,u)?.element)}))
   u.state.boost=1;b.energy(u,5)
 }}
})
