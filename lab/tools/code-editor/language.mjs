// The compiler is authoritative. The editor indexes incomplete statements too,
// so member completion still works after an unfinished dot or opening brace.
import {srBattleCatalog,srBattleHooks,srBattleFields,srBattleSystems,srBattleOptions,battleParameters} from './battle.mjs'
const aliases='引用 use 库 library 角色 role 命途 path 函数 fn 资源 resource 当 on 信号 signal 行动条 clock 初始 start 精度 precision 上限 cap 继承 extends 结束 stop 若 if 否则 else 发出 emit 令 let 重复 repeat 记为 as 遍历 for 属于 in 攻击 attack 排队 queue 优先级 priority 返回 return 入场 setup 被动 passive 可用 when 强化 enhanced 且 and 或 or 非 not 速度 speed 能量 energy 面板 stats 普攻 basic 战技 skill 强化战技 enhanced 终结技 ultimate 秘技 technique 属性 element 名称 name 说明 coverage 技能参数 skillColumn 基础属性 baseStats 小行迹 minor 成长 scaling 参数 paramValue 修正 override 加级 boost 公开 export 额外能力 trace 星魂 eidolon 天赋 talent 状态 status 持续 turns 真 true 假 false 数值 num 文本 text 布尔 bool 单位 unit 单位组 group 数列 numbers'.split(' ')
aliases.push(...'联动身份 identity 战斗规则 battle 响应 hook 数据 data 系统 system 欢愉技 show 忆灵技 memoSkill 忆灵天赋 memoTalent 循环 while 继续 continue 跳出 break 删除 delete 尝试 try 最终 finally 空值 null 未定义 undefined 读取 get'.split(' '))
aliases.push(...'光锥 lightcone 遗器套装 relicSet 部位 slot 外圈 outer 内圈 inner 描述 description 叠影 rank 常驻 panel 叠影参数 rankParam'.split(' '))
const keys=new Map([['如果','if'],['次','times'],['套装','relicSet']])
const zh=new Map()
for(let i=0;i<aliases.length;i+=2){
  keys.set(aliases[i],aliases[i+1]); keys.set(aliases[i+1],aliases[i+1])
  zh.set(aliases[i+1],aliases[i])
}
export const keywords=new Set(keys.keys())
const types={num:'数值',text:'文本',bool:'布尔',unit:'单位',group:'单位组',numbers:'数列',void:'无返回值',status:'状态',attack:'攻击事件',hit:'伤害事件',turn:'回合事件',actor:'行动者',move:'招式事件',entry:'入场事件',gain:'回能事件',statusEvent:'状态变化事件',resourceEvent:'资源变化事件',targetEvent:'指定目标事件',spEvent:'战技点事件',kill:'击杀或击破事件',hurt:'受击事件',heal:'治疗事件',resolved:'结算事件',loss:'生命流失事件',enemyAttack:'敌方攻击事件',leave:'离场事件',round:'轮次事件',spent:'消耗事件'}
Object.assign(types,{controlEvent:'受控前事件',incomingEvent:'受击前事件',lethalEvent:'致命伤害事件'})
const idPattern=/^[\p{L}_][\p{L}\p{N}_]*$/u
export const ident=/^[\p{L}_][\p{L}\p{N}_]*/u
const normalized={fn:'fn',signal:'signal',resource:'resource',scaling:'scale',paramValue:'constant',status:'status'}
const categories={fn:'函数',signal:'信号',resource:'资源',scale:'成长',constant:'常量',status:'状态',local:'局部',param:'参数',event:'事件',field:'成员',ref:'内置',api:'函数',module:'模块'}
const icons={fn:'function',signal:'event',event:'event',resource:'constant',constant:'constant',scale:'constant',status:'class',param:'variable',local:'variable',api:'function',field:'property',ref:'variable',module:'namespace'}
const elements=['冰','火','雷','风','物理','量子','虚数']
const tags=['普攻','战技','终结技','追加攻击','秘技','忆灵技','欢愉技']
const doc={
  self:'事件中的自身始终指当前脚本所属的角色。',
  energyPaid:'本次终结技实际支付的能量。可用于区分多档技能。',
  attackStart:'每次攻击开始时触发。攻击类别由攻击声明指定。',
  attackEnd:'每次攻击结束时触发一次，目标集可能含死亡目标。可用存活筛选。',
  damage:'逐段触发。可读取当前目标、伤害值与伤害类型。',
  moveEnd:'招式执行完毕。与单次攻击结束的时点分开。',
  main:'按当前手动指令或战斗策略取得主要敌人。',
  at:'下标从 0 开始。对可能为空的目标先判断存在。',
  pick:'按种子抽取一个目标，空列表可能取不到单位。',
  gainEnergy:'默认参与能量恢复效率计算。固定为真时只恢复指定数值。',
  deal:'倍率可写 120%。攻击类别独立于伤害类型，后者可用具名参数指定。',
  pay:'支付本次战技的资源。施放战技和支付战技点分别处理。',
  buff:'持续时间以回合计，百分比类增益填百分点。转化输出请标记转化为真。',
  bonus:'用于被动计算。百分比类属性填百分点，例如暴击率提高 10 填 10。',
  convertible:'只读取允许转化的属性部分，避免转化数值被再次使用。',
  living:'筛出生命大于零的目标，保留排列顺序。',
  resourceChange:'资源写入后实际数值有变化时同步触发。可读取原值、现值、溢出和资源归属。',
  precision:'可选 0 至 6 位小数。省略时只接受整数。',
  statusStacks:'读取已定义状态的当前层数。',
  applyStatus:'第二项使用状态的定义名，无需双引号。',
  advance:'以百分点调整行动进度。提前 25% 填 25。'
}
const batch={fn:'函数声明',on:'监听事件',passive:'被动属性',basic:'普攻规则',skill:'战技规则',ultimate:'终结技规则',enhanced:'强化战技规则',resource:'计数资源',signal:'跨文件信号',status:'叠层状态',attack:'独立攻击',queue:'排队追击',for:'遍历目标',if:'条件分支',repeat:'重复执行',let:'定义变量',emit:'发出信号'}
const paramText=(p,en)=>which(p.names,en)+(p.optional?'?':'')+(p.type&&p.type!=='?'?': '+typeName(p.type,en):'')
const descFor=(s,en)=>s.params?.map(p=>paramText(p,en)).join(', ')
const key=t=>t?.kind==='word'?keys.get(t.v)||t.v:null
const typeName=(t,en)=>en?t:(Object.hasOwn(types,t)?types[t]:t)
const which=(names,en)=>names?.[en?names.length-1:0]||''
const labelFor=(s,en)=>which(s.names,en)
function pairs(map,k){
  const values=new Map()
  for(const [alias,raw] of map||[]){
    let x=values.get(raw)
    if(!x){
      x={...raw,k,names:[],pos:null}
      if(k==='event')x.params=raw.types.map(t=>({names:['本次','event'],type:t}))
      values.set(raw,x)
    }
    x.names.push(alias)
  }
  return [...values.values()]
}
function byName(items){return new Map(items.flatMap(x=>x.names.map(n=>[n,x])))}
function buildRegistry(api,hints={}){
  const fields=new Map([...api.fields].map(([type,f])=>[type,byName(pairs(f,'field'))]))
  const attrs=[]
  const statAliases=new Map()
  for(const [alias,canonical] of Object.entries(api.stats)){
    if(!statAliases.has(canonical))statAliases.set(canonical,new Set([canonical]))
    statAliases.get(canonical).add(alias)
  }
  for(const names of statAliases.values()){
    const zh=[...names].reverse().find(n=>/\p{Script=Han}/u.test(n))
    const en=[...names].find(n=>/^[a-zA-Z_]/.test(n))
    if(zh&&en)attrs.push([zh,en])
  }
  const events=pairs(api.events,'event')
  for(const event of events){
    const type=event.params[0]?.type
    if(fields.has(type))event.members=[...new Set(fields.get(type).values())]
  }
  const documented=items=>{
    for(const item of items){
      const name=item.names.at(-1)
      if(Object.hasOwn(hints,name))item.description=hints[name]
    }
    return byName(items)
  }
  return {fields,attrs,methods:documented(pairs(api.methods,'api')),events:documented(events),refs:documented(pairs(api.refs,'ref'))}
}
const scanPattern=/[ \t\u3000]+|\r?\n|\/\/[^\n]*|"(?:[^"\\\r\n]|\\.)*"?|[0-9]+(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?%?|[\p{L}_][\p{L}\p{N}_]*|\.\.\.|\?\?=|\?\?|\?\.|->|!=|==|<=|>=|\+=|-=|\*=|\/=|%=|\+\+|--|./gu
const dot=t=>t?.v==='.'||t?.v==='?.'
function battleRegistry(catalog,attrs,api,hooks,hints){
  function list(rows=[],owner){
    return byName(rows.map(([name,args,type,description])=>({
      names:[name],k:args==null?'field':'api',type,description,owner,
      params:battleParameters(owner,name,args)?.map(p=>({names:[p.name],optional:p.optional,hint:p.hint,type:'?'}))
    })))
  }
  const fields=new Map([
    ['battle',list(catalog.b,'b')],['actor',list(catalog.u,'u')],
    ['panel',list(attrs.map(([cn,en])=>[en,null,'num',cn]))],
    ['math',list('abs min max round trunc floor ceil sign sqrt'.split(' ').map(k=>[k,'value','num']))]
  ])
  for(const [key,values] of Object.entries(srBattleFields))
    fields.set(key,list(values.map(([name,type,description])=>[name,null,type,description])))
  const standard=new Map()
  for(const [alias,event] of api.events){
    if(!standard.has(event.key))standard.set(event.key,{detail:'标准事件 · '+alias})
    if(hints?.[alias])standard.get(event.key).note=hints[alias]
  }
  return {fields,standard,hooks,attrs:[],refs:byName([{k:'ref',names:['Math'],type:'math'}]),methods:list(catalog.global,'global'),events:new Map()}
}
function eventLiteral(ts,t){
  if(!t||t.kind!=='string'||!t.block?.battle)return
  const i=t.i
  if(t.block.systemRecord){
    let j=i-1
    while(j>t.block.i&&[','].includes(ts[j]?.v)&&ts[j-1]?.kind==='string')j-=2
    if(ts[j]?.v==='['&&ts[j-1]?.v===':'&&ts[j-2]?.v==='events')return 'check'
  }
  if(ts[i-1]?.v==='('&&ts[i-2]?.v==='emit'&&dot(ts[i-3]))return 'emit'
  const comparison=pos=>['==','!='].includes(ts[pos]?.v)
  const matches=pos=>['event','事件'].includes(ts[pos]?.v)
  if((comparison(i-1)&&matches(i-2))||(comparison(i+1)&&matches(i+2)))return 'check'
}
// This scanner accepts incomplete statements. The checker validates the
// finished declarations. Each battle block owns its symbols and role fields.
function indexBattle(ts,t){
  const i=t.i,b=t.block,word=ts[i+1],k=key(t)
  if(t.v==='{'&&b.depth===1&&key(ts[i-1])==='battle'){
    t.scope='battle'
    t.battle={root:t,defs:new Map(),role:new Map(),state:new Map()}
    return true
  }
  const battle=b.battle
  if(!battle)return false
  const direct=b===battle.root
  if(t.v==='{'){
    t.battle=battle
    if(direct&&key(ts[i-(ts[i-1]?.kind==='string'?2:1)])==='system')t.systemRecord=true
  }
  if(t.kind!=='word'||dot(ts[i-1]))return true
  if(direct&&k==='data'&&word?.kind==='word'){
    battle.role.set(word.v,{names:[word.v],k:'field',pos:word})
    const open=ts[i+3]
    if(word.v==='state'&&open?.v==='{'){
      for(let j=open.i+1;j<(open.pair??ts.length);j++){
        const p=ts[j]
        if(p.block===open&&p.kind==='word'&&ts[j+1]?.v===':'&&['{',','].includes(ts[j-1]?.v))
          battle.state.set(p.v,{names:[p.v],k:'field',pos:p,description:'初始状态'})
      }
    }
  }
  if(k==='let'&&word?.kind==='word')b.locals.push({k:'local',names:[word.v],pos:word,expression:ts[i+2]?.v==='='?i+3:null})
  if(k==='fn'||k==='hook'){
    const named=word?.kind==='word',paren=ts[i+(named?2:1)]
    if(paren?.v!=='(')return true
    const body=ts[paren.pair+1],params=[]
    // Callback parameters can be freely renamed. Use their actual position
    // before falling back to the names conventional in native helper functions.
    const callback=k==='hook'&&Object.hasOwn(srBattleHooks,word.v)?word.v:
      !named&&ts[i-1]?.v===':'&&['ready','run','prefer'].includes(ts[i-2]?.v)?'move':null
    const method=!named&&b.systemRecord&&ts[i-1]?.v===':'?ts[i-2]?.v:null
    const customDamage=!named&&ts[i-1]?.v===','&&ts[i-3]?.v==='('&&ts[i-4]?.v==='registerDamage'&&dot(ts[i-5])
    const signature=method&&Object.hasOwn(srBattleSystems,method)?srBattleSystems[method][2]||[]:
      customDamage?['battle','hit']:callback==='modifyHit'?['battle','actor','hit']:
      ['modifiers','share'].includes(callback)?['battle','actor','actor','panel']:callback?['battle','actor']:[]
    const max=paren.pair??Math.min(ts.length,i+100)
    for(let j=paren.i+1;j<max;j++){
      const p=ts[j]
      if(p.kind==='word'){
        const type=signature[params.length]||({b:'battle',u:'actor',v:'actor',e:'foe',p:'panel'})[p.v]
        const arg={k:'param',pos:p,names:[p.v],optional:ts[j+1]?.v==='=',type:type||'?'}
        params.push(arg)
        body?.locals?.push(arg)
      }
      while(j<max&&ts[j].v!==',')j=ts[j].pair>j?ts[j].pair+1:j+1
    }
    if(named){
      const sym={names:[word.v],k:'fn',pos:word,params,hook:k==='hook',description:k==='hook'?'角色方法':'战斗函数'}
      if(direct)(k==='hook'?battle.role:battle.defs).set(word.v,sym)
      else b.locals.push(sym)
    }
  }
  if((k==='for'||k==='as')&&word?.kind==='word'){
    for(let j=i+2;j<Math.min(i+80,ts.length);j++){
      const p=ts[j]
      if(p.v==='}')break
      if(p.v==='{'){
        p.locals.push({k:'local',pos:word,names:[word.v],type:k==='as'?'num':word.v==='e'?'foe':'actor',iterable:k==='for'?i+3:null})
        break
      }
    }
  }
  return true
}
function scan(file,source){
  const ts=[],notes=[],stack=[],imports=[]
  let line=1,base=0,block=null,root=null,parent=null,origin=null
  for(const m of source.matchAll(scanPattern)){
    if(ts.length>=30000)break // Mirror the compiler's token limit for malformed imports.
    const v=m[0],from=m.index,to=from+v.length
    if(v.endsWith('\n')){line++;base=to;continue}
    if(/^\s/u.test(v))continue
    if(v.startsWith('//')){notes.push({from,to});continue}
    const kind=v[0]==='"'?'string':idPattern.test(v)?'word':/^\d/.test(v)?'number':'symbol'
    const i=ts.length
    const token={i,v,kind,from,to,line,col:from-base+1,file,block}
    if(v==='{'||v==='('||v==='['){
      stack.push(token)
      if(v==='{'){block=token;token.locals=[];token.depth=(token.block?.depth||0)+1}
    }else if(v==='}'||v===')'||v===']'){
      const opening=v==='}'?'{':v===']'?'[':'('
      // A missing ')' should not leak local definitions into the next function.
      while(stack.length&&stack.at(-1).v!==opening&&v==='}')stack.pop()
      if(stack.at(-1)?.v===opening){
        const open=stack.pop()
        open.pair=i;token.pair=open.i
        if(v==='}')block=open.block
      }
    }
    if(!token.block&&kind==='word'){
      const prev=key(ts[i-1])
      if(prev==='use')imports.push(v)
      if(prev==='extends')parent=v
      if(['role','library','path'].includes(prev)&&!root)root={kind:prev,name:v,pos:token}
    }
    if(!token.block&&kind==='string'&&key(ts[i-1])==='extends')origin=v.slice(1,-1)
    ts.push(token)
  }
  const defs=new Map()
  for(const t of ts){
    const i=t.i,k=key(t),b=t.block,word=ts[i+1]
    if(t.v==='{'&&t.depth===1)t.scope='module'
    if(b&&indexBattle(ts,t))continue
    if(!b||t.kind!=='word')continue
    if(b.depth===1&&Object.hasOwn(normalized,k)&&word?.kind==='word'){
      const kind=normalized[k]
      let description='',type=kind==='status'?'status':'num',params
      if(kind==='fn'||kind==='signal'){
        params=[]
        const par=ts[i+2]
        if(par?.v==='('){
          for(let j=i+3;j<(par.pair??Math.min(ts.length,i+80));j+=4){
            if(ts[j+1]?.v!==':')break
            params.push({names:[ts[j].v],type:key(ts[j+2])||'?',pos:ts[j]})
          }
        }
        const end=par?.pair
        type=ts[end+1]?.v==='->'?key(ts[end+2])||'void':'void'
      }
      if(kind==='resource'||kind==='status')description='上限 '+(ts[i+3]?.v||'?')+(key(ts[i+4])==='turns'?' · '+ts[i+5]?.v+' 回合':'')
      if(kind==='resource'){
        for(const j of [i+4,i+6]){
          if(!['start','precision'].includes(key(ts[j])))break
          description+=' · '+(key(ts[j])==='precision'?'小数位 ':'初始 ')+(ts[j+1]?.v||'0')
        }
      }
      if(kind==='constant')description='默认值 '+(ts[i+3]?.v||'?')
      const sym={names:[word.v],k:kind,type,description,params,pos:word,mode:type==='void'?'write':'read'}
      defs.set(word.v,sym)
    }
    if(k==='let'&&word?.kind==='word'&&ts[i+2]?.v==='=')b.locals.push({k:'local',names:[word.v],pos:word,expression:i+3})
  }
  for(const t of ts){
    if(t.v!=='{'||!t.block||t.battle)continue
    const i=t.i
    const prev=ts[i-2]?.v==='->'?ts[i-3]:ts[i-1]
    if(prev?.v===')'&&prev.pair!=null){
      const kind=key(ts[prev.pair-2]),name=ts[prev.pair-1]?.v
      if(kind==='on'||kind==='fn'||key(ts[prev.pair-1])==='passive'){
        t.scope=kind==='fn'?'fn':kind==='on'?'on':'passive'
        const def=defs.get(name)
        t.owner=name
        if(t.scope==='fn')t.mode=def?.mode
        for(let j=prev.pair+1,n=0;j<prev.i;j++,n++){
          if(ts[j].kind!=='word')break
          const param={k:'param',names:[ts[j].v],pos:ts[j],type:'unit'}
          if(t.scope==='fn')param.type=def?.params?.[n]?.type
          if(t.scope==='on'){param.signal=name;param.index=n;param.type=null}
          t.locals.push(param)
          j+=t.scope==='fn'?3:1
        }
        continue
      }
    }
    // Keywords for the enclosing declaration. Strings, comments and nested
    // calls do not participate in scope lookup.
    if(key(ts[i-3])==='scaling'){t.scope='scaling';continue}
    for(let j=i-1;j>=Math.max(0,i-120);j--){
      const p=ts[j],k=key(p)
      if(p.v==='{'||p.v==='}')break
      if(p.v===')'&&p.pair!=null){j=p.pair;continue}
      if(['talent','trace','eidolon','technique'].includes(k)){t.scope='section';t.section=k;break}
      if(['lightcone','relicSet','rank','panel'].includes(k)&&root?.kind==='library'){t.scope=k;break}
      if(['stats','baseStats','skillColumn','scaling'].includes(k)){t.scope=k;break}
      if(k==='status'){t.scope='status';break}
      if(['for','as'].includes(k)&&ts[j+1]?.kind==='word'){
        const q=ts[j+1]
        t.locals.push({k:'local',pos:q,names:[q.v],type:k==='for'?'unit':'num'})
        break
      }
      if(['if','else','setup','basic','skill','ultimate','enhanced','queue','attack','clock','repeat'].includes(k)){t.scope=k;break}
    }
  }
  const id=root?.kind==='role'?ts[root.pos.i+1]?.v.slice(1,-1):null
  const events=[]
  for(const t of ts){
    const kind=eventLiteral(ts,t)
    if(kind&&t.v.endsWith('"')&&t.v.length>2)events.push({kind,name:t.v.slice(1,-1),pos:t})
  }
  const blockRoot=ts.find(t=>t.scope==='battle')
  const battleExports=root?.kind==='library'?blockRoot?.battle.defs:null
  return {file,source,ts,defs,root,parent,imports,notes,origin,id,events,battleExports,hasBattle:!!blockRoot}
}
function lastBefore(items,pos){
  let lo=0,hi=items.length
  while(lo<hi){const mid=(lo+hi)>>1;if(items[mid].from<pos)lo=mid+1;else hi=mid}
  return items[lo-1]
}
function scopeAt(ts,pos){
  const prev=lastBefore(ts,pos)
  if(prev?.v==='{')return prev
  if(prev?.v==='}')return prev.block?.block
  return prev?.block
}
const itemType=type=>({actors:'actor',foes:'foe',buffs:'buff'})[type]
function expressionType(ts,i,ctx,depth=0){
  if(depth>24)return
  const t=ts[i]
  if(!t)return
  let type
  if(t.v==='('){type=expressionType(ts,i+1,ctx,depth+1);i=t.pair??i}
  else if(t.kind==='word'&&ts[i+1]?.v==='('){type=ctx.get(t.v)?.type;i=ts[i+1].pair??i}
  else if(t.kind==='string')type='text'
  else if(t.kind==='number')type='num'
  else if(['true','false','not'].includes(key(t)))type='bool'
  else type=ctx.get(t.v)?.type
  while(type){
    if(ctx.battle&&ts[i+1]?.v==='['&&ts[i+1].pair!=null){
      type=itemType(type);i=ts[i+1].pair;continue
    }
    if(!dot(ts[i+1])||!ts[i+2])break
    type=ctx.registry.fields.get(type)?.get(ts[i+2].v)?.type;i+=2
    if(ts[i+1]?.v==='('&&ts[i+1].pair!=null)i=ts[i+1].pair
  }
  return type
}
function beforeDot(ts,i,ctx,depth=0){
  if(depth>24||!ts[i])return
  const t=ts[i]
  if(ctx.battle&&t.v===']'&&t.pair!=null)return itemType(beforeDot(ts,t.pair-1,ctx,depth+1))
  if(t.v===')'&&t.pair!=null){
    if(dot(ts[t.pair-2]))return beforeDot(ts,t.pair-1,ctx,depth+1)
    return ctx.get(ts[t.pair-1]?.v)?.type??expressionType(ts,t.pair+1,ctx,depth+1)
  }
  if(dot(ts[i-1]))return ctx.registry.fields.get(beforeDot(ts,i-2,ctx,depth+1))?.get(t.v)?.type
  return ctx.get(t.v)?.type
}
function nearSymbol(ts,i,ctx){
  if(ctx.battle&&key(ts[i-1])==='hook')return ctx.registry.fields.get('role').get(ts[i]?.v)
  return dot(ts[i-1])?ctx.registry.fields.get(beforeDot(ts,i-2,ctx))?.get(ts[i].v):ctx.get(ts[i]?.v)
}
function traceParameter(ts,w,ctx){
  const i=w.i
  if(key(w)==='skillColumn'&&ts[i+1]?.kind==='string'&&ts[i+2]?.kind==='number')
    return [ts[i+1].v.slice(1,-1),Number(ts[i+2].v)]
  if(!ctx.battle||ts[i+1]?.v!=='(')return
  function lookup(j){
    if(ts[j]?.v!=='param'||!dot(ts[j-1])||ts[j-2]?.v!=='u'||ts[j+2]?.kind!=='string'||ts[j+4]?.kind!=='string')return
    return ts[j+4].v.slice(1,-1)
  }
  const code=lookup(i)
  if(code){
    if(ts[i+5]?.v===')')return [code,0]
    if(ts[i+6]?.kind==='number'&&[')',','].includes(ts[i+7]?.v))return [code,Number(ts[i+6].v)]
    return
  }
  // Only follow an exact one-argument forwarding closure. In particular,
  // p(3) cannot be assumed to use column 3 if the helper applies an offset.
  const j=ctx.local.get(w.v)?.expression
  if(j==null||ts[i+2]?.kind!=='number'||ts[i+3]?.v!==')'||key(ts[j])!=='fn')return
  if(ts[j+1]?.v!=='('||ts[j+2]?.kind!=='word'||ts[j+3]?.v!==')'||ts[j+4]?.v!=='{'||key(ts[j+5])!=='return')return
  const alias=lookup(j+8)
  if(alias&&ts[j+14]?.v===ts[j+2].v&&ts[j+15]?.v===')'&&ts[j+16]?.v==='}')return [alias,Number(ts[i+2].v)]
}
function context(index,registry,pos,project){
  const ts=index.ts,scope=scopeAt(ts,pos),defs=new Map(),visited=new Set(),ancestors=[]
  function install(m,withImports){
    if(!m||visited.has(m))return
    visited.add(m)
    if(withImports){
      install(m.origin?project.native.get(m.origin):project.get(m.parent),true)
      for(const name of m.imports)install(project.get(name),false)
    }
    for(const [name,d] of m.defs)defs.set(name,d)
  }
  const battle=scope?.battle
  if(battle){
    const fields=new Map(registry.battle.fields)
    fields.set('state',battle.state)
    const role=new Map(fields.get('role'))
    for(const [name,sym] of battle.role){
      const label=sym.hook&&Object.hasOwn(registry.battle.hooks,name)?registry.battle.hooks[name]:null
      role.set(name,label?{...sym,description:'引擎回调 · '+label}:sym)
    }
    fields.set('role',role)
    registry={...registry.battle,fields}
    for(const library of index.imports)for(const [name,sym] of project.get(library)?.battleExports||[]){
      defs.set(name,{...sym,description:'战斗函数 · '+library})
    }
    for(const [name,sym] of battle.defs)defs.set(name,sym)
  }else install(index,true)
  const local=new Map(),get=name=>local.get(name)||defs.get(name)||registry.refs.get(name)||registry.methods.get(name)||registry.events.get(name)
  const ctx={registry,local,defs,get,ts,scope,project,index,battle}
  let mode='write'
  for(let b=scope;b;b=b.block)ancestors.unshift(b)
  for(const b of ancestors){
    if(b.scope==='passive')mode='passive'
    if(b.mode)mode=b.mode
    for(const s of b.locals){
      if(s.pos.from>pos)continue
      let type=s.type
      if(s.signal)type=(registry.events.get(s.signal)||defs.get(s.signal))?.params?.[s.index]?.type
      if(s.expression!=null)type=expressionType(ts,s.expression,ctx)
      if(s.iterable!=null)type=itemType(expressionType(ts,s.iterable,ctx))||type
      local.set(s.names[0],{...s,type})
    }
  }
  return {...ctx,mode}
}
function callAt(ts,pos,ctx){
  let prev=lastBefore(ts,pos),j=prev?.i
  for(let i=j;i>=0&&j-i<450;i--){
    const token=ts[i]
    if([')',']','}'].includes(token.v)&&token.pair!=null){i=token.pair;continue}
    if(token.v==='{'||token.v==='}')break
    if(token.v!=='(')continue
    const target=ts[i-1],method=nearSymbol(ts,i-1,ctx)
    if(!target||!method?.params?.length||['fn','signal','on','hook'].includes(key(ts[i-2])))continue
    let start=i+1,slot=0,named=false,current=null
    const used=new Set()
    for(let n=i+1;n<=j;n++){
      const x=ts[n]
      if(['(','[','{'].includes(x.v)){if(x.pair<=j)n=x.pair;else break;continue}
      if(x.v===':'&&start===n-1){
        const index=method.params.findIndex(p=>p.names.includes(ts[n-1].v))
        if(index>=0){named=true;current=index}
      }
      if(x.v===','){
        used.add(current??slot);slot++;current=null;start=n+1
      }
    }
    return {target,method,start,slot:current??slot,named,used,insideValue:current!=null}
  }
}
function cursorWord(ts,pos){
  const t=lastBefore(ts,pos)
  if(t?.kind==='word'&&t.to>=pos)return t
  return ts[(t?.i??-1)+1]?.from===pos?ts[(t?.i??-1)+1]:null
}
function describe(s,en){
  const arg=descFor(s,en),type=s.type&&s.type!=='void'?' → '+typeName(s.type,en):''
  const note=s.description||(['api','event','ref'].includes(s.k)&&Object.hasOwn(doc,s.names.at(-1))?doc[s.names.at(-1)]:'')
  return {
    signature:(s.owner&&s.owner!=='global'?s.owner+'.':'')+labelFor(s,en)+(arg==null?'':'('+arg+')')+type,
    detail:[categories[s.k],s.names.length>1?labelFor(s,!en):'',s.pos?(s.pos.builtin?'内置 · ':'')+s.pos.file+' · '+s.pos.line:''].filter(Boolean).join('   '),
    note:[note,s.members?.map(x=>'.'+labelFor(x,en)).join('  ')].filter(Boolean).join('\n'),
    target:s.pos?.builtin?null:s.pos||null
  }
}


