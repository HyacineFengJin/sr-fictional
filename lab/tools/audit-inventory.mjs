// Offline by default. --raw DIR also compares a complete Nanoka index bundle:
// <version>-{character,lightcone,relicset}.json and <kind>/<id>.json.
// Without --version, use the oldest available reference snapshot; newer
// test-server-only items still go through the local checks and replay suite.
import {readFileSync,readdirSync,existsSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs,isDeepStrictEqual as same} from 'node:util'
import {create} from '../simulator.mjs'

const root=fileURLToPath(new URL('../',import.meta.url))
const {values:args,positionals}=parseArgs({allowPositionals:true,options:{
 raw:{type:'string'},version:{type:'string'},json:{type:'boolean'},help:{type:'boolean'}
}})
if(args.help){
 console.log('node tools/audit-inventory.mjs [--raw DIR] [--version x.y.z] [--json]\n默认仅校验本地清单、配装和行动轴。原始目录应包含三个索引及详情子目录，默认选择最早版本。')
 process.exit(0)
}
if(positionals.length>1||args.raw&&positionals.length)throw Error('请只指定一个原始目录')
const dir=args.raw||positionals[0],raw=dir&&resolve(dir)
if(args.version&&!raw)throw Error('--version 还需提供 --raw DIR')
const read=file=>JSON.parse(readFileSync(file,'utf8'))
const local=file=>existsSync(join(root,file))?read(join(root,file)):null
const errors=[],notes=[],counts={roles:0,cones:0,sets:0,featured:0,defaultReplays:0,featuredReplays:0}
const check=(value,message)=>{if(!value)throw Error(message)}
const audit=(key,run)=>{try{run()}catch(e){errors.push(key+' · '+String(e.message).slice(0,250))}}
const entries=Object.entries,keys=Object.keys
const close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-4
const equalRow=(a,b)=>a?.length===b?.length&&a?.every((v,i)=>close(v,b[i]))
const plain=s=>String(s??'').replace(/<[^>]*>|\s/g,'').replaceAll('•','·')
const text=s=>typeof s==='string'&&s.trim().length>0
const pathNames={Warrior:'毁灭',Rogue:'巡猎',Mage:'智识',Shaman:'同谐',Warlock:'虚无',Knight:'存护',Priest:'丰饶',Memory:'记忆',Elation:'欢愉'}
const elements={Physical:'物理',Fire:'火',Ice:'冰',Thunder:'雷',Wind:'风',Quantum:'量子',Imaginary:'虚数'}
const slots={普攻:'basic',战技:'skill',天赋:'talent',终结技:'ultimate',忆灵天赋:'memoTalent',忆灵技:'memoSkill',欢愉技:'show'}
const statNames={CriticalChanceBase:'cr',CriticalDamageBase:'cd',StatusProbabilityBase:'ehr',HealRatioBase:'healing',
 SpeedDelta:'spd',DefenceAddedRatio:'defPct',HPAddedRatio:'hpPct',SPRatioBase:'err',AttackAddedRatio:'atkPct',
 StatusResistanceBase:'effectRes',BreakDamageAddedRatioBase:'be',ElationDamageAddedRatio:'el',ElationDamageAddedRatioBase:'el',
 ...Object.fromEntries(entries(elements).map(([k,v])=>[k+'AddedRatio',v]))}
