import assert from 'node:assert/strict'
import {run as simulate,fixture,state,actor,lab,close} from './nihility-actors.fixture.mjs'

// Nanoka 4.7.55。单独调用招式检查施放后的资源，后半段交由引擎选择合法招式。
// 固定角色试验环境，避免后续新增光锥改变负面效果数和回能。
function run(engine,id,opt){
 return simulate(engine,id,{...opt,configure(c){
  for(const u of c.team)u.gear={cone:'0',inner:'0',outer:'0',pairs:[]}
  opt.configure?.(c)
 }})
}
const ids=[1223,1301,1304,1305,1307,1308,1309,1312,1313,1314,1315,1317,8002,8004,8006,8010]
const basic=fixture('cast("basic");cast("skill");cast("ultimate")')
const labeled=(rows,label)=>rows.find(r=>r.label===label)
const hits=(rows,label)=>rows.flatMap(r=>r.hits).filter(h=>h.name===label)
for(const id of ids){
 for(const rank of [0,6]){
  const rows=run(basic,id,{rank,team:[1217],tech:!!rank,sp:4})
  const a=labeled(rows,'basic'),s=labeled(rows,'skill'),z=labeled(rows,'ultimate')
  assert.ok(a&&s&&z,id+' 基本招式')
  assert.ok(a.hits.length>0)
  assert.ok(rows.every(r=>r.hits.every(h=>Number.isFinite(h.value))))
  switch(id){
   case 1223: assert.equal(state(s).charge,9);assert.equal(state(z).charge,8);break
   case 1301: assert.equal(state(a).wine,0);assert.equal(state(z).wine,1);assert.equal(z.after.foes[0].effects.find(f=>f.name==='酩酊').turns,rank?3:2);break
   case 1304: assert.ok(actor(s).shield>actor(a).shield);assert.ok(z.after.foes[1].effects.some(f=>f.name==='惊惶'));break
   case 1305: assert.equal(state(z).charges,rank?3:2);assert.equal(state(a).stacks,rank?4:0);break
   case 1307: assert.ok(z.after.foes.every(e=>e.effects.some(f=>f.name==='揭露')));if(rank)assert.ok(a.after.foes.every(e=>e.effects.some(f=>f.name==='奥迹'&&f.dot.stacks>=60)));break
   case 1308: assert.equal(state(a).dream,5);assert.equal(state(s).dream,6);assert.equal(state(z).dream,rank?1:0);assert.equal(hits([z],'雷心').length,6);break
   case 1309: assert.equal(state(s).song,3);assert.equal(state(z).solo,rank?8:0);break
   case 1312: assert.equal(state(s).hits,rank?7:5);assert.equal(state(z).hits,3);assert.equal(hits([z],'要…要迟到了！').length,rank?10:5);break
   case 1313: assert.equal(state(z).blessing,3);assert.ok(z.after.units[1].energy>=40);break
   case 1314: assert.equal(state(s).debt,3);assert.equal(state(z).plus,2);break
   case 1315: assert.equal(state(s).duel,2);assert.equal(state(a).pocket,rank?(lab.kits[1315].enhance===1?3:1):0);break
   case 1317: assert.equal(state(z).ink,3);assert.ok(rows.some(r=>r.label==='忍具•降魔花弁'&&state(r).ink===2));break
   case 8002: assert.equal(hits([z],'全胜•安息全垒打').length,3);break
   case 8004: assert.ok(actor(s).shield>0);assert.equal(state(z).free,1);assert.equal(state(z).fort,rank?2:0);break
   case 8006: assert.equal(hits([s],'中场馈赠的雨').length,rank?7:5);assert.equal(state(z).dance,3);break
   case 8010: assert.equal(state(s).good-state(a).good,20);assert.equal(state(s).stack,rank?1:0);assert.equal(state(z).stack,0);break
  }
 }
}

const allyAttacks=fixture('cast("skill");for(let i=0;i<3;i++)place("队友普攻",()=>v.role.basic.run(b,v))')
for(const enabled of [0,1]){
 const moze=run(allyAttacks,1223,{team:[1217],disabledTraces:enabled?[]:['墨毫绣衣']})
 assert.equal(hits(moze,'猎物').length,3)
 assert.equal(hits(moze,'伸天卑飞，折翅为芒').length,1)
 assert.equal(state(labeled(moze,'伸天卑飞，折翅为芒')).refund,enabled)
 const acheron=run(allyAttacks,1308,{team:[1217],configure(c){c.team[0].state={affinity:enabled}}})
 assert.equal(hits(acheron,'虚隙一顾').length,3*enabled)
 assert.equal(hits(acheron,'枯骨眠霜').length,6*enabled)
}
const heal=fixture('cast("ultimate");place("生命缺口",()=>{v.hp=1});cast("basic")')
for(const enabled of [false,true]){
 const rows=run(heal,1301,{team:[1217],disabledTraces:enabled?[]:['敬请干杯']})
 assert.equal(labeled(rows,'basic').after.units[1].hp>1,enabled)
 assert.equal(state(labeled(rows,'basic')).wine,0)
}
const asc=fixture('place("升格",()=>{b.world.asc=3});cast("ultimate")')
{
 const rows=run(asc,8010,{team:[1511],rank:6})
 const total=hits(rows,'满月 · 全队非真实伤害结算').reduce((n,h)=>n+h.value,0)
 close(total,labeled(rows,'主角光环').damage*0.2)
}
for(const id of ids){
 const team=({1308:[1307,1305,1301],1313:[1314,1304],1309:[1305,1304,1223],8010:[1501],1307:[1410],1317:[8006],1315:[8006],1304:[1305,1314,1223]})[id]||[1301,1305].filter(i=>i!==id)
 const rows=run(lab,id,{rank:6,team,tech:true,energy:200,limit:450,sp:4,configure(c){
   for(const e of c.enemies)Object.assign(e,{atk:300,hp:4000000,weak:['物理','虚数','火','雷','风']})
 }})
 assert.ok(rows.every(r=>r.hits.every(h=>Number.isFinite(h.value))))
 if(id===1309)assert.ok(labeled(rows,'协奏结束')&&hits(rows,'协奏').length)
 if(id===1307)assert.ok(hits(rows,'奥迹扩散').length)
 if(id===1315){
  const i=rows.findIndex(r=>r.label==='炽砾舞者的探戈')
  assert.equal(rows[i+1].label,'击锤连弩')
  assert.equal(rows[i].av,rows[i+1].av)
 }
 if(id===1317)assert.ok(rows.some(r=>r.label==='忍具•降魔花弁'&&!state(r).ink))
}