function templates(en){
  // Snippets use Tab stops and only documented language constructs.
  const rows=[
    ['role','角色 #{1:新角色} "#{2:custom}" {\n\t命途 "#{3:智识}"\n\t属性 "#{4:冰}"\n\t能量 100 初始 50\n\t面板 {生命: 3000, 攻击力: 2600, 防御力: 950, 速度: 130, 暴击率: 65, 暴击伤害: 130}\n\n\t普攻 "#{5:起笔}" {\n\t\t攻击 "普攻" { 伤害(主目标(), #{6:100%}, "#{5:起笔}", 削韧: 10) }\n\t\t恢复战技点(1)\n\t\t恢复能量(自身, 20)\n\t}\n\t#{0}\n}','role #{1:NewRole} "#{2:custom}" {\n\tpath "#{3:智识}"\n\telement "#{4:冰}"\n\tenergy 100 start 50\n\tstats {hp: 3000, atk: 2600, def: 950, spd: 130, cr: 65, cd: 130}\n\n\tbasic "#{5:Basic}" {\n\t\tattack "普攻" { deal(main(), #{6:100%}, "#{5:Basic}", breakPower: 10) }\n\t\tgainSP(1)\n\t\tgainEnergy(self, 20)\n\t}\n\t#{0}\n}'],
    ['library','库 #{1:辅助库} {\n\t#{0}\n}','library #{1:Helpers} {\n\t#{0}\n}'],
    ['path','命途 #{1:新命途} {\n\t#{0}\n}','path #{1:NewPath} {\n\t#{0}\n}'],
    ['rolePath','命途 "#{1:智识}"','path "#{1:智识}"'],
    ['lightcone','光锥 "#{1:90001}" "#{2:新光锥}" {\n\t命途 "#{3:智识}"\n\t基础属性 {生命: 1000, 攻击力: 500, 防御力: 400}\n\t描述 "#{4:装备者攻击力提高#1[i]%。}"\n\t常驻 {攻击百分比: 叠影参数 1}\n\t叠影 1 {10%}\n\t叠影 2 {12.5%}\n\t叠影 3 {15%}\n\t叠影 4 {17.5%}\n\t叠影 5 {20%}\n}','lightcone "#{1:90001}" "#{2:New Light Cone}" {\n\tpath "#{3:智识}"\n\tbaseStats {hp: 1000, atk: 500, def: 400}\n\tdescription "#{4:Increases ATK by #1[i]%.}"\n\tpanel {atkPct: rankParam 1}\n\trank 1 {10%}\n\trank 2 {12.5%}\n\trank 3 {15%}\n\trank 4 {17.5%}\n\trank 5 {20%}\n}'],
    ['relicSet','遗器套装 "#{1:801}" "#{2:新套装}" {\n\t部位 内圈\n\t常驻 2 {攻击百分比: 12%}\n\t描述 "2件 #{3:装备者攻击力提高12%。}"\n}','relicSet "#{1:801}" "#{2:Planar Set}" {\n\tslot inner\n\tpanel 2 {atkPct: 12%}\n\tdescription "2件 #{3:ATK increases by 12%.}"\n}'],
    ['conePanel','常驻 {攻击百分比: 叠影参数 #{1:1}}','panel {atkPct: rankParam #{1:1}}'],
    ['setPanel','常驻 #{1:2} {攻击百分比: #{2:12%}}','panel #{1:2} {atkPct: #{2:12%}}'],
    ['coneStats','基础属性 {生命: #{1:1000}, 攻击力: #{2:500}, 防御力: #{3:400}}','baseStats {hp: #{1:1000}, atk: #{2:500}, def: #{3:400}}'],
    ['rank','叠影 #{1:1} {#{2:10%}}','rank #{1:1} {#{2:10%}}'],
    ['description','描述 "#{1:效果说明}"','description "#{1:Effect}"'],
    ['name','名称 "#{1:角色名}"','name "#{1:Display Name}"'],
    ['element','属性 "#{1:冰}"','element "#{1:冰}"'],
    ['identity','联动身份 "#{1:1002}"','identity "#{1:1002}"'],
    ['coverage','说明 "#{1:机制说明}"','coverage "#{1:Notes}"'],
    ['minor','小行迹 "#{1:速度 I}" 速度 #{2:2}','minor "#{1:Speed I}" spd #{2:2}'],
    ['baseStats','基础属性 {生命: #{1:1000}, 攻击力: #{2:600}, 防御力: #{3:450}, 速度: #{4:100}}','baseStats {hp: #{1:1000}, atk: #{2:600}, def: #{3:450}, spd: #{4:100}}'],
    ['export','公开 函数 #{1:应答}(#{2:数额}: 数值) {\n\t#{0}\n}','export fn #{1:respond}(#{2:amount}: num) {\n\t#{0}\n}'],
    ['use','引用 #{1:战斗}','use #{1:Combat}'],
    ['fn','函数 #{1:按比例}(#{2:比例}: 数值) -> 数值 {\n\t返回 #{2:比例} * #{3:100%}\n}','fn #{1:scaleBy}(#{2:factor}: num) -> num {\n\treturn #{2:factor} * #{3:100%}\n}'],
    ['resource','资源 #{1:蓄力} 上限 #{2:3} 初始 #{3:0}','resource #{1:charge} cap #{2:3} start #{3:0}'],
    ['status','状态 #{1:星火} 上限 #{2:3} 持续 #{3:2} { 增伤: #{4:10} }','status #{1:Spark} cap #{2:3} turns #{3:2} { dmg: #{4:10} }'],
    ['signal','信号 #{1:共鸣}(#{2:数量值}: 数值)','signal #{1:pulse}(#{2:amount}: num)'],
    ['on','当 #{1:攻击结束}(本次) {\n\t若 本次.单位 == 自身 { #{0} }\n}','on #{1:attackEnd}(event) {\n\tif event.unit == self { #{0} }\n}'],
    ['passive','被动(目标) {\n\t若 目标 == 自身 { 提高("#{1:速度}", #{2:10}) }\n}','passive(target) {\n\tif target == self { bonus("#{1:spd}", #{2:10}) }\n}'],
    ['setup','入场 {\n\t#{0}\n}','setup {\n\t#{0}\n}'],
    ['basic','普攻 "#{1:普攻}" {\n\t攻击 "普攻" { 伤害(主目标(), #{2:100%}, "#{1:普攻}", 削韧: 10) }\n\t恢复战技点(1)\n\t恢复能量(自身, 20)\n}','basic "#{1:Basic}" {\n\tattack "普攻" { deal(main(), #{2:100%}, "#{1:Basic}", breakPower: 10) }\n\tgainSP(1)\n\tgainEnergy(self, 20)\n}'],
    ['skill','战技 "#{1:战技}" {\n\t支付战技点()\n\t攻击 "战技" { 伤害(主目标(), #{2:200%}, "#{1:战技}", 削韧: 20) }\n\t恢复能量(自身, 30)\n}','skill "#{1:Skill}" {\n\tpay()\n\tattack "战技" { deal(main(), #{2:200%}, "#{1:Skill}", breakPower: 20) }\n\tgainEnergy(self, 30)\n}'],
    ['ultimate','终结技 "#{1:终结技}" {\n\t攻击 "终结技" {\n\t\t遍历 敌人 属于 敌方全体 { 伤害(敌人, #{2:240%}, "#{1:终结技}", 削韧: 20) }\n\t}\n\t恢复能量(自身, 5)\n}','ultimate "#{1:Ultimate}" {\n\tattack "终结技" {\n\t\tfor e in enemies { deal(e, #{2:240%}, "#{1:Ultimate}", breakPower: 20) }\n\t}\n\tgainEnergy(self, 5)\n}'],
    ['enhanced','强化战技 "#{1:强化战技}" 可用 #{2:假} {\n\t攻击 "战技" 强化 { 伤害(主目标(), #{3:250%}, "#{1:强化战技}", 削韧: 20) }\n\t#{0}\n}','enhanced "#{1:Enhanced}" when #{2:false} {\n\tattack "战技" enhanced { deal(main(), #{3:250%}, "#{1:Enhanced}", breakPower: 20) }\n\t#{0}\n}'],
    ['clock','行动条 "#{1:召唤}" 速度 #{2:120} {\n\t#{0}\n}','clock "#{1:Summon}" speed #{2:120} {\n\t#{0}\n}'],
    ['talent','天赋 "#{1:天赋}" {\n\t#{0}\n}','talent "#{1:Talent}" {\n\t#{0}\n}'],
    ['technique','秘技 "#{1:秘技}" {\n\t入场 { #{0} }\n}','technique "#{1:Technique}" {\n\tsetup { #{0} }\n}'],
    ['trace','额外能力 "#{1:行迹}" {\n\t#{0}\n}','trace "#{1:Trace}" {\n\t#{0}\n}'],
    ['eidolon','星魂 #{1:1} "#{2:星魂}" {\n\t#{0}\n}','eidolon #{1:1} "#{2:Eidolon}" {\n\t#{0}\n}'],
    ['scaling','成长 #{1:普攻倍率} 普攻 {50%, 60%, 70%, 80%, 90%, 100%, 110%}','scaling #{1:basicRatio} basic {50%, 60%, 70%, 80%, 90%, 100%, 110%}'],
    ['paramValue','参数 #{1:倍率} = #{2:100%}','paramValue #{1:ratio} = #{2:100%}'],
    ['override','修正 #{1:倍率} = #{2:150%}','override #{1:ratio} = #{2:150%}'],
    ['boost','加级 #{1:战技} #{2:2}','boost #{1:skill} #{2:2}'],
    ['energy','能量 #{1:100} 初始 #{2:50}','energy #{1:100} start #{2:50}'],
    ['stats','面板 {生命: 3000, 攻击力: 2600, 防御力: 950, 速度: 130, 暴击率: 65, 暴击伤害: 130}','stats {hp: 3000, atk: 2600, def: 950, spd: 130, cr: 65, cd: 130}'],
    ['for','遍历 #{1:敌人} 属于 #{2:敌方全体} {\n\t#{0}\n}','for #{1:e} in #{2:enemies} {\n\t#{0}\n}'],
    ['if','若 #{1:真} {\n\t#{0}\n}','if #{1:true} {\n\t#{0}\n}'],
    ['else','否则 {\n\t#{0}\n}','else {\n\t#{0}\n}'],
    ['repeat','重复 #{1:3} 次 记为 i {\n\t#{0}\n}','repeat #{1:3} as i {\n\t#{0}\n}'],
    ['let','令 #{1:目标} = #{2:主目标()}','let #{1:target} = #{2:main()}'],
    ['attack','攻击 "#{1:战技}" {\n\t伤害(主目标(), #{2:100%}, "#{3:攻击}", 削韧: #{4:10})\n}','attack "#{1:战技}" {\n\tdeal(main(), #{2:100%}, "#{3:Hit}", breakPower: #{4:10})\n}'],
    ['queue','排队 "追加攻击" "#{1:追击}" 优先级 #{2:5} {\n\t攻击 "追加攻击" {\n\t\t伤害(主目标(), #{3:100%}, "#{1:追击}", 削韧: 10)\n\t}\n}','queue "追加攻击" "#{1:Follow-up}" priority #{2:5} {\n\tattack "追加攻击" {\n\t\tdeal(main(), #{3:100%}, "#{1:Follow-up}", breakPower: 10)\n\t}\n}']
  ]
  rows.push(['battle','战斗规则 {\n\t#{0}\n}','battle {\n\t#{0}\n}'])
  rows.push(
    ['battle:hook','响应 on(b, u, event, x) {\n\t若 event == "#{1:turnStart}" 且 x.unit == u {\n\t\t#{0}\n\t}\n}','hook on(b, u, event, x) {\n\tif event == "#{1:turnStart}" and x.unit == u {\n\t\t#{0}\n\t}\n}'],
    ['battle:fn','函数 #{1:加成}(b, u) {\n\t返回 #{2:0}\n}','fn #{1:bonus}(b, u) {\n\treturn #{2:0}\n}'],
    ['battle:data','数据 #{1:state} = {#{2:count}: #{3:0}}','data #{1:state} = {#{2:count}: #{3:0}}'],
    ['battle:system','系统 {\n\ton: 函数(b, event, x) {\n\t\t#{0}\n\t}\n}','system {\n\ton: fn(b, event, x) {\n\t\t#{0}\n\t}\n}'],
    ['battle:for','遍历 e 属于 b.targets() {\n\t#{0}\n}','for e in b.targets() {\n\t#{0}\n}'],
    ['battle:repeat','重复 #{1:3} 记为 i {\n\t#{0}\n}','repeat #{1:3} as i {\n\t#{0}\n}']
  )
  for(const k of ['basic','skill','ultimate','enhanced']){
    const name=zh.get(k),type=k==='enhanced'?'战技':name
    const move=(key,fn)=>key+' "#{1:'+name+'}" {\n\tkind: "'+type+'",\n\trun: '+fn+'(b, u) {\n\t\t'+
      (k==='skill'?'b.pay(u)\n\t\t':'')+'b.strike(u, "'+type+'", '+fn+'() {\n\t\t\tb.deal(u, b.main(), #{2:100%}, {breakPower: #{3:10}})\n\t\t})'+
      (k==='basic'?'\n\t\tb.sp(1)\n\t\tb.energy(u, 20)':'')+'\n\t\t#{0}\n\t}\n}'
    rows.push(['battle:'+k,move(name,'函数'),move(k,'fn')])
  }
  return new Map(rows.map(r=>[r[0],r[en?2:1]]))
}
// Offer runnable values in the most common calls. The tab stops stay editable,
// and a method already followed by '(' only completes the identifier.
function battleSnippet(ctx,sym,receiver,en){
  const grouped=type=>[...ctx.local].find(([,s])=>s.type===type)?.[0]
  const b=receiver||grouped('battle')||'b',u=grouped('actor')||'u'
  const foe=grouped('foe')||b+'.main()',key=sym.names[0]
  if(sym.owner==='u'&&key==='param')return 'param(#{1:"skill"}, #{2:"02"})#{0}'
  if(sym.owner!=='b')return null
  const args={
    stat:[u],energy:[u,'20'],energyCap:[u],sp:['1'],pay:[u],targetable:[foe],
    chooseAlly:[b+'.available()',u],chooseEnemy:[b+'.targets()',foe],
    deal:[u,foe,'100%'],shave:[u,foe,'10'],implant:[u,foe,u+'.element','2'],
    advance:[u,'25'],advanceGroup:[b+'.available()','25'],actNow:[u],extraTurn:[u],
    heal:[u,'100',u],drain:[u,'100',u],loseLife:[u,'100'],buff:[u,'"强化"','2'],
    strike:[u,'"战技"'],enqueue:[u,'"追加攻击"','"追击"'],isFollow:['"追加攻击"'],
    pick:[b+'.targets()'],random:['"随机判定"'],note:['"战斗记录"'],emit:['"custom"'],
    joy:['1'],charge:[b,u,'1'],enemyTarget:[foe],release:[u],restore:[u]
  }[key]
  if(!args)return null
  const values=args.map((v,i)=>'#{'+(i+1)+':'+v+'}')
  if(key==='strike'||key==='enqueue')values.push((en?'fn':'函数')+'() {\n\t#{'+(values.length+1)+'}\n}')
  return key+'('+values.join(', ')+')#{0}'
}
function suggest(ctx,pos,explicit,en,snips,roster){
  const {ts,index,scope,registry}=ctx,prior=lastBefore(ts,pos)
  const note=lastBefore(index.notes,pos)
  if(note&&pos<=note.to)return null
  const string=prior?.kind==='string'&&(prior.to>pos||prior.to===pos&&(prior.v.length<2||!prior.v.endsWith('"')))
  const word=prior?.kind==='word'&&prior.to>=pos
  const from=string?prior.from+1:word?prior.from:pos
  const to=string?Math.max(from,prior.to-(prior.v.endsWith('"')?1:0)):word?prior.to:pos
  const part=index.source.slice(from,pos).toLowerCase()
  const prev=word||string?ts[prior.i-1]:prior
  const auto=dot(prev)||['on','emit','use','extends'].includes(key(prev))||prev?.v===','||prev?.v===':'||string
  if(!explicit&&!part&&!auto)return null
  const found=new Map()
  function offer(names,type,detail,insert,base=0,meta=null,isSnippet=false){
    const label=which(names,en)
    if(!label)return
    let rank=-1
    for(const name of names){
      const lower=name.toLowerCase()
      const score=!part?0:lower===part?1000:lower.startsWith(part)?600:lower.includes(part)?300:-1
      if(score>=0)rank=Math.max(rank,score+(name===label&&part?40:0))
    }
    if(rank<0)return
    const score=rank+base
    if((found.get(label)?.score??-Infinity)>=score)return
    found.set(label,{label,type,detail,insert:insert??label,score,meta,isSnippet})
  }
  function hint(sym,boost=0,usage=''){
    const label=labelFor(sym,en),cat=categories[sym.k],typ=sym.type
    let detail=cat+(typ&&typ!=='void'?' · '+typeName(typ,en):''),insert=label,snip=false
    if(sym.params){
      const params=sym.params.filter(p=>!p.optional)
      const existing=/^\s*\(/.test(index.source.slice(to,to+32))
      detail=cat+' · ('+params.map(p=>which(p.names,en)).join(', ')+')'
      if(!existing){
        if(usage==='on'){
          const args=sym.k==='event'?(params.length?(en?'event':'本次'):''):params.map(p=>which(p.names,en)).join(', ')
          insert=label+(args?'('+args+')':'')+' {\n\t#{0}\n}'
        }else{
          const receiver=dot(prev)&&ts[prev.i-1]?.kind==='word'?ts[prev.i-1].v:null
          const example=ctx.battle&&sym.owner&&battleSnippet(ctx,sym,receiver,en)
          insert=example||label+'('+params.map((p,i)=>'#{'+(i+1)+':'+which(p.names,en)+'}').join(', ')+')'+(params.length?'#{0}':'')
        }
        snip=true
      }
    }
    offer(sym.names,icons[sym.k],detail,insert,boost,describe(sym,en),snip)
  }
  function wordOpt(k,boost=0,noSnippet=false){
    const names=[zh.get(k)||k,k],label=which(names,en)
    const tpl=!noSnippet&&snips.get(ctx.battle?'battle:'+k:k==='path'&&['module','lightcone'].includes(scope?.scope)?'rolePath':k==='baseStats'&&scope?.scope==='lightcone'?'coneStats':k==='panel'?(scope?.scope==='lightcone'?'conePanel':'setPanel'):k)
    offer(names,tpl?'snippet':'keyword',batch[k]|| (tpl?'代码片段':'关键字'),tpl||label,boost,tpl?{signature:label,detail:'Tab 跳转到下一处可填写的位置',note:tpl.replace(/#\{\d+:?([^}]*)\}/g,'$1').replaceAll('\t','  ')}:null,!!tpl)
  }
  function done(){
    const options=[...found.values()].sort((a,b)=>b.score-a.score)
    // Keep Tab available to move through an already completed snippet field.
    if(!explicit&&part&&options[0]?.insert===index.source.slice(from,to))return null
    return options.length?{from,to,options}:null
  }
  const unique=m=>new Set(m?.values()||[])
  const signals=[...ctx.defs.values()].filter(s=>s.k==='signal')
  if(dot(prev)&&!string){
    for(const f of unique(registry.fields.get(beforeDot(ts,prev.i-1,ctx))))hint(f)
    return done()
  }
  const call=callAt(ts,from,ctx)
  if(ctx.battle){
    if(string){
      const suffix=index.source[to]==='"'&&prior.v.length>1?'':'"'
      const option=(value,detail)=>offer([value],'constant',detail,value+suffix)
      const target=call?.target.v,slot=call?.slot
      if(eventLiteral(ts,prior)){
        for(const [name,entry] of registry.eventKeys)offer([name],'constant',entry.detail,name+suffix,0,{signature:name,...entry})
      }else if(target==='param'&&slot===0){
        for(const name of ['basic','skill','ultimate','talent','memoSkill','memoTalent','show'])option(name,'行迹')
      }else if(target==='param'&&slot===1){
        for(const t of ts)if(t.kind==='string'&&key(ts[t.i-1])==='skillColumn')option(t.v.slice(1,-1),'行迹参数')
      }else if(target==='strike'&&slot===1)for(const tag of tags)option(tag,'攻击类别')
      return done()
    }
    // Object keys are only special in a documented options argument. Leave
    // nested function bodies and arbitrary author-defined records untouched.
    if(scope&&['{',','].includes(prev?.v)&&prev.block===(prev===scope?scope.block:scope)){
      if(scope.systemRecord){
        const used=new Set()
        for(let i=scope.i+1;i<(scope.pair??ts.length);i++){
          if(ts[i].block===scope&&ts[i+1]?.v===':'&&ts[i].from!==from)used.add(ts[i].v)
        }
        for(const [field,[args,note]] of Object.entries(srBattleSystems)){
          if(used.has(field))continue
          if(used.has('wearer')&&['init','ready','on','events','toughness','window'].includes(field))continue
          if(field==='wearer'&&['init','ready','on','events','toughness','window'].some(k=>used.has(k)))continue
          const label=args?field+'('+args+')':field
          const value=args?(en?'fn':'函数')+'('+args+') {\n\t#{0}\n}':field==='order'?'#{1:0}':'["#{1}"]'
          const existing=/^\s*:/.test(index.source.slice(to,to+32))
          offer([field],args?'method':'property',args?'系统回调':'系统设置',existing?field:field+': '+value,80,{signature:label,detail:'系统 · system',note},!existing)
        }
        return done()
      }
      const outer=ts[scope.i-1]?.v===','&&callAt(ts,scope.from,ctx)
      const option=outer?.method?.params?.[outer.slot]?.names[0]==='options'&&outer.method.owner==='b'
        ?srBattleOptions[outer.target.v]:null
      if(option){
        const used=new Set()
        for(let i=scope.i+1;i<(scope.pair??ts.length);i++){
          if(ts[i].block===scope&&ts[i+1]?.v===':'&&ts[i].from!==from)used.add(ts[i].v)
        }
        const suffix=/^\s*:/.test(index.source.slice(to,to+32))?'':': '
        for(const [field,note] of Object.entries(option))if(!used.has(field))
          offer([field],'property','选项',field+suffix,80,{signature:field,detail:'b.'+outer.target.v+' · options',note})
        return done()
      }
    }
    const atRoot=ctx.battle.root===scope
    const declarations=index.root?.kind==='library'?'fn let system':'data hook fn let basic skill enhanced ultimate show system'
    const statements='let fn if else for in repeat as while break continue try finally return stop delete and or not true false null undefined'
    for(const k of (atRoot?declarations:statements).split(' '))wordOpt(k,0)
    for(const s of ctx.local.values())hint(s,80)
    for(const s of ctx.defs.values())hint(s,70)
    for(const s of registry.methods.values())hint(s,20)
    for(const s of registry.refs.values())hint(s)
    return done()
  }
  const param=call?.method.params[call.slot]
  const field=param?.names.at(-1)
  if(string){
    const stringOpt=(names,detail)=>{
      const label=which(names,en),suffix=index.source[to]==='"'&&prior.v.length>1?'':'"'
      offer(names,'constant',detail,label+suffix)
    }
    if(field==='stat'){
      for(const pair of registry.attrs)if(!pair[1].endsWith('Pct'))stringOpt(pair,'面板属性')
    }else if(field==='element'||key(prev)==='element'){
      for(const el of elements)stringOpt([el],'属性')
    }else if(field==='damageTag'||['attack','queue'].includes(key(prev))){
      for(const v of tags)stringOpt([v],'伤害分类')
    }else if(field==='slot'){
      for(const v of ['basic','skill','ultimate','talent'])stringOpt([v],'技能槽')
    }else if(key(prev)==='extends'){
      for(const item of roster)stringOpt([String(item.id)],item.name)
    }else if(key(prev)==='path'){
      for(const name of new Set(roster.map(r=>r.path).filter(Boolean)))stringOpt([name],'命途')
      for(const x of ctx.project.values())if(x.root?.kind==='path')stringOpt([x.root.name],'自定义命途')
    }
    return done()
  }
  if(key(prev)==='on'||key(prev)==='emit'){
    if(key(prev)==='on')for(const e of unique(registry.events))hint(e,2,'on')
    for(const s of signals)hint(s,25,key(prev))
    return done()
  }
  if(key(prev)==='use'||key(prev)==='extends'){
    const ext=key(prev)==='extends'
    for(const x of ctx.project.values()){
      if(x.file===index.file||!x.root||ext!==(x.root.kind==='role'))continue
      offer([x.root.name],'namespace',x.file,x.root.name,10)
    }
    if(ext)for(const item of roster)offer([item.name,String(item.id)],'class',item.name+' · '+item.id,JSON.stringify(String(item.id)))
    return done()
  }
  if(!scope){
    for(const name of ['role','use','path','library','extends'])wordOpt(name)
    return done()
  }
  if(['scaling','skillColumn','rank'].includes(scope.scope))return null
  if(scope.scope==='lightcone'||scope.scope==='relicSet'){
    const fields=scope.scope==='lightcone'?['path','baseStats','description','rank','panel']:
      key(prev)==='slot'?['outer','inner']:['slot','description','panel']
    for(const k of fields)wordOpt(k)
    return done()
  }
  if(scope.scope==='panel'){
    if(prev?.v===':'){
      if(scope.block?.scope==='lightcone')wordOpt('rankParam')
      return done()
    }
    for(const pair of registry.attrs){
      if(!['hpPct','atkPct','defPct','spdPct','cr','cd','err','be','healing','effectRes','ehr','dmg'].includes(pair[1])&&!pair[1].endsWith('Damage'))continue
      offer(pair,'property','常驻属性',which(pair,en)+': ')
    }
    return done()
  }
  if(['status','stats','baseStats'].includes(scope.scope)){
    for(const pair of registry.attrs){
      if(scope.scope==='stats'&&pair[1].endsWith('Pct'))continue
      if(scope.scope==='baseStats'&&!['hp','atk','def','spd'].includes(pair[1]))continue
      if(scope.block?.scope==='lightcone'&&pair[1]==='spd')continue
      offer(pair,'property','面板属性',which(pair,en)+': ')
    }
    return done()
  }
  if(['module','section'].includes(scope.scope)&&!call){
    if(prev?.v===':'||prev?.v==='->'){
      for(const k of ['num','unit','group','bool','text','numbers','status'])wordOpt(k,99,true)
      return done()
    }
    if(key(prev)==='override'){
      for(const def of ctx.defs.values())if(def.k==='constant')hint(def)
      return done()
    }
    if(key(prev)==='boost'||key(ts[prev?.i-1])==='scaling'){
      for(const k of ['basic','skill','ultimate','talent','show','memoSkill','memoTalent'])wordOpt(k,30,true)
      return done()
    }
    const words=scope.scope==='section'?'on passive setup override'+(scope.section==='eidolon'?' boost':''):
        index.root?.kind==='library'?'fn status signal paramValue battle lightcone relicSet':
        index.root?.kind==='path'?'resource clock signal on status fn setup paramValue':
        'basic skill ultimate resource status on fn passive trace eidolon talent enhanced technique clock setup signal name element path coverage energy stats baseStats minor scaling paramValue skillColumn export battle'
    for(const k of words.split(' ')){
      if(k==='battle'&&(index.hasBattle||index.parent||index.origin))continue
      wordOpt(k)
    }
    if(prev?.kind==='word')for(const k of ['cap','start','precision','turns','speed','when'])wordOpt(k)
    if(prev&&['cap','start'].includes(key(index.ts[prev.i-1])))wordOpt('precision')
    if(!explicit&&!part&&!auto)return null
    return done()
  }
  if(call&&!call.insideValue&&call.start===(prev?.i??-1)+1){
    call.method.params.forEach((p,i)=>{
      if(!call.used.has(i))offer(p.names,'property',(p.optional?'可选':'必填')+' · '+typeName(p.type,en),which(p.names,en)+': ',p.optional||call.named?66:15)
    })
    if(call.named)return done()
  }
  const expected=param?.type
  function allowed(sym){
    if(sym.mode==='passive')return ctx.mode==='passive'
    return !sym.mode||sym.mode==='read'||ctx.mode==='write'
  }
  function symbol(sym,boost=0){
    if(sym.k==='signal'||!allowed(sym)||call&&sym.type==='void')return
    if(expected==='status'&&sym.type!=='status')return
    hint(sym,boost+(expected&&expected===sym.type?(param.optional?40:75):0))
  }
  for(const local of ctx.local.values())symbol(local,50)
  for(const sym of ctx.defs.values())symbol(sym,24)
  for(const ref of unique(registry.refs))symbol(ref,9)
  for(const fn of unique(registry.methods))symbol(fn,fn.type==='void'?8:0)
  if(expected==='bool'||!call){
    wordOpt('true',expected==='bool'?70:2)
    wordOpt('false',expected==='bool'?70:2)
  }
  if(!call){
    for(const k of 'let if else for repeat and or not stop as in'.split(' '))wordOpt(k,10)
    if(ctx.mode==='read')wordOpt('return',14)
    if(ctx.mode==='write')for(const k of ['attack','queue','emit','priority'])wordOpt(k,14)
  }
  return done()
}
const builtinCache=new WeakMap()
export function workspace(file,getFiles,api,roster=[],{srLib={},srNative={}}={},{hints,recipes=[],battle=srBattleCatalog,hooks=srBattleHooks,parameter}={}){
  const en=/\.sre$/i.test(file),registry=buildRegistry(api,hints),cache=new Map(),snips=templates(en)
  registry.battle=battleRegistry(battle,registry.attrs.map(([cn,en])=>[cn,api.stats[en]||en]),api,hooks,hints)
  // Only annotate a verbatim library. A project's override may change the
  // meaning of a function without changing its spelling or signature.
  function scanModule(name,text){
    const item=scan(name,text)
    if(item.root?.kind==='library'&&Object.values(srLib).includes(text)){
      for(const [cn,english,rule] of recipes){
        const fn=item.defs.get(cn)||item.defs.get(english)
        if(fn?.k==='fn')fn.description=rule
      }
    }
    return item
  }
  // Native prototypes and the standard library are available even when the
  // project contains only a single user-authored source file.
  const builtin=(name,text)=>{
    const item=scanModule(name,text)
    for(const token of item.ts)token.builtin=true
    return item
  }
  const libraries=Object.entries(srLib).map(([name,text])=>builtin(name,text))
  // Native modules are immutable prototypes shared across editor tabs. Index
  // each source once and keep only the symbols visible from descendants.
  if(!builtinCache.has(srNative))builtinCache.set(srNative,new Map())
  const builtins=builtinCache.get(srNative)
  const native=Object.entries(srNative).map(([name,text])=>{
    if(builtins.get(name)?.source!==text){
      const {file,source,root,defs,parent,origin,id,imports,events}=builtin(name,text)
      builtins.set(name,{file,source,root,defs,parent,origin,id,imports,events:events.map(({kind,name})=>({kind,name}))})
    }
    return builtins.get(name)
  })
  const known=new Map(registry.battle.standard)
  for(const mod of native)for(const {kind,name} of mod.events){
    if(registry.battle.standard.has(name)||kind==='check'&&known.has(name))continue
    known.set(name,{detail:kind==='emit'?'内置扩展事件':'内置脚本引用',note:mod.file+' · '+(kind==='emit'?'脚本中有发出位置。':'该脚本监听此名称，实际触发取决于当前规则。')})
  }
  let current=null,project=null
  function index(src){
    if(current?.source===src)return current
    const files={...getFiles(),[file]:src}
    registry.battle.eventKeys=new Map(known)
    project=new Map()
    project.native=new Map()
    for(const x of libraries)if(x.root&&!Object.hasOwn(files,x.file))project.set(x.root.name,x)
    for(const x of native)if(x.root){
      project.set(x.root.name,x)
      project.native.set(x.id,x)
    }
    for(const [name,text] of Object.entries(files)){
      if(typeof text!=='string')continue
      let x=cache.get(name)
      if(!x||x.source!==text){x=scanModule(name,text);cache.set(name,x)}
      if(x.root)project.set(x.root.name,x)
      for(const event of x.events){
        if(event.kind!=='emit'||registry.battle.standard.has(event.name))continue
        registry.battle.eventKeys.set(event.name,{detail:'项目扩展事件',note:name+' · 第 '+event.pos.line+' 行发出',target:event.pos})
      }
      if(project.native.get(x.id)?.source===text)project.native.set(x.id,x)
      if(name===file)current=x
    }
    return current
  }
  return {
    index,
    suggest(src,pos,explicit=false){return suggest(context(index(src),registry,pos,project),pos,explicit,en,snips,roster)},
    signature(src,pos){
      if(src.length>200000)return null
      const x=index(src),ctx=context(x,registry,pos,project),call=callAt(x.ts,pos,ctx)
      if(!call)return null
      const {target,slot,method}=call
      const receiver=x.ts[target.i-2]
      const owner=method.owner&&method.owner!=='global'?(receiver?.kind==='word'?receiver.v:method.owner):null
      const hint=method.owner&&(method.params[slot]?.hint||method.description)
      return {name:(owner?owner+'.':'')+target.v,from:target.from,to:target.to,slot,args:method.params.map(p=>paramText(p,en)),hint}
    },
    at(src,pos){
      const x=index(src),w=cursorWord(x.ts,pos)
      const text=lastBefore(x.ts,pos)
      if(text?.to>=pos&&eventLiteral(x.ts,text)){
        const name=text.v.slice(1,text.v.endsWith('"')?-1:undefined)
        const info=registry.battle.eventKeys.get(name)||{detail:'未识别的事件名',note:'未在标准事件或已加载脚本中发现发出位置。请核对拼写或外部来源。'}
        return {signature:name,...info,from:text.from,to:text.to}
      }
      if(w?.kind!=='word')return null
      const ctx=context(x,registry,pos,project)
      if(w.block?.systemRecord&&x.ts[w.i+1]?.v===':'&&Object.hasOwn(srBattleSystems,w.v)){
        const [args,note]=srBattleSystems[w.v]
        return {signature:args?w.v+'('+args+')':w.v,detail:'系统 · system',note,from:w.from,to:w.to}
      }
      const site=parameter&&traceParameter(x.ts,w,ctx)
      const trace=site&&parameter(file,src,...site)
      if(trace)return {...trace,from:w.from,to:w.to}
      let sym
      if(!ctx.battle&&['use','extends'].includes(key(x.ts[w.i-1]))){
        const target=project.get(w.v)
        if(target)sym={names:[target.root.name],k:'module',pos:target.root.pos}
      }else sym=nearSymbol(x.ts,w.i,ctx)
      return sym?{...describe(sym,en),from:w.from,to:w.to}:null
    },
    fold(src,from,to){
      const t=index(src).ts
      const start=lastBefore(t,from)?.i??0
      for(let i=start;i<t.length&&t[i].from<to;i++){
        const token=t[i],end=t[token.pair]
        if(token.from>=from&&token.v==='{'&&end&&end.from>to)return {from:token.to,to:end.from}
      }
      return null
    }
  }
}
