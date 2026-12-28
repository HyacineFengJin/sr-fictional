import {create} from './simulator.mjs'
import assert from 'node:assert/strict'
const base={stage:'单目标训练',limit:1,seed:184,meanCrit:true,globalSkills:{1407:false,1506:false,1511:false}}
const code=`use Battle
library Timings {
  battle {
    system "test/memo-hp" {
      stats: fn(b,u,p) { if u.isMemo { p.memoFlatHp = 600 } },
      events: ["boot"],
      on: fn(b,event) {
        for u in b.party {
          u.state.thread = 500
          let m = linkSprite(u, "影", "thread", 0, fn(b,v) {
            let s = b.spritePanel(v)
            if v.slot == 0 { s.hp *= 0.25 } else { s.hp = 333 }
            return s
          })
          u.memosprite.fixedHp = u.slot == 1
          b.buff(m, "生命上限", 2, {hp: 80}, u)
          u.state.actual = b.stat(m).hp
          u.state.expected = u.slot == 1 ? 333 : u.base.hp * 0.25 + 680
          if b.stat(m).memoFlatHp != undefined { fail("忆灵中间量不应写入最终属性") }
        }
      }
    }
  }
}`
const result=create([],{'Health.sre':code}).replayAxis({...base,team:[{id:'1002',tech:false},{id:'1102',tech:false}]}).result
for(const v of result.initial.units)assert.equal(v.state.actual,v.state.expected)
const dot=`use Battle
library Ticks {
  battle {
    fn add(b,e,name,turns,fast) {
      applyDot(b, b.party[0], e, name, turns, {kind: "裂伤", element: "物理", multiplier: 0.01, phase1End: fast})
    }
    fn summary(e) {
      return e.buffs.filter(fn(f) {return f.dot}).map(fn(f) {return f.name + f.turns}).join("/")
    }
    system "test/start-phase" {
      order: 500,
      events: ["boot","dotEnd","enemyTurnStart"],
      on: fn(b,event,x) {
        let w = b.world
        if event == "boot" {
          let u = b.party[0]
          let e = b.targets()[0]
          add(b,e,"end",1,false)
          add(b,e,"early",1,true)
          add(b,e,"twice",2,true)
          add(b,e,"reapply",1,true)
          b.enqueue(u,"试验","引爆",fn() {
            detonate(b,e,0.5)
            w.afterDetonate = summary(e)
          })
        }
        if event == "dotEnd" and x.natural and not w.beforeEcho {
          w.beforeEcho = summary(x.enemy)
          add(b,x.enemy,"reapply",2,true)
          add(b,x.enemy,"new",1,true)
        }
        if event == "enemyTurnStart" and not w.startSummary { w.startSummary = summary(x.unit) }
      }
    }
  }
}`
const r=create([],{'Ticks.sre':dot}).replayAxis({...base,limit:350,team:[{id:'1002',tech:false}]}).result
const after=r.rows.find(v=>v.after.shared.startSummary)?.after
assert.ok(after)
assert.equal(after.shared.afterDetonate,'end1/early1/twice2/reapply1')
assert.equal(after.shared.beforeEcho,after.shared.afterDetonate)
assert.equal(after.shared.startSummary,'end1/twice1/reapply2/new1')
const present=after.foes[0].effects.filter(f=>['end','early','twice','reapply','new'].includes(f.name))
assert.deepEqual(present.map(f=>[f.name,f.turns]),[['twice',1],['reapply',2],['new',1]])
console.log('通过 · 忆灵固定生命与继承后加成、引爆、回响和回合开始阶段独立扣时')
