{
const ult=(u,i)=>u.param('ultimate','03',i)
function chase(b,u){
 b.enqueue(u,'追加攻击','好忙好忙的缇宝',()=>{
   b.strike(u,'追加攻击',()=>{
     for(const e of b.targets())b.deal(u,e,u.param('talent','04'),{label:'好忙好忙的缇宝',base:b.stat(u).hp,breakPower:5,dmg:u.rank>=6?729:0})
   })
   u.state.stacks=Math.min(3,u.state.stacks+1)
   b.buff(u,'城墙外的羊羔儿…',3,{dmg:72*u.state.stacks}).count=u.state.stacks
   b.energy(u,5,false,'缇宝 · 天赋追击')
 })
}
function field(b,u,x){
 const target=[...x.enemies].filter(e=>e.hp>0).sort((a,c)=>c.hp-a.hp)[0]
 if(!target)return
 const sum=b.action.hits.reduce((v,h)=>v+(h.attack===x.id?h.value:0),0)
 for(let i=0;i<x.enemies.size+(u.rank>=2?1:0);i++){
   b.deal(u,target,ult(u,2),{label:'结界 · 量子附加',base:b.stat(u).hp,mult:u.rank>=2?1.2:1,additional:true})
 }
 if(u.rank>=1)b.deal(u,target,.24,{base:sum,type:'真实',label:'结界 · 真实伤害',additional:true})
}
defineRole({
 id:'1403',name:'缇宝',element:'量子',path:'同谐',kit:kits['1403'],traces:{basic:6,skill:10,ultimate:10,talent:10},rank:0,maxRank:6,
 techName:'开心你就拍拍手',energy:120,start:60,
 stats:{hp:6578,atk:1528,def:1203,spd:98,cr:68.6,cd:146.3,dmg:38.8,err:119.4,be:17.5},
 state:{field:0,blessing:0,stacks:0},fields:{field:['结界',2],blessing:['神启',3],stacks:['羊羔儿',3]},
 coverage:'开场基础回能 30。每次其他我方目标攻击后，每个不同受击敌人基础回能 1.5，追击独立计算。自动续神启。结界锁定受击且存活的最高生命目标，一魂真伤按攻击编号内直接归属的伤害计，不含独立附加伤害。二魂每次攻击额外追加一次。',
 setup(b,u){u.used=new Set()},
 on(b,u,event,x){
   const s=u.state
   if(event==='boot'){
     b.energy(u,30,false,'岔路旁的小石子？ · 开场')
     if(u.tech)s.blessing=3
   }
   if(event==='turnStart'&&x.unit===u&&!x.extra){
     if(s.blessing)s.blessing--
     if(s.field&&!--s.field)u.hp=Math.min(u.hp,b.stat(u).hp)
     if(!u.buffs.some(f=>f.name==='城墙外的羊羔儿…'))s.stacks=0
   }
   if(event==='attackEnd'&&x.enemies.size){
     if(x.unit!==u)b.energy(u,x.enemies.size*1.5,false,'岔路旁的小石子？ · '+x.unit.name+'命中 '+x.enemies.size+' 个目标')
     if(s.field)field(b,u,x)
   }
   if(event==='ultimateEnd'){
     if(x.unit===u){if(u.rank>=6)chase(b,u)}
     else if(!u.used.has(x.unit.uid)){
       u.used.add(x.unit.uid);chase(b,u)
     }
   }
 },
 modifiers(b,u,v,p,mark){
   if(u.state.blessing){
     p.pen+=100*u.param('skill','02')
     if(u.rank>=4)p.ignore+=18
     mark?.('神启',u,u.state.blessing)
   }
   if(u.state.field)p.vul=(p.vul||0)+100*ult(u,1)
   if(u.state.field)mark?.('缇宝 · 结界',u,u.state.field,'每次攻击按命中目标数'+(u.rank>=2?'加 1':'')+'结算量子附加伤害，每次按缇宝生命上限的 '+Number((100*ult(u,2)*(u.rank>=2?1.2:1)).toFixed(3))+'% 计算。'+(u.rank>=1?'一魂另结算攻击直接伤害的 24% 真实伤害。':''))
 },
 share(b,u,v,p,mark){
   if(v===u&&u.state.field)p.hp+=.09*b.living().reduce((sum,a)=>sum+b.stat(a,true).hp,0)
   mark?.('长翅膀的玻璃球！',u,u.state.field)
 },
 basic:{name:'一百层的小火箭',kind:'普攻',run(b,u){
   const target=b.main(),ts=b.targets()
   b.strike(u,'普攻',()=>{
     for(const e of ts)if(Math.abs(ts.indexOf(target)-ts.indexOf(e))<=1)
       b.deal(u,e,u.param('basic','01',e===target?0:1),{label:'一百层的小火箭',base:b.stat(u).hp,breakPower:e===target?10:5})
   })
   b.energy(u,20,false,'缇宝 · 普攻');b.sp(1)
 }},
 skill:{name:'礼物都去哪儿了',kind:'战技',prefer:(b,u)=>!u.state.blessing,run(b,u){
   b.pay(u);u.state.blessing=u.param('skill','02',1);b.energy(u,30,false,'缇宝 · 战技')
 }},
 ultimate:{name:'猜猜这里住着谁',run(b,u){
   u.used.clear()
   u.state.field=ult(u,3)
   b.strike(u,'终结技',()=>{
     for(const e of b.targets())b.deal(u,e,ult(u,0),{label:'猜猜这里住着谁',base:b.stat(u).hp,breakPower:20})
   })
   b.energy(u,5,false,'缇宝 · 终结技')
 }}
})
}
