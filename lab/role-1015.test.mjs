import assert from 'node:assert/strict'
import {create} from './simulator.mjs'

// Nanoka 4.7.55 · character/1015。消耗和回能见原表。回路里本人及队友均可插大。
// https://raw.githubusercontent.com/DimbreathBot/TurnBasedGameData/252855699b4c177e7b249cfd92e57781ec455a67/Config/ConfigAbility/Avatar/Avatar_Archer_00_Ability.json
// https://raw.githubusercontent.com/DimbreathBot/TurnBasedGameData/252855699b4c177e7b249cfd92e57781ec455a67/ExcelOutput/AvatarStatusConfigLD.json
// https://www.hoyolab.com/article/39931255
// https://wikiwiki.jp/star-rail/%E3%82%A2%E3%83%BC%E3%83%81%E3%83%A3%E3%83%BC
const lab=create()
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b)
function battle({rank=0,energy=0,tech=false,sp=6,spMax=5,n=3,stats={},disabledTraces=[],mate=null,limit=60,raw=true}={}){
 const c=lab.axisConfig({stage:'三目标训练',team:[{id:'1015',rank,tech,energy,disabledTraces},...(mate?[{id:String(mate),rank:0,tech:false,energy:0}]:[])],limit,meanCrit:true,seed:'archer-test'})
 Object.assign(c,{limit,sp,spMax,globalSkills:{1407:false,1506:false,1511:false},shared:{joy:0}})
 c.enemies=c.enemies.slice(0,n)
 for(const e of c.enemies)Object.assign(e,{weak:['量子'],tough:10000,atk:0,speed:1})
 const [u,v]=c.team
 if(raw)for(const a of c.team){
   a.gear={cone:'',outer:'',inner:'',pairs:[]}
   a.stats={hp:5000,atk:2200,def:1100,cr:60,cd:100,spd:100,err:100,healing:0,aggro:0,dmg:0,be:0,ehr:0,effectRes:0}
 }
 Object.assign(u.stats,{spd:200,...stats})
 if(v)v.stats.spd=30
 return c
}
const actor=row=>row.after.units[0]
const skills=rows=>rows.filter(x=>x.id==='1015'&&x.kind==='战技')
const order=(row,type,value)=>{
  const choice=row.choices.find(x=>x.type===type)
  assert.ok(choice?.options.some(o=>o.id===value&&o.enabled),type+' 不可用 '+value)
  return {key:choice.key,pos:choice.pos,value}
}
function replay(c,cmd){
  const cfg={...c,orders:[...(c.orders||[]),cmd]}
  const result=lab.simulate(cfg)
  assert.equal(result.orders.ignored,0)
  return {cfg,...result}
}
{
  // 2 点才能施放战技。追击充能与开局秘技分别判断。
  const plain=lab.simulate(battle({sp:1})).rows[0]
  assert.equal(plain.label,'干将•莫邪')
  assert.deepEqual(plain.hits.map(h=>h.n),[.3,.35,.35])
  assert.equal(plain.after.shared.sp,2)
  assert.equal(actor(plain).energy,20)
  near(plain.after.foes[1].tough,9990)
  assert.equal(plain.after.shared.spMax,7)
  assert.equal(actor(plain).state.charge,1)
  const early=lab.simulate(battle({tech:true})).rows[0]
  assert.equal(early.label,'千里眼')
  assert.equal(actor(early).state.charge,2)
  assert.deepEqual(early.after.foes.map(e=>e.tough),[10000,10000,10000])
  const lock=lab.simulate(battle({tech:true,sp:3,disabledTraces:['投影魔术','正义伙伴']})).rows[0]
  assert.equal(lock.after.shared.spMax,5)
  assert.equal(actor(lock).state.charge,1)
}
{
  // 至多五次主动战技。三箭后返还、六魂叠层和回合初回点均只触发一次。
  for(let rank=0;rank<=6;rank++){
    const c=battle({rank,sp:10,spMax:10})
    const hits=skills(lab.simulate(c).rows)
    assert.equal(hits.length,5)
    assert.ok(hits.every(row=>row.av===50&&row.attacks.length===1))
    assert.deepEqual(hits.map(row=>actor(row).energy),[30,60,90,120,150])
    assert.deepEqual(hits.map(row=>actor(row).state.circuit),[1,2,3,4,0])
    assert.deepEqual(hits.map(row=>row.after.shared.sp),rank===0?[8,6,4,2,0]:rank===6?[9,7,7,5,3]:[8,6,6,4,2])
    hits.forEach((row,i)=>{
      const h=row.hits[0]
      near(h.n,rank>=3?3.96:3.6)
      near(h.stats.dmg,(rank>=3?108:100)*Math.min(i,rank>=6?3:2))
      near(h.ign,rank===6?20:0)
      near(row.after.foes[1].tough,10000-(i+1)*20)
    })
    const short=skills(lab.simulate(battle({rank})).rows)
    assert.equal(short.length,rank===0?3:4)
  }
  const s=skills(lab.simulate(battle({rank:6,sp:3})).rows)
  assert.equal(s[0].hits[0].cd,220)
  assert.equal(skills(lab.simulate(battle({rank:6,sp:3,disabledTraces:['守护者']})).rows)[0].hits[0].cd,100)
  assert.equal(skills(lab.simulate(battle({rank:6,sp:2})).rows)[0].hits[0].cd,100)
}
{
  // 逐箭转火、主动收手。回路中无法再普攻。
  const c=battle(),rows=lab.simulate(c).rows
  assert.deepEqual(rows[1].choices.find(q=>q.type==='move').options.map(o=>o.id),['skill','cease'])
  const changed=replay(c,order(rows[1],'enemy','e2'))
  assert.deepEqual(changed.rows.map(r=>r.hits[0].targetId),['e1','e2','e1'])
  const ended=replay(c,order(rows[1],'move','cease'))
  assert.deepEqual(ended.rows.map(r=>r.label),['伪•螺旋剑','结束'])
  assert.equal(ended.rows[1].after.shared.sp,4)
  assert.equal(actor(ended.rows[1]).state.circuit,0)
  assert.equal(actor(ended.rows[1]).energy,30)
  assert.equal(ended.rows[1].hits.length,0)
}
{
  // 第二箭前插自己的大招，不重新触发六魂或清空战技增伤。
  const cfg=battle({energy:190,rank:6,spMax:8})
  const again=lab.simulate(cfg).rows[1]
  const {rows}=replay(cfg,order(again,'preUlt','p0'))
  const ult=rows.find(r=>r.label==='无限剑制')
  assert.equal(actor(ult).state.circuit,1)
  assert.equal(actor(ult).state.charge,3)
  assert.equal(ult.after.shared.sp,5)
  assert.deepEqual(skills(rows).map(r=>Math.round(r.hits[0].stats.dmg)),[0,108,216,324])
  assert.equal(actor(rows.at(-1)).energy,95)
}
{
  // 两箭之间让队友施放终结技，追击回点允许第三箭继续。
  const cfg=battle({mate:1002,sp:5})
  cfg.team[1].energy=100
  const held=replay(cfg,order(lab.simulate(cfg).rows[0],'ult','wait'))
  const {rows}=replay(held.cfg,order(held.rows[1],'preUlt','p1'))
  const follow=rows.find(r=>r.label==='心眼（真）')
  assert.equal(skills(rows.slice(0,rows.indexOf(follow))).length,1)
  assert.equal(follow.after.shared.sp,4)
  assert.equal(actor(follow).state.charge,0)
  assert.equal(skills(rows).length,3)
}
{
  // 大招按一次攻击15段，二魂挂弱点与减抗在本次伤害前生效，仅作用于指定目标。
  for(let rank=0;rank<=6;rank++){
    const c=battle({rank,energy:220,tech:true,sp:1})
    for(const e of c.enemies)e.weak=[]
    const ult=lab.simulate(c).rows.find(r=>r.label==='无限剑制')
    assert.equal(ult.attacks.length,1)
    assert.equal(ult.hits.length,15)
    const ratio=rank>=5?10.8:10
    ult.hits.forEach((hit,i)=>near(hit.n,(i===14?.44:.04)*ratio))
    assert.equal(ult.hits[0].res,rank>=2?-20:0)
    assert.equal(ult.hits[0].stats.dmg,rank>=4?150:0)
    assert.deepEqual(ult.after.foes.map(e=>e.weak.includes('量子')),[false,rank>=2,false])
    near(ult.after.foes[1].tough,rank>=2?9970:10000)
    assert.equal(actor(ult).state.charge,4)
    assert.equal(actor(ult).energy,5)
  }
}
{
  // 扩散命中顺序为左、中、右，应锁真正的主目标。主目标死亡时再按种子随机。
  const c=battle({mate:1502,sp:0,rank:5})
  c.team[1].stats.spd=250
  const follow=c=>lab.simulate(c).rows.find(r=>r.label==='心眼（真）')
  const alive=follow(c)
  assert.equal(alive.hits[0].targetId,'e1')
  near(alive.hits[0].n,2.2)
  assert.equal(actor(alive).energy,5)
  assert.equal(alive.after.shared.sp,2)
  c.enemies[1].hp=1
  const killed=lab.simulate(c).rows,other=killed.find(r=>r.label==='心眼（真）')
  assert.ok(['e0','e2'].includes(other.hits[0].targetId))
  assert.ok(killed[0].rolls.some(t=>t.label.includes('原目标已退场')))
  assert.ok(!other.rolls.some(t=>t.label.includes('重新选敌')))
  assert.equal(follow(c).hits[0].targetId,other.hits[0].targetId)
  c.team[0].disabledTraces=['正义伙伴']
  assert.equal(follow(c),undefined)
}

