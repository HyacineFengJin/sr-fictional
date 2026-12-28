import assert from 'node:assert/strict'
import {create} from './simulator.mjs'

// Nanoka 4.7.55 character/1402。连携一次行动、两次攻击，速度与召唤顺序
// https://www.taptap.cn/moment/636171899621082529
// https://ol.3dmgame.com/gl/295268_2.html
// DimbreathBot/TurnBasedGameData 252855699b4c177e7b249cfd92e57781ec455a67
// Config/ConfigAbility/Avatar/Avatar_Aglaea_00_Ability.json
// Config/ConfigAbility/Servant/Servant_AglaeaServant_00_Ability.json
const lab=create()
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b)
function scene(member={},limit=105,n=1){
 const c=lab.axisConfig({stage:'三目标训练',team:[{id:'1402',rank:0,tech:false,energy:350,...member}],seed:'aglaea',limit,meanCrit:true})
 c.enemies=c.enemies.slice(0,n)
 for(const e of c.enemies)Object.assign(e,{weak:['雷'],tough:10000,speed:40,atk:0})
 c.globalSkills={1506:false,1407:false,1511:false}
 return c
}
const ours=x=>x.id==='1402'
const bases=r=>r.gains.filter(g=>g.unit==='p0').map(g=>g.base)
const segments=(r,who,to,n,weights)=>{
 const list=r.hits.filter(h=>h.attack&&h.src===who&&h.targetId===to)
 assert.equal(list.length,weights.length)
 list.forEach((h,i)=>close(h.n,n*weights[i]))
}
{
 const r=lab.simulate(scene({energy:0},95))
 const [skill,normal,sprite]=r.rows.filter(ours)
 close(r.initial.units[0].energy,175)
 assert.deepEqual([skill.kind,normal.kind,sprite.kind],['战技','普攻','忆灵技'])
 close(skill.av,normal.av)
 close(skill.av,sprite.av)
 assert.equal(normal.before.shared.sp+1,normal.after.shared.sp)
 assert.equal(normal.after.foes[0].buffs.filter(b=>b==='间隙织线').length,1)
 segments(normal,'阿格莱雅','e0',1,[.2,.2,.6])
 close(normal.after.foes[0].tough,9990)
 assert.equal(normal.hits.filter(h=>h.name==='金玫之指').length,1)
 assert.equal(sprite.after.units[0].state.layers,1)
 assert.deepEqual(bases(sprite),[10])
 const a=lab.simulate(scene({energy:0,tech:true},2,3))
 const [tech,mem]=a.rows.filter(ours)
 assert.equal(tech.kind,'秘技')
 assert.equal(tech.av,0)
 assert.equal(tech.hits.length,3)
 assert.deepEqual(tech.after.foes.map(e=>e.tough),[10000,10000,10000])
 const marked=tech.after.foes.filter(e=>e.buffs.includes('间隙织线'))
 assert.equal(marked.length,1)
 assert.equal(mem.hits[0].targetId,marked[0].uid)
 assert.deepEqual(bases(tech),[30])
 close(tech.after.units[0].energy,175+0.3*tech.stats.err)
 const d=lab.simulate(scene({energy:12,disabledTraces:['飞驰之阳']},2))
 assert.equal(d.initial.units[0].energy,12)
}
{
 const c=scene({},104,3)
 const r=lab.simulate(c)
 const [ult,joint,mem]=r.rows.filter(ours)
 const body=ult.after.units[0],sprite=body.memo
 assert.ok(sprite.targetable&&body.state.stance)
 close(sprite.hp,body.stats.hp*0.66+720)
 assert.equal(joint.attacks.length,2)
 assert.deepEqual(joint.attacks.map(x=>x.tag),['强化普攻','强化普攻'])
 assert.equal(joint.after.shared.sp,c.sp)
 assert.equal(joint.after.units[0].state.layers,1)
 assert.equal(mem.after.units[0].state.layers,2)
 const attacks=joint.hits.filter(h=>h.attack)
 assert.equal(attacks.length,15)
 assert.equal(attacks[0].src,'阿格莱雅')
 const tailor=attacks[12]
 assert.equal(tailor.src,'衣匠')
 close(tailor.stats.spd,c.team[0].stats.spd*0.35)
 for(const e of ['e0','e1','e2']){
   const center=e==='e1'
   segments(joint,'阿格莱雅',e,center?2:.9,[.25,.25,.25,.25])
   segments(joint,'衣匠',e,center?2:.9,[1])
   segments(mem,'衣匠',e,center?1.1:.66,center?[.3,.3,.1,.1,.2]:[.25,.25,.5])
 }
 assert.deepEqual(joint.after.foes.map(e=>e.tough),[9990,9980,9990])
 assert.deepEqual(mem.after.foes.map(e=>e.tough),[9985,9970,9985])
 assert.equal(joint.hits[12].name,'金玫之指')
 assert.deepEqual(mem.hits.map(h=>h.targetId),['e1','e1','e1','e0','e2','e1','e0','e2','e1','e0','e2'])
 assert.equal(mem.hits[0].targetId,attacks[0].targetId)
 close(mem.hits[0].stats.spd,c.team[0].stats.spd*0.35+55)
 close(attacks[0].base-c.team[0].stats.atk,7.2*body.stats.spd+3.6*tailor.stats.spd)
 assert.deepEqual(bases(joint),[20])
 const gone=r.rows.find(x=>x.kind==='倒计时')
 close(gone.av,100)
 assert.equal(gone.after.units[0].memo,undefined)
 assert.equal(gone.after.units[0].state.stance,false)
 assert.equal(gone.after.units[0].state.layers,1)
 assert.deepEqual(bases(gone),[20])
 const off=lab.simulate(scene({disabledTraces:['短视之惩','织运之竭']}))
 close(off.rows[1].hits[0].base,c.team[0].stats.atk)
 assert.equal(off.rows.find(x=>x.kind==='倒计时').after.units[0].state.layers,0)
}
{
 const one=lab.simulate(scene({rank:1},5)).rows.filter(ours)
 assert.deepEqual(bases(one[1]),[20,20,20])
 assert.deepEqual(bases(one[2]),[20,10])
 close(one[1].hits[0].vul,15)
 const four=lab.simulate(scene({rank:4},5)).rows.filter(ours)
 assert.equal(four[1].after.units[0].state.layers,2)
 assert.equal(four[2].after.units[0].state.layers,3)
 assert.equal(four[1].after.units[0].state.eyes,2,'强普只消耗一次行动')
 close(four[1].hits[0].ign,28)
 close(four[2].hits[0].ign,42)
 const six=lab.simulate(scene({rank:6},101)).rows.filter(ours)
 const full=six.find(x=>x.kind==='强化普攻'&&x.after.units[0].state.layers===7)
 const [a,m]=['阿格莱雅','衣匠'].map(k=>full.hits.find(x=>x.attack&&x.src===k))
 close(a.res,-20)
 close(m.res,-20)
 assert.ok(m.stats.spd>320)
 assert.ok(a.stats.spd>240&&a.stats.spd<=320)
 close(m.bonus-a.bonus,0.3)
 const renewals=six.filter(x=>x.kind==='终结技')
 assert.ok(renewals.length>1&&renewals[1].av<100)
 assert.ok(!six.some(x=>x.kind==='倒计时'),'第二次终结技刷新倒计时')
}
{
 // 5 韧恰好在本体连携第 2 段后击破，后两段按破后结算。一次攻击仍只叠一次织锦。
 const c=scene({},5)
 c.enemies[0].tough=5
 const joint=lab.simulate(c).rows.find(r=>r.kind==='强化普攻')
 assert.equal(joint.hits.filter(h=>h.type==='击破').length,1)
 assert.deepEqual(joint.hits.filter(h=>h.src==='阿格莱雅'&&h.attack).map(h=>h.tough),[.9,.9,1,1])
 assert.equal(joint.after.units[0].state.brocade,2)
}
{
 // 速度转化：双方都实际提速，但只有原生速度可以被短视之惩二次读取。
 const test=create([`defineSystem({on(b,event,{unit:u}){
   if(event!=='ultimateEnd'||u.id!=='1402')return
   b.buff(u,'本人提速',3,{spd:20},u,b.world.convert?['spd']:[])
   b.buff(u.memosprite.unit,'衣匠提速',3,{spd:10},u,b.world.convert?['spd']:[])
 }})`])
 const c=scene({},5)
 const first=l=>l.simulate(c).rows.find(r=>r.kind==='强化普攻').hits.filter(h=>h.attack)
 const base=first(lab),native=first(test)
 c.shared.convert=true
 const converted=first(test)
 for(const [i,n] of [[0,20],[4,10]]){
   close(converted[i].stats.spd-base[i].stats.spd,n)
   close(converted[i].base,base[i].base)
   close(native[i].base-base[i].base,7.2*20+3.6*10)
 }
}
{
 // 织线的施加者是本体。衣匠离场后不再换线，本体退场后移除标记。
 const test=create([`defineSystem({ready(b){
   const u=b.party[0]
   b.enqueue(u,'测试','衣匠退场',()=>b.emit('memoDefeat',{unit:u,memo:u.memosprite.unit}),1)
   b.enqueue(u,'测试','既有标记',()=>u.role.basic.run(b,u),2)
   b.enqueue(u,'测试','本体退场',()=>b.defeat(u),3)
 }})`])
 const rows=test.simulate(scene({rank:1,tech:true,energy:0},1)).rows.filter(r=>r.kind==='测试')
 assert.equal(rows[0].after.units[0].memo,undefined)
 assert.ok(rows[0].after.foes[0].buffs.includes('间隙织线'))
 assert.equal(rows[1].hits.filter(h=>h.name==='金玫之指').length,1)
 assert.deepEqual(bases(rows[1]),[20,20])
 assert.ok(!rows[2].after.foes[0].buffs.includes('间隙织线'))
}
{
 // 衣匠已在场时战技解除控制，但保留普通负面，不重置行动条。
 // https://www.taptap.cn/moment/636171899621082529
 const test=create([`defineSystem({ready(b){
   const u=b.party[0],e=b.foes[0],m=u.memosprite.unit
   const bind=()=>{
     m.hp=b.stat(m).hp*.2
     m.gauge=6000
     b.control(e,m,{name:'测试禁锢',chance:10})
     b.buff(m,'测试弱化',2,{},e).debuff=true
   }
   b.enqueue(u,'测试','控制衣匠',bind,1)
   b.enqueue(u,'测试','战技解除',()=>u.role.skill.run(b,u),2)
   b.enqueue(u,'测试','终结技解除',()=>{bind();u.role.ultimate.run(b,u)},3)
   b.enqueue(u,'测试','重新控制',()=>b.control(e,m,{name:'测试禁锢',chance:10}),4)
 }})`])
 const rows=test.simulate(scene({tech:true,energy:0},1)).rows.filter(r=>r.kind==='测试')
 const [debuffed,healed,ult,immune]=rows.map(r=>r.after.units[0].memo)
 assert.ok(debuffed.buffs.some(f=>f.control))
 for(const m of [healed,ult,immune]){
   assert.ok(!m.buffs.some(f=>f.control))
   assert.ok(m.buffs.some(f=>f.name==='测试弱化'))
 }
 close(healed.hp,healed.maxHp*.7)
 close(ult.hp,ult.maxHp)
 assert.deepEqual(bases(rows[1]),[20])
 assert.ok(rows[3].trace.some(t=>t.text?.includes('免疫 测试禁锢')))
}
{
 // 一次群攻分别击中本体与衣匠，分开扣血、回能。故意构造仅衣匠阵亡的伤害。
 const c=scene({},50)
 const base=c.team[0].stats
 const e=c.enemies[0]
 Object.assign(e,{atk:200,speed:220,aoe:true,skillEnergy:10})
 const attack=lab.simulate(c).rows.find(r=>r.kind==='敌方行动')
 const unit=attack.after.units[0]
 assert.deepEqual(bases(attack),[10,10])
 assert.ok(unit.memo.hp<unit.memo.maxHp)
 const want=(unit.memo.maxHp+base.hp)/2
 e.atk=want*e.atk/(base.hp-unit.hp)
 const lethal=lab.simulate(c).rows.find(r=>r.kind==='敌方行动')
 assert.deepEqual(bases(lethal),[10,10,20])
 assert.ok(lethal.after.units[0].hp>0)
 assert.equal(lethal.after.units[0].memo,undefined)
 assert.equal(lethal.after.units[0].state.stance,false)
}
{
 // 实际昔涟七级忆灵技。70 点回能仅消耗一次，增伤与无视防御持续至倒计时。
 // https://www.taptap.cn/moment/735037375855462514
 const c=scene({energy:0,tech:true},103)
 const source=lab.defaultBuild(lab.catalog['1415'])
 Object.assign(source,{tech:false,rank:3,state:{...source.state,memory:24}})
 c.team.push(source)
 const rows=lab.simulate(c).rows
 const bless=rows.find(r=>r.label.includes('此诗，献予一切生命')&&r.label.includes('阿格莱雅'))
 const j=rows.find(r=>r.kind==='强化普攻'&&ours(r))
 assert.equal(bless.after.units[0].state.layers,6)
 assert.equal(bless.after.units[0].state.romantic,true)
 assert.equal(j.after.units[0].state.romantic,false)
 assert.equal(j.after.units[0].state.poem,true)
 const params=lab.kits['1415'].params.m14[6]
 close(j.stats.ignore,params[2]*100)
 close(j.stats.dmg-bless.before.units[0].stats.dmg,params[1]*100)
 assert.equal(rows.flatMap(r=>r.gains).filter(g=>g.source==='献予「浪漫」之诗'&&g.base===params[0]).length,1)
 assert.equal(rows.find(r=>r.kind==='倒计时'&&ours(r)).after.units[0].state.poem,false)
}
