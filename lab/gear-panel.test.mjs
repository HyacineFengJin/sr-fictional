import assert from 'node:assert/strict'
import {create} from './simulator.mjs'
import {srParse,srDialect,srGearDeclarations} from './sre/language.mjs'
const sample=`library Coast {
  lightcone "92035" "涨潮" {
    path "智识"
    baseStats {hp: 1000, atk: 500, def: 400}
    panel {be: rankParam 1, atkPct: rankParam 2, spdPct: rankParam 3}
    description "击破特攻提高#1[i]%，攻击力提高#2[i]%，速度提高#3[i]%。"
    rank 1 {12%, 10%, 2%}
    rank 2 {15%, 12%, 3%}
    rank 3 {18%, 14%, 4%}
    rank 4 {21%, 16%, 5%}
    rank 5 {24%, 18%, 6%}
  }
  relicSet "215" "晴海" {
    slot outer
    description "2件 速度提高6%。4件 暴伤提高16%。"
    panel 2 {spdPct: 6%}
    panel 4 {cd: 16%}
  }
  relicSet "216" "风暴" {
    slot outer
    panel 2 {cr: 8%, iceDamage: 10%}
    description "2件 暴击率提高8%，冰伤提高10%。"
  }
  relicSet "807" "潮线" {
    slot inner
    panel 2 {atkPct: 12%, err: 5%}
    description "攻击提高12%，能量恢复效率提高5%。"
  }
}`
const file='Coast.sre'
const inspect=source=>srGearDeclarations([srParse(file,source)])
const cn=srDialect(file,sample,'srz')
assert.match(cn,/常驻 \{击破特攻: 叠影参数 1/)
assert.equal(srDialect('Coast.srz',cn,'sre'),sample)
assert.deepEqual(inspect(sample),inspect(cn))
for(const [old,repl,error] of [
 ['panel 2 {spdPct: 6%}','panel 2 {spdPct: 6}',/百分数/],
 ['panel 4 {cd: 16%}','panel 2 {cd: 16%}',/重复/],
 ['panel 2 {atkPct: 12%','panel 4 {atkPct: 12%',/内圈/],
 ['atkPct: rankParam 2','击破特攻: rankParam 2',/重复/],
 ['rankParam 1','rankParam 0',/从 1/],
 ['rankParam 1','rankParam 5',/参数列/],
 ['spdPct: 6%','defDown: 6%',/不支持/],
 ['panel 2 {spdPct: 6%}','panel 2 {}',/不能为空/]
])assert.throws(()=>inspect(sample.replace(old,repl)),error)
const p={key:'coast',kind:'equipment',files:{[file]:sample},title:'海岸',ids:[]}
const l=create([],{}, {projects:[p]})
const r=l.catalog['1401'],u=l.defaultBuild(r),spd=l.kits[r.id].white[3],atk=l.kits[r.id].white[1]+500
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-5,x+' ≠ '+y)
function equip(level,sets){
 const t=structuredClone(u)
 t.gear={cone:'92035',super:level}
 t.pieces=t.pieces.map((v,i)=>sets[i]?{...v,set:sets[i]}:null)
 return l.recompute(t)
}
const empty=equip(1,[]),max=equip(5,[])
close(max.stats.atk-empty.stats.atk,atk*.08)
close(max.stats.be-empty.stats.be,12)
close(max.stats.spd-empty.stats.spd,spd*.04)
const ids=['215','215','216','216','807','807']
const split=equip(1,ids),full=equip(1,['215','215','215','215','807','807'])
const rel=(unit,k)=>unit.pieces.reduce((a,x)=>a+(l.pieceStats(x)[k]||0),0)
close(full.stats.atk-empty.stats.atk,atk*(.12+rel(full,'atkPct')/100)+rel(full,'atk'))
close(split.stats.spd-empty.stats.spd,spd*.06+rel(split,'spd'))
close(split.stats.err-empty.stats.err,5+rel(split,'err'))
close(split.stats.cr-full.stats.cr,8)
close(full.stats.cd-split.stats.cd,16)
close(split.stats.冰-(full.stats.冰||0),10)
close(full.stats.spd,split.stats.spd)
for(const t of [empty,max,split,full]){
 const cfg=l.axisConfig({team:[{id:t.id,gear:{cone:t.gear.cone,super:t.gear.super},pieces:t.pieces}],stage:'三目标训练',limit:141,seed:'panel'})
 const first=l.simulate(cfg),again=l.replayAxis(JSON.parse(JSON.stringify(l.exportAxis(cfg,first))))
 close(first.total,again.result.total)
 for(const key of ['hp','atk','spd','be','cr','cd','err'])close(again.cfg.team[0].stats[key],t.stats[key])
}
console.log('常驻属性、跨语言、叠影、六件装备、2+2 和行动轴回放通过')
