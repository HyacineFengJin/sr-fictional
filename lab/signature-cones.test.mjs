import assert from 'node:assert/strict'
import {create} from './simulator.mjs'
function probe(b){
 const [u,v]=b.party,[e]=b.targets(),a=u.lc,c=u.gear.cone
 const near=(x,y)=>{if(!(Math.abs(x-y)<1e-5))throw Error(c+' S'+u.gear.super+' '+x+' != '+y)}
 const has=(t,name)=>t.buffs.find(f=>f.name===name)
 const atk=()=>b.stat(u).atk,dmg=()=>b.stat(u).dmg
 const hit=(tag='普攻',t=u,list=[e])=>{
   const i=b.action.hits.length
   b.strike(t,tag,()=>{for(const q of list)b.deal(t,q,.01,{label:'测试'})})
   return b.action.hits[i]
 }
 const dot=()=>{
   const i=b.action.hits.length
   b.deal(u,e,.01,{label:'测试',damageTag:'持续伤害',additional:true,crit:false})
   return b.action.hits[i]
 }
 const fake=(kind='触电',t=u)=>{b.buff(e,kind,3,{},t).dot={kind,element:'雷',stacks:1,multiplier:.02}}
 const target=(group=false)=>b.emit('targetAlly',{unit:u,target:v,group,kind:'战技'})
 const hurt=(unit=u)=>b.emit('hurt',{unit,from:e,loss:1})
 const ult=()=>b.emit('ultimateEnd',{unit:u})
 const follow=()=>hit('追加攻击')
 const d=dmg(),p=b.stat(u),n=u.energy,w=u.white
 let h=u.hp
 switch(+c){
 case 23000:
   near(atk()-u.base.atk,b.targets().length*w.atk*a[1])
   hit();near(dmg(),d);b.emit('weaknessBroken',{unit:v,enemy:e});near(dmg()-d,100*a[0]);break
 case 23002:
   hurt(v);near(u.hp,h);hurt();hurt();near(u.hp-h,p.atk*a[1]);near(dmg()-d,100*a[2]);break
 case 23004:
   near(hit().stats.atk,p.atk);fake()
   {const s=hit('战技').stats;near(s.atk,p.atk+w.atk*a[2]);near(s.ehr,p.ehr+100*a[1]);near(s.dmg-d,100*a[0])}
   near(atk(),p.atk);break
 case 23006:
   hit('普攻',v);near(b.stat(u).spd,p.spd);for(let i=0;i<4;i++)hit()
   near(has(e,'游丝').dot.multiplier,a[0]);near(b.stat(u).spd-p.spd,a[3]*w.spd*a[2]);break
 case 23007:
   near(follow().cr,p.cr);near(+!!has(e,'以太编码'),0)
   fake();fake('裂伤');fake('灼烧');near(hit().cr-p.cr,100*a[2]);near(has(e,'以太编码').mods.vul,100*a[4]);break
 case 23009:
   b.drain(u,1,v);near(dmg(),d);b.drain(u,1,u);near(hit().stats.dmg-d,100*a[2]);near(dmg(),d);break
 case 23010:
   near(follow().stats.dmg,d);near(hit('战技').stats.dmg-d,100*a[1]);near(follow().stats.dmg-d,100*a[2]);near(follow().stats.dmg,d);break
 case 23011:
   b.emit('hurt',{unit:u,loss:0});near(dmg(),d);b.drain(u,2,u);near(dmg()-d,100*a[1])
   h=u.hp;b.emit('waveStart',{enemies:b.targets()});near(u.hp-h,(p.hp-h)*a[2]);break
 case 23012:
   hit('终结技');near(b.stat(u).cr,p.cr);hit();near(b.stat(u).cr-p.cr,100*a[1]);near(u.eq.sleepReady,a[3]);break
 case 23013:
   hit();near(b.action.hits.length,1);b.heal(u,100,u);hit('普攻',v)
   near(b.action.hits.at(-1).value,100*a[2]);b.heal(u,100,u);hit();near(b.action.hits.length,4);break
 case 23014:
   hurt();near(hit().stats.dmg,d);hurt(v);hurt(v);hurt(v)
   {const r=hit();near(r.stats.dmg-d,300*a[2]);near(r.ign,100*a[3]);near(hit().ign,0)} break
 case 23015:
   hit('战技');near(atk(),p.atk);hit();hit();hit()
   near(atk()-p.atk,2*w.atk*a[3]);near(b.stat(u).err-p.err,200*a[4]);break
 case 23016:
   near(hit().stats.dmg,d);near(follow().stats.dmg-d,100*a[1])
   follow();near(hit('普攻',v).cd-b.stat(v).cd,200*a[2]);break
 case 23020:
   near(follow().ign,0);fake();near(hit('终结技').cd-p.cd,100*a[1])
   near(dmg()-d,100*a[3]);near(follow().ign,100*a[4]);break
 case 23022:
   hit();near(atk(),p.atk);fake();fake('裂伤');hit();hit()
   near(atk()-p.atk,2*a[1]*w.atk);near(dot().ign,200*a[2]);near(hit().ign,0);break
 case 23023:
   hit();near(+!!has(e,'命运从未公平'),0)
   b.emit('shield',{unit:v,from:u});near(b.stat(u).cd-p.cd,100*a[1])
   follow();near(has(e,'命运从未公平').mods.vul,a[4]*100);break
 case 23024:
   near(dot().stats.dmg,d);near(hit().stats.dmg-d,100*a[1]);near(has(e,'泡影').turns,1)
   near(hit('终结技').stats.dmg-d,100*(a[1]+a[2]));break
 case 23026:
   for(let i=0;i<6;i++)hit('普攻',v)
   near(b.stat(u).err-p.err,100*a[0]*a[1]);near(dmg(),d)
   b.emit('ultimate',{unit:u});near(b.stat(u).err,p.err);near(dmg()-d,100*a[2]);near(atk()-p.atk,a[3]*w.atk);break
 case 23027:
   near(p.spd,u.base.spd);u.base.be=100*a[1];near(b.stat(u).spd-p.spd,w.spd*a[3]);near(hit().ign,0)
   b.deal(u,e,.1,{type:'击破',label:'测试'});near(b.action.hits.at(-1).ign,100*a[2]);break
 case 23028:
   near(hit('战技').ign,0);near(follow().ign,100*a[5]);near(follow().stats.dmg-d,400*a[3]);break
 case 23029:
   follow();near(+!!has(e,'卸甲'),0);hit();near(has(e,'卸甲').mods.vul,a[2]*100)
   fake();hit();near(+!!has(e,'卸甲'),0);near(has(e,'穷寇').mods.vul,100*(a[2]+a[5]));break
 case 23030:
   near(p.aggro,100*a[3]);near(follow().stats.dmg,d);ult();ult();near(follow().stats.dmg-d,200*a[2]);break
 case 23031:
   near(hit('终结技').ign,0);follow();follow();near(hit('终结技').ign,200*a[1])
   b.emit('turnEnd',{unit:u,extra:false});near(hit('终结技').ign,100*a[1]);break
 case 23033:
   near(n,a[1]);hit();near(u.gauge,10000);ult();hit();near(u.gauge,10000);hit();near(u.gauge,10000*(1-a[2]));break
 case 23034:
   target(true);near(u.energy,n);target();near(u.energy-n,a[0]);near(b.world.sp,2)
   target();near(has(v,'圣咏').mods.dmg,200*a[1]);near(b.world.sp,3);break
 case 23048:
   target(true);near(+!!has(v,'金血铭刻的时代'),0);target()
   near(hit('战技',v).stats.dmg-b.stat(v).dmg,100*a[3]);ult();near(b.world.sp,2);hit('终结技');near(b.world.sp,3);break
 case 24002:
   hurt(v);near(u.shield,0);hurt();near(u.shield,p.hp*a[1]);near(b.emit('beforeHurt',{unit:u,from:e,amount:100}).amount,100*(1-a[4]))
   u.shield=0;hurt();near(u.shield,0);break
 case 24003:
   fake('灼烧',v);b.emit('kill',{unit:v,enemy:e});near(u.energy,n);fake();b.emit('kill',{unit:v,enemy:e});near(u.energy-n,a[3])
   near(dot().stats.dmg,d);b.emit('ultimate',{unit:u});near(dot().stats.dmg-d,100*a[1]);break
 case 24004:
   hit();near(b.stat(u).spd,p.spd);hit('战技',u,b.targets());near(b.stat(u).spd-p.spd,w.spd*a[3])
   near(atk()-p.atk,3*w.atk*a[1]);hit();near(atk()-p.atk,w.atk*a[1]);break
 default:throw Error(c)
 }
}
const lab=create(['defineSystem({ready(b){b.enqueue(b.party[0],"测试","光锥",()=>('+probe.toString()+')(b),1)}})'])
const paths={存护:1001,丰饶:1105,智识:1003,虚无:1004,同谐:1101,毁灭:1107,巡猎:1002}
const ids=[23000,23002,23004,23006,23007,23009,23010,23011,23012,23013,23014,23015,23016,23020,23022,23023,23024,23026,23027,23028,23029,23030,23031,23033,23034,23048,24002,24003,24004]
for(let id of ids)for(let rank=1;rank<=5;rank++){
 const cfg=lab.fresh()
 cfg.team=[paths[lab.cones[id].path],1008].map((role,i)=>({
  id:String(role),energy:0,tech:false,rank:0,hp:50,disabledTraces:lab.catalog[role].traceNodes||[],
  gear:{cone:i?null:String(id),super:rank,outer:null,inner:null,pairs:[]},
  stats:{atk:2000,hp:6000,cr:0,cd:220,err:100,aggro:0,ehr:200,healing:0,be:0,dmg:0,ignore:0}
 }))
 cfg.globalSkills={1407:false,1506:false,1511:false};cfg.sp=2;cfg.limit=1;cfg.meanCrit=false
 for(let e of cfg.enemies)Object.assign(e,{atk:0,effectRes:0,hp:1e8})
 assert(lab.simulate(cfg).rows.some(r=>r.label==='光锥'))
}
