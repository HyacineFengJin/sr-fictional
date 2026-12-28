import assert from 'node:assert/strict'
import {lab,fixture,run,actor,close} from './nihility-actors.fixture.mjs'

// 第一步按实际穿戴件数计算常驻面板。动态条件另用统一的无光锥角色面板。
const outerIds=Array.from({length:34},(_,i)=>101+i)
const planarIds=Array.from({length:30},(_,i)=>301+i)
const archive=[105,106,107,109,112,113,118,120,303,305,315,]
const bare=()=>({cone:'0',super:1,outer:'0',inner:'0',pairs:[]})
const gear=(n,pair=false)=>{
 const ids=n>=300?[101,102,103,104,n,n]:pair?[n,n,...outerIds.filter(i=>i!==n).slice(0,2),301,302]:[n,n,n,n,301,302]
 return lab.relicGear(bare(),ids.map((set,slot)=>({slot,set:String(set)})))
}
const base=lab.gearEffect('1204',bare())
const white=lab.kits['1204'].white
const constants={
 101:{healing:10},102:{atkPct:.12},103:{defPct:.15},105:{物理:10},107:{火:10},109:{雷:10},111:{be:16},
 112:{虚数:10},113:{hpPct:.12},114:{spd:.06},116:{atkPct:.12},118:{be:16},119:{be:16},120:{atkPct:.12},121:{spd:.06},
 122:{cr:8},123:{atkPct:.12},125:{spd:.06},126:{cd:16},127:{cr:8},129:{cd:16},130:{spd:.06},131:{atkPct:.12},
 132:{hpPct:.12},133:{spd:.06},134:{cd:16},301:{atkPct:.12},302:{hpPct:.12},
 303:{ehr:10},304:{defPct:.15},305:{cd:16},306:{cr:8},307:{be:16},308:{err:5},309:{cr:8},310:{effectRes:10},
 311:{atkPct:.12},312:{err:5},313:{cr:4},314:{atkPct:.12},316:{spd:.06},317:{err:5},318:{cd:16},319:{hpPct:.12},
 320:{spd:.06},322:{atkPct:.12},323:{cr:8},324:{cd:16},327:{cr:8},329:{spd:.06},330:{spd:.06}
}
const four={102:{spd:.06},111:{be:16},117:{cr:4},120:{cr:6},124:{spd:-.08}}
function panel(g,mods){
 const p=lab.gearEffect('1204',g)
 for(const key of new Set([...Object.keys(p),...Object.keys(mods)])){
  const expected=(base[key]??0)+(mods[key]??0)*(key==='spd'?white[3]:1)
  assert.ok(Math.abs((p[key]??0)-expected)<1e-6,JSON.stringify([g,key,p[key],expected]))
 }
}
for(const n of [...outerIds,...planarIds]){
 assert.ok(lab.relics[n]&&lab.relicHelp[n],n)
 if(archive.includes(n))assert.ok(lab.sre.systems.includes('relic/'+n),n)
 if(n<300){
  const g=gear(n,true)
  assert.equal(g.outer,'0')
  assert.deepEqual(g.pairs,[String(n)])
  panel(g,constants[n]||{})
 }
 const mods={...constants[n]}
 for(const [k,v] of Object.entries(four[n]||{}))mods[k]=(mods[k]||0)+v
 panel(gear(n),mods)
}
for(const a of outerIds)for(const d of outerIds.filter(i=>i>a)){
 const g=lab.relicGear(bare(),[a,a,d,d,301,302].map((set,slot)=>({slot,set:String(set)})))
 const mods={...constants[a]}
 for(const [k,v] of Object.entries(constants[d]||{}))mods[k]=(mods[k]||0)+v
 panel(g,mods)
}
const testLab=fixture(`
const n=+(u.gear.pairs[0]||u.gear.inner)
const hit=(tag='普攻',o={},unit=u)=>b.strike(unit,tag,()=>b.deal(unit,m,.1,o))
const event=(name,kind='战技')=>b.emit(name,{unit:u,move:{kind}})
const hurt=()=>b.enemyAttack(m,{targets:[u],fixedDamage:100,energy:0})
const advance=()=>{u.turn++;event('turnStart')}
place('初始',()=>{})
switch(n){
 case 105: place('受击',hurt);place('攻击',()=>{for(let i=0;i<6;i++)hit()});break
 case 106: place('满血',advance);place('伤害',hurt);place('半血',()=>{u.hp=2000;advance()});break
 case 107: place('招式',()=>{hit('强化战技');hit('普攻',{element:'火'});event('ultimateEnd');b.strike(u,'战技',()=>{for(let i=0;i<2;i++)b.deal(u,m,.1,{element:'火'})});hit('普攻',{element:'火'})});break
 case 109: place('普攻',()=>event('moveStart','普攻'));place('强化',()=>event('moveStart','强化战技'));break
 case 112: place('禁锢',()=>{hit();b.buff(m,'减防',1,{defDown:10},v);hit();b.buff(m,'禁锢',2,{slow:10},v).debuff=true;hit()});break
 case 113: place('敌方扣血',()=>b.loseLife(u,10));place('队友扣血',()=>b.drain(u,10,v));place('受击',()=>{hurt();hurt()});break
 case 118: place('终结技',()=>{event("ultimate");event("ultimate")});break
 case 120:place('勇烈',()=>{hit('终结技');hit('追加攻击');hit('战技');hit('终结技')});break
 case 303:place('转化',()=>b.buff(u,'命中',1,{ehr:120}));break
 case 305:place('首攻',()=>{hit();hit()});break
 case 315:place('追击',()=>{hit();hit('追加攻击',{},v);hit('反击');for(let i=0;i<6;i++)hit('追加攻击',{},v);hit('终结技');hit('追加攻击')});break
}
`)
function test(n,{pair=false,id=1204,team=[1213],stats={},scenario=testLab,configure}={}){
 return run(scenario,id,{team,disabledTraces:['绸缪','伏辰'],configure(c){
  for(const t of c.team){
   t.gear=bare()
   Object.assign(t.stats,{hp:4000,atk:2000,def:1000,dmg:0,ignore:0,err:100,cr:40,cd:100,ehr:0,be:0,healing:0,spd:110,shieldBonus:0,effectRes:0,el:0,pen:0})
  }
  c.team[0].gear=gear(n,pair)
  Object.assign(c.team[0].stats,stats)
  for(const e of c.enemies){e.tough=500;e.weak=[]}
  configure?.(c)
 }})
}
const stats=r=>actor(r).stats
const bonus=h=>h.stats.dmg
for(const pair of [true,false]){
 const value=pair?0:1
 const [idle,one,cap]=test(105,{pair})
 close(stats(idle).atk,2000);close(stats(one).atk,2000+value*white[1]*.05);close(stats(cap).atk,2000+value*white[1]*.25)
 const [,full,hit,low]=test(106,{pair})
 close(actor(full).energy,0);close(actor(hit).hp,3908);close(actor(low).hp,2000+320*value);close(actor(low).energy,5*value)
 const fire=test(107,{pair})[1].hits
 assert.deepEqual(fire.map(bonus),[12,0,24,24,0].map(x=>x*value))
 const [,basic,skill]=test(109,{pair})
 close(stats(basic).atk,2000);close(stats(skill).atk,2000+value*white[1]*.2)
 const jail=test(112,{pair})[1].hits
 assert.deepEqual(jail.map(h=>h.cr),[40,40+10*value,40+10*value])
 assert.deepEqual(jail.map(h=>h.cd),[100,100,100+20*value])
 const [,loss,cost,attacked]=test(113,{pair})
 close(stats(loss).cr,40);close(stats(cost).cr,40+8*value);close(stats(attacked).cr,40+16*value)
 close(stats(test(118,{pair})[1]).be,0)
 for(const t of test(118,{pair,id:1217})[1].after.units)close(t.stats.be,30*value)
 assert.deepEqual(test(120,{pair})[1].hits.map(bonus),[0,0,0,36*value])
}
{
 const [a,b]=test(303)
 close(stats(a).atk,2000);close(stats(b).atk,2000+white[1]*.25)
 close(stats(test(303,{stats:{ehr:40}})[0]).atk,2000+white[1]*.1)
 for(const cd of [119,120])assert.deepEqual(test(305,{stats:{cd}})[1].hits.map(h=>h.cr),[cd===120?100:40,40])
 const h=test(315)[1].hits
 close(bonus(h[0]),0);close(bonus(h[1]),0);close(bonus(h[2]),10);close(bonus(h.at(-2)),0);close(bonus(h.at(-1)),25);close(h.at(-1).cd,125)
}
console.log('通过 · '+Object.keys(lab.relics).length+' 套面板、561 种二件散搭、'+archive.length+' 套新增遗器战斗条件')

