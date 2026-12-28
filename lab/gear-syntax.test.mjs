import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {srParse,srDialect} from './sre/language.mjs'

// Exercise the declaration collector without loading the simulator or mutating
// the global equipment catalog. Only the fixed parser and gear runtime are JS.
const load=k=>readFileSync(new URL('sre/'+k+'.js',import.meta.url),'utf8')
const collect=new Function(load('parser')+'\n;\n'+load('gear')+'\nreturn srGearDeclarations')()
const source=`library Trials {
  // lightcone "92000" — 描述和注释不翻译。
  lightcone "91001" "试作 · rank" {
    path "智识"
    baseStats {def:400, hp:1000, atk:500.25}
    description "攻击提高#1[i]%，持续#2[i]回合。"
    rank 2 {12.5%, 2}
    rank 1 {10%, 2}
    rank 3 {0.15, 2}
    rank 4 {0.175, 2}
    rank 5 {0.2, 2}
  }
  relicSet "201" "试作外圈" { slot outer description "2件 速度提高。" }
  relicSet "801" "试作内圈" { slot inner description "2件 暴击率提高。" }
  battle {
    system "cone/91001" {
      wearer: ["91001"],
      stats: fn(b, u, p) { p.atk += u.white.atk * u.lc[0] }
    }
  }
}`
const file='试作.sre',parse=(src=source)=>srParse(file,src)
const catalog=(src=source)=>collect([parse(src)])
const expected={
 cones:{91001:{name:'试作 · rank',white:[1000,500.25,400],params:[[.1,2],[.125,2],[.15,2],[.175,2],[.2,2]],path:'智识',text:'攻击提高#1[i]%，持续#2[i]回合。'}},
 sets:{201:{name:'试作外圈',inner:false,help:'2件 速度提高。'},801:{name:'试作内圈',inner:true,help:'2件 暴击率提高。'}}
}
const mod=parse(),snapshot=structuredClone(mod)
assert.deepEqual(mod.gear[0].idAt,{file,line:3,col:13})
assert.equal(mod.members.length,1)
assert.equal(mod.members[0].k,'battle')
const result=collect([mod])
assert.deepEqual(result,expected)
result.cones[91001].params[0][0]=999
result.sets[201].help='已修改'
assert.deepEqual(collect([mod]),expected)
assert.deepEqual(mod,snapshot)
assert.deepEqual(collect([parse('library Old {}')]),{cones:{},sets:{}})
const cn=srDialect(file,source,'srz')
assert.match(cn,/光锥 "91001" "试作 · rank"/)
assert.match(cn,/基础属性 \{防御力:400, 生命:1000, 攻击力:500.25\}/)
assert.match(cn,/叠影 1 \{10%, 2\}/)
assert.match(cn,/遗器套装 "801" "试作内圈" \{ 部位 内圈 描述/)
assert.match(cn,/\/\/ lightcone "92000" — 描述和注释不翻译。/)
assert.equal(srDialect('试作.srz',cn,'sre'),source)
assert.deepEqual(catalog(cn),expected)
assert.deepEqual(catalog(cn.replaceAll('遗器套装','套装').replaceAll('描述 "','说明 "')),expected)
const custom=parse(source.replace('智识','回响'))
assert.equal(collect([custom,srParse('回响.srz','命途 回响 {}')]).cones[91001].path,'回响')
assert.deepEqual(catalog(source.replace('12.5%', '-5%')).cones[91001].params[1],[-.05,2])
const cases=[
 ['library Trials','role Trials "demo"',/库顶层/],
 ['library Trials','path Trials',/库顶层/],
 ['"91001"','"10001"',/五位数字/],
 ['"91001"','"9e003"',/五位数字/],
 ['"91001"','"__proto__"',/五位数字/],
 ['"91001"','91001',/双引号文本/],
 ['"试作 · rank"','"   "',/名称不能为空/],
 ['path "智识"','',/缺少 path/],
 ['path "智识"','path "智识" 命途 "虚无"',/重复的装备字段/],
 ['智识','未知',/未知的光锥命途/],
 ['def:400, ','',/白值需要/],
 ['def:400','def:0',/有效正数/],
 ['def:400','def:400%',/不能用百分数/],
 ['def:400','spd:110',/光锥白值/],
 ['def:400','def:400,防御力:30',/重复的光锥白值/],
 ['rank 2 {12.5%, 2}','',/缺少叠影 2/],
 ['rank 2','rank 2.5',/叠影等级/],
 ['rank 2','rank 0',/叠影等级/],
 ['rank 2','rank 6',/叠影等级/],
 ['rank 2','rank 1',/重复的叠影等级/],
 ['12.5%, 2','',/参数不能为空/],
 ['12.5%, 2','12.5%',/参数列数必须一致/],
 ['12.5%, 2','1e999, 2',/数字超出范围/],
 ['12.5%, 2','1e35, 2',/参数超出有效范围/],
 ['#2[i]','#3[i]',/不存在的叠影参数/],
 ['"201"','"701"',/三位数字/],
 ['slot outer','slot inner',/部位不符/],
 ['slot inner','slot outer',/部位不符/],
 ['slot inner','slot wings',/套装部位/],
 ['slot inner','',/缺少 slot/],
 ['slot inner','slot inner rank 1 {2}',/未知的套装字段/],
 ['"2件 速度提高。"','" "',/描述不能为空/],
 ['"801"','"201"',/重复的装备编号/]
]
for(const [old,value,re] of cases){
 assert.ok(source.includes(old))
 assert.throws(()=>catalog(source.replace(old,value)),e=>e.srLocated&&/^试作\.sre:\d+:\d+ · /.test(e.message)&&re.test(e.message),old+' → '+value)
}
assert.throws(()=>collect([mod,srParse('第二库.srz',cn.replace('Trials','Other'))]),/第二库\.srz:3:6 · 重复的装备编号 91001，首次声明在 试作\.sre:3:13/)
console.log('装备声明、双语往返、隔离及 '+(cases.length+1)+' 组错误定位通过')
