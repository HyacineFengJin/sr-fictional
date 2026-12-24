{
const skill=(u,i)=>u.param('skill','02',i), ult=(u,i)=>u.param('ultimate','03',i),tal=(u,i)=>u.param('talent','04',i)
function shield(b,u,targets,ratio,flat,mult=1){
 const p=b.stat(u),factor=1+p.shieldBonus/100
 const cap=(p.atk*skill(u,0)+skill(u,1))*factor*skill(u,3)
 for(const v of targets){
   const prev=v.shield
   v.shield=Math.min(cap,prev+(ratio*p.atk+flat)*mult*factor)
   b.buff(v,'地载八荒',skill(u,2),{},u)
   b.emit('shield',{unit:v,from:u,amount:v.shield-prev})
 }
}
function bond(b,u){
 const list=b.available()
 const preferred=list.find(a=>a.id==='1510')||list.find(a=>a!==u)||u
 u.partner=b.action.moveKind==='战技'?b.chooseAlly(list,preferred):preferred
 u.state.partner=u.partner.name
 u.dragon.paused=false
 b.emit('targetAlly',{unit:u,target:u.partner,kind:'战技'})
 shield(b,u,b.living(),skill(u,0),skill(u,1))
 b.energy(u,30)
}
function dragon(b,u){
 const v=u.partner,enh=u.state.enh>0,doubled=enh&&u.rank>=2?2:1
 u.dragon.gauge=10000
 if(!v?.hp||!u.hp){u.dragon.paused=true;return}
 b.emit('dragon',{unit:u,target:v})
 shield(b,u,b.living(),tal(u,0),tal(u,1),doubled)
 shield(b,u,[b.living().sort((a,c)=>a.shield-c.shield)[0]],.05,100,doubled)
 if(!enh)return
 u.state.enh--
 b.strike(u,'追加攻击',()=>{
   for(const e of b.targets()){
     b.deal(u,e,ult(u,1),{label:'强化龙灵',breakPower:20})
     b.deal(v,e,ult(u,7)*doubled,{label:'同袍 · 龙灵',additional:true})
   }
   b.deal(v,b.targets().sort((a,c)=>c.hp-a.hp)[0],.4*doubled,{label:'峥嵘',additional:true})
 })
}
defineRole({
 id:'1414',name:'丹恒•腾荒',element:'物理',path:'存护',kit:kits['1414'],traces:{basic:6,skill:10,ultimate:10,talent:10},rank:0,maxRank:6,
 techName:'地坼',energy:135,start:67.5,
 stats:{hp:3580,atk:3910,def:1348,spd:144,cr:16.7,cd:72.1,err:119.4,be:11.7},
 state:{enh:0},fields:{enh:['强化龙灵',4]},
 coverage:'同袍优先姬子•启行，其次队伍首位其他存活角色。秘技视作免费战技，绑定后默认普攻，可用战技重新指定同袍。强化龙灵次数按累加，护盾共用一个池，未模拟净化。',
 setup(b,u){
   u.dragon={name:'龙灵',uid:u.uid+'dragon',hp:1,speed:tal(u,4),gauge:10000,paused:true,buffs:[]}
   b.addClock(u.dragon,()=>({unit:u.dragon,kind:'召唤物',label:u.state.enh?'强化龙灵':'生生之德',fn:()=>dragon(b,u)}))
 },
 onDefeat(b,u){u.dragon.paused=true},
 on(b,u,event,x){
   if(event==='boot'){
     b.advance(u,40)
     if(u.tech)b.enqueue(u,'秘技','地坼',()=>bond(b,u),0)
   }
   if(event==='death'&&x.unit===u.partner)u.dragon.paused=true
   if(event==='attackStart'&&x.unit===u.partner){b.energy(u,6);b.advance(u.dragon,15)}
   if(event==='beforeHurt'&&x.unit===u.partner&&u.rank>=4)x.amount*=.8
   if(event==='turnEnd'&&!x.extra&&x.unit.buffs.some(f=>f.name==='地载八荒'&&f.by===u.uid&&f.turns===1&&f.born!==x.unit.turn))x.unit.shield=0
 },
 share(b,u,v,p){
   if(!u.partner?.hp)return
   if(v===u.partner)p.atk+=.15*b.stat(u,true).atk
   if(u.rank>=6){
     p.vul=(p.vul||0)+20
     if(v===u.partner)p.ignore+=12
   }
 },
 basic:basicAttack('镇恶护生'),
 skill:{name:'渊渟岳峙，地载八荒',kind:'战技',prefer:(b,u)=>!u.partner?.hp,run(b,u){b.pay(u);bond(b,u)}},
 ultimate:{name:'亢龙无悔，移山辟世',run(b,u){
   const v=u.partner
   if(u.rank>=1){b.sp(1);if(v?.hp)b.buff(v,'蜕却旧鳞的荒龙',3,{pen:18},u)}
   b.strike(u,'终结技',()=>{
     for(const e of b.targets()){
       b.deal(u,e,ult(u,0),{label:'亢龙无悔',breakPower:20})
       if(u.rank>=6&&v?.hp)b.deal(v,e,3.3,{label:'草木微尘皆入梦中',additional:true})
     }
   })
   shield(b,u,b.living(),ult(u,3),ult(u,4))
   u.state.enh+=ult(u,2)+(u.rank>=2?2:0)
   if(u.rank>=2)b.advance(u.dragon,100)
   b.energy(u,5)
 }}
})
}
