import assert from 'node:assert/strict'
import {create} from './simulator.mjs'
function probe(b){
 const [u,v,w]=b.party,[e,m]=b.targets(),a=u.lc,c=u.gear.cone
 const near=(x,y,label='')=>{if(!(Math.abs(x-y)<1e-5))throw Error(c+' S'+u.gear.super+' '+label+' '+x+' != '+y)}
 const has=(t,name)=>t.buffs.find(f=>f.name===name)
 const hits=(tag='普攻',list=[e],flags={})=>{
   const i=b.action.hits.length
   b.strike(u,tag,()=>{for(const q of list)b.deal(u,q,.01,{label:'测试'})},flags)
   return b.action.hits.slice(i)
 }
 const dmg=(...x)=>hits(...x)[0].stats.dmg
 const send=(event,unit=u,misc={})=>b.emit(event,{unit,...misc})
 const kill=t=>send('kill',t,{enemy:e})
 const move=kind=>send('moveEnd',u,{move:{kind}})
 const hurt=(t=u,loss=1)=>send('hurt',t,{from:e,loss})
 const before=t=>send('beforeHurt',t,{from:e,amount:100}).amount
 const p=b.stat(u),d=p.dmg,n=u.energy,h=u.hp,sp=b.world.sp
 switch(+c){
 case 20002:
   near(dmg('终结技'),d)
   for(let kind of ['普攻','强化普攻','战技','强化战技'])near(dmg(kind)-d,100*a[0])
   break
 case 20007:case 20014:case 21019:case 20020:{
   const [name,k,amt,duration]={
    20007:['离弦','atk',u.white.atk*a[0],a[1]],20014:['相抗','spd',u.whiteSpeed*a[0],a[1]],
    21019:['在蓝天下','cr',100*a[1],a[2]],20020:['睿见','atk',u.white.atk*a[0],a[1]]
   }[c]
   const trigger=c==='20020'?t=>send('ultimate',t):kill
   trigger(v);near(b.stat(u)[k],p[k]);trigger(u);trigger(u)
   near(b.stat(u)[k]-p[k],amt);near(has(u,name).turns,duration);break
 }
 case 20009:
   e.hp=e.base.hp*a[0];near(dmg(),d);e.hp+=100;near(dmg()-d,100*a[1]);break
 case 20010:case 20017:case 21033:{
   const event={20010:'ultimate',20017:'break',21033:'kill'}[c]
   send(event,v,{enemy:e});near(u.hp,h);send(event,u,{enemy:e})
   near(u.hp-h,c==='21033'?p.atk*a[1]:p.hp*a[0]);break
 }
 case 20011:
   near(dmg(),d);b.buff(e,'减速',2,{slow:10},u);near(dmg()-d,100*a[0])
   m.speed=m.base.spd*.9;near(dmg('普攻',[m])-d,100*a[0]);break
 case 20016:case 20003:{
   const k=c==='20016'?'cr':'def'
   b.buff(u,'测试生命',1,{hp:2000},u)
   u.hp=b.stat(u).hp*a[c==='20016'?0:1]
   let value=b.stat(u)[k];u.hp--;near(b.stat(u)[k]-value,c==='20016'?100*a[1]:u.white.def*a[2]);break
 }
 case 20018:case 21029:{
   const label=c==='20018'?'匿影':'后会有期'
   if(c==='20018'){near(hits().length,1);move('强化战技')}
   near(hits('终结技').length,1)
   const list=hits('强化普攻',[e,e,m])
   near(list.length,4);near(+(list[3].name===label),1);near(list[3].n,a[0])
   near(hits('战技').length,c==='20018'?1:2);near(hits().length,c==='20018'?1:2);break
 }
 case 20019:
   for(let t of b.party){const f=has(t,'调和');near(f.turns,a[1]);near(f.mods.spd,a[0])}
   break
 case 20021:
   send('summon');near(u.energy,n);u.role.skill.run(b,u);near(b.world.sp-sp,a[0]-1);near(u.energy-n,30+a[1])
   send('summon',u,{memo:u.memosprite.unit});near(u.energy-n,30+a[1]);break
 case 20022:{
   u.role.skill.run(b,u);const mem=u.memosprite.unit,start=b.stat(mem).dmg
   for(let i=1;i<=a[1]+1;i++){
     b.memoTurn(mem,()=>{})
     near(b.stat(u).dmg-d,100*a[0]*Math.min(i,a[1]))
     near(b.stat(mem).dmg-start,100*a[0]*Math.min(i,a[1]))
   }
   send('dismiss',u,{memo:mem});near(b.stat(u).dmg,d);near(b.stat(mem).dmg,start);break
 }
 case 21001:
   near(dmg(),d)
   for(let i=1;i<=a[1]+1;i++){b.buff(e,'负面'+i,2,{},u).debuff=true;near(dmg()-d,100*a[0]*Math.min(i,a[1]))}
   break
 case 21004:
   hits('战技',[e,e,m]);hits('终结技');near(u.energy-n,a[1]);send('turnEnd',v);hits();near(u.energy-n,2*a[1]);break
 case 21005:{
   let k=0
   for(let tag of ['追加攻击','强化普攻','普攻','强化战技','战技','终结技','终结技']){
     hits(tag);if(['强化普攻','强化战技'].includes(tag)||tag==='终结技'&&k<3)k++
     near(b.stat(u).atk-p.atk,k*u.white.atk*a[0])
   } break
 }
 case 21009:
   near(p.aggro,100*a[0]);near(before(v),100);near(before(u),100*(1-a[1]));break
 case 21010:{
   const seq=hits('战技',[e,e,e,e,e,e,e,m,m,e])
   seq.forEach((x,i)=>near(x.stats.dmg-d,[0,1,2,3,4,5,5,0,1,0][i]*100*a[0]))
   near(dmg('追加攻击')-d,100*a[0]);near(b.stat(u).dmg-d,200*a[0])
   const j=b.action.hits.length;u.role.skill.run(b,u)
   const actual=b.action.hits.slice(j).filter(t=>t.name==='支付困难？')
   near(actual.length,7)
   actual.forEach((t,i)=>near(t.stats.dmg-d,Math.min(5,i+(t.targetId===e.uid?2:0))*100*a[0]))
   break
 }
 case 21011:
   for(let t of b.party)near(b.stat(t)[u.element],100*a[0])
   u.hp=0;near(b.stat(v)[u.element]||0,0);u.hp=h;break
 case 21012:
   e.hp=e.base.hp*u.hp/p.hp;near(dmg()-d,a[1]*100);e.hp-=100;near(dmg(),d);break
 case 21014:
   near(p.healing,Math.min(a[2]*100,p.effectRes*a[1]));b.buff(u,'抵抗',1,{effectRes:200},u);near(b.stat(u).healing,100*a[2]);break
 case 21015:{
   e.effectRes=100;hits();near(+!!has(e,'攻陷'),0)
   b.buff(e,'降低抵抗',2,{effectResDown:100},u);b.buff(u,'命中',2,{ehr:100},u)
   // 基础抵抗 100% 是免疫。低于免疫线时，减抗和命中才生效。
   hits('战技',[e,e]);near(+!!has(e,'攻陷'),0)
   e.effectRes=99
   hits('战技',[e,e]);const f=has(e,'攻陷')
   near(+f.debuff,1);near(f.turns,a[2]);near(f.mods.defDown,a[1]*100);break
 }
 case 21016:{
   const dot=()=>e.buffs.find(f=>f.dot?.kind==='灼烧')
   hurt(v);near(+!!dot(),0);e.effectRes=100;hurt();near(+!!dot(),0);e.effectRes=0
   u.shield=1000;b.enemyAttack(e,{targets:[u],fixedDamage:100});near(u.hp,h);near(dot().turns,a[3]);near(dot().dot.multiplier,a[2])
   send('enemyTurnStart',e);const last=b.action.hits.at(-1)
   near(last.n*last.base,p.def*a[2]);near(+(last.element==='火'&&last.tag==='持续伤害'&&!last.crit),1);break
 }
 case 21017:
   near(dmg('追加攻击'),d);near(dmg()-d,100*a[0]);u.energy=u.maxEnergy
   near(dmg('追加攻击',[e],{originKind:'战技'})-d,100*(a[0]+a[1]));near(dmg('终结技'),d);break
 case 21021:{
   b.buff(v,'充能',1,{err:20},v)
   v.energy=v.maxEnergy*a[0];w.energy=w.maxEnergy*a[0];send('turnStart');near(v.energy,v.maxEnergy*a[0]);near(u.energy,n)
   v.energy=0;send('turnStart',v);send('turnStart',u,{extra:true});near(v.energy,0)
   send('turnStart');near(v.energy,a[1]*1.2);near(w.energy,w.maxEnergy*a[0])
   v.energy=w.energy=0;send('turnStart');near(v.energy/1.2+w.energy,a[1]);break
 }
 case 21022:case 21026:{
   const kinds=c==='21022'?['触电','风化']:['灼烧','裂伤']
   near(dmg(),d)
   for(let kind of [...kinds,'奥迹']){const f=b.buff(e,'状态',1,{},u);f.dot={kind};f.allDots=kind==='奥迹';near(dmg()-d,100*a[1])}
   break
 }
 case 21023:
   for(let t of b.party){
     near(t.hp,b.stat(t).hp*(.5+.5*a[0]));near(has(t,'我们是地火').turns,a[2]);near(before(t),100*(1-a[1]))
   }
   send('turnStart',v,{extra:true});near(has(v,'我们是地火').turns,a[2])
   for(let i=1;i<=a[2];i++){
     v.turn++;send('turnStart',v)
     near(before(v),i<a[2]?100*(1-a[1]):100);near(before(u),100*(1-a[1]))
   }break
 case 21024:
   hurt(u,0);near(b.stat(u).dmg,d);hurt();near(d-b.stat(u).dmg,100*a[1]);near(p.spd-b.stat(u).spd,u.whiteSpeed*a[0])
   send('turnEnd',v);send('turnEnd',u,{extra:true});near(d-b.stat(u).dmg,100*a[1]);send('turnEnd');near(b.stat(u).dmg,d);break
 case 21028:
   move('终结技');near(u.hp,h);move('战技');move('普攻');for(let t of b.party)near(t.hp,b.stat(t).hp*(.5+2*a[1]));break
 case 21030:{
   send('ultimate');near(hits('追加攻击')[0].base,p.atk)
   const list=hits('终结技',[e,e,m,m])
   list.forEach((x,i)=>near(x.n*x.base,x.n*p.atk+(i%2?0:p.def*a[1])))
   send('ultimateEnd');near(hits('终结技')[0].base,p.atk)
   send('ultimate');near(hits('终结技')[0].base,p.atk+p.def*a[1]/.01);break
 }
 case 21031:{
   for(let i=0;i<3;i++){const f=b.buff(e,'增益'+i,3,{},u);f.beneficial=true;f.undispellable=i===2}
   hits();near(+!!has(e,'增益1'),1);b.buff(u,'暴击',3,{cr:100},u)
   hits('战技',Array(100).fill(e));near(+!!has(e,'增益1'),0);near(+!!has(e,'增益0'),1);near(+!!has(e,'增益2'),1);break
 }
 case 21032:{
   const last=u.eq.moon;send('turnStart',v);send('turnStart',u,{extra:true});near(+(last===u.eq.moon),1)
   const seen=new Set()
   for(let i=0;i<25;i++){const key=u.eq.moon;seen.add(key);send('turnStart');near(+(key===u.eq.moon),0)}
   near(seen.size,3)
   u.hp=v.hp=0;const base=b.stat(w);u.hp=h;v.hp=h
   for(const [i,k] of ['atk','cd','err'].entries()){
     u.eq.moon=v.eq.moon=k
     near(b.stat(w)[k]-base[k],a[i]*(i?100:w.white.atk))
   }
   u.hp=0;near(b.stat(w).err-base.err,v.lc[2]*100);u.hp=h;break
 }
 default:throw Error(c)
 }
}
const lab=create(['defineSystem({ready(b){b.enqueue(b.party[0],"测试","光锥",()=>('+probe.toString()+')(b),1)}})'])
const paths={存护:1001,丰饶:1105,智识:1003,虚无:1004,同谐:1101,毁灭:1107,巡猎:1002,记忆:8008}
const ids=[20002,20007,20009,20010,20011,20014,20016,20017,20018,20019,20020,20021,20022,21001,21004,21005,21009,21010,21011,21012,21014,21016,21017,21019,21021,21022,21023,21024,21026,21028,21029,21030,21031,21032,21033]
assert.equal(ids.length,35)
const errors=[]
for(let id of [...ids,20003,21015])for(let rank=1;rank<=5;rank++){
 const cfg=lab.fresh()
 cfg.team=[id===21010?1112:paths[lab.cones[id].path],id===21032?1009:1008,1103].map((role,i)=>({
  id:String(role),energy:0,tech:false,rank:0,hp:50,disabledTraces:lab.catalog[role].traceNodes||[],
  gear:{cone:!i||i===1&&id===21032?String(id):null,super:i?1:rank,outer:null,inner:null,pairs:[]},
  stats:{atk:2000,hp:6000,def:1000,cr:0,cd:220,err:100,aggro:0,ehr:0,healing:0,be:0,dmg:0,ignore:0}
 }))
 cfg.globalSkills={1407:false,1506:false,1511:false};cfg.sp=2;cfg.limit=1;cfg.meanCrit=false
 for(let e of cfg.enemies)Object.assign(e,{atk:0,effectRes:0,hp:1e8})
 try{assert(lab.simulate(cfg).rows.some(r=>r.label==='光锥'))}catch(err){errors.push([id,rank,err]);break}
}
for(const [id,rank,err] of errors)console.error(id,rank,err.stack.split('\n').slice(0,3).join(' '))
assert.equal(errors.length,0)

