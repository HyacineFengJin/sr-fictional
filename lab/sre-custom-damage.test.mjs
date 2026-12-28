// Numbers enter the shared damage pipeline. Character source never enters JS.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {create} from './simulator.mjs'
import {srFiles} from './sre/files.mjs'
import {srDialect} from './sre/language.mjs'

const scenario=JSON.parse(readFileSync(new URL('sre/formulas/单目标.json',import.meta.url)))
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b)
const actorRows=r=>r.rows.filter(row=>row.uid==='p0')
const run=lab=>{
  const {cfg,result}=lab.replayAxis(scenario)
  const doc=JSON.parse(JSON.stringify(lab.exportAxis(cfg,result)))
  assert.deepEqual(lab.replayAxis(doc).result,result)
  return result
}
const zh=srFiles('formulas/srz'),en=srFiles('formulas/sre')
const localized=files=>Object.fromEntries(Object.entries(files).map(([f,s])=>[f.replace('.srz','.sre'),srDialect(f,s,'sre')]))
const original=run(create([],zh))
assert.deepEqual(run(create([],en)),original)
assert.deepEqual(run(create([],localized(zh))),original)
const rows=actorRows(original)
assert.equal(rows.length,4)
let total=0
for(const [i,r] of rows.entries()){
  assert.equal(r.kind,'普攻')
  assert.equal(r.hits.length,1)
  const h=r.hits[0],layers=Math.min(i+1,3)
  assert.equal(r.after.foes[0].effects.find(f=>f.name==='星痕').layers,layers)
  assert.equal(h.type,'星蚀')
  assert.equal(h.tag,'战技')
  assert.equal(h.name,'星轨')
  assert.equal(h.base,1400)
  assert.equal(h.n,1.2)
  assert.equal(h.srCustom,true)
  assert.equal(h.crit,false)
  assert.equal(h.roll,null)
  assert.equal(h.stats.dmg,40)
  assert.equal(h.stats.量子,20)
  const expected=(1+layers*.15)*1.3
  near(h.bonus,expected)
  const value=1400*1.2*expected*100/202
  near(h.value,value)
  total+=value
  assert.ok(r.trace.some(t=>t.text==='普攻 → 战技 · 星轨'))
}
near(original.total,total)

// Explicit form, event tag, attack and cast have four separate identities.
const distinct=`role Comet "comet" {
  path "智识" element "冰"
  stats { hp: 3000, spd: 190, atk: 1500, cr: 100, cd: 80, fireDamage: 75,
          dmg: 175, ignore: 5, pen: 10, firePen: 5 }
  status Ash cap 1 turns 2 { vul: 18, defDown: 12, fireResDown: 5 }
  resource Hits cap 8
  resource Bonus cap 8
  resource Casts cap 8
  resource Suppressed cap 8
  on ultimateStart(x) { if x.unit == self { Casts += 1 } }
  on damage(h) {
    if h.unit != self or not h.custom { stop }
    if h.type == "余烬" and h.tag == "终结技" and h.attackTag == "追加攻击" and
       h.label == "炽热" and h.attackId > 0 and h.inAttack and h.element == "火" and
       h.base == 1500 and h.ratio == 1.2 and h.bonusFactor == 1.25 { Hits += 1 }
    if h.type == "余响" and not h.inAttack and h.tag == "附加伤害" and h.attackId == 0 and
       h.attackTag == "" and h.bonusFactor == 1 { Bonus += 1 }
    if h.suppression > 0 { Suppressed += 1 }
  }
  basic "试算" {
    let t = main()
    applyStatus(t, Ash)
    attack "追加攻击" {
      customDamage(t, "余烬", self.baseAtk, 120%, "炽热", element:"火", bonusFactor:1.25,
        damageTag:"终结技", breakPower:15, ignore:3, ignoreWeakness:true)
      customDamage(t, "余响", 100, 100%, "第二段", additional:true, crit:false)
    }
  }
}`
const make=(code=distinct,scripts=[])=>create(scripts,{'comet.sre':code})
const fight=(lab,meanCrit=false)=>{
  const cfg=lab.axisConfig({...scenario,team:['comet'],limit:60,meanCrit})
  Object.assign(cfg.enemies[0],{tough:40,res:{火:35,all:0},weak:['冰']})
  const result=lab.simulate(cfg)
  return actorRows(result)[0]
}
const [normal,mean]=[false,true].map(m=>fight(make(),m))
for(const row of [normal,mean]){
  const [h,a]=row.hits
  assert.equal(row.hits.length,2)
  near(h.ign,20)
  near(h.res,15)
  near(h.vul,18)
  near(h.tough,.9)
  near(h.factor,1.8)
  near(h.value,1500*1.2*1.25*1.8*100/(100+102*.8)*.85*1.18*.9)
  assert.equal(row.after.foes[0].tough,25)
  assert.equal(a.attack,null)
  assert.equal(a.crit,false)
  assert.equal(a.roll,null)
  assert.equal(a.element,'冰')
  near(a.value,100*100/(100+102*.83)*1.1*1.18*.9)
  const {Hits,Bonus,Casts,Suppressed}=row.after.units[0].state
  assert.deepEqual([Hits,Bonus,Casts,Suppressed],[1,1,0,0])
}
assert.equal(normal.hits[0].crit,true)
assert.equal(mean.hits[0].crit,false)
assert.ok(Number.isFinite(normal.hits[0].roll))
near(normal.damage,mean.damage)
const noIgnore=fight(make(distinct.replace('ignoreWeakness:true','ignoreWeakness:false')))
assert.equal(noIgnore.after.foes[0].tough,40)
const suppressed=fight(make(distinct,['defineSystem({ready(b){b.foes[0].corrosion={max:1e9,suppressed:0,count:0}}})']))
assert.equal(suppressed.after.units[0].state.Suppressed,2)
for(const h of suppressed.hits){
  near(h.suppression,h.value)
  near(h.taken,h.value)
}
near(suppressed.damage,normal.damage)
near(suppressed.before.foes[0].hp-suppressed.after.foes[0].hp,suppressed.damage*2)
const shielded=fight(make(distinct,['defineSystem({ready(b){b.foes[0].shield=1e6}})']))
assert.equal(shielded.after.foes[0].tough,40)
assert.ok(shielded.hits.every(h=>h.absorbed>0&&h.taken===0))
const noFactor=fight(make(distinct.replace('bonusFactor:1.25','bonusFactor:0')))
assert.equal(noFactor.hits[0].value,0)
const scaled=make(distinct.replace('bonusFactor:1.25','bonusFactor:1+stat(self,"dmg")/100'))
near(fight(scaled).hits[0].value,normal.hits[0].value*(1+1.75)/1.25)


