import assert from 'node:assert/strict'
import {run,fixture,actor,close} from './nihility-actors.fixture.mjs'
const ids=[21035,21036,21037,21038,21039,21040,21041,21042,21043,21044,21045,21046,21047,21048,21051,21052,21053,21054,21055,21056,21057,21058,21060,21061,21062,22001,22002,22003,22004,22005,22006,22008]
// 用无关技能的同一角色作对照，固定基础面板，隔离常驻配装与战斗加成。
const lab=fixture(`
const id=+u.gear.cone
const strike=(tag,o={},all=false)=>b.strike(u,tag,()=>{for(let t of all?b.targets():[m])b.deal(u,t,1,o)})
const move={kind:"强化战技"}
const event=name=>b.emit(name,{unit:u,move})
place("对照",()=>{b.deal(u,m,1,{damageTag:"普攻",crit:false})})
place("触发",()=>{
 switch(id){
  case 21035:b.drain(u,2000,u);strike("普攻");break
  case 21036:event("moveEnd");strike("战技");strike("普攻");break
  case 21037:for(let j=0;j<5;j++)strike("普攻");break
  case 21038:b.drain(u,1100,u);b.drain(u,1100,u);break
  case 21040:strike("战技",{},true);break
  case 21041:for(let j=0;j<4;j++)b.emit("debuffApplied",{unit:u,enemy:m});break
  case 21042:event("ultimate");break
  case 21043:u.shield=v.shield=10;break
  case 21044:b.buff(m,"减速",2,{slow:15},u);strike("普攻");break
  case 21045:case 22002:event("ultimateEnd");break
  case 21047:u.turn++;b.deal(u,m,1,{type:"击破"});break
  case 21048:m.tough=0;for(let j=0;j<3;j++)strike("普攻");break
  case 21051:event("ultimateEnd");strike("强化普攻");strike("战技");break
  case 21052:u.role.skill.run(b,u);strike("忆灵技");break
  case 21053:u.shield=10;strike("普攻");break
  case 21054:strike("忆灵技",{memo:true});break
  case 21055:b.drain(u,2100,u);strike("普攻");break
  case 21057:strike("忆灵技",{memo:true});break
  case 21058:case 21060:case 21062:strike("强化战技");strike("终结技");strike("追加攻击");break
  case 21061:strike("普攻");strike("普攻");break
  case 22001:event("moveStart");break
  case 22003:b.drain(u,1,u);b.heal(u,1,u);break
  case 22004:m.weak.push("火","火","风");strike("普攻");break
  case 22005:for(let j=0;j<4;j++)event("moveEnd");break
  case 22006:strike("强化普攻",{label:"明天，一同写下！"});break
  case 22008:for(let j=0;j<11;j++)strike("追加攻击");break
 }
})
place("回合结束",()=>event("turnEnd"))
`)
for(const id of ids)for(let level=1;level<=5;level++){
 assert.ok(lab.sre.systems.includes("cone/"+id))
 const a=lab.cones[id].params[level-1]
 const who=[21052,22006].includes(id)?8008:1204
 const [before,after,end]=run(lab,who,{team:[1302],disabledTraces:["绸缪"],configure(c){
  for(const t of c.team){
   t.gear={cone:"0",super:1,outer:"0",inner:"0",pairs:[]}
   Object.assign(t.stats,{hp:4000,atk:2000,def:1000,dmg:0,ehr:100,cr:100,cd:50,err:100,healing:0,shieldBonus:0})
  }
  Object.assign(c.team[0].gear,{cone:String(id),super:level})
  for(const e of c.enemies){e.tough=100;e.weak=["雷"]}
 }})
 const p=actor(before).stats,q=actor(after).stats
 const h=after.hits,base=before.hits[0]
 const dmg=(i,n)=>close(h[i].stats.dmg-base.stats.dmg,100*n)
 const f=actor(after).buffs.find(x=>x.name===lab.cones[id].name)
 try{
 switch(id){
 case 21035:close(actor(after).hp,2000+4000*a[1]+a[2]);break
 case 21036:dmg(0,a[0]);dmg(1,0);break
 case 21037:close(q.cd-p.cd,400*a[1]);close(actor(end).stats.cd,p.cd);break
 case 21038:close(actor(after).hp,1800+4000*a[2]);close(q.dmg-p.dmg,100*a[1]);break
 case 21039:close(p.dmg,1000*a[2]);break
 case 21040:close(q.cd-p.cd,100*a[1]);break
 case 21041:close(q.dmg-p.dmg,300*a[0]);assert.ok(p.atk>2000);break
 case 21042:close(q.cr-p.cr,100*a[1]);break
 case 21043:close(q.dmg-p.dmg,200*a[1]);break
 case 21044:close(h[0].cd-base.cd,100*a[1]);break
 case 21045:case 21047:close(f.mods.spd,99*a[1]);break
 case 21046:close(p.cd-50,100*a[1]);break
 case 21048:close(actor(after).energy-actor(before).energy,2*a[1]);break
 case 21051:dmg(0,a[1]);dmg(1,0);break
 case 21052:case 21053:dmg(0,a[1]);if(id===21053)close(p.shieldBonus,100*a[0]);break
 case 21054:case 22001:close(q.healing-p.healing,100*a[1]);break
 case 21055:dmg(0,-a[2]);break
 case 21056:close(p.breakBonus,100*a[0]);close(after.after.units[1].stats.breakBonus,100*a[0]);break
 case 21057:close(h[0].cd-base.cd,100*a[1]);break
 case 21058:case 21060:case 21062:dmg(0,id===21060?0:a[1]);dmg(1,id===21062?0:a[1]);dmg(2,id===21058?0:a[1]);break
 case 21061:close(h[1].vul-h[0].vul,100*a[2]);assert.equal(after.after.foes[1].effects.filter(f=>f.name===lab.cones[id].name).length,1);break
 case 22002:close(q.dmg-p.dmg,100*a[1]);break
 case 22003:close(q.cd-p.cd,100*a[1]);break
 case 22004:dmg(0,2*a[1]);break
 case 22005:assert.equal(f.count,3);close(q.atk-p.atk,f.mods.atk);break
 case 22006:dmg(0,a[2]);close(p.dmg,100*a[1]);break
 case 22008:assert.equal(f.count,10);close(q.cd-p.cd,1000*a[1]);break
 }
 }catch(e){console.error(id,level);throw e}
}
console.log("通过 · 32 张光锥叠影 1–5 的动态效果")