// 旧库曾在只装备光锥时求值 relics[null]。按对应命途逐张跑独立行动。
const solo=create()
Object.assign(paths,{欢愉:1506})

for(let id of Object.keys(solo.cones)){
 const cfg=solo.fresh()
 cfg.team=[paths[solo.cones[id].path],1008,1103].map((role,i)=>({
  id:String(role),energy:100,tech:false,rank:0,hp:50,disabledTraces:solo.catalog[role]?.traceNodes||[],
  gear:{cone:!i?String(id):null,super:1,outer:null,inner:null,pairs:[]},
  stats:{atk:2000,hp:6000,def:1000,cr:0,cd:220,err:100,aggro:0,ehr:0,healing:0,be:0,dmg:0,ignore:0}
 }))
 cfg.globalSkills={1407:false,1506:false,1511:false};cfg.sp=2;cfg.limit=12;cfg.meanCrit=false
 for(let e of cfg.enemies)Object.assign(e,{atk:0,effectRes:0,hp:1e8})
 assert.ok(solo.simulate(cfg).rows.length,'仅装备光锥 '+id+' 应能独立行动')
}
console.log('通过 · 35 张光锥五档效果、琥珀和决心两项旧规则，以及 '+Object.keys(solo.cones).length+' 张光锥独立配装')
