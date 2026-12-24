defineRole({
 id:'1302',name:'银枝',path:'智识',element:'物理',rank:0,maxRank:6,kit:kits['1302'],traces:{basic:6,skill:10,ultimate:10,talent:10},
 energy:180,start:90,stats:{hp:3100,atk:3200,def:820,spd:134,cr:53,cd:150,dmg:38.8},
 techName:'纯粹高洁宣言',state:{apotheosis:0},
 coverage:'终结技达到90能量即施放，满180能量时使用高档。升格按每次命中结算；慷慨为开战时在场的敌方目标回能。秘技在首个正常行动前结算。',
 stack(u,n=1){u.state.apotheosis=Math.min(u.param('talent','04',2)+(u.rank>=4?2:0),u.state.apotheosis+n)},
 modifiers(b,u,v,p){
  if(v!==u)return
  p.cr+=u.state.apotheosis*u.param('talent','04',1)*100
  if(u.rank>=1)p.cd+=u.state.apotheosis*4
 },
 hit(b,u,e,mult,label,breakPower,ignore=0){
  const dmg=e&&e.hp<=e.base.hp*.5?15:0
  b.deal(u,e,mult,{label,breakPower,dmg,ignore})
 },
 setup(b,u){
  if(u.rank>=4)u.role.stack(u,2)
  b.energy(u,2*b.targets().length)
  if(u.tech)b.enqueue(u,'秘技','纯粹高洁宣言',()=>{
   for(const e of b.targets())u.role.hit(b,u,e,.8,'纯粹高洁宣言',0)
   b.energy(u,15)
  })
 },
 on(b,u,event,x){
  if(event==='enemyEnter'||event==='waveStart')b.energy(u,2*x.enemies.length,false,'敌人入场')
  if(x.unit!==u)return
  if(event==='turnStart')u.role.stack(u)
  if(event==='damage'&&x.hit.type==='直伤'&&['普攻','战技','终结技'].includes(x.hit.tag)){
   u.role.stack(u);b.energy(u,u.param('talent','04'))
  }
 },
 basic:{name:'芬芳一现',kind:'普攻',run(b,u){
  b.strike(u,'普攻',()=>u.role.hit(b,u,b.main(),u.param('basic','01'),'芬芳一现',10))
  b.energy(u,20);b.sp(1)
 }},
 skill:{name:'公正，此处盛放',kind:'战技',run(b,u){
  b.pay(u);b.strike(u,'战技',()=>{
   for(const e of b.targets())u.role.hit(b,u,e,u.param('skill','02'),'公正，此处盛放',10)
  });b.energy(u,30)
 }},
 ultimate:{name:'驻于花庭，赐与尽美',ready(b,u){return u.energy>=u.param('ultimate','03',1)},run(b,u){
  const p=i=>u.param('ultimate','14',i),full=u.energyPaid>=p(3)
  const label=full?'驻「我」华庭，授予至勋':'驻于花庭，赐与尽美'
  b.action.label=label
  if(u.rank>=2&&b.targets().length>=3)b.buff(u,'玛瑙石的谦卑',1,{atk:u.white.atk*.4})
  const ignore=u.rank>=6?30:0
  b.energy(u,u.energyPaid-(full?p(3):u.param('ultimate','03',1)),true)
  b.strike(u,'终结技',()=>{
   for(const e of b.targets())u.role.hit(b,u,e,full?p(0):u.param('ultimate','03'),label,20,ignore)
   if(!full)return
   for(let i=0;i<p(1);i++){
    const e=b.pick(b.targets(),'至勋追加命中 '+(i+1))
    if(!e)break
    u.role.hit(b,u,e,p(2),'至勋追加命中 '+(i+1),5,ignore)
   }
  });b.energy(u,5)
 }}
})
