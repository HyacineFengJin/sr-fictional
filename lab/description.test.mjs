import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {create} from './simulator.mjs'
import {roleCatalog,hostFile} from './sre/host.mjs'
import {srFiles,srNative} from './sre/files.mjs'

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8')
const DATA={srNative,srLib:srFiles('lib'),srExamples:{...srFiles('examples'),'入门.srz':read('sre/入门.srz')},
  roster:roleCatalog(create()),book:JSON.parse(read('web/skill-text.json'))}
// Load the same static browser scripts as the workshop. No DSL callbacks run.
const ui=Function('DATA','projectFiles',[read('web/sre.js').split('const srProjects=')[0],read('sre/api.js'),read('sre/parser.js'),read('sre/dialect.js'),read('web/description.js'),read('web/assist.js'),'return {...srReadback,recipe:srAssistant.recipe,dialect:srDialect}'].join('\n;\n'))(DATA,()=>({}))
const model=(source,options={},file='草稿.srz')=>{
  const files={...options.files,[file]:source}
  return ui.describe(ui.parse(file,source),null,{...options,files})
}
const example=(name,options={})=>model(DATA.srExamples[name],options,name)
const at=(m,kind)=>m.cards.find(c=>c.kind===kind)
const text=(m,kind)=>at(m,kind).content
const all=m=>m.cards.map(c=>c.content).join('\n')
// A role can have many independently implemented skills at the same level.
// Use synthetic IDs and mixed hook/function names, independent of the roster.
{
  const source='role Demo "navigation-test" {\n'+
    '  skillColumn "m11" 0 {1,2,3,4,5,6}\n'+
    '  battle {\n'+
    '    // @skill m11 m12\n'+
    '    fn shared(b,u) { return u.param("memoSkill","m11") }\n'+
    '    // @skill m11\n'+
    '    hook replay(b,u) { b.note("m15") }\n'+
    '    hook on(b,u,event,x) {\n'+
    '      // @skill m13\n'+
    '      if x.unit == u { b.note("sample") }\n'+
    '      let amount = u.param("memoSkill","m14")\n'+
    '      let other = x.unit.param("memoSkill","m15")\n'+
    '    }\n'+
    '  }\n}'
  DATA.book['navigation-test']=['m11','m12','m13','m14','m15'].map(code=>({
    kind:'忆灵技',code,title:'变体 '+code,level:6,text:code==='m11'?'倍率 #1[i]%':'按原型资料显示。'
  }))
  for(const mode of ['sre','srz']){
    const draft=ui.dialect('demo.sre',source,mode)
    const read=code=>model(code,{},'Demo.'+mode).cards
    const cards=read(draft)
    assert.equal(cards.length,5)
    assert.ok(cards.every(c=>c.ref))
    assert.deepEqual(cards.map(c=>c.line),[5,5,10,11,0])
    assert.deepEqual(cards.map(c=>c.relation),['definition','definition','definition','reference',undefined])
    assert.deepEqual(cards[0].links.map(l=>l.line),[2,7])
    assert.match(cards[0].content,/600%/)
    assert.ok(cards[0].lines.includes(2))
    assert.ok(cards[2].lines.includes(8))
    const edited=read(draft.replace('@skill m11 m12','@skill m12').replace('@skill m11','@skill m15'))
    assert.equal(edited[0].relation,'reference')
    assert.equal(edited[4].line,7)
  }
  delete DATA.book['navigation-test']
}
const follow=srFiles('reaction')['Afterimage.sre']
for(const mode of ['sre','srz']){
  const file='风痕.'+mode
  const draft=(source,options)=>model(ui.dialect('Afterimage.sre',source,mode),options,file)
  const entry=draft(follow).cards[0]
  assert.equal(entry.kind,'追加攻击')
  assert.equal(entry.title,'追风')
  assert.equal(entry.line,12)
  assert.equal(entry.ref,false)
  assert.equal(entry.partial,false)
  assert.match(entry.content,/自身完成普攻或战技后，获得1点【风痕】。达到2点时清空【风痕】.*首个命中.*追加攻击.*80%.*风属性伤害.*基础削韧5点.*重新选敌.*复现/)
  const edited=follow.replaceAll('windMarks','measure').replaceAll('追风','月照').replace('风痕','刻度').replace('80%','160%').replace('< 2','< 3')
     .replace('+= 1','+= 1.5').replace('breakPower: 5','breakPower: 8').replace('["普攻", "战技"]','["终结技"]')
  const second=draft(edited).cards[0]
  assert.equal(second.title,'月照')
  assert.match(second.content,/终结技.*1\.5点【刻度】.*达到3点.*160%.*削韧8点/)
  for(const fork of [
    draft(follow,{files:{'Battle.sre':DATA.srLib['Battle.sre'].replace('payload(b, owner, target)','b.sp(1)')}}),
    draft(follow.replace('x.copy','x.other')),
    draft(follow.replace('label:','base: 1200, label:')),
    draft(follow.replace('windMarks = 0','windMarks = 1'))
  ]){
    assert.equal(fork.cards[0].partial,true)
    assert.doesNotMatch(fork.cards[0].content,/80%|追风|风痕/)
  }
  const fromScratch=`role Test "test-echo" {
    element "冰"
    skillColumn "02" 0 {1.5, 1.6, 1.7, 1.8, 1.9, 2, 2.1, 2.2, 2.3, 2.4}
    battle {
      hook on(b,u,event,x) {
        if event != "turnEnd" or x.unit != u { stop }
        b.energy(u, 12, true)
      }
      skill "试验" {
        kind: "战技",
        run: fn(b, u) {
          b.pay(u)
          b.strike(u, "战技", fn() {
            b.deal(u, b.main(), u.param("skill", "02"), {breakPower: 8, damageTag: "普攻"})
          })
          b.energy(u, 30)
        }
      }
    }
  }`
  const created=draft(fromScratch)
  assert.match(text(created,'战技'),/消耗1个战技点.*240%.*冰属性.*削韧8点.*视为普攻伤害.*恢复30点能量/)
  assert.match(text(draft(fromScratch,{level:1}),'战技'),/150%/)
  assert.match(text(created,'触发'),/自身回合结束时，固定恢复12点能量/)
  const echo=srFiles('classic')['Echo.sre']
  assert.equal(draft(echo,{rank:6}).rank,2)
  assert.equal(draft(echo).maxRank,2)
  assert.match(text(draft(echo),'普攻'),/100%.*削韧10点.*恢复20点能量.*恢复1个战技点/)
  assert.match(text(draft(echo,{level:4}),'战技'),/90%.*削韧20点/)
  assert.equal(at(draft(echo),'终结技').partial,true)
  const boosted=draft(fromScratch.replace('battle {','eidolon 3 "例" { boost skill 2 } battle {'),{level:1,rank:3})
  assert.match(text(boosted,'战技'),/170%/)
}
const opening=example('入门.srz')
assert.match(text(opening,'普攻'),/指定敌方单体.*100%.*冰属性.*削韧10点.*恢复1个战技点.*20点能量/)
assert.match(text(opening,'终结技'),/清空【灵光】.*200%.*60%.*清空前的【灵光】/)
assert.match(text(opening,'触发'),/攻击结束.*行动者为自身.*攻击类别不为终结技/)
assert.equal(opening.cards.some(c=>c.ref),false)

