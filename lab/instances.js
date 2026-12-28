// Both the browser and worker share these pure functions. A build contains pre-combat totals.
const slots=['头部','手部','躯干','脚部','位面球','连结绳']
function initialPieces(){return slots.map((name,i)=>({name,level:15,notes:'',hp:i===0?705.6:0,atk:i===1?352.8:0,def:0}))}
const maxTraces={basic:6,skill:10,ultimate:10,talent:10,show:10}
function traceLevel(kit,rank,levels,key){
 const bonus=Object.entries(kit?.boosts||{}).reduce((v,[r,e])=>v+(rank>=+r?(e[key]||0):0),0)
 return Math.min(key==='basic'?10:15,(levels[key]??1)+bonus)
}
function whiteSpeed(id,gear){
 return (kits[id]?.white[3]||100)+(['23036','23044','23065'].includes(gear.cone)?cones[gear.cone].params[gear.super-1][0]:0)
}
function gearEffect(id,g){
 const c=cones[g.cone],a=c?.params[g.super-1]||[],w=g.cone,o=g.outer,i=g.inner
 const two=(...ids)=>ids.filter(k=>(g.pairs||[o]).includes(k)).length
 const spd=whiteSpeed(id,g),lc=(keys,index=0)=>keys.includes(w)?a[index]:0
 const result={hp:c?.white[0]||0,atk:c?.white[1]||0,def:c?.white[2]||0,
  spd:spd*(1+(['316','320','329','330'].includes(i)?.06:0)+two('114','121','125','130','133')*.06+(o==='102'?.06:o==='124'?-.08:0)+lc(['23057','23054','23042','23052','23043','24005'])),
  hpPct:(['302','319'].includes(i)?.12:0)+two('132')*.12+lc(['23059','23063','23040','23049']),
  atkPct:two('102','116','123','131')*.12+(['301','311','314','322'].includes(i)?.12:0)+lc(['21003','21020','24006','23067','23051','23062']),
  defPct:two('103')*.15+(i==='304'?.15:0)+lc(['23055','20003','21002'])+lc(['23005'],1),
  err:(['308','312','317'].includes(i)?5:0)+100*(lc(['21000','23003'])+lc(['23066'],4)+lc(['23062'],1)+lc(['23058'],3)),
  cd:two('126','129','134')*16+(['324','318'].includes(i)?16:0)+100*lc(['23053','23018','22007','23038','23066','23058']),
  cr:(o==='117'?4:0)+two('122','127')*8+(['306','309','323','327'].includes(i)?8:i==='313'?4:0)+100*lc(['21065','23001','24001','23056','23064','23061','23037']),
  be:two('111','119')*16+(o==='111'?16:0)+(i==='307'?16:0)+100*lc(['23025','23050','23035','23032']),ehr:100*(lc(['21008','22000'])+lc(['23005'],2)),
  effectRes:i==='310'?10:0,healing:two('101')*10+100*lc(['21007']),dmg:100*lc(['21027'])}
 for(const [k,[i,factor]] of Object.entries(c?.panel||{})){
   if((!Object.hasOwn(result,k)&&!['spdPct','火','物理','冰','雷','风','量子','虚数'].includes(k))||!Number.isFinite(a[i]*factor))
     throw Error('光锥面板参数错误 '+w+' / '+k)
   result[k]=(result[k]||0)+a[i]*factor
 }
 // Apply static set bonuses by piece count. Thresholds and conversions
 // are evaluated by the combat library only, with each fresh stat snapshot.
 for(const set of new Set([...(g.pairs||[o]),i])){
   const panel=relicPanels[set]
   if(!panel)continue
   for(const [n,mods] of Object.entries(panel)){
     if(+n===4&&o!==set)continue
     for(const [key,value] of Object.entries(mods)){
       if(!Number.isFinite(value))throw Error('套装属性无效 '+set+' / '+key)
       result[key]=(result[key]||0)+value
     }
   }
 }
 if(result.spdPct)result.spd+=spd*result.spdPct
 return result
}
// Preserve effective white-stat coefficients across swaps.
function swapGear(spec,gear){
 const t=structuredClone(spec),kit=kits[t.id]
 if(!kit)return t
 if(t.gear.pairs||t.pieces?.some(p=>p?.subs)){
   for(const p of t.pieces)if(p){
     const kind=p.slot>=4?'inner':'outer'
     if(+gear[kind]>0&&gear[kind]!==t.gear[kind])p.set=gear[kind]
   }
   t.gear={...t.gear,...gear}
   return recompute(t)
 }
 const a=gearEffect(t.id,t.gear),z=gearEffect(t.id,gear)
 for(const [i,k]of ['hp','atk','def'].entries()){
   const flat=(t.pieces||initialPieces()).reduce((sum,x)=>sum+x[k],0),base=kit.white[i]
   const v=(t.stats[k]-flat)/(base+a[k])-a[k+'Pct']
   t.stats[k]=Math.max(1,+(flat+(base+z[k])*(v+z[k+'Pct'])).toFixed(5))
 }
 for(const k of ['spd','cd','cr','err','be','ehr','effectRes','healing','dmg','物理','火','冰','雷','风','量子','虚数'])if(z[k]!==a[k])t.stats[k]=Math.max(0,+((t.stats[k]||0)+(z[k]||0)-(a[k]||0)).toFixed(5))
 t.gear={...gear}
 return t
}
function validCone(r,gear){
 if(gear?.cone===''&&kits[r.id]?.srBlank)return gear.super===1
 const item=cones[gear?.cone]
 return !!(item&&item.path===r.path&&Number.isInteger(gear.super)&&item.params[gear.super-1])
}
function defaultBuild(r){
 const pieces=structuredClone(rolledSets[r.id]||[])
 const u={id:r.id,pieces,bonus:{},instance:'默认实例',stats:{...r.stats},rank:r.rank??0,traces:{...r.traces},gear:{...r.gear},
  tech:!!r.techName,hp:100,energy:r.start,state:{...r.state,good:r.path==='欢愉'?20:0}}
 return pieces.length?recompute(u):u
}
// The recommended starting cone and featured cone may differ. Keep the
// default build intact when a player loads the E2 or E6 signature preset.
function rankPreset(r,rank,title){
 const u=defaultBuild(r),cone=r.signature||r.featured
 const v=cone&&(cone!==u.gear.cone||u.gear.super!==1)
   ?swapGear(u,{...u.gear,cone,super:1}):u
 return {...v,rank:Math.min(rank,r.maxRank??r.rank??0),instance:title+(cone?'专武':'配装')}
}
function e2build(r){return rankPreset(r,2,'二魂')}
function fullBuild(r){return rankPreset(r,6,'满魂')}
const lineups=[
 ['水砂 · 戏浪',['1513','1512','1403','1409']],
 ['艾莲 · 连携',['1514','1515','1512','1409']],
 ['姬子 · 启行',['1510','1507','1512','1414']],
 ['遐蝶 · 记忆',['1407','1415','1413','1409']],
 ['流萤 · 击破',['1310','1321','1225','1222']],
 ['不死途 · 追击',['1504','1507','1512','1409']],
 ['火花 · 爻光',['1501','1502','1511','1503']],
 ['希儿 · 再现',['1102','1101','1106','1104']],
 ['银枝 · 黑塔',['1302','1013','1106','1105']],
 ['丹恒 · 穿透',['1002','1101','1106','1001']],
 ['绯英 · 欢愉',['1505','1502','1511','1503']],
 ['远坂凛 · 战技',['1508','1509','1512','1409']]
]
function openingCap(cfg,roster){
 const opening=cfg.team.reduce((sum,u)=>{
   const role=roster?roster[u.id]:typeof roles!=='undefined'&&roles?.get?roles.get(u.id):typeof catalog!=='undefined'?catalog[u.id]:null
   for(const grant of role?.openingSP||[]){
     if(grant.trace&&u.disabledTraces?.includes(grant.trace)||grant.rank>(u.rank||0))continue
     sum+=grant.amount
   }
   return sum
 },0)
 return cfg.spMax+opening+Math.max(0,...cfg.team.map(u=>u.gear?.cone==='23053'?Math.min(3,cfg.team.filter(a=>a.traces?.show).length):0))
}
const names=['左侧靶机','中心靶机','右侧靶机']
function dummy(i=0,amount=1){return {name:amount===3?names[i]:'训练靶机 '+(i+1),hp:1000000000,tough:0,level:82,speed:150,atk:Math.floor((amount-1)/2)===i?750:0,aoe:true,res:{all:0},weak:[]}}
function scenario(catalog){return {...structuredClone(stageDefaults),stageId:'training-3',globalSkills:{1506:true,1407:true,1511:true},team:lineups[0][1].map(id=>defaultBuild(catalog[id])),enemies:[0,1,2].map(i=>dummy(i,3)),preset:'三目标训练',sp:3,spMax:5,shared:{joy:0},limit:250,seed:'1',meanCrit:false,rates:{model:'pool',pool:28,pity:7,curve:[10.714,11.111,11.538,12,12.5,13.043,100],cap:3,sword:1,bomb:1,bean:1,lowSP:1,lowScore:1}}}

