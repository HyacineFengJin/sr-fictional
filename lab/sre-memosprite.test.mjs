import assert from 'node:assert/strict'
import {create} from './simulator.mjs'
import {srDialect} from './sre/language.mjs'

// A new memory character supplied entirely by the author's project. The two
// files deliberately use different parts of the language and no JS callback.
const summoner=`use Battle
role Loom "loom" {
  path "记忆"
  element "雷"
  energy 100 start 0
  baseStats { hp: 1000, def: 400, atk: 500, spd: 100 }
  battle {
    data state = {thread: 0}
    hook setup(b, u) {
      let m = linkSprite(u, "纱", "thread", 130, fn(b, master, local) {
        let s = b.spritePanel(master, local)
        s.hp *= 0.5
        s.spd = 130
        return s
      })
      resetSprite(m, 500)
      b.emit("summon", {unit: u, memo: m})
      b.addClock(m, fn() {
        return {unit: u, kind: "忆灵技", label: "纱的行动", fn: fn() { m.gauge = 10000 }}
      })
      b.enqueue(u, "指令", "试验", fn() {
        let enemy = b.targets()[0]
        b.buff(u, "仅忆师", 3, {cd: 99}, u)
        b.enemyAttack(enemy, {targets: [u, m], fixedDamage: 100, energy: 5, split: [0.4, 0.6]})
        b.heal(m, 5, u)
        b.control(enemy, m, {name: "冻结", turns: 1, chance: 10})
        b.sp(8, u)
      })
    }
    basic "待命" { run: fn(b,u) {} }
  }
}`
const observer=`role Echo "echo-test" {
  path "同谐"
  element "雷"
  baseStats {hp: 1000, atk: 500, def: 400, spd: 90}
  status Spark cap 2 turns 1 {cd: 50}
  resource memoHit cap 9
  resource memoLosses cap 9
  resource memoHeals cap 9
  resource starts cap 9
  resource ends cap 9
  resource expires cap 9
  resource spills cap 9
  on boot {
    let u = at(party,0)
    let m = u.sprite
    if exists(m) and m.isMemo and m.owner == u and m.isAlly and m.maxHp == 500 and m.hpRatio == 1 and m.path == "记忆" and m.maxEnergy == 0 {
      if count(party) == 2 and count(fieldAllies) == 3 and count(teamAllies) == 3 and at(fieldAllies,1) == m and count(near(fieldAllies,m,1)) == 3 {
        grantShield(m, 20, 1, "线盾")
        applyStatus(m, Spark)
        gainEnergy(m, 7, true, "折返")
      }
    }
  }
  on beforeMemoHurt(e) { if e.unit.isMemo { reduceHurt(e, 50%) } }
  on memoHurt(e) { if e.shielded and e.loss == 30 and e.memo.owner == e.unit { memoHit += 1 } }
  on memoLoss(e) { if e.loss == 30 and e.memo.isMemo { memoLosses += 1 } }
  on beforeHeal(e) { if e.unit.isMemo { setHeal(e,e.raw * 2) } }
  on memoHeal(e) { if e.raw == 10 and e.actual == 10 and e.from == e.unit { memoHeals += 1 } }
  on memoTurnStart(e) { if e.memo.owner == e.unit { starts += 1 } }
  on memoTurnEnd(e) { if e.memo.isMemo { ends += 1 } }
  on statusChange(e) { if e.target.isMemo and e.expired { expires += 1 } }
  on spRestore(e) { if e.amount == 8 and e.actual + e.overflow == 8 { spills += e.overflow } }
  basic "记事" {}
}`
const seed={stage:'单目标训练',team:['loom','echo-test'],seed:'thread',limit:84,sp:3,globalSkills:{1407:false,1506:false,1511:false}}
const trials=[]
for(const zh of [false,true]){
 const files=zh?{'纱.srz':srDialect('Weaver.sre',summoner,'srz'),'雪.srz':srDialect('Echo.sre',observer,'srz')}:{'Weaver.sre':summoner,'Echo.sre':observer}
 const lab=create([],files)
 const {result:r,cfg}=lab.replayAxis(seed)
 const initial=r.initial.units[0],first=r.rows[0].after.units[0],{memo:m}=first
 assert.equal(initial.energy,7)
 assert.equal(initial.memo.shield,20)
 assert.equal(initial.memo.hp,500)
 assert.equal(first.energy,17)
 assert.equal(first.hp,900)
 assert.equal(first.state.thread,480)
 assert.equal(m.hp,480)
 assert.equal(m.shield,0)
 assert.equal(m.stats.cd,initial.stats.cd+50)
 assert.equal(first.stats.cd,initial.stats.cd+99)
 assert.equal(m.buffs.some(f=>f.name==='仅忆师'),false)
 assert.ok(r.rows.some(t=>t.kind==='受控'&&t.label==='纱 · 冻结'))
 const {state:s}=r.final.units[1]
 for(const field of ['memoHit','memoLosses','memoHeals','starts','ends','expires'])assert.equal(s[field],1,field)
 assert.equal(s.spills,6)
 assert.equal(r.final.units[0].memo.stats.cd,initial.stats.cd)
 assert.equal(r.final.units[0].memo.turn,1)
 assert.equal(r.final.units[0].buffs.find(f=>f.name==='仅忆师').turns,3)
 const wire=lab.exportAxis(cfg,r)
 assert.deepEqual(lab.replayAxis(wire).result.rows,r.rows)
 trials.push(wire)
}
assert.deepEqual(...trials)
console.log('通过 · 双语忆灵、独立面板、状态、护盾、回能归属、控制、治疗和战技点溢出')
