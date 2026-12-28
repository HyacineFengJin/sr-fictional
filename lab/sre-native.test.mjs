import assert from 'node:assert/strict'
import {create} from './simulator.mjs'
import {srDialect} from './sre/language.mjs'
import {srNative,srFiles} from './sre/files.mjs'
const lab=create(),name='大黑塔.srz',herta=srFiles('examples')[name]
assert.equal(srDialect(name,herta,'sre'),srNative['1401.sre'])
const opts=(team=['1401'],n=3,other={})=>({team,stage:['','单目标训练','','三目标训练'][n],limit:180,seed:'sr-native',...other})
const sheet=lab.catalog['1401']
assert.equal(sheet.sourceFile,'1401.sre')
assert.deepEqual(sheet.traceNodes,['冷漠的诚实','视界外来信','饥饿的地景'])
assert.equal(lab.sre.modules.find(m=>m.name==='大黑塔').minors.length,10)
assert.deepEqual(lab.kits[1401].boosts,{3:{skill:2,talent:2},5:{ultimate:2,basic:1}})
const stack=e=>e.effects.find(x=>x.name==='解读')?.layers
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b)
function start(rank,n=1,disabledTraces=[],team=[],extra={}){
 const cfg=lab.axisConfig(opts([{id:'1401',rank,disabledTraces,...extra},...team],n))
 return {cfg,...lab.simulate(cfg)}
}
for(const rank of [0,1,2,3,4,5,6]){
 const r=start(rank,1,[],[],{state:{灵感:1}})
 const u=r.initial.units[0],a=r.rows.find(t=>t.kind==='战技')
 assert.equal(stack(r.initial.foes[0]),26)
 assert.equal(u.state.谜底,26)
 assert.equal(u.state.灵感,rank>=2?2:1)
 assert.equal(a.hits[0].n,rank>=3?.88:.8)
 assert.equal(a.hits.at(-1).n,(rank>=3?.44:.4)+(rank>=3?.088:.08)*(rank>=1?39:26))
 // 强化战技锁定旧层数后立即重置，再加战技本身及首次命中各 1 层。
 assert.equal(stack(a.after.foes[0]),rank>=1?17:3)
 assert.equal(u.stats.冰穿透??0,rank>=6?20:0)
 assert.equal(a.gains.find(v=>v.source==='冷漠的诚实').rate,1)
}
const full=start(2,1,[],['1013']),noA2=start(2,1,['冷漠的诚实'],['1013'])
const noA4=start(2,1,['视界外来信'],['1013']),noA6=start(2,1,['饥饿的地景'],['1013'])
assert.equal(stack(start(0,1,['冷漠的诚实'],[],{state:{灵感:1}}).rows.find(t=>t.kind==='战技').after.foes[0]),2)
assert.equal(stack(full.rows.find(t=>t.id==='1401'&&t.kind==='战技').after.foes[0]),20)
assert.equal(noA6.initial.units[0].state.谜底,0)
assert.equal(noA6.final.units[0].state.谜底,0)
assert.ok(!noA2.rows.some(x=>x.gains.some(g=>g.source==='冷漠的诚实')))
near(full.initial.units[1].stats.cd-noA4.initial.units[1].stats.cd,80)
for(const [r,n] of [[full,9],[noA4,3]])assert.equal(r.rows.flatMap(x=>x.gains).find(g=>g.source==='冷漠的诚实').base,n)
const offAxis=lab.exportAxis(noA6.cfg,noA6)
assert.deepEqual(lab.replayAxis(offAxis).result.rows,noA6.rows)
assert.throws(()=>start(0,1,['不存在']),/开关/)
const shifted=create([`defineSystem({ready(b){
 const [u]=b.party
 b.advance(u,-100)
 b.advance(b.foes[0],100)
}})`])
const cfg=shifted.axisConfig(opts([{id:'1401',energy:220}],1,{auto:{mode:'simple'}}))
const s=shifted.simulate(cfg)
assert.equal(s.rows[0].kind,'终结技')
assert.equal(s.rows[0].after.units[0].next,0)
assert.equal(s.rows[1].id,'1401')
assert.equal(s.rows[1].av,0)
assert.equal(s.rows[1].kind,'战技')
const leave=create([`defineSystem({ready(b){
 const marked=b.foes.find(e=>e.buffs.some(f=>f.name==='解读'&&f.layers===26))
 b.dismiss(marked)
}})`])
const out=leave.replayAxis(opts()).result.initial
assert.equal(out.foes.length,2)
assert.deepEqual(out.foes.map(stack).sort((a,b)=>a-b),[1,27])
for(const scene of ['模拟宇宙','差分宇宙','常规']){
 const c=lab.axisConfig(opts(['1401'],3,{limit:1,shared:{scene,chests:7,engager:'1401'}}))
 c.enemies.forEach((e,i)=>{e.elite=i===1;e.hp=100000;e.tough=60;e.weak=i===0?['物理']:['冰']})
 const r=lab.simulate(c)
 assert.equal(r.initial.shared.markedChests,3)
 assert.deepEqual(r.rows[0].after.foes.map(e=>e.tough),[60,50,50])
 const row=r.rows.find(x=>x.kind==='秘技')
 if(scene==='常规')assert.equal(row,undefined)
 else{
   assert.deepEqual(row.hits.map(x=>x.value),[99000,30000,99000])
   assert.ok(row.hits.every(h=>!h.crit&&h.type==='真实'&&!h.attack))
 }
}
const waves=lab.axisConfig(opts(['1401'],1,{limit:160,shared:{scene:'差分宇宙'}}))
waves.enemies[0].elite=false;waves.enemies[0].hp=10000
waves.nextWaves=[structuredClone(waves.enemies)]
assert.equal(lab.simulate(waves).rows.filter(r=>r.kind==='秘技').length,2)
const stronger=create([],{[name]:herta.replace('速度: 99','速度: 109').replace('加级 战技 2','加级 战技 1')})
near(stronger.defaultBuild(stronger.catalog[1401]).stats.spd-lab.defaultBuild(sheet).stats.spd,10)
assert.equal(stronger.traceLevel(stronger.kits[1401],3,{skill:10},'skill'),11)
for(const [from,to,err] of [['星魂 6','星魂 7',/星魂编号/],['修正 重置层数','修正 拼写错误',/修正/],['加级 普攻 1','加级 普攻 5',/加级/],['成长 普攻倍率 普攻 {50%','成长 普攻倍率 普攻 {50%} 成长 空表 战技 {50%',/成长表/]]){
 assert.throws(()=>create([],{[name]:herta.replace(from,to)}),err)
}
console.log('SRZ native role, traces, rank overrides, transfer, immediate action, technique and axis checks passed')
// A separate clock on a character is owned by the character and does not consume a normal turn.
const probe=create([],{'Clock.sre':`
use Combat
role Clock "clocktest" {
 path "测试" element "风"
 baseStats {hp: 3000, def: 900, atk: 2000, spd: 100}
 minor "speed node" spd 5
 resource calls cap 10
 resource moves cap 10
 resource casts cap 10
 setup {
   grantShield(self, 220, 1, "first")
   grantShield(self, 330, 2, "second")
   drain(self, 500)
   healFromHp(self, 10%, 0)
   shareAttack(self, "share", 10%, 2)
 }
 on moveEnd(e) { if e.unit == self { moves += 1 } }
 on ultimateStart(e) { if e.unit == self { casts += 1 } }
 clock "echo" speed 125 {
   calls += 1
   attack "追加攻击" { deal(main(), 25%, "tick", damageTag: "终结技") }
 }
 basic "base" { attack "普攻" { deal(main(), 100%, "base") } }
}`})
const c=probe.axisConfig(opts(['clocktest'],1,{limit:210,globalSkills:{1506:false,1407:false,1511:false}}))
c.enemies[0].atk=0;c.enemies[0].passive=true;c.shared.joy=0
const z=probe.simulate(c)
assert.equal(z.initial.units[0].hp,2800)
assert.equal(z.initial.units[0].stats.spd,105)
assert.equal(z.initial.units[0].stats.atk,2200)
assert.equal(z.initial.units[0].shield,330)
assert.equal(z.rows.find(x=>x.label==='echo'&&x.av>100).before.units[0].shield,330)
assert.equal(z.final.units[0].shield,0)
assert.deepEqual(z.rows.filter(x=>x.label==='echo').map(x=>Math.round(x.av)),[80,160])
assert.equal(z.final.units[0].state.calls,2)
assert.equal(z.final.units[0].state.casts,0)
assert.equal(z.final.units[0].state.moves,2)
console.log('Role clock, HP, shield expiry, shared stats, action and damage classification passed')
