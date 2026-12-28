import assert from 'node:assert/strict'
import {create} from './simulator.mjs'

// Original kit. https://hsr.keqingmains.com/lingsha/ · E1 lasts after recovery.
// Use isolated inputs to exercise both attack timing and trace switches.
const lab=create([`defineSystem({ready(b){
 const [u]=b.party, e=b.foes[0]
 b.enqueue(u,'校验','灵砂测试',()=>{
   const expect=(x,y,label)=>{if(Math.abs(x-y)>1e-6)throw Error(label+' '+x+' != '+y)}
   const trace=name=>!u.disabledTraces?.includes(name)
   const local=b.stat(u,true),panel=b.stat(u)
   expect(panel.healing-local.healing,trace('朱燎')?10:0,'朱燎')
   b.buff(u,'额外击破特攻',2,{be:20},u,['be'])
   expect(b.stat(u).atk,panel.atk,'二次转化')
   u.role.basic.run(b,u)
   expect(u.energy,trace('兰烟')?30:20,'兰烟')
   u.role.call(b,u)
   const n=u.state.rabbit
   const lock=b.buff(u,'不可解除',2,{},u)
   lock.debuff=lock.undispellable=true
   b.buff(u,'第一项',2,{},u).debuff=true
   b.buff(u,'第二项',2,{},u).debuff=true
   const prior=e.tough
   u.role.rabbit(b,u)
   expect(prior-e.tough,(u.rank===6?40:20)*(u.rank?1.5:1),'浮元削韧')
   if(!u.buffs.includes(lock)||u.buffs.some(v=>v.name==='第二项')||!u.buffs.some(v=>v.name==='第一项'))throw Error('浮元驱散顺序错误')
   e.tough=1
   b.strike(u,'普攻',()=>b.deal(u,e,1,{label:'击破前',breakPower:10}))
   b.emit('toughnessRecovered',{unit:e})
   if(e.buffs.some(f=>f.name==='灵砂 · 防御降低')!==(u.rank>=1))throw Error('一魂减防未保留')
   u.hp=1
   b.emit('hurt',{unit:u,loss:1})
   b.emit('hurt',{unit:u,loss:1})
   expect(u.state.rabbit,n,'急救不消耗浮元次数')
 })
}})`])
for(const rank of [0,1,2,3,4,5,6])for(const off of [false,true]){
 const disabledTraces=off?['朱燎','兰烟','遗爇']:[]
 const cfg=lab.axisConfig({team:[{id:'1222',rank,tech:false,energy:0,disabledTraces}],seed:'lingsha',stage:'单目标训练',limit:1,globalSkills:{1407:false,1506:false,1511:false}})
 Object.assign(cfg.enemies[0],{tough:1000,weak:['火'],speed:1})
 Object.assign(cfg.team[0],{gear:{cone:'',outer:'',inner:'',pairs:[]},disabledTraces})
 Object.assign(cfg.team[0].stats,{be:100,err:100})
 const {rows}=lab.simulate(cfg)
 const row=rows.find(x=>x.label==='灵砂测试')
 const rescue=rows.filter(x=>x.label==='遗爇')
 assert.equal(rescue.length,off?0:1)
 if(!off)assert.equal(rescue[0].after.units[0].state.rabbit,row.after.units[0].state.rabbit)
 assert.equal(row.hits.filter(t=>t.name.startsWith('浮元')).length,rank===6?6:2)
 const breakHit=row.hits.find(t=>t.type==='击破')
 assert.ok(breakHit)
 assert.equal(breakHit.ign,rank?20:0)
}
console.log('通过 · 灵砂三项行迹、浮元急救和驱散、独立削韧、击破瞬间与恢复后一魂减防')
