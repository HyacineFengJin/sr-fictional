import assert from 'node:assert/strict'
import {run,fixture,close} from './nihility-actors.fixture.mjs'
const k=3767.5533
const tick=r=>r.hits.filter(h=>h.tag==='持续伤害')
const broken=r=>tick(r).filter(h=>h.name.startsWith('击破 · '))
const dots=(r,i=1)=>r.after.foes[i].effects.filter(f=>f.dot?.breakDot)
const scene=(l,id,{rank=0,team=[],elite=false,hp=1e8,limit=1,tough=20,weak=[],exo=0,disabledTraces=[],one=false}={})=>run(l,id,{rank,team,limit,disabledTraces,stats:{atk:2000,be:50,breakBonus:0,dmg:333,ehr:200,cr:100,err:100},configure(c){
 for(let t of c.team){t.gear={cone:null,outer:null,inner:null,pairs:[]};if(t.id==='1307')t.stats={...t.stats,ehr:200}}
 for(let e of c.enemies)Object.assign(e,{elite,hp,tough,exo,weak,speed:220})
 if(one)c.enemies=[c.enemies[1]]
}})
const cut=`const cut=(element,t=m,owner=u)=>b.shave(owner,t,t.maxTough,{element,ignoreWeakness:true})`
const full=fixture(cut+`
 place("破条",()=>{cut("火");cut("雷",l);cut("风",r)})
 place("面板",()=>b.buff(u,"击破增强",4,{be:50},u))
 place("回合",()=>{for(let e of [l,m,r])b.emit("enemyTurnStart",{unit:e})})`)
for(let elite of [true,false]){
 const [first,,row]=scene(full,1008,{elite})
 assert.equal(first.hits.length,3)
 assert.equal(tick(first).length,0)
 assert.ok(first.hits.every(h=>h.name==='弱点击破'))
 assert.equal(broken(row).length,3)
 for(let [i,kind,amt,n] of [[0,'触电',2,1],[1,'灼烧',1,1],[2,'风化',1,elite?3:1]]){
   const f=dots(first,i)[0],h=broken(row).find(t=>t.name==='击破 · '+kind)
   assert.equal(f.turns,2);assert.equal(f.dot.stacks,n)
   close(h.base,k*2*amt);close(h.n,n);close(h.bonus,1);close(h.factor,1)
   assert.equal(h.type,'击破');assert.equal(h.crit,false)
 }
}
const physical=fixture(cut+`;place("破条",()=>cut("物理"));place("回合",()=>b.emit("enemyTurnStart",{unit:m}))`)
for(let elite of [true,false])for(let hp of [20000,1e8]){
 const [first,next]=scene(physical,1008,{elite,hp,tough:60})
 assert.equal(tick(first).length,0)
 close(broken(next)[0].base,Math.min(hp*(elite?.07:.16),k*4)*1.5)
}
const other=fixture(cut+`;place("非持续",()=>{cut("冰");cut("量子",l);cut("虚数",r)})`)
assert.ok(scene(other,1008)[0].after.foes.every(t=>!t.effects.some(f=>f.dot)))
const renew=fixture(cut+`;place("重破",()=>{cut("风");m.tough=m.maxTough;cut("风")})`)
const wind=scene(renew,1008,{elite:true})[0]
assert.equal(dots(wind).length,1);assert.equal(dots(wind)[0].dot.stacks,5)
const double=fixture(cut+`;place("双条",()=>{cut("雷");cut("雷")})`)
const dbl=scene(double,1008,{exo:20})[0]
assert.deepEqual(dbl.hits.map(h=>h.name),['弱点击破','云火昭击破'])
assert.equal(dots(dbl).length,1)
const clock=fixture(cut+`;place("击破",()=>cut("火"))`)
{
 const rows=scene(clock,1008,{limit:180})
 const turns=rows.filter(r=>r.kind==='敌方行动'&&r.uid==='e1')
 assert.ok(turns.length>=3)
 assert.deepEqual(turns.slice(0,3).map(r=>broken(r).length),[1,1,0])
 assert.deepEqual(turns.slice(0,3).map(r=>dots(r)[0]?.turns||0),[1,0,0])
}
const kafka=fixture('cast("skill")')
{
 const [r]=scene(kafka,1005,{weak:['雷'],tough:10})
 assert.equal(r.hits.filter(h=>h.name==='弱点击破').length,3)
 assert.equal(broken(r).length,3)
 for(let h of broken(r)){
   close(h.n,h.targetId==='e1'?.75:.5);close(h.base,k*3)
 }
 for(let i of [0,1,2])assert.equal(dots(r,i)[0].turns,2)
 const [no]=scene(kafka,1005,{weak:[],tough:10})
 assert.equal(tick(no).length,0)
}
const sampo=fixture(cut+`;place("引爆",()=>{cut("风",l);cut("火",r);l.tough=l.maxTough;cut("风",l);b.strike(u,"战技",()=>b.deal(u,l,.1))})`)
for(let rank of [3,4]){
 const [r]=scene(sampo,1108,{elite:true,rank})
 assert.equal(broken(r).length,rank===4?1:0)
 if(rank===4){close(broken(r)[0].n,.08*5);assert.equal(broken(r)[0].element,'风')}
}
const luka=fixture(cut+`;place("裂伤",()=>{cut("物理");m.tough=m.maxTough;cut("火");u.state.spirit=2});cast("enhanced")`)
for(let rank of [0,6]){
 const [,r]=scene(luka,1111,{rank,disabledTraces:['粉碎斗志']})
 assert.equal(broken(r).length,rank?4:1)
 assert.ok(broken(r).every(h=>h.element==='物理'))
 close(broken(r)[0].n,rank?.884:.85)
 for(let h of broken(r).slice(1))close(h.n,.08)
}
const gui=fixture(cut+`;place("施加",()=>{cut("火");cut("雷",l)
 b.buff(r,"防御灼烧",2,{},u).dot={kind:"灼烧",element:"火",baseStat:"def",multiplier:.7,stacks:1}
});cast("ultimate")`)
{
 const [,r]=scene(gui,1210,{rank:4})
 assert.equal(broken(r).length,1);assert.equal(tick(r).length,2)
 close(broken(r)[0].n,.92);close(broken(r)[0].base,1.5*k)
 const aux=tick(r).find(t=>t.name==='防御灼烧')
 close(aux.base*aux.n,aux.stats.def*.7*.92)
 for(let i of [1,2])assert.ok(r.after.foes[i].effects.some(f=>f.name==='吞火'))
}
const swan=fixture(cut+`;place("破条",()=>{cut("火",m,v);v.role.basic.run(b,v)})
 place("自然",()=>b.emit("enemyTurnStart",{unit:m}))`)
{
 const [first,next]=scene(swan,1307,{team:[1008],disabledTraces:['杯底端倪']})
 assert.equal(tick(first).length,0)
 assert.ok(!first.after.foes[1].effects.some(f=>f.name==='奥迹'))
 assert.equal(broken(next).length,1)
 assert.ok(next.after.foes[1].effects.some(f=>f.name==='奥迹'))
}
const arcana=fixture('place("奥迹",()=>v.role.basic.run(b,v));cast("ultimate")')
{
 const [,r]=scene(arcana,1210,{team:[1307]})
 assert.deepEqual(tick(r).filter(h=>h.name==='奥迹').map(h=>h.targetId).sort(),['e0','e1','e2'])
 assert.ok(r.after.foes[1].effects.some(f=>f.name==='吞火'))
}
console.log('通过 · 普通击破持续伤害、自然计时、选择性引爆、奥迹、基础属性和重复击破')
