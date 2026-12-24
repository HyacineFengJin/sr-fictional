// Version 1. JSON commands are data, never evaluated as JS. Trusted role files may
// additionally define procedures. A patch is compiled per combatant, per battle.
function defineUnit({资源,事件,招式,过程={},信号={},...role}){
 const names=[...Object.keys(信号),'入场','换波','敌人入场','击杀','攻击后','终结技后','强化战技后','战技后','普攻后']
 const eventNames={waveStart:'换波',enemyEnter:'敌人入场',kill:'击杀',attackEnd:'攻击后'}
 const parts={basic:'普攻',skill:'战技',enhanced:'强化战技',ultimate:'终结技'}
 const fail=m=>{throw Error(role.name+' · 规则错误 · '+m)}
 function num(n,lo=0,hi=10000,int=false){
   if(!Number.isFinite(n)||n<lo||n>hi||int&&!Number.isInteger(n))fail('数值应为 '+lo+' 至 '+hi+(int?' 的整数':''))
   return n
 }
 function record(x,label){
   if(!x||typeof x!=='object'||Array.isArray(x))fail(label+' 应为对象')
   return x
 }
 function validKey(k){if(typeof k!=='string'||!k.trim()||k.length>60||k in Object.prototype)fail('非法名称 '+k)}
 function limits(m){
   for(const [k,v] of Object.entries(record(m,'资源'))){validKey(k);num(v,1,10000,true)}
   return m
 }
 limits(资源)
 const caps=u=>u.book.caps
 function write(u,k,v){
   if(!Object.hasOwn(caps(u),k))fail('未声明资源 '+k)
   if(!Number.isSafeInteger(v)||v<0)fail('资源不足或不合法 '+k)
   u.state[k]=Math.min(caps(u)[k],v)
 }
 const context=(b,u,x={})=>({b,u,x,signal:(name,value)=>{
   if(!Object.hasOwn(信号,name))fail('未知信号 '+name)
   num(value,0,信号[name],true)
   emit(context(b,u,{signal:name,value}),name)
 },s:u.state,set:(k,v)=>write(u,k,v),add:(k,n)=>write(u,k,u.state[k]+n)})
 function compile(seq,keys,trusted=false,inFollow=false,signal=null){
   if(!Array.isArray(seq))fail('指令应为列表')
   const commands=seq.map(line=>{
     if(trusted&&typeof line==='function')return line
     if(!Array.isArray(line)||!line.length)fail('空指令')
     const [op,k,v,w,z]=line
     const args=n=>{if(line.length!==n+1)fail(op+' 参数数量错误')}
     const resource=()=>{if(!Object.hasOwn(keys,k))fail('未声明资源 '+k)}
     switch(op){
      case '每累计':{
        args(3);resource()
        if(!signal||inFollow)fail('每累计需要一个数值信号')
        num(v,信号[signal]+1,10000,true)
        if(keys[k]!==v-1)fail('余数上限应为阈值减一')
        const fire=compile(w,keys,trusted)
        return c=>{
          const sum=c.s[k]+c.x.value
          c.set(k,sum%v)
          c.b.note(k+' · 计入 '+c.x.value+' 个目标，'+(sum>=v?'触发，剩余 ':'')+c.s[k]+' / '+v)
          if(sum>=v)fire(c)
        }
      }
      case '若至少':{
        args(3);resource();num(v,0,keys[k],true)
        const yes=compile(w,keys,trusted,inFollow)
        return c=>{if(c.s[k]>=v)yes(c)}
      }
      case '获得':case '消耗':case '设为':
        args(2);resource();num(v,0,op==='设为'?keys[k]:10000,true)
        return c=>op==='设为'?c.set(k,v):c.add(k,op==='获得'?v:-v)
      case '调用':
        args(2);if(!Object.hasOwn(过程,k))fail('角色未提供过程 '+k)
        num(v,0,10000,true)
        return c=>过程[k](c,v)
      case '战技点':
        args(1);num(k,0,30,true)
        return ({b})=>b.sp(k)
      case '能量':case '固定回能':
        args(1);num(k)
        return ({b,u})=>b.energy(u,k,op==='固定回能',op==='固定回能'?op:undefined)
      case '行动提前':
        args(1);num(k,-100,100)
        return ({b,u})=>b.advance(u,k)
      case '追加攻击':{
        args(2);validKey(k);if(inFollow)fail('禁止直接嵌套追击')
        const attack=compile(v,keys,trusted,true)
        if(v.filter(a=>a[0]==='群攻').length!==1)fail('追击需要一次群攻')
        return c=>c.b.enqueue(c.u,'追加攻击',k,()=>attack({...c,label:k}),5)
      }
      case '群攻':
        args(4)
        if(!inFollow||!['普攻','战技','终结技','追加攻击'].includes(k))fail('请在追击内指定有效的伤害类型')
        num(v);num(w,1,50,true);num(z)
        return ({b,u,label})=>b.strike(u,'追加攻击',()=>{
          for(let i=0;i<w;i++)for(const e of b.targets())
            b.deal(u,e,v/(100*w),{label,damageTag:k,breakPower:z/w})
        })
      default:fail('未知指令 '+op)
     }
   })
   return c=>{for(const step of commands)step(c)}
 }
 function handlers(events,keys,trusted){
   return Object.fromEntries(Object.entries(record(events,'事件')).map(([when,list])=>{
     if(!names.includes(when))fail('未定义事件 '+when)
     return [when,compile(list,keys,trusted,false,Object.hasOwn(信号,when)?when:null)]
   }))
 }
 const base=handlers(事件,资源,true)
 function attach(p){
   if(p===undefined)return {caps:资源,events:{}}
   for(const k of Object.keys(record(p,'奇缘')))if(!['角色','名称','资源','增幅','事件'].includes(k))fail('未知字段 '+k)
   if(p.角色!==role.id)fail('角色编号不匹配')
   validKey(p.名称)
   for(const k in limits(p.资源))if(Object.hasOwn(资源,k))fail('资源同名 '+k)
   for(const [k,v] of Object.entries(record(p.增幅,'增幅'))){
     if(!['dmg','cr','cd','pen','ignore','spd','err'].includes(k))fail('未知属性 '+k)
     num(v)
   }
   const keys={...资源,...p.资源}
   return {caps:keys,patch:p,events:handlers(p.事件,keys,false)}
 }
 function emit(c,name){
   base[name]?.(c)
   c.u.book.events[name]?.(c)
 }
 // Legacy JSON augments can subscribe to explicitly published SR events.
 if(role.adapter)return {
   attach(b,u){
     u.book=attach(b.cfg.augments[role.id])
     for(const k in u.book.caps)if(!Object.hasOwn(资源,k))write(u,k,0)
   },
   modify(u,v,p,mark){
     if(u!==v)return
     for(const [k,n] of Object.entries(u.book.patch.增幅))p[k]+=n
     mark?.(u.book.patch.名称,u)
   },
   fire(b,u,name,value){
     const c=context(b,u)
     if(value!==undefined)c.signal(name,value)
     else emit(c,name)
   },
   event(b,u,event,x){
     if(Object.hasOwn(eventNames,event))emit(context(b,u,x),eventNames[event])
   }
 }
 const moves={}
 for(const [key,m] of Object.entries(招式)){
   if(!Object.hasOwn(parts,key))fail('未知技能 '+key)
   const fn=compile(m.执行,资源,true)
   moves[key]={alternate:key==='enhanced'?'skill':undefined,name:m.名称,kind:key==='enhanced'?'战技':parts[key],
     ready:m.可用?((b,u)=>m.可用(context(b,u))):undefined,
     run(b,u){const c=context(b,u);fn(c);emit(c,parts[key]+'后')}}
 }
 defineRole({...role,...moves,fields:Object.fromEntries(Object.entries(资源).map(([k,n])=>[k,[k,n]])),state:Object.fromEntries(Object.keys(资源).map(k=>[k,0])),
   setup(b,u){
     u.book=attach(b.cfg.augments?.[role.id])
     for(const k in caps(u))write(u,k,Object.hasOwn(资源,k)?u.state[k]:0)
     emit(context(b,u),'入场')
   },
   modifiers(b,u,v,p,mark){
     role.modifiers?.(b,u,v,p,mark)
     const patch=u.book?.patch
     if(u!==v||!patch)return
     for(const [k,n] of Object.entries(patch.增幅))p[k]+=n
     mark?.(patch.名称,u)
   },
   on(b,u,event,x){
     if(u.book&&Object.hasOwn(eventNames,event))emit(context(b,u,x),eventNames[event])
   }
 })
}
