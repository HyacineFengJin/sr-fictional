// Fast, bounded feedback for one import job. Keep errors short even when a generated table is large.
import assert from 'node:assert/strict'
import {existsSync, readFileSync} from 'node:fs'
const root=new URL('../',import.meta.url)
const file=name=>new URL(name,root)
const ok=(value,msg)=>assert.ok(value,msg)
function trial(lab,cfg,key){
 cfg.finish='av';cfg.limit=160;cfg.seed='intake';cfg.meanCrit=true
 const r=lab.simulate(cfg,true)
 ok(r.rows.length>0&&Number.isFinite(r.total)&&r.rows.every(a=>[a.av,a.damage].every(Number.isFinite)),key+' 出现无效结算')
 ok(!/保护|异常/.test(r.reason),key+' '+r.reason)
 return r
}
try{
 const {additions}=await import('../content.mjs')
 const target=process.argv[1]?.endsWith('check.mjs')?process.argv[2]:null
 const {create}=await import('../simulator.mjs')
 const {nativeRoles}=await import('../sre/files.mjs')
 const lab=create(),all=lab.builtStages()
 // The original roster predates per-role Content files. Both sources get
 // the same rank, loadout and live action checks, exactly once per ID.
 const jobs=additions.filter(p=>!target||p.key===target)
 for(const id of Object.keys(nativeRoles)){
   const key='role-'+id
   if(target&&target!==key||jobs.some(job=>job.key===key))continue
   const r=lab.roles.get(id)
   ok(r&&r.sourceFile===nativeRoles[id],key+' 未从本地 SRE 装载')
   jobs.push({key,id,profile:r,kit:r.kit,native:true})
 }
 ok(jobs.length,'未找到对应的内容或角色脚本 '+(target||'Content/'))
 const ids=new Set()
 for(const s of all){
   ok(!ids.has(s.stageId),'关卡重复 '+s.stageId)
   ids.add(s.stageId)
   lab.validateStage(s)
   for(const e of [s.enemies,...s.nextWaves].flat().flatMap(t=>[t,...(t.reserve||[])])){
     if(e.script)ok(lab.enemies.has(e.script),'缺少敌人脚本 '+e.script)
   }
 }
 for(const job of jobs){
   const {key,id}=job
   const src=job.native?{}:JSON.parse(readFileSync(file('Sources/'+key+'.json'),'utf8'))
   if(src.notes?.startsWith('WIP'))console.warn(key,src.notes)
   let summary=''
   if(job.profile){
     const r=lab.catalog[id]
     ok(r&&r.gear&&r.maxRank===6&&lab.roles.get(id).kit===lab.kits[id],key+' 需要 sre/roster/'+id+'.sre 提供角色与配装')
     ok(r.name===job.profile.name&&r.path===job.profile.path&&r.element===job.profile.element,key+' 角色信息不匹配')
     ok(job.kit.ranks.length===6&&job.kit.white.every(n=>n>0),key+' 星魂或白值不全')
     const u=lab.defaultBuild(r)
     ok(u.pieces.length===6&&u.pieces.every((p,i)=>lab.checkPiece(p).slot===i),key+' 需要六件合法遗器')
     ok(Object.values(u.stats).every(Number.isFinite),key+' 面板异常')
     for(let rank=0;rank<=6;rank++){
       const cfg=lab.fresh()
       cfg.team=[{...u,rank},...cfg.team.filter(v=>v.id!==id).slice(0,3)]
       const r=trial(lab,cfg,key+' E'+rank)
       ok(r.rows.some(t=>t.id===id),key+' 试跑未行动')
     }
     summary=r.name+' E0–E6 / 6 件遗器'
   }else if(job.cone){
     ok(job.cone.params.length===5,key+' 叠影数据不足')
     const r=Object.values(lab.catalog).find(x=>x.gear&&x.path===job.cone.path)
     ok(r,key+' 需要同命途角色试跑')
     for(let i=1;i<=5;i++){
       const cfg=lab.fresh()
       const u=lab.swapGear(lab.defaultBuild(r),{...r.gear,cone:id,super:i})
       ok(Object.values(u.stats).every(Number.isFinite),key+' 装备后面板异常')
       cfg.team=[u,...cfg.team.filter(v=>v.id!==u.id).slice(0,3)]
       trial(lab,cfg,key)
     }
     ok(lab.sre.systems.includes('cone/'+id)||existsSync(file('Effects/'+key+'.js'))||src.panelOnly===true,key+' 缺少被动脚本。纯面板光锥可标记 panelOnly')
     summary=job.cone.name+' S1–S5'
   }else if(job.relic){
     const inner=+id>=300,slots=inner?[4,5]:[0,1,2,3]
     for(const slot of slots)ok(job.relic.pieces[id+(slot+1)],key+' 缺少部件 '+slot)
     ok(job.relic.params[2]&&(inner||job.relic.params[4]),key+' 套装效果数据缺失')
     ok(lab.sre.systems.includes('relic/'+id)||src.panelOnly===true,key+' 缺少套装规则')
     const r=Object.values(lab.catalog).find(x=>x.gear&&x.gear[inner?'inner':'outer']!==id)
     const u=lab.swapGear(lab.defaultBuild(r),{...r.gear,[inner?'inner':'outer']:id})
     ok(u.pieces.filter(p=>p?.set===id).length===slots.length,key+' 换装失败')
     const cfg=lab.fresh()
     cfg.team=[u,...cfg.team.filter(v=>v.id!==u.id).slice(0,3)]
     trial(lab,cfg,key)
     summary=job.relic.name+' '+slots.length+' 件'
   }else if(job.foe){
     if(job.binding)ok(lab.enemies.has(id),key+' 缺少 defineEnemy 脚本')
     const foe=lab.importedFoes.find(e=>e.monsterId===id)
     const s=lab.stageCopy({preset:key,enemies:[foe]})
     const r=trial(lab,lab.loadStage(lab.fresh(),lab.validateStage(s)),key)
     summary=foe.name+' / '+r.rows.length+' 行动'+(foe.script?'':' / WIP 通用攻击')
   }else if(job.stages){
     if(job.newRules)ok(existsSync(file('Effects/'+key+'.js')),key+' 缺少环境效果脚本')
     const waves=[]
     for(const t of job.stages){
       const s=all.find(x=>x.stageId===t.stageId)
       ok(s,key+' 关卡未注册')
       trial(lab,lab.loadStage(lab.fresh(),s),s.stageId)
       waves.push(s.nextWaves.length+1)
     }
     summary=(job.title||'')+' '+job.stages.length+' 关 / '+waves.join(',')+' 波'
   }else throw Error('未知导入类型 '+key)
   console.log('✓',key,summary)
 }
 console.log('共校验 '+all.length+' 个关卡。试跑只验证接线与结算，专属机制另测。')
}catch(e){
 console.error(String(e.message).slice(0,350))
 console.error(e.stack?.split('\n').slice(1,4).map(x=>x.slice(-160)).join('\n'))
 process.exitCode=1
}
