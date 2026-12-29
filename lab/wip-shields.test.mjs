// Check both the numeric total and the named shields which drive passives.
import assert from 'node:assert/strict'
import {actor,close,fixture,run} from './nihility-actors.fixture.mjs'

const get=(u,name)=>u.buffs.find(f=>f.name===name)
const suit=(lab,id,args={})=>run(lab,id,{...args,configure(c){
 for(const v of c.team)v.gear={cone:null,outer:null,inner:null,pairs:[]}
 for(const e of c.enemies)Object.assign(e,{hp:1e9,tough:1e6,effectRes:0})
 args.configure?.(c)
}})
const opening=fixture('place("开局",()=>{b.world.whiteDef=b.party.map(t=>t.white.def)})')
for(const [tier,rate] of [['low',.24],['middle',.36],['high',.6]]){
 const [a]=suit(opening,1304,{tech:true,team:[1008],configure(c){c.ruleOptions={'Aventurine/technique':tier}}})
 const [plain]=suit(opening,1304,{team:[1008]})
 for(const [j,x] of a.after.units.entries()){
  const f=get(x,'红黑之间')
  assert.equal(f.turns,3)
  close(f.mods.def, a.after.shared.whiteDef[j]*rate)
  close(x.stats.def-plain.after.units[j].stats.def,f.mods.def)
  close(x.shield,actor(a).stats.def*.24+320)
 }
}
assert.ok(!get(actor(suit(opening,1304)[0]),'红黑之间'))
function tier(params,seed=7){
 const opts={'Aventurine/technique':'roll',...Object.fromEntries(Object.entries(params).map(([k,v])=>['Aventurine/'+k,v]))}
 const [r]=suit(opening,1304,{tech:true,configure(c){c.ruleOptions=opts;c.seed=seed}})
 return get(actor(r),'红黑之间').mods.def
}
const low=tier({low:1})
close(tier({middle:1}),low*1.5)
close(tier({high:1}),low*2.5)
close(tier({low:1,pity:3,uses:2}),low)
close(tier({low:1,pity:3,misses:2}),low*2.5)
close(tier({low:1,pity:0,misses:99}),low)
close(tier({low:1,pity:3,uses:4}),low*2.5)
const both={low:1,middle:1,high:1}
close(tier(both,444),tier(both,444))
assert.equal(new Set(Array.from({length:30},(_,i)=>tier(both,i+1))).size,3)

// The other shield is bigger and independent. A hit depleting the chips
// shield still grants a point. A second hit with only the other shield does not.
const layer=fixture(String.raw`
 const shield=()=>b.shieldOf(v,u,'坚垣筹码')
 const before=shield()
 place("叠其他盾",()=>{
   b.grantShield(v,v,'模型盾',4,before+500)
   b.world.before=before
 })
 place("交叉扣减",()=>{
   b.enemyAttack(m,{targets:[v],fixedDamage:before+100,split:[.25,.75]})
 })
 place("空筹码",()=>b.enemyAttack(m,{targets:[v],fixedDamage:150}))
 place("重上",()=>u.role.skill.run(b,u))
 place("再叠",()=>u.role.skill.run(b,u))
 place("超额",()=>u.role.skill.run(b,u))
`)
for(const rank of [0,1,6]){
 const [a,h,c,r,d,k]=suit(layer,1304,{rank,team:[1008]})
 const second=z=>z.after.units[1]
 const full=a.after.shared.before
 close(second(a).shield,full+500)
 close(second(h).shield,400)
 assert.ok(!get(second(h),'坚垣筹码'))
 assert.equal(actor(h).state.chips,1)
 close(second(h).hp,second(a).hp)
 close(second(h).stats.effectRes+100*(rank===6?.55:.5),second(a).stats.effectRes)
 close(second(h).stats.cd+(rank?20:0),second(a).stats.cd)
 close(second(c).shield,250)
 assert.equal(actor(c).state.chips,1)
 close(get(second(r),'坚垣筹码').remaining,full)
 close(get(second(d),'坚垣筹码').remaining,2*full)
 close(get(second(k),'坚垣筹码').remaining,2*full)
 close(get(second(k),'模型盾').remaining,250)
}


const bonus=fixture(`
 place("最低生命",()=>{
   const t=b.party[2]
   v.hp=1800;t.hp=500
   b.absorbShield(v,v.shield)
   b.absorbShield(t,t.shield)
   u.state.chips=6
   b.enemyAttack(m,{targets:[u],fixedDamage:1,split:[.3,.7]})
 })
`)
for(const rank of [0,4]){
 const rows=suit(bonus,1304,{rank,team:[1008,1103]})
 assert.equal(actor(rows[0]).state.chips,8)
 const fua=rows.find(r=>r.label==='枪口以右')
 const [me,v,t]=fua.after.units
 assert.equal(me.state.chips,1)
 assert.equal(fua.hits.length,rank===4?10:7)
 close(t.shield,v.shield*2)
 close(v.shield,me.stats.def*.072+96)
 close(me.energy-actor(rows[0]).energy,(rank===4?10:7))
}
const fire=fixture(`
 place("开局",()=>{})
 cast("basic")
 place("外部盾",()=>b.grantShield(u,v,'临时盾',1,4000))
 place("扣盾",()=>b.enemyAttack(l,{targets:[u],fixedDamage:90}))
`)
{
 const rows=suit(fire,8004,{team:[1008],limit:145,stats:{spd:100},configure(c){
   c.team[1].stats.spd=20
   c.team[0].tech=true
   c.sp=0
 }})
 const [start,after,other,hit]=rows.map(actor)
 close(start.shield,start.stats.def*.3+384)
 assert.equal(get(start,'守护者召令').turns,1)
 assert.ok(!get(start,'筑城者遗宝'))
 const normal=get(after,'筑城者遗宝')
 assert.ok(normal.remaining<start.shield)
 close(after.shield,start.shield)
 close(other.shield,4000)
 close(hit.shield,3910)
 close(get(hit,'筑城者遗宝').remaining,normal.remaining-90)
 close(get(hit,'守护者召令').remaining,start.shield-90)
 const end=actor(rows.find((r,i)=>i>3&&r.uid==='p0'))
 assert.ok(!get(end,'临时盾')&&!get(end,'守护者召令'))
 close(end.shield,get(end,'筑城者遗宝').remaining)
}
// An existing three-turn independent shield must survive expiration
// of a larger one-turn shield, at its own *remaining* value.
const expiry=fixture(`
 place('双盾',()=>{
   b.grantShield(u,u,'长',3,1000)
   b.grantShield(u,v,'短',1,2000)
   b.enemyAttack(m,{targets:[u],fixedDamage:250})
 })
`)
{
 const rows=suit(expiry,1103,{team:[1008],limit:150,stats:{spd:100}})
 const end=actor(rows.find((r,i)=>i>0&&r.uid==='p0'&&r.kind!=='追加攻击'))
 close(actor(rows[0]).shield,1750)
 close(end.shield,750)
 assert.equal(get(end,'长').turns,2)
 assert.equal(end.shieldSource,'p0')
}
console.log('通过 · 砂金秘技与保底分支、受击前持盾、独立盾池、宾果补盾和火主到期')
