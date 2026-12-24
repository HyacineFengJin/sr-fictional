// JS reference for differential tests. Production loads sre/examples/大黑塔.srz.
// 大黑塔 · Nanoka 4.7.55 · 战斗行迹全开。倍率参数来自 tables.js。
const 智识=v=>v?.role?.path==='智识'
const 双智识=b=>b.party.filter(智识).length>=2
const 精英=e=>e.elite===true
const 标记=(u,e)=>e.buffs.find(f=>f.by===u.uid&&f.name==='解读')
const 层=(u,e)=>标记(u,e)?.layers||0
const 最高=(u,list)=>[...list].sort((a,b)=>层(u,b)-层(u,a)||精英(b)-精英(a)||a.slot-b.slot)[0]
function 写入({b,u},e,n){
 const f=标记(u,e)||b.buff(e,'解读',9999,{},u)
 f.layers=n
 f.info='解读 '+n+' / 42 层'
}
function 施加(c,e,n){
 if(!e||e.hp<=0)return
 const old=层(c.u,e),now=Math.min(42,old+n)
 if(old===now)return
 写入(c,e,now)
 c.add('谜底',now-old)
}
function 分配(c,n){
 const live=c.b.targets(),优先=live.filter(精英)
 施加(c,c.b.pick(优先.length?优先:live,'解读 · 优先精英'),n)
}
function 开波(c){
 for(const e of c.b.targets())施加(c,e,1)
 分配(c,c.u.param('talent','04',5))
}
function 战技(c,强化){
 const {b,u}=c
 b.pay(u)
 const enemies=b.targets(),主=强化?b.chooseEnemy(enemies,最高(u,enemies)):b.main()
 const 中心=主.slot,周围=enemies.filter(e=>Math.abs(e.slot-中心)<=1)
 const 额外=u.rank>=1?Math.max(...周围.map(e=>层(u,e)))*.5:0
 const 计层=层(u,主)+额外,增伤=强化&&计层>=42?50:0
 const 编号=强化?'09':'02',倍率=u.param('skill',编号)
 if(强化)b.note('强化战技 · '+主.name+' · 实际解读 '+层(u,主)+' 层，计入 '+计层+' 层')
 b.strike(u,'战技',()=>{
   for(let i=0;i<=2;i++){
     for(const e of enemies)if(Math.abs(e.slot-中心)<=i)
       b.deal(u,e,倍率,{label:i?'扩散 '+i:'主目标',breakPower:5,dmg:增伤})
     if(i===0)施加(c,主,u.param('skill',编号,1))
   }
   if(!强化)return
   for(const e of b.targets()){
     const 天赋=u.param('talent','04',e===主?0:1)*计层*(双智识(b)?2:1)
     b.deal(u,e,u.param('skill','09',2)+天赋,{label:'解读 · 终段',breakPower:5,dmg:增伤})
   }
   if(主.hp>0){
     写入(c,主,u.rank>=1?15:1)
     // 冷漠的诚实在攻击后统一施加，避免主目标吃两次。
   }
 },{enhanced:强化})
 if(强化&&u.rank>=2)b.advance(u,35)
}
defineUnit({
 id:'1401',name:'大黑塔',path:'智识',element:'冰',rank:0,maxRank:6,kit:kits['1401'],
 traces:{basic:6,skill:10,ultimate:10,talent:10},energy:220,start:110,techName:'看看好看的',
 stats:{hp:3000,atk:3000,def:900,spd:104,cr:70,cd:150},
 coverage:'强化战技优先解读最高者，同层优先精英再按站位。普通战技选中心。谜底按实际新增层数记，转移按施加近似。单次攻击的行迹加层统一在攻击结束时结算。模拟宇宙场景秘技不在本实验内。',
 资源:{灵感:4,谜底:99},信号:{冷漠的诚实:5},
 过程:{
   解读最高者加层(c,n){
     const e=最高(c.u,c.b.targets())
     if(!e)return
     const old=层(c.u,e)
     施加(c,e,n)
     c.b.note(e.name+' · 解读 '+old+' → '+层(c.u,e))
   }
 },
 modifiers(b,u,v,p,mark){
   if(双智识(b)){p.cd+=80;mark?.('视界外来信',u)}
   if(u.rank>=4&&智识(v)){p.spd+=v.white.spd*.12;mark?.('大黑塔 · 四魂',u)}
   if(u.rank>=6&&u===v){p.冰穿透=(p.冰穿透||0)+20;mark?.('大黑塔 · 六魂',u)}
 },
 事件:{
   入场:[c=>{
     const {b,u}=c
     if(u.tech)b.buff(u,u.role.techName,2,{atk:u.white.atk*.6})
     if(u.rank>=2)c.add('灵感',1)
     开波(c)
   }],
   换波:[开波],
   敌人入场:[c=>{for(const e of c.x.enemies)施加(c,e,1)}],
   击杀:[c=>{const n=层(c.u,c.x.enemy);if(n)分配(c,n)}],
   攻击后:[c=>{
     const {x,b,u}=c
     if(!x.enemies.size||!b.party.includes(x.unit))return
     const live=[...x.enemies].filter(e=>e.hp>0)
     for(const e of live)施加(c,e,1)
     const count=Math.min(5,Math.max(x.enemies.size,双智识(b)?3:0))
     b.energy(u,3*count,true,'冷漠的诚实')
     if(双智识(b))施加(c,最高(u,live),智识(x.unit)?3:1)
     c.signal('冷漠的诚实',count)
   }],
   终结技后:[['获得','灵感',1],c=>{if(c.u.rank>=2)c.add('灵感',1)},c=>c.b.actNow(c.u)]
 },
 招式:{
   basic:{名称:'开窍了吗',执行:[
     ({b,u})=>b.strike(u,'普攻',()=>b.deal(u,b.main(),u.param('basic','01'),{label:'开窍了吗',breakPower:10})),
     ['能量',20],['战技点',1]
   ]},
   skill:{名称:'格局打开',可用:({b,s})=>b.world.sp>=1&&!s.灵感,执行:[c=>战技(c,false),['能量',30]]},
   enhanced:{名称:'我有一个大胆的想法',可用:({b,s})=>b.world.sp>=1&&s.灵感>0,
     执行:[['消耗','灵感',1],c=>战技(c,true),['能量',30]]},
   ultimate:{名称:'早说了是魔法吧',执行:[c=>{
     const {b,u,s}=c
     const list=b.targets().sort((a,d)=>精英(d)-精英(a)||层(u,d)-层(u,a))
     const sorted=list.map(e=>层(u,e)).sort((a,d)=>d-a)
     list.forEach((e,i)=>写入(c,e,sorted[i]))
     b.buff(u,'早说了是魔法吧',u.param('ultimate','03',4),{atk:u.white.atk*u.param('ultimate','03',3)})
     const extra=u.rank<6?0:list.length>=3?1.4:list.length===2?2.5:4
     const n=u.param('ultimate','03')+.01*s.谜底+extra
     b.strike(u,'终结技',()=>{for(const e of b.targets())b.deal(u,e,n,{label:'谜底 ×'+s.谜底,breakPower:20})})
   },['能量',5]]}
 }
})
