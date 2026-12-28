import assert from 'node:assert/strict'
import {fixture,run,actor,state,close} from './nihility-actors.fixture.mjs'

const play=(scene,id,{rank=0,cone=null,superimposition=1,team=[],stats={},tech=false,edit=()=>{}}={})=>
 run(scene,id,{rank,tech,team,stats:{err:100,cr:0,ehr:150,healing:0,...stats},configure(c){
   for(const [i,t] of c.team.entries())t.gear={cone:i?null:cone,super:superimposition,outer:null,inner:null,pairs:[]}
   for(const e of c.enemies)Object.assign(e,{hp:1e8,tough:10000,weak:[],effectRes:0})
   edit(c)
 }})
const regular=fixture('cast("basic");cast("skill");cast("ultimate")')
const ratios=(hits,weights)=>{
 assert.equal(hits.length,weights.length)
 const total=hits.reduce((s,h)=>s+h.n,0)
 hits.forEach((h,i)=>close(h.n/total,weights[i]))
}
{
 const [basic,skill]=play(regular,1003)
 ratios(basic.hits,[.4,.6])
 ratios(skill.hits.filter(h=>h.targetId==='e1'),[.2,.2,.05,.05,.05,.05,.4])
 ratios(skill.hits.filter(h=>h.targetId==='e0'),[.2,.2,.6])
 const [low]=play(regular,1008,{edit:c=>c.team[0].hp=50})
 const [high]=play(regular,1008)
 close(low.hits[0].stats.dmg-high.hits[0].stats.dmg,36)
 const [sampo,,gift]=play(regular,1108)
 ratios(sampo.hits,[.3,.3,.4])
 ratios(gift.hits.filter(h=>h.targetId==='e1'),[.25,.25,.25,.25])
 const [serv]=play(regular,1103,{rank:1,edit:c=>c.enemies.forEach(e=>e.weak=['雷'])})
 assert.equal(serv.after.foes.filter(e=>e.tough===9990).length,2)
}
{
 const scene=fixture('cast("skill");place("队友",()=>b.strike(v,"普攻",()=>b.deal(v,m,0.1)))')
 const [skill,,chase]=play(scene,1005,{rank:4,cone:'23006',team:[1008]})
 const plain=play(scene,1005,{rank:3,cone:'23006',team:[1008]})
 ratios(skill.hits.filter(h=>h.targetId==='e1'&&h.tag==='战技'),[.2,.3,.5])
 close(actor(skill).energy-actor(plain[0]).energy,6)
 ratios(chase.hits.filter(h=>h.tag==='追加攻击'),[.15,.15,.15,.15,.15,.25])
 close(actor(chase).energy-actor(plain[2]).energy,10)
 assert.deepEqual(chase.hits.filter(h=>h.tag==='持续伤害').map(h=>h.name).sort(),['卡芙卡 · 触电','游丝'].sort())
 assert.equal(state(chase).chase,1)
}
{
 const scene=fixture('cast("skill");cast("basic");cast("basic");place("转移",()=>b.deal(u,m,1e9,{label:"击杀"}))')
 const rows=play(scene,1006,{edit:c=>{c.enemies[0].elite=true;c.enemies[2].elite=false}})
 const flaws=row=>row.after.foes[1].effects.filter(f=>f.name.startsWith('缺陷'))
 assert.deepEqual(rows.slice(0,3).map(r=>flaws(r).length),[1,2,3])
 ratios(rows[1].hits,[.25,.25,.5])
 assert(rows[3].after.foes[0].weak.includes('量子'))
 assert(!rows[3].after.foes[2].weak.includes('量子'))
}
{
 const scene=fixture('cast("skill");place("检查",()=>{u.state.advance=100-u.numby.gauge/100;u.numby.gauge=10000});cast("ultimate");cast("skill");place("检查",()=>u.state.advance=100-u.numby.gauge/100)')
 const [plain,first,,boost,second]=play(scene,1112,{rank:1,tech:true,cone:'23016',stats:{cd:100}})
 ratios(plain.hits,Array(7).fill(1/7))
 ratios(boost.hits,[.1,.1,.1,.1,.1,.1,.1,.3])
 close(plain.hits[0].cd,125)
 close(plain.hits.at(-1).cd,125)
 close(boost.hits[0].cd,100+50+25+12)
 close(actor(plain).energy,90)
 close(state(first).advance,50)
 close(state(second).advance,100)
 assert.equal(state(second).profit,1)
}
{
 const scene=fixture('place("单段",()=>b.strike(u,"普攻",()=>b.deal(u,m,1)))')
 const seen=new Set()
 for(let seed=0;seed<24;seed++){
   const options={cone:'23012',stats:{cr:50},edit:c=>c.seed='crit'+seed}
   const [avg]=play(scene,1002,options)
   const [rolled]=play(scene,1002,{...options,edit:c=>{options.edit(c);c.meanCrit=false}})
   const h=avg.hits[0]
   close(h.roll,rolled.hits[0].roll)
   seen.add(rolled.hits[0].crit)
   assert.equal(actor(avg).buffs.some(f=>f.name==='如泥酣眠'),!rolled.hits[0].crit)
 }
 assert.equal(seen.size,2)
}
{
 const scene=fixture('place("储存",()=>{b.heal(v,100,u);b.heal(u,50,u)});cast("basic");place("冷却",()=>{b.heal(v,80,u);b.strike(v,"普攻",()=>b.deal(v,m,.01))});place("恢复",()=>{u.turn++;b.emit("turnStart",{unit:u,extra:false});b.strike(v,"普攻",()=>b.deal(v,m,.01))})')
 for(let superimposition=1;superimposition<=5;superimposition++){
   const [start,first,wait,last]=play(scene,1203,{team:[1008],cone:'23013',superimposition})
   const n=scene.cones[23013].params[superimposition-1][2]
   close(state(start).seasonHeal,150)
   close(first.hits.at(-1).value,150*n)
   assert.equal(wait.hits.length,1)
   close(last.hits.at(-1).value,80*n)
 }
 const auto=fixture('place("扣血",()=>b.drain(v,v.hp*.6,v))')
 const rows=play(auto,1203,{team:[1008],cone:'23008'})
 const prayer=rows.find(r=>r.label.includes('自动'))
 assert(prayer)
 close(actor(prayer).energy,30)
 assert.equal(prayer.after.shared.sp,3)
 const [basic,,ult]=play(regular,1203,{team:[1008],cone:'23008'})
 const energy=3 // 棺的回响叠影 1，每个不同目标恢复 3 点
 close(actor(basic).energy,20+energy)
 close(actor(ult).energy,20+energy+30+5+energy*3)
}