const levels=s=>Object.values(s.level).map(row=>row.param_list)
const lab=create()
const {catalog,cones,relics,kits}=lab
const modules=new Map(lab.sre.modules.filter(m=>m.kind==='role').map(m=>[m.id,m]))
const book=local('web/skill-text.json')
const native=readdirSync(join(root,'sre/roster')).filter(f=>/\.sr[ez]$/.test(f))
const roles=Object.values(catalog)
Object.assign(counts,{roles:roles.length,cones:keys(cones).length,sets:keys(relics).length})
audit('清单',()=>{
 check(roles.length>0&&native.length===roles.length,'角色文件与运行时数量不一致')
 for(const f of native)check(catalog[f.split('.')[0]]?.sourceFile===f,'没有载入 '+f)
 for(const [title,ids] of lab.lineups)check(ids.every(id=>catalog[id]),'队伍缺少角色 '+title)
})
function outfit(r,u,expected){
 const g=u.gear
 for(const k of ['cone','outer','inner','super'])check(g[k]===expected[k],k+' 与配装不符 '+g[k]+' / '+expected[k])
 check(cones[g.cone]?.path===r.path&&Number.isInteger(g.super)&&cones[g.cone]?.params[g.super-1],'光锥命途或叠影无效 '+g.cone)
 check(relics[g.outer]&&+g.outer<300&&relics[g.inner]&&+g.inner>=300,'套装内外圈无效')
 check(u.pieces.length===6&&u.pieces.every((p,i)=>lab.checkPiece(p).slot===i&&p.set===g[i<4?'outer':'inner']),'六部位与默认套装不符')
 check(Object.values(u.stats).every(Number.isFinite)&&['hp','atk','def','spd'].every(k=>u.stats[k]>0),'面板含无效数值')
}
function replay(r,rank,cone,superimposition){
 const spec={id:r.id,rank,gear:{cone,super:superimposition}}
 const support=r.id==='1217'?'1204':'1217'
 const team=catalog[support]?[spec,support]:[spec]
 const {cfg,result}=lab.replayAxis({team,stage:'三目标训练',limit:165,meanCrit:true,seed:'inventory-'+r.id})
 check(result.rows.some(t=>t.id===r.id)&&Number.isFinite(result.total)&&!/保护|异常/.test(result.reason),'未正常行动 '+result.reason)
 for(const row of result.rows){
   check(Number.isFinite(row.av)&&Number.isFinite(row.damage)&&row.hits.every(h=>Number.isFinite(h.value)),row.label+' 伤害无效')
   check(row.after.units.every(v=>Number.isFinite(v.energy)&&Number.isFinite(v.hp)&&Object.values(v.stats).every(Number.isFinite)),row.label+' 战斗面板无效')
 }
 const encoded=JSON.parse(JSON.stringify(lab.exportAxis(cfg,result)))
 const repeated=lab.replayAxis(encoded)
 const u=repeated.cfg.team[0]
 check(u.id===r.id&&u.rank===rank&&u.gear.cone===cone&&u.gear.super===superimposition,'回放装备或角色不一致')
 check(close(repeated.result.total,result.total)&&repeated.result.rows.length===result.rows.length,'行动轴回放不一致')
}
for(const r of roles){
 const id=r.id,key=id+' '+r.name,kit=kits[id],mod=modules.get(id)
 const featured=r.signature||r.featured
 if(featured)counts.featured++
 audit(key,()=>{
  check(mod&&mod.identity===id&&lab.roles.get(id).identity===id&&kit===lab.roles.get(id).kit,'角色身份或数据链不符')
  check(text(r.name)&&text(r.element)&&text(r.path)&&r.maxRank===6,'角色身份数据不全')
  check(kit.white.length===4&&kit.white.every(v=>Number.isFinite(v)&&v>0),'白值缺失')
  const stars=mod.sections.filter(t=>t.category==='rank')
  check(stars.length===6&&kit.ranks.length===6&&kit.ranks.every((e,i)=>text(e.name)&&plain(stars.find(t=>t.index===i+1)?.title)===plain(e.name)),'六个星魂声明与技能表不符')
  check(r.traceNodes?.length>=3&&new Set(r.traceNodes).size===r.traceNodes.length,'额外能力不足或重名')
  for(const [lv,boost] of entries(kit.boosts)){
   check(['3','5'].includes(lv)&&keys(boost).every(k=>r.traces[k]),'加级引用不存在的行迹')
  }
  for(const [slot,level] of entries(r.traces)){
   check(lab.traceLevel(kit,0,r.traces,slot)===level&&lab.traceLevel(kit,6,r.traces,slot)===level+(level===6?1:2),'行迹加级错误 '+slot)
  }
  if(book)check(book[id]?.filter(v=>v.kind?.startsWith('星魂 ')).length===6,'图鉴缺少星魂')
  outfit(r,lab.defaultBuild(r),r.gear)
  const expected=featured?{...r.gear,cone:featured,super:1}:r.gear
  for(const [v,rank] of [[lab.e2build(r),2],[lab.fullBuild(r),6]]){
    check(v.rank===rank,'预设星魂有误')
    outfit(r,v,expected)
  }
 })
 for(const rank of [0,6]){
  audit(key+' E'+rank+' 默认',()=>{replay(r,rank,r.gear.cone,r.gear.super);counts.defaultReplays++})
  if(featured)audit(key+' E'+rank+' 专武 '+featured,()=>{
    replay(r,rank,featured,rank===0?1:5)
    counts.featuredReplays++
  })
 }
}
for(const [id,c] of entries(cones))audit('光锥 '+id,()=>{
 check(text(c.name)&&text(c.text)&&c.white.length===3&&c.white.every(n=>Number.isFinite(n)&&n>0),'白值或说明不完整')
 check(c.params.length===5&&c.params.every(a=>a.length>0&&a.length===c.params[0].length&&a.every(Number.isFinite)),'叠影缺列')
 const r=roles.find(t=>t.path===c.path)
 check(r,'无同命途角色 '+c.path)
 for(let i=1;i<=5;i++){
   const g={...r.gear,cone:id,super:i}
   outfit(r,lab.swapGear(lab.defaultBuild(r),g),g)
 }
})
for(const [id,name] of entries(relics))audit('套装 '+id,()=>{
 check(text(name)&&text(lab.relicHelp[id]),'套装名或说明缺失')
 const kind=+id<300?'outer':'inner',r=roles.find(v=>v.gear[kind]!==id),g={...r.gear,[kind]:id}
 outfit(r,lab.swapGear(lab.defaultBuild(r),g),g)
})