// Two forms with the same numeric inputs differ only where the author says so.
const sample=body=>'role Test "comet" { path "智识" element "冰" stats {hp:3200, atk:1000, spd:190, dmg:40, iceDamage:20} basic "试算" { attack "普攻" { '+body+' } } }'
const same=fight(make(sample(`
  deal(main(), 100%, "标准", crit:false)
  customDamage(main(), "轨迹", 1000, 100%, "甲", crit:false)
  customDamage(main(), "轨迹", 1000, 100%, "乙", bonusFactor:1.5, crit:false)
`)))
const [direct,plain,boosted]=same.hits
assert.equal(direct.srCustom,undefined)
assert.equal(direct.type,'直伤')
near(direct.bonus,1.6)
near(direct.value/plain.value,1.6)
near(boosted.value/plain.value,1.5)
assert.equal(plain.tag,'普攻')
const blanks=make(sample('customDamage(main(), "晨星", 1000, 100%, "默认", breakPower:40)'))
assert.ok(fight(blanks).hits.some(h=>h.type==='击破'&&!h.srCustom))

const rejects=[
  ...['直伤','击破','超击破','真实','欢愉'].map(t=>['main(),"'+t+'",100,1,"测试"',/不能覆盖/]),
  ['main(),"已有",100,1,"测试"',/不能覆盖/,['defineSystem({init(b){b.formulas.set("已有",()=>({base:100}))}})']],
  ['main()," ",100,1,"测试"',/形式不能为空/],
  ['main()," 星蚀",100,1,"测试"',/首尾空白/],
  ['main(),"星蚀",100,1,""',/不能为空/],
  ['main(),"星蚀",100,1,"测试",damageTag:""',/不能为空/],
  ['main(),"星蚀",100,1,"测试",element:""',/不能为空/],
  ['main(),"星蚀",-100,1,"测试"',/非负/],
  ['main(),"星蚀",100,-1,"测试"',/非负/],
  ['main(),"星蚀",100,1,"测试",bonusFactor:-1',/非负/],
  ['main(),"星蚀",100,1,"测试",ignore:-1',/非负/],
  ['main(),"星蚀",100,1,"测试",breakPower:-1',/非负/],
  ['main(),"星蚀",100,1,"测试",bonusFactor:1 / 0',/数值无效/],
  ['self,"星蚀",100,1,"测试"',/敌方单位/],
  ['main(),3,100,1,"测试"',/类型不符/],
  ['main(),"星蚀","self.atk * 2",1,"测试"',/类型不符/],
  ['main(),"星蚀",100,1,"测试",crit:1',/类型不符/],
  ['main(),"星蚀",100,1,"测试",bonusFactor:2,增益因子:3',/重复参数/],
  ['main(),"星蚀",100,1,"测试",formula:"eval"',/未知/],
  ['main(),"星蚀",100,1',/缺少参数/]
]
for(const [args,pattern,extension=[]] of rejects){
  assert.throws(()=>fight(make(sample('customDamage('+args+')'),extension)),
    e=>/comet\.sre:1:\d+/.test(e.message)&&pattern.test(e.message))
}
console.log('Custom damage: bilingual formula, replay, defense, resistance, vulnerability, crit, suppression, shields, toughness and',rejects.length,'rejections. Damage',total.toFixed(6))