const herta=DATA.srExamples['大黑塔.srz']
const peak=example('大黑塔.srz',{rank:6})
assert.equal(at(peak,'普攻').level,7)
assert.equal(at(peak,'强化战技').level,12)
assert.equal(at(peak,'星魂 6').locked,false)
assert.match(text(peak,'强化战技'),/88%.*44%.*50%.*8\.8%.*4\.4%.*重置至15层/)
assert.match(text(peak,'天赋'),/进入战斗或换波.*25层/)
assert.equal(at(example('大黑塔.srz'),'星魂 1').locked,true)
assert.match(text(model(herta.replace('0.65625, 0.7','0.65625, 1.27')),'战技'),/127%/)
const modified=model(herta.replace('重复 3 次','重复 4 次').replace('回能(30)','回能(42)'))
assert.match(text(modified,'战技'),/重复4次.*42点能量/)
assert.doesNotMatch(text(modified,'战技'),/3段攻击/)
const editedLib=DATA.srLib['战斗.srz'].replace('恢复能量(自身, 数量)','恢复战技点(4)')
assert.match(text(model(herta,{files:{'战斗.srz':editedLib}}),'战技'),/恢复4个战技点/)
assert.doesNotMatch(text(model(herta,{files:{'战斗.srz':editedLib}}),'战技'),/30点能量/)
const derivative=example('奇缘.srz',{files:{'大黑塔.srz':herta}})
assert.equal(at(derivative,'战技').inherited,true)
assert.equal(at(derivative,'战技').file,'大黑塔.srz')
assert.match(text(derivative,'触发'),/追加攻击.*180%.*视为战技伤害.*5层【解读】/)
assert.match(text(derivative,'被动'),/造成的伤害提高80%/)
const named=model('角色 派生 "my-role" 继承 大黑塔 {}',{files:{'大黑塔.srz':herta.replace('回能(30)','回能(39)')}})
const quoted=model('角色 派生 "my-role" 继承 "1401" {}',{files:{'大黑塔.srz':herta.replace('回能(30)','回能(39)')}})
assert.match(text(named,'战技'),/39点能量/)
assert.match(text(quoted,'战技'),/30点能量/)
assert.equal(quoted.role.name,'派生')
assert.equal(quoted.role.artId,'1401')
assert.equal(at(named,'战技').line,herta.split('\n').findIndex(x=>x.includes('战技 "格局打开"'))+1)
assert.ok(at(peak,'普攻').lines.includes(herta.split('\n').findIndex(x=>x.includes('成长 普攻倍率'))+1))
const edited=model('角色 派生 "my-role" 继承 "1401" { 普攻 "新招" { 攻击 "终结技" { 伤害(主目标(), 456%, "击", 伤害类型: "战技") } } }')
assert.equal(edited.cards.filter(c=>c.kind==='普攻').length,1)
assert.match(text(edited,'普攻'),/发动【终结技】攻击.*456%.*视为战技伤害/)