// 旧套装按同一角色、同一攻击比较，二件套测试仅用一对，所有常驻属性已在前面独立检查。
const oldLab=fixture(`
const n=+(u.gear.pairs[0]||u.gear.inner||0)
const hit=(tag='普攻',o={})=>b.strike(u,tag,()=>b.deal(u,m,.1,o))
const ev=(event,kind='战技')=>b.emit(event,{unit:u,move:{kind}})
const target=(kind='战技',group=false)=>b.emit('targetAlly',{unit:u,target:v,kind,group})
const buff=(name,mods={})=>b.buff(m,name,2,mods,u)
const shield=source=>{v.shield=100;b.emit('shield',{unit:v,from:source})}
const summoned=()=>u.role.skill.run(b,u)
place('对照',()=>{})
place('条件 A',()=>{
 switch(n){
 case 102:hit('强化普攻');hit('战技');break
 case 104:hit('普攻',{element:'冰'});ev('ultimate');hit('终结技',{element:'冰'});break
 case 108:hit('普攻',{element:'量子'});m.weak.push('量子');hit('普攻',{element:'量子'});break
 case 110:hit('普攻',{element:'风'});ev("ultimateEnd");break
 case 111:m.weak.push(u.element);m.tough=10;hit('普攻',{breakPower:10});break
 case 114:ev('ultimate');ev('ultimate');break
 case 115:b.strike(u,'反击',()=>{for(let i=0;i<9;i++)b.deal(u,m,.1)});break
 case 116:for(let i=0;i<4;i++)buff('dot'+i).dot={kind:'灼烧'};hit();break
 case 117:buff('a',{vul:10});buff('b',{slow:10});hit();ev('debuffApplied');hit();break
 case 119:hit('普攻',{type:'击破'});hit('普攻',{type:'超击破'});break
 case 121:case 133:target('忆灵技');break
 case 122:hit('强化战技');ev('ultimateEnd');hit('强化战技');ev('moveEnd','强化战技');hit('战技');break
 case 123:case 127:case 323:ev('moveEnd');break
 case 124:hit('普攻',{element:'量子'});break
 case 125:b.heal(v,10,u);break
 case 126:for(let i=0;i<3;i++)b.emit('targetAlly',{unit:v,target:u,kind:'战技'});ev('ultimate');break
 case 128:shield(u);break
 case 129:b.world.earned=100;break
 case 130:ev('showStart');break
 case 131:ev('turnStart');ev('moveStart','强化战技');hit('强化战技');break
 case 132:buff('减防',{defDown:10});hit();break
 case 134:ev('moveStart','强化普攻');hit('强化普攻');break
 case 306:hit('战技');hit('终结技');hit('追加攻击');break
 case 309:hit('普攻');hit('强化战技');hit('终结技');break
 case 313:case 326:hit('反击');b.deal(u,l,1,{base:1e12});break
 case 316:m.weak.push('火');hit();break
 case 322:hit();hit('持续伤害');break
 case 324:for(let i=0;i<3;i++)b.pay(u);break
 case 325:b.buff(u,'欢愉',1,{el:100});ev('turnEnd');break
 }
})
place("条件 B",()=>{
 switch(n){
 case 115:hit('反击');break
 case 121:case 133:u.state.good=10;target();target('终结技');break
 case 123:case 127:case 323:
  if(u.id==='8008'){summoned();ev('moveEnd','强化战技');hit('忆灵技')}
  break
 case 128:shield(v);break
 case 131:ev('ultimateEnd');hit('强化战技');break
 case 325:u.buffs=u.buffs.filter(f=>f.name!=='欢愉');break
 }
})
`)
const old=(n,opt={})=>test(n,{scenario:oldLab,...opt})
const first=(n,stats={},opt={})=>old(n,{stats,...opt})[0]
const teamStat=(r,k)=>r.after.units[1].stats[k]
assert.equal(first(101).after.shared.sp,4)
assert.equal(first(101,{},{pair:true}).after.shared.sp,3)
for(const pair of [true,false]){
 const get=(n,opt={})=>old(n,{...opt,pair})
 const x=pair?0:1
 assert.deepEqual(get(102)[1].hits.map(bonus),[10*x,0])
 close(stats(get(103)[0]).shieldBonus,20*x)
 const ice=get(104)[1].hits
 close(bonus(ice[0]),10);close(ice[1].cd,100+25*x)
 const quantum=get(108)[1].hits
 assert.deepEqual(quantum.map(bonus),[10,10]);assert.deepEqual(quantum.map(h=>h.ign),[10*x,20*x])
 const wind=get(110)[1]
 close(bonus(wind.hits[0]),10);close(actor(wind).next,10000*(1-.25*x)/110)
 close(actor(get(111)[1]).energy,3*x)
 close(stats(get(114,{id:1217})[1]).spd,110+lab.kits[1217].white[3]*.12*x)
 const [,duke,next]=get(115)
 close(bonus(duke.hits[0]),20);close(stats(duke).atk,2000+white[1]*.48*x);close(next.hits[0].stats.atk,2000+white[1]*.06*x)
 duke.hits.forEach((h,j)=>close(h.stats.atk,2000+white[1]*.06*x*Math.min(8,j+1)))
 close(get(116)[1].hits[0].ign,18*x)
 const diver=get(117)[1].hits
 assert.deepEqual(diver.map(bonus),[12,12]);assert.deepEqual(diver.map(h=>h.cd),[100+8*x,100+16*x])
 assert.deepEqual(get(119,{stats:{be:250}})[1].hits.map(h=>h.ign),[10*x,25*x])
 const [,memo,gift]=get(121)
 close(teamStat(memo,'cd'),100);close(teamStat(gift,'cd'),100+36*x)
 assert.deepEqual(get(122)[1].hits.map(bonus),[20*x,45*x,20*x])
 const [,absent,present]=get(123,{id:8008})
 close(stats(absent).spd,110);close(stats(present).spd,110+lab.kits[8008].white[3]*.06*x);close(actor(present).buffs.find(f=>f.name==='凯歌祝捷的英豪')?.mods.cd??0,30*x)
 const low=get(124,{stats:{spd:94}})[1]
 close(bonus(low.hits[0]),10);close(stats(low).cr,40+32*x)
 const rain=get(125)[1]
 close(teamStat(rain,'cd'),100+15*x);close(stats(rain).spd,110+white[3]*.06*x)
 close(stats(get(126)[1]).atk,2000+white[1]*.48*x)
 const [,off,on]=get(127,{id:8008})
 close(teamStat(off,'dmg'),0);close(teamStat(on,'dmg'),15*x)
 close(teamStat(get(127)[1],'dmg'),0)
 const [,given,replaced]=get(128)
 close(stats(given).shieldBonus,10+12*x);close(teamStat(given,'cd'),100+15*x);close(teamStat(replaced,'cd'),100)
 close(stats(get(129)[1]).eIgnore,20*x)
 const diviner=get(130,{stats:{spd:160}})[1]
 close(stats(diviner).cr,40+18*x);close(teamStat(diviner,'el'),10*x)
 const [,fire,done]=get(131)
 close(bonus(fire.hits[0]),18*x);close(bonus(done.hits[0]),0)
 const booster=get(132)[1]
 close(booster.hits[0].cd,100+28*x);close(teamStat(booster,'dmg'),15*x)
 const [,notSkill,skill]=get(133)
 close(teamStat(notSkill,'el'),0);close(teamStat(skill,'el'),16*x);close(teamStat(skill,'cd'),100+12*x)
 const basic=get(134)[1]
 close(bonus(basic.hits[0]),36*x);close(stats(basic).atk,2000+white[1]*.2*x)

}
console.log('通过 · 外圈 34 套二件和四件实战对照')
for(const spd of [119,120,134,135,144,145,159,160,179,180]){
 close(stats(first(301,{spd})).atk,2000+(spd>=120?.12*white[1]:0))
 close(stats(first(302,{spd})).atk,2000+(spd>=120?.08*white[1]:0))
 close(stats(first(307,{spd})).be,spd>=145?20:0)
 close(actor(first(308,{spd})).next,(spd>=120?6000:10000)/spd)
 close(stats(first(311,{spd})).dmg,spd>=160?18:spd>=135?12:0)
 close(stats(first(320,{spd})).healing,spd>=180?20:spd>=135?12:0)
 close(teamStat(first(330,{spd}),'be'),spd>=145?18:0)
}
for(const ehr of [49,50])close(stats(first(304,{ehr})).def,1000+(ehr>=50?white[2]*.15:0))
for(const cr of [49,50,69,70]){
 assert.deepEqual(old(306,{stats:{cr}})[1].hits.map(bonus),cr>=50?[0,15,15]:[0,0,0])
 assert.deepEqual(old(309,{stats:{cr}})[1].hits.map(bonus),cr>=70?[20,20,0]:[0,0,0])
}
for(const effectRes of [29,30])close(teamStat(first(310,{effectRes}),'cd'),effectRes>=30?110:100)
close(teamStat(first(312,{}, {team:[1213]}),'dmg'),0)
close(teamStat(first(312,{}, {team:[1211]}),'dmg'),10)
close(stats(old(313)[1]).cd,104)
close(stats(first(314)).cr,40)
close(stats(first(314,{}, {team:[1302]})).cr,52)
close(stats(old(316)[1]).be,40)
close(stats(first(317)).atk,2000)
close(stats(first(317,{}, {configure(c){c.team[0].gear=bare();c.team[1].gear=gear(317)}})).atk,2000+.12*white[1])
close(stats(first(318)).cd,132)
close(stats(first(318,{}, {id:1213,team:[1204]})).cd,100)
for(const hp of [4999,5000])close(stats(first(319,{hp})).cd,hp>=5000?128:100)
for(let i=0;i<4;i++)close(stats(first(321,{}, {team:[1213,1211,1215].slice(0,i)})).dmg,(3-i)*12)
for(const atk of [2399,2400,3599,3600])assert.deepEqual(old(322,{stats:{atk}})[1].hits.map(bonus),[0,atk>=3600?24:atk>=2400?12:0])
close(teamStat(first(323),'spd'),110)
close(teamStat(old(323,{id:8008})[2],'spd'),110+.08*lab.kits[1213].white[3])
close(stats(old(324)[1]).cd,132)
for(const el of [31,32,71,72]){
 const [initial,peak,after]=old(325,{stats:{el}})
 close(stats(initial).cd,el>=72?132:el>=32?120:100)
 close(stats(peak).cd,132);close(stats(after).cd,132)
 close(actor(first(329,{el})).next,(el>=40?6000:10000)/110)
}
const arena=old(326)[1]
close(stats(arena).atk,2000+.24*white[1]);close(teamStat(arena,'cd'),112)
close(stats(first(327)).cd,100)
close(stats(first(327,{}, {id:1213,team:[1313]})).cd,132)
close(stats(first(328)).dmg,0)
close(stats(first(328,{}, {id:1221})).dmg,8)
console.log('通过 · '+planarIds.length+' 套内圈的阈值与触发')
// 藿藿一魂是角色常驻钩子，速度门槛必须看到它。门槛失效后不能残留。
for(const [set,spd,key,gain] of [[301,109,'atk',white[1]*.12],[307,134,'be',20],[311,124,'dmg',12]]){
 const aura=rank=>stats(first(set,{spd},{team:[1217],configure(c){c.team[1].rank=rank;c.team[1].state.ward=2}}))
 const off=aura(0),on=aura(1)
 close(on.spd-off.spd,white[3]*.12)
 close(on[key]-off[key],gain)
}
