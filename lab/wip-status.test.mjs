import assert from 'node:assert/strict'
import {fixture,run,close,actor} from './nihility-actors.fixture.mjs'

const bare=(lab,id,opts={},patch={})=>run(lab,id,{...opts,configure(c){
  for(const t of c.team){
    t.gear={cone:'0',inner:'0',outer:'0',pairs:[]}
    Object.assign(t.stats,{spd:20,cr:100,cd:100,be:0,ehr:0,effectRes:0})
  }
  for(const e of c.enemies)Object.assign(e,{hp:1e8,speed:10,weak:[],effectRes:0})
  c.enemies=[Object.assign(c.enemies[0],patch)]
  opts.configure?.(c)
}})
const rates=fixture(`
 place("抗性",()=>{
   const target=b.foes.find(e=>e.script==='503501202')||l
   b.world.rates=['冻结','禁锢','纠缠','灼烧','嘲讽'].map(kind=>b.statusChance(u,target,1,kind))
 })
`)
for(const [monsterId,expected] of [
  ['1004010',[0,.5,.5,1,1]],['503501202',[0,0,0,1,1]],['4034010',[.25,.25,.25,1,1]],
  ['8003020',[1,1,1,0,1]],['4063010',[1,1,1,1,1]]]){
 const [a]=bare(rates,1312,{}, {monsterId})
 assert.deepEqual(a.after.shared.rates,expected)
}
{
 const [r]=bare(rates,1312,{}, {monsterId:'1004010',effectRes:20,statusRes:{冻结:25,control:75,dot:50,灼烧:50}})
 r.after.shared.rates.forEach((n,i)=>close(n,[.15,.2,.2,.2,.8][i]))
}
{
 // 同一只圣婴的默认抗性来自脚本号。关卡指定 0 时必须覆盖 100，不能以真假值回退。
 const [immune]=bare(rates,1312,{}, {script:'503501202',monsterId:undefined})
 const [off]=bare(rates,1312,{}, {script:'503501202',monsterId:undefined,statusRes:{control:0}})
 assert.deepEqual(immune.after.shared.rates,[0,0,0,1,1])
 assert.deepEqual(off.after.shared.rates,[1,1,1,1,1])
}
const ultimate=fixture(`
 place("终结技",()=>{
   const next=b.random
   b.random=label=>label.startsWith('冻结')?.7:label.startsWith('二魂')?.1:next(label)
   u.role.ultimate.run(b,u)
   b.world.frozen=!!l.frozen
   b.world.skillRate=b.stat(u).ehr
 })
`)
for(const [statusRes,yes] of [[{},true],[{冻结:100},false],[{control:100},false],[{control:50,冻结:50},false],[{control:50},true]]){
 const [a]=bare(ultimate,1312,{rank:2},{statusRes})
 assert.equal(a.after.shared.frozen,yes)
 const foe=a.after.foes[0]
 assert.ok(foe.effects.some(f=>f.mods.defDown===16))
 assert.equal(a.hits.length,4)
 assert.deepEqual(a.hits.map(h=>h.frame),[0,1,2,3])
 close(a.hits[0].cd,yes?130:100)
 close(a.after.shared.skillRate,0)
 close(a.hits[0].stats.ehr,60)
}
const breakTest=fixture(`
 place("击破",()=>b.strike(u,"普攻",()=>b.deal(u,l,0,{breakPower:10,element:l.weak[0]})))
`)
for(const immune of [true,false]){
 const rows=bare(breakTest,1312,{limit:72},{weak:['冰'],speed:250,tough:10,statusRes:{冻结:immune?100:0}})
 const first=rows[0].after.foes[0]
 assert.equal(first.tough,0)
 assert.equal(rows[0].hits.filter(h=>h.name==='弱点击破').length,1)
 const turns=rows.filter(r=>r.uid==='e0')
 assert.equal(turns.length,immune?1:2)
 close(turns[0].av,50)
 if(immune){
   assert.equal(turns[0].after.foes[0].tough,10)
   assert.equal(turns[0].hits.length,0)
 }else{
   assert.equal(turns[0].label,'解除冻结')
   assert.equal(turns[0].after.foes[0].tough,0)
   assert.equal(turns[0].hits[0].type,'击破')
   close(turns[0].hits[0].base,3767.5533)
   close(turns[1].av,70)
   assert.equal(turns[1].after.foes[0].tough,10)
 }
}
for(const immune of [true,false]){
 const rows=bare(breakTest,1312,{limit:70},{weak:['虚数'],speed:250,tough:10,statusRes:{禁锢:immune?100:0}})
 const turn=rows.find(r=>r.uid==='e0')
 close(turn.av,immune?50:62/.9)
 const [r]=bare(breakTest,1312,{}, {weak:['火'],tough:10,statusRes:{灼烧:immune?100:0}})
 assert.equal(r.after.foes[0].effects.some(f=>f.dot?.kind==='灼烧'),!immune)
}


const thaw=fixture(`
 place('冻结',()=>u.role.ultimate.run(b,u))
`)
{
 const rows=bare(thaw,1312,{limit:50},{speed:250,tough:1e6})
 const round=rows.find(r=>r.label==='解除冻结')
 assert.equal(round.hits.length,1)
 const [hit]=round.hits
 assert.equal(hit.tag,'附加伤害')
 close(hit.n,.3)
 assert.equal(hit.attack,null)
 close(hit.cd,130)
 assert.equal(round.after.foes[0].frozen,false)
}
const raw=fixture(`
 place('原始状态',()=>{
   let expected=null
   for(let i=0;i<40;i++){
     const prev=u.buffs.find(f=>f.name==='灼烧')
     const f=b.buff(u,'灼烧',i+1,{},l)
     f.dot={kind:'灼烧',stacks:i+1}
     f.debuff=true
     const actual=u.buffs.find(f=>f.name==='灼烧')
     if(actual!==f&&actual!==prev)throw Error('拒绝刷新时没有恢复原实例')
     if(actual===f)expected=i+1
   }
   b.world.expect=expected
 })
`)
{
 const [row]=bare(raw,1008)
 const f=actor(row).buffs.find(b=>b.name==='灼烧')
 assert.equal(row.rolls.length,40)
 assert.equal(f.turns,row.after.shared.expect)
 assert.equal(f.turns,f.dot.stacks)
 assert.doesNotThrow(()=>structuredClone(row))
}
console.log('通过 · 控制与冻结分别判定、二魂先减防、解冻和回韧顺序、减速与抗性、拒绝刷新保留旧状态')