{
  // AvatarStatusConfigLD 10010156。减抗与弱点是单个负面状态，自第一段触发死水。
  const test=create(['defineSystem({on(b,event,x){if(event==="debuffApplied"&&x.unit===b.party[0])b.note("新负面 "+x.effect.name)}})'])
  for(const rank of [1,2])for(const native of [true,false]){
    const c=battle({rank,energy:220,limit:1})
    c.team[0].gear={outer:'117',pairs:['117'],cone:'',inner:''}
    if(!native)c.enemies[1].weak=[]
    const ult=test.simulate(c).rows[0]
    assert.deepEqual(ult.trace.map(t=>t.text).filter(t=>t?.startsWith('新负面')),rank===2?['新负面 未能实现的幸福 · 量子']:[])
    assert.equal(ult.hits[0].cr,rank===2?64:60)
    assert.equal(ult.hits[0].stats.dmg,rank===2?12:0)
    assert.equal(ult.hits[0].res,rank===2?-20:0)
  }
}
{
  // 逐段结算削韧，普攻第一段削3。终结技每小段1.2，第二段击破后解除0.9。
  for(const [energy,tough,pre] of [[0,3,1],[0,3.1,2],[220,2.3,2],[220,2.5,3],[220,16.9,15]]){
    const c=battle({energy,sp:1})
    c.enemies[1].tough=tough
    const {hits}=lab.simulate(c).rows[0]
    assert.equal(hits.filter(h=>h.type==='击破').length,1)
    assert.equal(hits[pre].type,'击破')
    hits.filter(h=>h.type==='直伤').forEach((h,i)=>assert.equal(h.tough,i<pre ? .9 : 1))
  }
}
{
  // 无主目标的群攻先从有效受击者中随机，不能默认选第一名或抽中漏打的目标。
  const test=create([`defineSystem({ready(b){
    const [,v]=b.party,[l,,r]=b.targets()
    b.enqueue(v,"核对","无主目标",()=>b.strike(v,"终结技",()=>{b.deal(v,l,.1);b.deal(v,r,.1)}))
  }})`])
  const c=battle({mate:1002,limit:1})
  const draws=new Set()
  for(let i=1;i<=10;i++){
    const {rows}=test.simulate({...c,seed:String(i)})
    assert.equal(rows[0].rolls.filter(r=>r.label.includes('无主目标')).length,1)
    const follow=rows[1]
    assert.equal(follow.label,'心眼（真）')
    assert.equal(follow.hits.length,1)
    draws.add(follow.hits[0].targetId)
  }
  assert.deepEqual(draws,new Set(['e0','e2']))
}
{
  // 衣匠和那刻夏的额外行动都有独立主目标，扩散或弹射不会把它们变成随机群攻。
  for(const mate of [1402,1405]){
    const c=battle({mate,limit:45})
    c.team[0].state={charge:1}
    c.team[1].stats.spd=250
    c.team[1].tech=mate===1402
    for(const e of c.enemies)e.weak=['量子','雷','物理','火','风']
    const {rows}=lab.simulate(c)
    const pos=rows.findIndex(r=>r.label===(mate===1402?'刺纹之陷':'质性揭露 · 额外战技'))
    assert.ok(pos>=0)
    assert.ok(!rows[pos].rolls.some(t=>t.label.includes('无主目标')))
    const follow=rows.slice(pos+1).findLast(r=>r.label==='心眼（真）')
    assert.equal(follow.hits[0].targetId,rows[pos].hits[0].targetId)
  }
}
{
  // 排队期间主目标被其他伤害击杀，追击开始前才重新选敌。
  const test=create([`defineSystem({ready(b){
    const [,v]=b.party,e=b.targets()[1]
    b.enqueue(v,"核对","锁定主目标",()=>b.strike(v,"终结技",()=>b.deal(v,e,.1),{primary:e}),5)
    b.enqueue(v,"核对","抢先击杀",()=>b.deal(v,e,1e9),10)
  }})`])
  const {rows}=test.simulate(battle({mate:1002,limit:1}))
  assert.deepEqual(rows.map(r=>r.label),['锁定主目标','抢先击杀','心眼（真）'])
  assert.ok(rows[2].rolls.some(t=>t.label.includes('重新选敌')))
  assert.notEqual(rows[2].hits[0].targetId,'e1')
}
{
  // AttackListner.OnWaveMonster。队友攻击清波，进下一波后再消耗充能追击。
  const test=create([`defineSystem({ready(b){
    const [,v]=b.party
    b.enqueue(v,"核对","清波",()=>b.strike(v,"普攻",()=>b.deal(v,b.targets()[0],1e9)))
  }})`])
  const c=battle({mate:1002,n:1,limit:1})
  c.nextWaves=[[{...c.enemies[0],hp:1e8}]]
  const {rows}=test.simulate(c)
  assert.deepEqual(rows.map(r=>actor(r).state.charge),[1,1,0])
  assert.equal(rows[2].label,'心眼（真）')
  assert.equal(rows[2].wave,2)
  near(rows[2].after.foes[0].tough,9990)
}

