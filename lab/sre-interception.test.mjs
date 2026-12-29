// Exercise the public SRZ/SRE API through actual enemy control, damage,
// shield, life-loss and healing paths. Do not synthesize event payloads.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {create} from './simulator.mjs'
import {srDialect} from './sre/language.mjs'

const docs=readFileSync(new URL('sre/拦截事件.md',import.meta.url),'utf8')
const examples=Object.fromEntries([...docs.matchAll(/~~~(sr[ez])\n([\s\S]*?)~~~/g)].map(([,lang,src])=>[lang,src]))
const role=(body,id='guard')=>'role Guardian'+id+' "'+id+'" { path "存护" element "冰" baseStats {hp:1000, atk:600, def:700, spd:100} '+body+' basic "待命" {} }'
function battle(files,command){
  const host='defineSystem({ready(b){ const [u,v]=b.party; b.enqueue(u,"指令","判定",()=>{ const f=b.targets()[0]; '+command+' }) }})'
  const lab=create([host],files)
  const cfg=lab.axisConfig({team:Object.keys(files).map(f=>f.split('.')[0]),stage:'单目标训练',limit:1,seed:'interrupt'})
  for(const key of Object.keys(cfg.globalSkills))cfg.globalSkills[key]=false
  cfg.shared.joy=0
  return lab.simulate(cfg)
}
const notes=r=>r.rows.flatMap(x=>x.trace.filter(t=>t.type==='text').map(t=>t.text))
const hp=r=>r.rows.map(x=>x.after.units.map(u=>u.hp))

// Both documented roles, plus translated copies, must make the same decisions.
const se=srDialect('guard.srz',examples.srz,'sre'),sz=srDialect('guard.sre',examples.sre,'srz')
for(const name of ['beforeControl','beforeHurt','lethal','preventControl','reduceHurt','absorbHurt','preventDeath'])assert.ok(se.includes(name+'('),name)
for(const name of ['受控前','受击前','致命伤害','阻止控制','降低受伤','抵挡伤害','免于倒下'])assert.ok(sz.includes(name+'('),name)
for(const [lang,src] of [['sre',examples.sre],['srz',examples.srz],['sre',se],['srz',sz]]){
  const r=battle({['guard.'+lang]:src,'ally.sre':role(`
    resource attempts cap 9
    resource resisted cap 9
    resource healedByGuard cap 9
    on beforeControl(e) {
      if e.turns == 2 and not e.from.isAlly {
        attempts += 1
        if e.prevented { resisted += 1 }
      }
    }
    on healed(e) { if e.from != self and e.actual == 500 { healedByGuard += 1 } }
  `,'ally')},`
    for(const [t,name,chance] of [[u,'冻结',0],[u,'冻结',2],[u,'禁锢',2],[v,'冻结',2]])
      b.control(f,t,{name,turns:2,chance})
    b.enemyAttack(f,{targets:[u,v],fixedDamage:400,split:[.5,.5]})
    for(let i=0;i<3;i++)b.enqueue(u,"指令","施救",()=>b.enemyAttack(f,{targets:[v],fixedDamage:2000}))
  `)
  assert.deepEqual(hp(r),[[740,600],[740,500],[740,500],[740,0]])
  const [u,v]=r.rows[0].after.units
  assert.ok(u.buffs.some(f=>f.name==='禁锢')&&!u.buffs.some(f=>f.name==='冻结'))
  assert.ok(v.buffs.some(f=>f.name==='冻结'))
  assert.equal(v.state.attempts,3)
  assert.equal(v.state.resisted,1)
  assert.equal(r.final.units[0].state.施救次数,2)
  assert.equal(r.final.units[1].state.healedByGuard,2)
}

// Multiple listeners see the running amount. Shared and personal shields
// apply in that order after the two percentage reductions and flat block.
{
  const r=battle({'guard.sre':role(`
    setup { grantShield(self, 40, 1, "盾") }
    on beforeHurt(e) {
      if e.unit == self and e.amount == 200 and not e.from.isAlly {
        if e.shielded { note("有盾") } else { note("无盾") }
        reduceHurt(event:e, ratio:25%)
      }
    }
    on hurt(e) { if e.shielded and e.loss == 140 { note("累计受伤") } }
  `),'ally.sre':role(`
    on beforeHurt(e){
      if e.amount == 150 {
        let current = e
        reduceHurt(current, 20%)
        absorbHurt(current, amount:20)
        if e.amount == 100 { note("剩余一百") }
      }
    }
  `,'ally')},'b.world.sharedShield=20; b.enemyAttack(f,{targets:[u],fixedDamage:400,split:[.5,.5]})')
  assert.deepEqual(hp(r),[[860,1000]])
  assert.equal(r.final.units[0].shield,0)
  assert.deepEqual(notes(r).filter(t=>['有盾','无盾','剩余一百','累计受伤'].includes(t)),['有盾','剩余一百','无盾','剩余一百','累计受伤'])
}
{
  const r=battle({'guard.sre':role(`
    setup { grantShield(self, 10, 1, "盾") }
    on beforeHurt(e) { reduceHurt(e, 100%) absorbHurt(e, 1000) if e.amount == 0 { note("无伤") } }
  `)},'b.enemyAttack(f,{targets:[u],fixedDamage:3000})')
  assert.deepEqual(hp(r),[[1000]])
  assert.equal(r.final.units[0].shield,10)
  assert.ok(notes(r).includes('无伤'))
}

