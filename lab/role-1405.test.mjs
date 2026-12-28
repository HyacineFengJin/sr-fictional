import assert from 'node:assert/strict'
import {create} from './simulator.mjs'

// Nanoka 4.7.55 character/1405. 出手前检查主目标、弹射与双份回能
// https://www.taptap.cn/moment/666586577652157289
// https://hsr-navigator.github.io/star-rail-builds/en/anaxa/
// https://ol.3dmgame.com/gl/304281_2.html
// https://raw.githubusercontent.com/DimbreathBot/TurnBasedGameData/252855699b4c177e7b249cfd92e57781ec455a67/Config/ConfigAbility/Avatar/Avatar_Anaxa_00_Ability.json
// https://raw.githubusercontent.com/DimbreathBot/TurnBasedGameData/252855699b4c177e7b249cfd92e57781ec455a67/ExcelOutput/AvatarStatusConfig.json
const lab=create()
const attrs=['风','雷','火','冰','虚数','物理','量子']
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b)
function scene(member={},count=5,n=1,limit=110){
 const c=lab.axisConfig({stage:'三目标训练',team:[{id:'1405',rank:0,tech:false,energy:0,...member}],limit,meanCrit:true,seed:'anaxa'})
 c.enemies=c.enemies.slice(0,n)
 for(const e of c.enemies)Object.assign(e,{weak:attrs.slice(0,count),speed:40,atk:0,tough:10000})
 c.globalSkills={1506:false,1407:false,1511:false}
 return c
}
const ours=x=>x.id==='1405'
const bases=r=>r.gains.filter(g=>g.unit==='p0').map(g=>g.base)
{
 const [a,...rest]=lab.simulate(scene({},4)).rows.filter(ours)
 assert.equal(a.before.foes[0].weak.length,4)
 assert.equal(a.after.foes[0].weak.length,7)
 assert.equal(a.hits.length,5)
 assert.equal(rest.length,0,'本次才达到 5 弱点，不追加')
 assert.deepEqual(bases(a),[10,30,6,6,6,6,6])
 close(a.before.foes[0].tough-a.after.foes[0].tough,30)
 close(a.hits[1].ign-a.hits[0].ign,4)
 const no=lab.simulate(scene({disabledTraces:['流浪的能指','质性的嬗变','必要的留白']},4)).rows.find(ours)
 assert.deepEqual(bases(no),[10,6,6,6,6,6])
 close(a.hits[0].ign-no.hits[0].ign,16)
 close(a.stats.cd-no.stats.cd,140)
}
{
 const [a,extra,...rest]=lab.simulate(scene()).rows.filter(ours)
 assert.equal(extra.label,'质性揭露 · 额外战技')
 assert.equal(extra.av,a.av)
 assert.deepEqual(bases(a),[10,6,6,6,6,6])
 assert.deepEqual(bases(extra),[6,6,6,6,6])
 assert.equal(a.before.shared.sp-a.after.shared.sp,1)
 assert.equal(extra.before.shared.sp,extra.after.shared.sp)
 assert.equal(rest.length,0,'额外战技不递归再触发')
 const c=scene()
 c.sp=0
 const [basic,free]=lab.simulate(c).rows.filter(ours)
 assert.equal(basic.kind,'普攻')
 assert.deepEqual(bases(basic),[10,30])
 assert.equal(free.hits.length,5)
 assert.equal(free.after.shared.sp,1)
}
{
 const c=scene({},2,3)
 const a=lab.simulate(c).rows.find(ours)
 assert.equal(new Set(a.hits.slice(0,3).map(h=>h.targetId)).size,3,'弹射优先覆盖不同目标')
 const d=scene({},5,3)
 for(const e of d.enemies)e.hp=1e8
 d.enemies[1].hp=1
 const [head,extra]=lab.simulate(d).rows.filter(ours)
 assert.equal(head.hits[0].targetId,'e1')
 assert.notEqual(extra.hits[0].targetId,'e1','主目标死亡时另选存活敌人')
}
{
 for(const immune of [false,true]){
   const c=scene({energy:140},2)
   Object.assign(c.enemies[0],{speed:200,controlRes:immune})
   const [ult,enemy]=lab.simulate(c).rows
   assert.equal(ult.kind,'终结技')
   assert.equal(ult.after.foes[0].weak.length,7)
   assert.equal(ult.after.foes[0].effects.some(f=>!!f.mods.blockExtra),!immune)
   assert.equal(Boolean(ult.after.foes[0].effects.find(f=>f.name==='升华').control),!immune)
   assert.ok(enemy.after.foes[0].weak.length<=3)
   assert.ok(!enemy.after.foes[0].effects.some(f=>f.name.startsWith('升华')))
   assert.ok(enemy.after.foes[0].weak.includes('风')&&enemy.after.foes[0].weak.includes('雷'))
 }
}
{
 const one=lab.simulate(scene({rank:1})).rows.find(ours)
 close(one.before.shared.sp,one.after.shared.sp)
 close(one.hits[0].ign,5*4+16+12)
 const [a,e]=lab.simulate(scene({rank:4})).rows.filter(ours)
 assert.equal(a.before.foes[0].weak.length,6)
 assert.ok(a.before.foes[0].effects.find(f=>f.name==='真实历史的自然人').undispellable)
 assert.ok(!a.after.foes[0].effects.find(f=>f.name==='月掩星夜的魔术师').undispellable)
 close(a.hits[0].res,one.hits[0].res-20)
 close(e.stats.atk-a.stats.atk,0.3*(lab.kits['1405'].white[1]+lab.cones['23041'].white[1]))
 assert.equal(e.after.units[0].buffs.find(f=>f.name==='坠落在山谷的炽热').count,2)
 const r=lab.simulate(scene({rank:6})).rows.find(ours)
 close(r.hits[0].mult,1.3)
 close(r.stats.dmg-one.stats.dmg,50)
 close(r.stats.cd,one.stats.cd)
 close(r.hits[0].n,lab.kits['1405'].params['02'][11][0])
}
{
 // 诗篇按昔涟当场的七级表读值。奇袭也能复制额外战技。
 // https://news.17173.com/content/12012025/092831344.shtml
 const test=create([`defineSystem({on(b,event){
    if(event!=='boot')return
    const u=b.party[0]
    const x=b.emit('verse',{unit:u,source:{id:'1415',uid:'test-poet'},code:'m18',values:kits['1415'].params.m18[6]})
    if(!x.handled)throw Error('未响应理性之诗')
 }})`])
 const c=scene()
 const [a,extra,next]=test.simulate(c).rows.filter(ours)
 assert.equal(a.av,0)
 assert.equal(a.hits.length,8)
 assert.equal(extra.hits.length,8)
 // Anaxa_00_Skill02_SingleHit 中额外三段的 SPHitRatio 为零，削韧不受影响。
 assert.deepEqual(bases(a),[10,6,6,6,6,6])
 assert.deepEqual(bases(extra),[6,6,6,6,6])
 for(const row of [a,extra])close(row.before.foes[0].tough-row.after.foes[0].tough,45)
 assert.equal(a.after.shared.sp,c.sp)
 assert.equal(extra.after.units[0].state.insight,true)
 assert.equal(next.hits.length,5)
 assert.equal(next.after.units[0].state.insight,false)
 const x=lab.kits['1415'].params.m18[6]
 close(a.stats.atk+x[2]*(lab.kits['1405'].white[1]+lab.cones['23041'].white[1]),a.hits[0].base)
 const cent=lab.defaultBuild(lab.catalog['1412'])
 Object.assign(cent,{tech:false,energy:0,state:{...cent.state,holder:1,charge:6}})
 c.team.push(cent)
 const pair=test.simulate(c).rows.filter(r=>ours(r)&&r.av===0&&r.kind==='战技')
 assert.equal(pair.flatMap(r=>r.attacks).length,4)
 assert.deepEqual(pair.flatMap(r=>r.gains).filter(g=>g.source==='军功 · 行迹').map(g=>g.base),[5,5,5,5])
 assert.equal(pair.at(-1).after.units[1].state.charge,2)
 assert.equal(pair.flatMap(r=>r.hits).filter(h=>h.tag==='战技').length,32)
 assert.equal(pair.flatMap(r=>r.gains).filter(g=>g.base===6).length,20)
 close(pair[0].before.foes[0].tough-pair[1].after.foes[0].tough,180)
}
{
 // 生效中的升华含全部七种弱点，续入的一项从非原生属性里抽选。
 for(let i=0;i<7;i++){
   const c=scene({energy:140},6,1,52)
   c.enemies[0].weak=attrs.filter((_,j)=>j!==i)
   c.enemies[0].speed=200
   const [ult,enemy]=lab.simulate(c).rows
   const added=ult.after.foes[0].effects.filter(f=>f.name.startsWith('四分明哲 · '))
   assert.equal(added.length,1)
   assert.equal(added[0].mods.weakness,attrs[i])
   assert.equal(enemy.after.foes[0].weak.length,7)
   assert.equal(enemy.after.foes[0].effects.filter(f=>f.name.startsWith('升华')).length,0)
   close(ult.before.foes[0].tough-ult.after.foes[0].tough,20)
 }
}
{
 // 同一自然弱点可以被秘技标记，但不会重复增加弱点种数。弱点过期时立即移除揭露。
 const c=scene({tech:true},4,1,55)
 c.shared.anaxaOpener='量子'
 c.team[0].stats.spd=50
 c.enemies[0].speed=600
 const r=lab.simulate(c)
 const first=r.initial.foes[0]
 assert.equal(first.weak.length,5)
 assert.ok(first.effects.find(f=>f.name==='质性揭露').undispellable)
 const end=r.rows.filter(row=>row.kind==='敌方行动')[2].after.foes[0]
 assert.equal(end.weak.length,4)
 assert.ok(!end.effects.some(f=>f.name==='质性揭露'))
 c.shared.anaxaOpener='风'
 const same=lab.simulate(c).initial.foes[0]
 assert.equal(same.weak.length,4)
 assert.ok(same.effects.find(f=>f.name==='瞳扉之彩 · 风').debuff)
}
{
 // 先处理首段命中，再植入弱点，后续伤害可用新弱点削韧，并能触发死水四件套。
 const c=scene({},6)
 c.enemies[0].weak=attrs.filter(k=>k!=='风')
 c.team[0].gear.outer='117'
 const r=lab.simulate(c).rows[0]
 close(r.before.foes[0].tough-r.after.foes[0].tough,20)
 assert.equal(r.after.foes[0].effects.filter(f=>f.name==='四分明哲 · 风').length,1)
 assert.ok(r.after.units[0].buffs.some(f=>f.name==='死水深潜的先驱'))
}
{
 const c=scene({energy:0},3,1,4)
 const source=lab.defaultBuild(lab.catalog['1415'])
 Object.assign(source,{tech:false,rank:3,state:{...source.state,memory:24}})
 c.team.push(source)
 const rows=lab.simulate(c).rows
 const blessing=rows.find(r=>r.label.includes('此诗，献予一切生命')&&r.label.includes('那刻夏'))
 assert.ok(blessing.after.units[0].state.reason)
 const skill=rows.find(r=>r.label==='分形，驱逐虚知')
 assert.equal(skill.av,0)
 assert.equal(skill.hits.filter(h=>h.tag==='战技').length,8)
 assert.ok(skill.after.units[0].state.insight)
}