const argent=example('Argenti.sre')
assert.match(text(argent,'终结技'),/280%.*160%.*重复6次.*随机敌方单体.*95%/)
assert.match(text(argent,'战技'),/敌方全体.*生命值不超过50%.*15%/)
assert.match(text(argent,'被动'),/暴击率提高.*2.5%/)
assert.match(text(example('Argenti.sre',{rank:6}),'终结技'),/无视30%防御力/)
assert.match(text(example('回响.srz'),'行动条'),/125.*清空【余音】.*触发【回响时刻】/)
const echo=example('观测员.srz',{rank:2,level:4,basic:3,files:{'回响.srz':DATA.srExamples['回响.srz']}})
assert.match(text(echo,'普攻'),/70%/)
assert.match(text(echo,'战技'),/90%/)
assert.match(text(echo,'终结技'),/40%.*80%.*行动提前100%/)
assert.match(text(echo,'触发'),/固定恢复.*40%/)
assert.equal(echo.issues.length,0)

const status=model(`role Test "marks" {
  status Spark cap 3 turns 2 { dmg: 10, spd: 2, cr: -5 }
  basic "one" { applyStatus(self, Spark, layers: 2) }
  skill "two" {
    if statusStacks(self, Spark) >= 2 { consumeStacks(self, Spark) }
    if statusTurns(self, Spark) == 1 { removeStatus(self, Spark) }
  }
  on statusChange(event) {
    if event.name == Spark.name and event.expired { gainEnergy(event.target, 5, fixed: true) }
  }
}`,{},'marks.sre')
assert.match(text(status,'状态'),/每层.*10%.*速度提高2点.*暴击率降低5%.*3层.*2回合/)
assert.match(text(status,'普攻'),/自身获得2层【Spark】.*持续2回合/)
assert.match(text(status,'战技'),/层数至少为2.*消耗.*1层.*剩余回合数为1.*移除/)
assert.match(text(status,'触发'),/状态变化.*变动状态为【Spark】.*到期.*状态持有者.*固定恢复5点能量/)
const localLibrary='库 测试 { 函数 回能(数额: 数值) { 恢复战技点(数额) } }'
const local=model('引用 测试 角色 实验 "lab" { 战技 "自定义" { 回能(3) } }',{files:{'测试.srz':localLibrary}})
assert.match(text(local,'战技'),/恢复3个战技点/)
assert.doesNotMatch(text(local,'战技'),/能量/)
const showcase=srFiles('showcase')
const meterDemo=read('sre/flow/刻度.srz')
const fractional=`角色 风潮 "meter" {
  资源 Dust 上限 10.125 初始 0.255 精度 2 "星尘"
  资源 微光 上限 1 精度 6 初始 0.000001
  普攻 "收集" { 重复 3 次 { Dust += 0.125 } }
  战技 "消耗" { 若 Dust >= 3.75 { Dust -= 3.75 恢复能量(自身, 10, 固定: 真) } }
  终结技 "凝华" {
    令 比例 = Dust * 10%
    Dust = 0
    攻击 "终结技" { 伤害(主目标(), 比例, "星尘") }
  }
  当 资源变化(事件) {
    若 非 事件.同项目 或 事件.共享 或 事件.单位 != 自身 或 事件.名称 != "Dust" { 结束 }
    若 事件.原值 < 事件.上限 且 事件.现值 == 事件.上限 {
      恢复能量(自身, 事件.变化量 * 2, 固定: 真)
      若 事件.溢出 > 0 { 恢复能量(事件.触发者, 事件.溢出 * 10) }
    }
  }
}`
for(const language of ['srz','sre']){
  const file='Derived.'+language
  const meter=model(ui.dialect(file,meterDemo,language),{},file)
  assert.match(text(meter,'资源'),/初始0.25点，上限10点.*四舍五入至2位小数.*溢出量/)
  assert.match(text(meter,'普攻'),/3.375点.*四舍五入至2位小数/)
  assert.match(text(meter,'天赋'),/自身的【星尘】达到10点上限时.*重置为本次溢出量.*触发追加攻击.*160%.*削韧5点/)
  assert.match(text(meter,'天赋'),/初始化或实际数值未变时不触发/)
  assert.doesNotMatch(all(meter),/溢出量点|触发者为自身|仅记录|额外扣除/)
  const revised=model(ui.dialect(file,meterDemo.replace('上限 10','上限 13.625'),language),{},file)
  assert.match(text(revised,'天赋'),/达到13.63点上限/)
  const frac=model(ui.dialect(file,fractional,language),{},file)
  assert.match(text(frac,'资源'),/初始0.26点，上限10.13点.*资源名为「Dust」/)
  assert.match(all(frac),/初始0.000001点/)
  assert.match(text(frac,'普攻'),/重复3次，每次.*0.125点.*四舍五入/)
  assert.match(text(frac,'战技'),/达到3.75点时，消耗3.75点并固定恢复10点能量/)
  assert.match(text(frac,'终结技'),/清空【星尘】.*清空前的【星尘】数值.*10%/)
  assert.match(text(frac,'触发'),/本项目.*星尘.*10.13点上限.*实际变化量.*为触发者恢复.*溢出量/)
  const writes=model(ui.dialect(file,`角色 记录 "writes" {
    资源 星尘 上限 10 精度 2
    普攻 "满" { 星尘 = 13.375 }
    战技 "保持" { 星尘 = 1.005 }
    当 资源变化(本次) {
      若 本次.单位 == 自身 或 本次.触发者 == 自身 {
        若 本次.标签 == "星尘" 且 本次.精度 == 2 { 恢复战技点(1) }
      }
    }
  }`,language),{},file)
  assert.match(text(writes,'普攻'),/设至上限10点，超出3.38点/)
  assert.match(text(writes,'战技'),/设为1.01点.*1.005/)
  assert.match(text(writes,'触发'),/写入者为自身或触发者为自身.*显示名称为【星尘】.*小数位数为2/)
  const shared=model(ui.dialect(file,`命途 潮汐 {
    资源 涡流 上限 4 精度 1
    当 资源变化(本次) {
      若 本次.是否共享 且 本次.命途 == "潮汐" 且 本次.名称 == "涡流" 且 本次.变化量 > 0 {
        恢复能量(本次.单位, 本次.原值)
        恢复能量(本次.触发者, 本次.现值)
      }
    }
  }`,language),{},file)
  assert.match(text(shared,'资源'),/全队共享/)
  assert.match(text(shared,'触发'),/「潮汐」命途的共享资源【涡流】增加时.*写入者.*变化前的数值.*触发者.*变化后的数值/)
  const repeated=model(ui.dialect(file,'角色 双重 "double" { 战技 "翻倍" { 支付战技点() 支付战技点() } }',language),{},file)
  assert.match(text(repeated,'战技'),/连续消耗2次战技点，每次1个/)
  const formulas=srFiles('formulas/'+language)
  const astro=language==='srz'?'观星者.srz':'Stargazer.sre'
  const eclipse=model(formulas[astro],{files:formulas},astro)
  assert.match(text(eclipse,'普攻'),/施加1层【星痕】.*基础攻击力.*基础防御力的50%.*120%.*星蚀.*15%.*星痕.*50% × 自身击破特攻/)
  assert.match(text(eclipse,'触发'),/自身造成【星蚀】形式的自定义伤害时，仅记录攻击类别、伤害类型、明细标签/)
  const customDamage=ui.dialect(file,`角色 试作 "custom-dmg" {
    属性 "冰"
    状态 减益 上限 2 持续 3 { 减防: 15, 减速: 8, 火减抗: 10 }
    战技 "星蚀" { 攻击 "战技" {
      自定义伤害(主目标(), "星蚀", 自身.白值攻击, 120%, "轨迹", 增益因子: 1.25, 允许暴击: 假, 伤害类型: "终结技", 削韧: 10, 无视防御: 15, 无视弱点: 真)
    } }
    当 造成伤害(本次) { 若 本次.自定义 且 本次.形式 == "星蚀" { 恢复能量(自身, 5) } }
  }`,language)
  const custom=model(customDamage,{},file)
  assert.match(text(custom,'战技'),/自身基础攻击力120%.*冰属性【星蚀】伤害.*视为终结技伤害.*削韧10点.*无视15%防御力.*无视弱点.*无法暴击.*× 1.25/)
  assert.match(text(custom,'触发'),/本段为自定义伤害且伤害形式为星蚀.*5点能量/)
  assert.match(text(custom,'状态'),/防御力降低15%.*速度降低8%.*火属性抗性降低10%/)
  const derived=ui.dialect(file,'角色 派生 "derived" 继承 "1401" {}',language)
  const preview=q=>model(ui.recipe(file,derived,q),{},file)
  const cost=text(preview('我方每消耗3个战技点，追加120%群攻'),'触发')
  assert.match(cost,/实际消耗1个战技点，获得1层【余波计数】，累计至3层时，消耗3层并触发追加攻击.*敌方全体.*120%/)
  assert.doesNotMatch(cost,/\bsp\b/)
  const damage=preview('自身攻击后叠加增伤，每层10%，最多3层，持续2回合')
  assert.match(text(damage,'触发'),/自身攻击命中目标后.*获得1层【余晖】/)
  assert.match(text(damage,'状态'),/每层.*10%.*3层.*2回合/)
  assert.match(text(preview('开局为自身固定回能20点'),'触发'),/战斗开始时，自身固定恢复20点能量/)
  assert.match(text(preview('开局为全队固定回能19点'),'触发'),/存活的我方全体固定恢复19点能量/)
  const files=Object.fromEntries(Object.entries(showcase).map(([name,src])=>[name.replace('.srz','.'+language),ui.dialect(name,src,language)]))
  const load=name=>model(files[name+'.'+language],{files},name+'.'+language)
  const names=all(load('共校'))
  assert.match(names,/大黑塔·校订/)
  assert.match(names,/黑塔·批注/)
  assert.doesNotMatch(names,/herta-note|herta-editor/)
  const editor=at(load('大黑塔·校订'),'额外能力')
  assert.match(editor.content,/进入战斗时或自身攻击命中目标后.*黑塔·批注.*施加1层【边注】/)
  assert.match(editor.content,/交稿.*叠满.*消耗.*自身施加的全部【边注】/)
  assert.match(editor.content,/每层.*12%.*2层.*2回合/)
  assert.equal(editor.links[0].file,'共校.'+language)
  const note=text(load('黑塔·批注'),'额外能力')
  assert.match(note,/非追加攻击命中目标后.*大黑塔·校订.*交稿/)
  assert.match(note,/2层【边注】被「大黑塔·校订」一次性消耗时，触发追加攻击.*80%.*削韧5点/)
  assert.doesNotMatch(note,/\bconsume\b/)
  files['共校.'+language]=files['共校.'+language].replace('12','27')
  assert.match(text(load('黑塔·批注'),'额外能力'),/每层.*27%/)
}
const recursion=model('角色 循环 "loop" { 函数 绕圈() { 绕圈() } 战技 "循环" { 绕圈() } }')
assert.equal(at(recursion,'战技').partial,true)
assert.ok(model('角色 角色甲 "a" 继承 角色乙 {}',{files:{'b.srz':'角色 角色乙 "b" 继承 角色甲 {}'}}).issues.length)
assert.ok(model('引用 缺失 角色 测试 "missing" {}').issues.length)
assert.throws(()=>ui.parse('坏文件.srz','角色 测试 "broken" { 技能 "错"'))
assert.equal(model('角色 空白 "empty" {}').cards.length,0)
assert.doesNotMatch(ui.highlighted('<img src=x>【<svg onload=alert(1)>】+42%'),/<(?:img|svg)/)
assert.match(ui.highlighted('<img src=x>【<svg onload=alert(1)>】+42%'),/<em>\+42%<\/em>/)
const bookRole=DATA.roster.find(r=>r.id==='1001')
const host=hostFile(bookRole,DATA.book['1001'])
const prototype=model(host)
assert.equal(at(prototype,'普攻').ref,true)
assert.match(text(prototype,'普攻'),/100%/)
const change=model(host.replace(/技能参数 "01" 0 \{[^}]+\}/,'技能参数 "01" 0 {0.5, 0.6, 0.7, 0.8, 0.9, 1.53, 1.6, 1.7, 1.8, 1.9}'))
assert.match(text(change,'普攻'),/153%/)
assert.match(text(model(host,{basic:1}),'普攻'),/50%/)
assert.match(text(model(host,{rank:6}),'普攻'),/110%/)
const replaced=model(host.replace(/\}\s*$/,'普攻 "实验" { 恢复战技点(4) } }'))
assert.equal(at(replaced,'普攻').ref,false)
assert.doesNotMatch(text(replaced,'普攻'),/100%/)
let count=0
for(const r of DATA.roster){
  if(Object.hasOwn(srNative,r.name+'.srz'))continue
  for(const rank of [0,6]){
    const m=model(hostFile(r,DATA.book[r.id]||[]),{rank})
    assert.doesNotMatch(all(m),/undefined|NaN|Infinity|\[object Object\]|#\d+\[/,r.id)
    count+=m.cards.length
  }
}
for(const [file,src] of Object.entries({...DATA.srExamples,...DATA.srLib})){
  const m=model(src,{files:DATA.srExamples},file)
  assert.doesNotMatch(all(m),/undefined|NaN|Infinity|\[object Object\]/,file)
}
console.log('Workshop readback passed, including '+count+' reference cards, SRZ/SRE drafts, rank, inheritance, and status events.')

for(const lang of ['srz','sre']){
  const file='模块.'+lang
  const preset=(input,prompt)=>ui.recipe(file,input,prompt)
  const path=preset(ui.dialect(file,'命途 起点 {}',lang),'共享资源上限10点初始2点')
  const subject=preset(path,'定义数值信号触发')
  const lib=preset(ui.dialect(file,'库 换算 { 战斗规则 { 函数 scale(k) { 返回 k * 2 } } }',lang),'每层提高10%最多5层')
  const withSignal=preset(lib,'定义数值信号触发')
  const compiled=create([],{[file]:subject,['函数.'+lang]:withSignal})
  assert.ok(compiled.sre.paths.includes('起点'))
  assert.ok(compiled.sre.modules.find(m=>m.name==='换算').exports.some(d=>d.name==='触发'))
  assert.throws(()=>preset(path,'共享资源上限2点初始5点'),/初始值/)
}
