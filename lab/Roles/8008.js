function charge(b,u,n){
 const s=u.state
 if(!s.mem||s.charge>=100)return
 s.charge=Math.min(100,s.charge+n)
 if(s.charge===100&&!u.capturedBy)b.enqueue(u,'忆灵技','我会！帮你！',()=>{
  const list=b.available(),v=b.chooseAlly(list,list[0])
  s.charge=0;u.memosprite.unit.gauge=10000
  b.buff(v,'迷迷的声援',3,{cr:u.rank>=1?10:0},u)
  b.emit('memoSupport',{unit:u,target:v})
  b.advance(v,100,u);b.energy(u,10)
 },1)
}
function summonMem(b,u){
 if(u.state.mem)return
 u.state.mem=true;charge(b,u,90)
}
defineRole({
 ...importedProfiles['8008'],name:'开拓者·记忆',techName:'记忆如往日重现',
 coverage:'迷迷有独立行动条，沿用开拓者面板。按实际回能累计，溢出不计。暂不单独处理迷迷受伤、控制、消失、单独选中与自拉。其他忆灵行动只识别独立忆灵技行。史诗按已解锁处理。',
 state:{mem:false,charge:0,stored:0,epic:0,refund:false},
 fields:{charge:['迷迷充能',100],epic:['史诗',2]},
 setup(b,u){
  const s=u.state
  const mem={name:'迷迷',uid:u.uid+'-mem',gauge:10000,get hp(){return u.hp},get paused(){return !s.mem},speed:()=>130}
  u.memosprite={unit:mem,get active(){return s.mem}}
  b.addClock(mem,()=>({unit:u,kind:'忆灵技',label:'坏人！麻烦！',fn(){
   mem.gauge=10000;charge(b,u,5)
   const m=i=>u.param('memoSkill','m01',i)
   b.strike(u,'忆灵技',()=>{
    for(let i=0;i<m(1)&&b.targets().length;i++)b.deal(u,b.pick(b.targets(),'迷迷弹射'),m(0),{label:'迷迷弹射',breakPower:5})
    for(const e of b.targets())b.deal(u,e,m(2),{label:'坏人！麻烦！',breakPower:10})
   })
   b.energy(u,10)
  }}))
  b.advance(u,30,u)
  if(u.tech)b.enqueue(u,'秘技',u.role.techName,()=>{
   for(const e of b.targets()){b.advance(e,-50,u);b.deal(u,e,1,{label:u.role.techName})}
  },0)
 },
 share(b,u,v,p){
  if(u.state.mem)p.cd+=b.stat(u,true).cd*u.param('memoTalent','m03')+100*u.param('memoTalent','m03',1)
 },
 on(b,u,event,x){
  const s=u.state,v=x.unit
  if(event==='turnStart'&&v===u)s.refund=false
  if(event==='actionResolved'&&v!==u&&x.kind==='忆灵技'&&u.rank>=2&&!s.refund){s.refund=true;b.energy(u,8)}
  if(!s.mem)return
  if(event==='release'&&v===u&&s.charge===100){s.charge=99;charge(b,u,1)}
  // Between reaching 100% and the queued assist, do not bank new energy.
  if(event==='energized'&&s.charge<100){
   s.stored+=x.actual
   const n=Math.floor(s.stored/10)
   s.stored-=10*n;charge(b,u,n)
  }
  if(u.rank>=4&&(event==='moveEnd'||event==='ultimateEnd')&&v.maxEnergy===0)charge(b,u,3)
  if(event==='damage'&&x.hit.type!=='真实'&&v.buffs.some(t=>t.name==='迷迷的声援'&&t.by===u.uid)){
   const extra=v.maxEnergy?Math.min(10,Math.max(0,Math.floor((v.maxEnergy-100)/10)))*.02:u.rank>=4?.06:0
   b.deal(v,x.enemy,1,{type:'真实',additional:true,base:x.hit.value*(u.param('memoSkill','m07')+extra),label:'迷迷的声援'})
  }
 },
 basic:{kind:'普攻',name:'包在我身上！',run(b,u){
  b.strike(u,'普攻',()=>b.deal(u,b.main(),u.param('basic','01'),{breakPower:10,label:'包在我身上！'}))
  b.sp(1);b.energy(u,20)
 }},
 enhanced:{alternate:'basic',kind:'强化普攻',name:'明天，一同写下！',ready:(b,u)=>u.state.epic>0&&u.state.mem,run(b,u){
  u.state.epic--
  b.strike(u,'强化普攻',()=>{
   for(let i=0;i<2;i++)for(const e of b.targets())b.deal(u,e,u.param('basic','08',i),{label:'明天，一同写下！',breakPower:10})
  })
  charge(b,u,10);b.energy(u,30);b.sp(1)
 }},
 skill:{kind:'战技',name:'就决定是你了！',prefer:(b,u)=>!u.state.mem,run(b,u){
  b.pay(u)
  if(u.state.mem)charge(b,u,10)
  else summonMem(b,u)
  b.energy(u,30)
 }},
 ultimate:{name:'一起上吧，迷迷！',run(b,u){
  summonMem(b,u);charge(b,u,40)
  b.strike(u,'终结技',()=>{
   for(const e of b.targets())b.deal(u,e,u.param('ultimate','03'),{label:'一起上吧，迷迷！',breakPower:20,cr:u.rank>=6?100:0})
  })
  b.energy(u,5);u.state.epic=Math.min(2,u.state.epic+1)
 }}
})