// A native enemy attack, ward, and toughness change should have the same
// ordering through the SRZ/SRE frontend as in a battle block.
{
  const script=role(`
    on beforeSelfDebuff(e) {
      if e.unit == self and e.name == "减速" and not e.control and not e.dot { preventDebuff(e) }
    }
    on beforeDebuff(e) {
      if not e.prevented and e.control and e.turns == 2 { note("抵挡控制") preventDebuff(e) }
      if e.name == "减速" { note("不应二次抵挡") }
    }
    on enemyAttackStepStart(e) { if e.noCounter and e.step == 0 { note("开始") } }
    on hurtPart(e) { if e.loss == 100 { note("分段") } }
    on hurt(e) { if e.loss == 200 { note("合并") } }
    on enemyAttackStepEnd(e) { if e.noCounter and e.segments == 1 { note("完成") } }
    on stanceDamage(e) { if e.amount == 7 and not e.exo and not e.transfer { note("实扣") } }
    on attackEnd(e) { note("攻击结束") }
    on attackResolved(e) { note("结算完成") }
  `)
  for(const [lang,src] of [['sre',script],['srz',srDialect('guard.sre',script,'srz')]]){
    const r=battle({['guard.'+lang]:src},`
      b.debuff(f,u,{name:"减速",turns:1})
      b.control(f,u,{name:"禁锢",turns:2})
      b.enemyAttack(f,{targets:[u],fixedDamage:200,split:[.5,.5],noCounter:true})
      f.tough=7
      b.strike(u,"普攻",()=>b.shave(u,f,10,{ignoreWeakness:true}))
    `)
    const order=['抵挡控制','开始','分段','分段','合并','完成','实扣','攻击结束','结算完成']
    assert.deepEqual(notes(r).filter(x=>order.includes(x)),order,lang)
    assert.ok(!notes(r).includes("不应二次抵挡"))
    assert.ok(!r.final.units[0].buffs.some(f=>f.debuff))
  }
}

// A later rescuer cannot override the first. Direct life loss bypasses
// beforeHurt and reports no attacker. Drain always leaves one HP.
{
  const r=battle({'guard.sre':role(`
    on beforeHurt(e) { note("受击前") }
    on lethal(e) {
      if not exists(e.rescuer) and e.restore == 0 and not e.prevented {
        if exists(e.from) { note("攻击致命") } else { note("流失致命") }
        preventDeath(e, 350)
      }
    }
    on healed(e) { if e.from == self and e.actual == 350 { note("本人施救") } }
  `),'ally.sre':role(`
    on lethal(e) {
      if e.prevented and e.rescuer != self and e.restore == 350 { note("已获救") }
      preventDeath(e, 1)
    }
  `,'ally')},`
    b.enemyAttack(f,{targets:[v],fixedDamage:1000})
    b.enqueue(u,"指令","消耗",()=>b.drain(v,1000,u))
    b.enqueue(u,"指令","扣血",()=>b.loseLife(v,1000))
  `)
  assert.deepEqual(hp(r),[[1000,350],[1000,1],[1000,350]])
  assert.deepEqual(notes(r).filter(t=>['受击前','攻击致命','流失致命','已获救','本人施救'].includes(t)),[
    '受击前','攻击致命','已获救','本人施救','流失致命','本人施救'
  ])
}

// Reject attempts to invent a handle, use one at a different stage or
// mutate a decision after it has already been resolved.
for(const [body,expected] of [
  ['on beforeControl(e) { reduceHurt(e,50%) }',/类型不符.*incomingEvent/],
  ['on hurt(e) { preventDeath(e,10) }',/类型不符.*lethalEvent/],
  ['setup { preventControl(self) }',/类型不符.*controlEvent/],
  ['setup { preventControl() }',/缺少参数 事件/],
  ['fn forged(e: incomingEvent) { reduceHurt(e,10%) }',/未知类型/],
  ['signal Forged(e: lethalEvent)',/未知类型/],
  ['on beforeHurt(e) { preventDebuff(e) }',/负面|类型|debuffEvent/],
  ['on beforeHurt(e) { let old=e queue "追加攻击" "滞后" { if true { repeat 1 { reduceHurt(old,50%) } } } }',/不能排队/],
  ['on lethal(e) { queue "追加攻击" "滞后" { preventDeath(e,1) } }',/不能排队/]
])assert.throws(()=>create([],{'guard.sre':role(body)}),expected)
for(const [body,expected] of [
  ['on beforeHurt(e) { reduceHurt(e,20) }',/减伤比例/],
  ['on beforeHurt(e) { reduceHurt(e,-0.1) }',/减伤比例/],
  ['on beforeHurt(e) { absorbHurt(e,-1) }',/抵挡伤害量/],
  ['on lethal(e) { preventDeath(e,0) }',/免死恢复值/]
])assert.throws(()=>battle({'guard.sre':role(body)},'b.enemyAttack(f,{targets:[u],fixedDamage:2000})'),expected)

console.log('SRZ/SRE control, segmented mitigation, rescue, timing and authority checks passed')