function globalOwner(team,id,registry){
 const role=u=>registry instanceof Map?registry.get(u.id):registry?.[u.id]
 return team.find(u=>u.id===id)??team.find(u=>role(u)?.prototypeId===id)??team.find(u=>role(u)?.globalSkillId===id)
}
function globalEnabled(cfg,id,registry){
 return cfg.globalSkills?.[id]??!!globalOwner(cfg.team,id,registry)
}
function catalogList(registry,defaults){
 return [...registry.values()].map(({id,name,prototypeId,identity,element,rank=0,path,coverage,globalSkill,globalSkillId,variantGlobal,techName,traces,kit,maxRank,stats,energy=0,start=0,state={},fields={},traceNodes,sourceFile,openingSP})=>({id,name,...(openingSP?{openingSP}:{}),...(prototypeId&&prototypeId!==id?{prototypeId}:{}),...(identity&&identity!==id?{identity}:{}),element,rank,path,coverage,traceNodes,sourceFile,...(globalSkillId?{globalSkillId,globalDescription:variantGlobal?.desc}:{}),globalSkill:globalSkill&&{name:globalSkill.name,desc:globalSkill.desc},techName,traces,gear:kit?.gear,signature:kit?.signature,featured:kit?.featured,maxRank,stats:{...defaults,...stats},energy,start,state,fields}))
}
