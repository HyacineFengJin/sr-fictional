// Path module. Other teams can run without this clock. All percentage stats are percentage points.
function memberCount(b){return b.living().filter(u=>!u.form&&u.role.path==='欢愉').length}
function elHit(b,u,t,n,label,opt={}){
 return b.deal(u,t,n,{type:'欢愉',label,...opt})
}
function charge(b,u,n,ttl=2){
 ttl+=u.role.extraGoodTurns||0
 if(n<=0)return
 if(u.role.bank)u.role.bank(b,u,n)
 else{
   u.goodParts.push({n,left:ttl})
   u.state.good+=n
 }
 b.emit('charged',{unit:u,amount:n})
}
// ElationBasicLevelDamage, levels 1–100. The level 120 row repeats 100.
const eventElationBase=[0,108,116,124,135.05276,141.0188,147.04564,153.1321,159.27693,165.47893,171.73688,182.98882,194.13596,205.17833,216.11589,226.94867,237.67665,248.29984,258.81824,269.23184,279.54068,298.66458,317.60223,336.35364,354.9188,373.2977,391.49036,409.49677,427.31693,444.9508,462.39847,492.85513,522.36194,550.94666,578.6358,605.45496,631.4288,656.58093,680.93427,704.51074,727.3316,816.248,903.5766,989.35956,1073.6376,1156.4498,1237.8344,1317.8276,1396.4651,1473.781,1549.8082,1742.1199,1929.7411,2112.8413,2291.582,2466.117,2636.593,2803.1501,2965.9216,3125.0356,3280.6135,3504.643,3723.8022,3938.2483,4148.132,4353.5967,4554.781,4751.817,4944.832,5133.9478,5319.2812,5560.609,5797.2046,6029.206,6256.746,6479.9517,6698.9463,6913.847,7124.7686,7331.82,7535.107,7630.2607,7728.936,7831.2617,7937.374,8047.412,8161.5215,8279.854,8402.563,8529.813,8661.771,8798.612,8940.517,9087.671,9240.2705,9398.516,9562.616,9732.788,9909.257,10092.255,10282.023]
// BattleEventSkillConfig 7000103 and StageAbility_Elation Skill41_Phase2.
// Choose a side independently per hit, then bounce to a target on it.
function soloAha(b,a,n){
 const g=b.world,label='要有笑声'
 a.gauge=10000
 g.show=n;g.stageDamage=0
 b.note('无可参演单位 · 本轮计入 '+n+' 笑点')
 for(let i=0;i<10&&b.targets().length&&b.available().length;i++){
   if(b.random(label+' · 敌我')<.5){
     const e=b.pick(b.targets(),label+' · 敌方')
     const base=eventElationBase[cap(Math.round(e.level),1,100)]
     elHit(b,a,e,2,label,{points:n,neutralBase:base,crit:false})
   }else{
     const u=b.pick(b.available(),label+' · 我方')
     b.enemyAttack(a,{targets:[u],fixedDamage:1,energy:3})
   }
 }
 g.show=null;g.ahaExtraSpeed=0;g.threshold=false
 if(!g.noJoyCost)g.joy=Math.max(0,g.joy-n)
 b.emit('showEnd',{players:[],n,fixed:null})
 if(!g.joy&&!memberCount(b))a.paused=true
}
function performance(b,fixed=null,origin='秘技',showMult=1){
 const a=b.aha,g=b.world
 const n=fixed??g.joy,players=b.available().filter(u=>u.role.show).sort((x,y)=>x.role.order-y.role.order)
 b.enqueue(a,'阿哈时刻',fixed===null?'阿哈时刻':origin+' · 阿哈时刻',()=>{
   if(fixed===null)a.gauge=10000
   b.note('本轮计入 '+n+' 点'+(fixed===null?'':' · 不消耗队伍笑点'))
   g.show=n;g.stageDamage=0
   for(const u of players){
     const {name,run}=u.role.show
     b.enqueue(u,'欢愉技',typeof name==='function'?name(b,u):name,()=>{g.showMult=showMult;b.emit('showStart',{unit:u,n});try{run(b,u,n)}finally{g.showMult=1}},2)
   }
   b.enqueue(a,'时刻结束','好活结算',()=>{
     g.show=null;g.ahaExtraSpeed=0
     if(fixed===null&&!g.noJoyCost)g.joy=Math.max(0,g.joy-n)
     for(const u of players)if(u.hp>0)charge(b,u,n)
     g.threshold=false
     b.joy(players.length+(g.asc&&fixed===null?Math.floor(n*.1):0))
     b.emit('showEnd',{players,n,fixed})
     b.note('参演 '+players.length+' 人 · 各获得 '+n+' 好活')
   },3)
 },1)
}
defineSystem({
 init(b){
   const g=b.world
   Object.assign(g,{earned:g.joy,asc:0,show:null,threshold:false,ahaBase:80})
   function ensureClock(){
     if(b.aha){if(g.joy>0)b.aha.paused=false;return}
     const a=b.aha={name:'阿哈',id:'aha',uid:'aha',hp:1,gauge:10000,environment:true,element:'量子',
       base:{...defaults,atk:0,cr:0},state:{},buffs:[],
       speed:()=>g.ahaBase+(g.ahaExtraSpeed||0)+b.living()
         .filter(x=>!x.form&&x.role.path==='欢愉').map(x=>b.stat(x).spd).sort((x,y)=>y-x).reduce((s,x,i)=>s+.2*x/(2**i),0)}
     b.addClock(a,()=>{
       if(!b.available().some(u=>u.role.show)){
         if(!g.joy){a.paused=true;return null}
         return {unit:a,kind:'阿哈时刻',label:'要有笑声',fn:()=>soloAha(b,a,g.joy)}
       }
       performance(b);return null
     })
   }
   b.joy=n=>{if(n<=0)return;g.joy+=n;g.earned+=n;ensureClock();b.emit('joy',{amount:n})}
   b.formulas.set('欢愉',(b,{u,s,p,o})=>{
     const points=(o.points??u.state.good??0)+(o.extraPoints||0)
     if(o.minEl!=null)s.el=Math.max(s.el,o.minEl)
     return {base:o.neutralBase??7535.107,bonus:(1+s.el/100)*(1+5*points/(points+240))*(1+s.amplify/100),extra:{points,ignore:p.eIgnore,amplify:s.amplify}}
   })
   b.charge=charge
   for(const u of b.party){u.goodParts=[];u.state.good??=0;if(!u.role.bank&&u.state.good)u.goodParts.push({n:u.state.good,left:2+(u.role.extraGoodTurns||0)})}
   if(memberCount(b)||g.joy>0)ensureClock()
 },
 hit(b,{u,s,tag,type,o}){
   if(b.world.showMult>1&&tag==='欢愉技')o.mult=(o.mult??1)*b.world.showMult
 },
 on(b,event,x){
   const g=b.world
   if(event==='damage'&&g.show!=null&&x.hit.type!=='真实')g.stageDamage+=x.hit.value
   if(event==='turnEnd'&&!x.extra&&!x.unit.role.bank){
     const u=x.unit
     for(const part of u.goodParts)if(--part.left===0)u.state.good=Math.max(0,u.state.good-part.n)
     u.goodParts=u.goodParts.filter(t=>t.left>0)
   }
   if(event==='death'&&b.aha&&!memberCount(b)&&!g.joy)b.aha.paused=true
 }
})
