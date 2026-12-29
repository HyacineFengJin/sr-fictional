import assert from 'node:assert/strict'
import {create} from './simulator.mjs'
import {run,fixture,close} from './nihility-actors.fixture.mjs'

// 先用真实 applyDot 施加，再反复尝试同来源刷新。拒绝时应保留旧层和旧倒计时。
const arlan=create([],{'Resist.sre':`use Battle
library Resist {
  battle {
    system "test/ally-dot" {
      ready: fn(b) {
        let u = b.party[0]
        let v = b.party[1]
        let e = b.targets()[0]
        b.enqueue(u, "测试", "坚忍试验", fn() {
          let spec = {kind: "灼烧", element: "火", multiplier: 0.5, maxStacks: 100}
          let count = 0
          repeat 80 as i {
            let before = effectFrom(u, "火", e)
            let applied = applyDot(b, e, u, "火", i + 1, spec)
            if applied { count += 1 }
            else if effectFrom(u, "火", e) != before { fail("拒绝刷新时丢失了旧层") }
            if not applyDot(b, e, v, "火", 2, spec) { fail("误保护队友") }
            if not applyDot(b, u, e, "火", 2, spec) { fail("误拦截进攻") }
          }
          b.world.applied = count
          b.world.stacks = effectFrom(u, "火", e)?.dot?.stacks or 0
        })
      }
    }
  }
}`})
function test(l,id,opt={}){
 return run(l,id,{...opt,configure(c){
   for(let t of c.team)t.gear={cone:null,outer:null,inner:null,pairs:[]}
   for(let e of c.enemies)Object.assign(e,{tough:9999,hp:1e8,effectRes:0})
   opt.configure?.(c)
 }})
}
for(let disabled of [true,false]){
 const rows=test(arlan,1008,{team:[1103],disabledTraces:disabled?['坚忍']:[]})
 const row=rows.find(r=>r.label==='坚忍试验')
 const w=row.after.shared,rolls=row.rolls.filter(t=>t.label.startsWith('火 · 阿兰 命中率 50.0%'))
 assert.equal(rolls.length,disabled?0:80)
 assert.equal(w.applied,80-rolls.filter(t=>t.n>=.5).length)
 assert.equal(w.applied,w.stacks)
 if(disabled)assert.equal(w.applied,80)
 else assert.ok(w.applied>0&&w.applied<80)
}
// 4.7.55 两张表的灼烧相同。独立试验中只替换强化表的灼烧列，以排除误读普通表。
const hook=fixture(`
 place("普通",()=>u.role.skill.run(b,u))
 cast("ultimate")
 place("强化",()=>u.role.skill.run(b,u))
`)
for(let rank of [0,2,3,6]){
 const rows=test(hook,1109,{rank})
 for(let label of ['普通','强化']){
   const r=rows.find(x=>x.label===label)
   const fire=r.after.foes.flatMap(t=>t.effects).find(f=>f.name==='虎克 · 灼烧')
   close(fire.dot.multiplier,rank>=3?.715:.65)
   assert.equal(fire.turns,rank>=2?3:2)
   const hits=r.hits.filter(h=>h.name==='嘿！记得虎克吗')
   close(hits[0].n,label==='普通'?(rank>=3?2.64:2.4):(rank>=3?3.08:2.8))
   assert.equal(hits.length>1,label==='强化')
 }
}
const changed=fixture(`
 place('分表',()=>{
   const param=u.param
   u.param=(slot,table,column=0)=>table==='09'&&column===3?.47:param(slot,table,column)
   u.state.boost=true;u.role.skill.run(b,u)
 })
`)
close(test(changed,1109)[0].after.foes.flatMap(t=>t.effects).find(f=>f.name==='虎克 · 灼烧').dot.multiplier,.47)
// skillValues 读取整行，校验基础和星魂加级后的各列。
const ult=fixture('cast("ultimate")')
for(let rank of [0,4,5,6]){
 const z=test(ult,1307,{rank})[0]
 assert.ok(z.hits.length>=3)
 for(let t of z.after.foes){
   const f=t.effects.find(q=>q.name==='揭露')
   assert.equal(f.turns,2)
   close(f.mods.vul,(rank>=5?27:25)+(rank>=4?20:0))
 }
 for(let h of z.hits)close(h.n,rank>=5?1.296:1.2)
}
const ice=fixture(`
 place("冻结",()=>{
   u.role.ultimate.run(b,u)
   b.world.cold=m.freezeHit?.n||0
 })
`)
for(let rank of [0,3,4,5,6])for(let immune of [false,true]){
 const row=test(ice,1312,{rank,configure(c){for(const e of c.enemies)e.effectRes=immune?100:0}})[0]
 const hits=row.hits.filter(h=>h.name==='要…要迟到了！')
 assert.ok(hits.length>=3)
 for(let h of hits)close(h.n,(rank>=3?.648:.6)+(rank>=4?.06:0))
 close(row.after.shared.cold,immune?0:(rank>=3?.324:.3))
}
// 关闭首段增强和终结技命中提升，给出落在 20% 与 21.6% 之间的同一随机值。
const chance=fixture(`
 place("概率边界",()=>{
   const next=b.random
   b.random=label=>label.startsWith('冻结')?.21:next(label)
   u.role.ultimate.run(b,u)
   b.world.frozen=b.targets().some(t=>t.frozen)
 })
`)
for(const rank of [2,3]){
 const row=test(chance,1312,{rank,disabledTraces:['释放','锁接'],stats:{ehr:0}})[0]
 assert.equal(row.after.shared.frozen,rank===3)
}
console.log('通过 · 坚忍抵抗与禁用、虎克强化分表、揭露倍率与易伤、米沙弹射与冻结')