function compareRaw(){
 const versions=readdirSync(raw).map(f=>/^(\d+\.\d+\.\d+)-character\.json$/.exec(f)?.[1]).filter(Boolean)
   .sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))
 const version=args.version||versions[0]
 check(versions.includes(version),'未找到指定版本的 character 索引')
 const index=kind=>read(join(raw,version+'-'+kind+'.json'))
 const detail=(kind,id)=>read(join(raw,kind,id+'.json'))
 const people=index('character'),weapons=index('lightcone'),sets=index('relicset')
 const compared=counts.raw={version,roles:0,twins:0,cones:keys(weapons).length,sets:keys(sets).length}
 check(keys(people).length&&compared.cones&&compared.sets,'原始索引不能为空')
 const statMap=nodes=>nodes.reduce((s,n)=>{s[n.key]=(s[n.key]||0)+n.n;return s},{})
 const expectedStats=d=>{
   const totals={}
   for(const point of Object.values(d.skill_trees))for(const item of point['1'].status_add_list||[]){
     const k=statNames[item.property_type]
     check(k,'未知小行迹 '+item.property_type)
     totals[k]=(totals[k]||0)+item.value*(k==='spd'?1:100)
   }
   return totals
 }
 const boosts=d=>{
   const map={}
   for(const [i,v] of entries(d.ranks)){
     for(const [,label,n] of plain(v.desc).matchAll(/(忆灵天赋|忆灵技|普攻|终结技|战技|天赋|欢愉技)等级\+(\d+)/g)){
       (map[i]??={})[slots[label]]=Number(n)
     }
   }
   return map
 }
 const tables=d=>{
   const rows={}
   for(const [prefix,skills] of [['',d.skills],['m',d.memosprite?.skills||{}]]){
     for(const [code,s] of entries(skills))rows[prefix+code.slice(-2)]=levels(s)
   }
   return rows
 }
 const starNames=d=>Object.values(d.ranks).map(e=>plain(e.name))
 function role(id,row){
   let d=detail('character',id)
   check(plain(d.name)===plain(row.zh)&&d.base_type===row.baseType&&d.damage_type===row.damageType,'索引和详情的身份不一致')
   if(!catalog[id]&&row.zh==='{NICKNAME}'){
     // Only fold a gender variant after comparing the complete progression.
     const peer=keys(people).find(k=>catalog[k]&&people[k].zh===row.zh&&people[k].baseType===row.baseType&&people[k].damageType===row.damageType)
     check(peer,'缺少同命途开拓者')
     const other=detail('character',peer)
     check(same(d.stats,other.stats)&&same(starNames(d),starNames(other))&&same(boosts(d),boosts(other))&&same(tables(d),tables(other))&&same(expectedStats(d),expectedStats(other)),'性别变体与 '+peer+' 的白值或行迹并不等价')
     compared.twins++
     return
   }
   const r=catalog[id],kit=kits[id],mod=modules.get(id)
   check(r,'角色未装载')
   compared.roles++
   const path=pathNames[row.baseType],name=row.zh==='{NICKNAME}'?'开拓者·'+path:row.zh
   check(plain(r.name)===plain(name)&&r.path===path&&r.element===elements[row.damageType],'姓名、命途或属性不一致')
   const stat=d.stats['6']
   const white=['hp','attack','defence'].map(k=>stat[k+'_base']+79*stat[k+'_add']).concat(stat.speed_base)
   check(equalRow(white,kit.white),'满级白值不一致')
   const recommended=String(d.lightcones?.[0]??'')
   const featured=r.signature||r.featured
   if(row.rank.endsWith('5')&&row.zh!=='{NICKNAME}'&&recommended.startsWith('23')){
     check(featured===recommended,'专武与详情首推不一致 '+featured+' / '+recommended)
   }
   const enhance=kit.enhance||(!/未加强|未强化/.test(r.coverage)&&/加强版|强化版/.test(r.coverage)?row.enhance?.at(-1):null)
   if(enhance&&!d.enhanced?.[enhance]){
     notes.push(id+' 当前为强化 '+enhance+'，原始快照不含该分支，仅比对身份、白值及配装')
     return
   }
   if(enhance)d={...d,...d.enhanced[enhance]}
   else if(row.enhance?.length)notes.push(id+' 使用原版，参考索引另含强化版')
   check(same(starNames(d),kit.ranks.map(e=>plain(e.name))),'星魂名称不一致')
   check(same(boosts(d),kit.boosts),'星魂加级不一致 '+JSON.stringify(boosts(d)))
   const actual=statMap(mod.minors),expected=expectedStats(d)
   for(const k of keys({...actual,...expected}))check(close(expected[k],actual[k]),'小行迹 '+k+' 不一致 '+actual[k]+' / '+expected[k])
   const actualNodes=r.traceNodes.map(plain)
   for(const point of Object.values(d.skill_trees)){
     const t=point['1']
     if(t.point_desc&&t.point_name)check(actualNodes.includes(plain(t.point_name)),'缺少额外能力 '+t.point_name)
   }
   // Handwritten roles may encode fixed values in the mechanic or omit
   // unreachable tiers. Compare only overlapping data; surface divergences.
   for(const [code,rows] of entries(tables(d))){
     if(!rows[0]?.length)continue
     const src=kit.params[code]
     if(!src){notes.push(id+' 未单列技能表 '+code);continue}
     if(src.some((values,i)=>!equalRow(values,rows[i])))notes.push(id+' 技能表 '+code+' 与详情列布局或数值不同')
   }
 }
 for(const [id,row] of entries(people))audit('角色 '+id,()=>role(id,row))
 for(const [id,row] of entries(weapons))audit('光锥 '+id,()=>{
   const d=detail('lightcone',id),c=cones[id]
   check(c&&plain(c.name)===plain(row.zh)&&plain(c.name)===plain(d.name),'缺失或名称不符')
   check(c.path===pathNames[row.baseType]&&d.base_type===row.baseType,'命途不一致')
   const stat=d.stats.at(-1),white=['hp','attack','defence'].map(k=>stat['base_'+k]+79*stat['base_'+k+'_add'])
   check(equalRow(white,c.white),'光锥满级白值不符')
   const params=levels(d.refinements)
   check(params.length===5,'原始叠影等级数不符')
   if(!params.every((a,i)=>equalRow(a,c.params[i])))notes.push(id+' 叠影参数列或数值与原始快照不同')
 })
 for(const [id,row] of entries(sets))audit('套装 '+id,()=>{
   const d=detail('relicset',id)
   check(plain(relics[id])===plain(row.zh)&&plain(d.name)===plain(row.zh),'缺失或套装名不符')
   const slots=+id<300?'1234':'56'
   check(same(keys(d.parts).map(k=>k.slice(-4)).sort(),[...slots].map(s=>id+s)),'原始部位和内外圈不符')
   check(same(keys(row.set),keys(d.require_num)),'套装件数不符')
   for(const [n,entry] of entries(row.set))check(equalRow(entry.ParamList,d.require_num[n]?.param_list),'套装索引与详情参数不符 '+n+' 件')
 })
}
if(raw)audit('原始清单',compareRaw)
if(args.json)console.log(JSON.stringify({counts,errors,notes},null,2))
else{
 console.log('本地 '+counts.roles+' 名角色、'+counts.cones+' 张光锥、'+counts.sets+' 套遗器。默认配装回放 '+counts.defaultReplays+' 次，'+counts.featured+' 名角色专武回放 '+counts.featuredReplays+' 次。')
 if(counts.raw){
   const d=counts.raw
   console.log('Nanoka '+d.version+' 对照 '+d.roles+' 名角色、'+d.twins+' 份开拓者性别变体、'+d.cones+' 张光锥、'+d.sets+' 套遗器。')
 }
 for(const msg of notes)console.log('提示 · '+msg)
 for(const msg of errors)console.error('失败 · '+msg)
 console.log('共 '+errors.length+' 项错误，'+notes.length+' 项待核对。')
}
if(errors.length)process.exitCode=1