{
  // 刻律德菈的奇袭算实际出手和一魂次数，五次主动战技的上限不变。
  const cfg=battle({mate:1412,rank:1,sp:10,spMax:10})
  cfg.team[1].state={holder:1,charge:6}
  const shots=skills(lab.simulate(cfg).rows)
  assert.equal(shots.length,5)
  assert.deepEqual(shots[0].hits.filter(h=>h.owner==='p0').map(h=>h.stats.dmg),[0,100])
  assert.equal(actor(shots[0]).state.circuit,1)
  assert.equal(actor(shots[0]).state.arrows,2)
  assert.equal(actor(shots[0]).energy,60)
  assert.equal(shots[1].after.shared.sp,8)
  assert.equal(actor(shots.at(-1)).energy,180)
}
{
  // 清波立即退出回路。下一波从新的自然回合开始，增伤清空。
  const cfg=battle({n:1,limit:105})
  cfg.enemies[0].hp=1
  cfg.nextWaves=[[{...cfg.enemies[0],hp:1e8}]]
  const shots=skills(lab.simulate(cfg).rows)
  assert.deepEqual(shots.map(r=>r.av),[50,100,100])
  assert.deepEqual(shots.map(r=>r.hits[0].stats.dmg),[0,0,100])
}
{
  // 凛与 Archer 各自增加两点上限。首次触发后要等凛的回合结束才能再连携。
  const cfg=battle({mate:1508,sp:3})
  const {rows}=lab.simulate(cfg)
  assert.equal(rows[0].after.shared.spMax,9)
  assert.equal(rows[0].after.shared.sp,1)
  const joint=rows.filter(r=>r.label==='自在远坂流')
  assert.equal(joint.length,1)
  assert.equal(joint[0].after.shared.sp,5)
  assert.equal(actor(joint[0]).state.circuit,1)
  for(const owner of ['p0','p1'])for(const target of ['e0','e1','e2']){
    const hits=joint[0].hits.filter(h=>h.owner===owner&&h.targetId===target)
    near(hits.reduce((sum,h)=>sum+h.n,0),3)
  }
  const follow=rows.find(r=>r.label==='心眼（真）')
  assert.equal(follow.after.shared.sp,6)
  assert.equal(actor(follow).state.charge,0)
  assert.equal(skills(rows).length,4)
  assert.ok(rows.every(r=>r.av===50))
  const noTalent=battle({mate:1508,sp:3,disabledTraces:['正义伙伴']})
  const noFollow=lab.simulate(noTalent).rows
  assert.equal(noFollow.filter(r=>r.label==='心眼（真）').length,0)
  assert.equal(skills(noFollow).length,3)
  const fifth=battle({mate:1508,sp:14,spMax:14,disabledTraces:['正义伙伴']})
  const late=lab.simulate(fifth).rows
  assert.deepEqual(late.map(r=>r.label),[...Array(5).fill('伪•螺旋剑'),'自在远坂流'])
  assert.equal(late[4].after.shared.sp,4)
}
{
  // 再次恢复战技点，即使已满仍按 UnclampedDelta 判定守护者。
  const atMax=battle({rank:6,sp:7})
  assert.equal(skills(lab.simulate(atMax).rows)[0].hits[0].cd,220)
}
{
  // 可导入的完整 JSON 保留停止指令，重放后每一步均一致。
  const cfg=lab.axisConfig({stage:'三目标训练',seed:'archer-stop',limit:120,sp:5,meanCrit:true,team:[{id:'1015',rank:0,tech:false,energy:0}]})
  cfg.globalSkills={1407:false,1506:false,1511:false}
  const second=skills(lab.simulate(cfg).rows)[1]
  const stopped=replay(cfg,order(second,'move','cease'))
  const axis=JSON.parse(JSON.stringify(lab.exportAxis(stopped.cfg,stopped)))
  const parsed=lab.replayAxis(axis)
  assert.deepEqual(lab.exportAxis(parsed.cfg,parsed.result),axis)
  assert.equal(parsed.result.rows.at(-1).label,'结束')
}
{
  // 第三箭的攻击结束判定早于一魂返还。9→7→5→3 触发连携，随后返还至5。
  const c=battle({mate:1508,rank:1,sp:9})
  const {rows}=lab.simulate(c)
  assert.equal(rows[3].label,'自在远坂流')
  assert.deepEqual(rows.slice(0,5).map(r=>r.after.shared.sp),[7,5,5,9,9])
  const base={stage:'三目标训练',sp:9,seed:'actor-caps',limit:105}
  assert.equal(lab.axisConfig({...base,team:['1015','1508']}).sp,9)
  assert.equal(lab.axisConfig({...base,sp:7,team:['1015']}).sp,7)
}
{
  // 受控时不消耗追击充能，离场时回收行迹提供的队伍额度，溢出点数压回上限。
  const test=create(['defineSystem({ready(b){const [u,v]=b.party,e=b.foes[0];b.enqueue(v,"核对","受控",()=>{b.buff(u,"禁锢",1,{},e).control=true;b.strike(v,"普攻",()=>b.deal(v,e,.1))});b.enqueue(v,"核对","退场",()=>b.defeat(u),30)}})'])
  const c=battle({mate:1002,sp:7,limit:1})
  const {rows}=test.simulate(c)
  assert.deepEqual(rows.map(r=>r.label),['受控','退场'])
  assert.equal(actor(rows[0]).state.charge,1)
  assert.equal(rows[1].after.shared.spMax,5)
  assert.equal(rows[1].after.shared.sp,5)
}
console.log('Archer E0–6、手动选敌/收招/插大、追击、刻律德菈和远坂凛联动通过')
