import assert from 'node:assert/strict'
import {fixture,run,close} from './nihility-actors.fixture.mjs'

// The first two slots wear independently equipped sets. The third is the
// Remembrance Trailblazer, with an actual summoned sprite and its own buffs.
const select=(row,i=2)=>row.after.units[i]
const buffs=(unit,name)=>unit.buffs.filter(f=>f.name===name)
const single=(unit,name,source,turns)=>{
 const list=buffs(unit,name)
 assert.deepEqual(list.map(f=>[f.by,f.turns]),[[source,turns]],name+' · '+unit.name)
 return list[0].mods
}
const summon='const w=b.party[2];place("迷迷入场",()=>w.role.skill.run(b,w));'
function trial(scene,ids,set,edit=()=>{}){
 return run(scene,ids[0],{sp:5,team:[ids[1],8008],configure(c){
   c.seed='relic-owners'
   c.auto={ally:'1'}
   for(const [i,t] of c.team.entries()){
    t.rank=0
    t.gear={outer:i===2?'0':String(set),inner:'0',cone:'0',pairs:[]}
   }
   edit(c)
 }})
}
{
 // Qingque targets herself once per Skill, regardless of drawing two tiles.
 // Sparkle can build her own independent two stacks on the same recipient.
 const scene=fixture(`
  const fish=()=>place('花火战技',()=>v.role.skill.run(b,v))
  cast('skill');fish();cast('skill');fish();fish()
  place('群体对照',()=>b.emit('targetAlly',{unit:u,target:u,kind:'终结技',group:true}))
 `)
 const rows=trial(scene,[1201,1306],121)
 for(const [i,row] of rows.entries()){
  const q=select(row,0)
  const by=buffs(q,'重循苦旅')
  assert.equal(by.filter(f=>f.by==='p0').length,1)
  assert.equal(by.filter(f=>f.by==='p1').length,Number(i>=1))
  close(by.find(f=>f.by==='p0').mods.cd,i>=2?36:18)
  if(i)close(by.find(f=>f.by==='p1').mods.cd,i>=3?36:18)
  assert.equal(buffs(select(row,1),'重循苦旅').length,0)
 }
 const other=trial(scene,[1201,1306],133)
 assert.equal(buffs(select(other[0],0),'戏梦点星 · 欢愉度').length,0)
}
{
 const scene=fixture(summon+`
  const ult=wearer=>place('队友终结技',()=>b.emit('ultimate',{unit:wearer}))
  ult(u);ult(v)
 `)
 for(const [set,name,duration] of [[114,'骇域漫游',1],[118,'机心戏梦的钟表匠',2]]){
  const [base,first,next]=trial(scene,[1202,1217],set)
  for(const [i,row] of [first,next].entries()){
   const unit=select(row)
   for(const t of [...row.after.units,unit.memo])single(t,name,'p'+i,duration)
   if(set===114)close(unit.stats.spd-select(base).stats.spd,103*.12)
   else close(unit.stats.be-select(base).stats.be,30)
  }
  const miss=trial(scene,[1002,1102],set)
  assert.equal(buffs(select(miss[2]),name).length,0)
 }
}
{
 const scene=fixture(summon+`
  const lower=(wearer,e)=>b.buff(e,'减防',3,{defDown:20},wearer)
  place('首次减防',()=>lower(u,m))
  place('本次触发已用',()=>{
    // Model one recipient with one turn left, while the owner is still locked.
    w.buffs.find(f=>f.name==='助燃').turns=1
    lower(u,l)
  })
  place('第二人减防',()=>lower(v,l))
  place('第一人解除触发限制',()=>b.strike(u,'普攻',()=>b.deal(u,m,.01)))
  place('第一人再施加',()=>lower(u,r))
 `)
 const [start,a,locked,b,attack,again]=trial(scene,[1106,1006],132)
 single(select(locked),'助燃','p0',1)
 for(const [row,by] of [[a,'p0'],[b,'p1'],[attack,'p1'],[again,'p0']]){
  for(const t of [...row.after.units,select(row).memo])close(single(t,'助燃',by,2).dmg,15)
  close(select(row).stats.dmg-select(start).stats.dmg,15)
  close(select(row).memo.stats.dmg-select(start).memo.stats.dmg,15)
 }
}
{
 const scene=fixture(summon+`
  const target=(who,t,good,group=false)=>place('定向',()=>{
   who.state.good=good
   b.emit('targetAlly',{unit:who,target:t,kind:'战技',group})
  })
  target(u,w,9);target(u,w,10,true);target(u,u,10);target(u,w,10);target(u,w,10)
 `)
 const [base,low,group,self,first,again]=trial(scene,[1202,1306],133)
 close(single(select(low),'戏梦点星 · 欢愉度','p0',3).el,16)
 for(const row of [low,group,self]){
  assert.equal(buffs(select(row),'戏梦点星 · 暴伤').length,0)
  assert.equal(buffs(select(row,0),'戏梦点星 · 欢愉度').length,0)
 }
 for(const row of [first,again]){
  for(const t of [...row.after.units,select(row).memo])close(single(t,'戏梦点星 · 暴伤','p0',3).cd,12)
  // 迷迷将本次直接获得的 12 点再按天赋的 12% 分享给全队，包括自身。
  for(const t of [select(row),select(row).memo]){
   const prior=t.isMemo?select(base).memo:select(base)
   close(t.stats.cd-prior.stats.cd,12+12*.12)
  }
 }
}
console.log('通过 · 青雀与花火独立司铎、信使与钟表匠换源、助燃刷新及伶人与忆灵')
