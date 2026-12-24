// Read-only skill text. Numeric columns are read from the current AST. A changed
// rule that no longer matches a known template gets a structural explanation.
const slotLabels={basic:'普攻',skill:'战技',enhanced:'强化战技',ultimate:'终结技',talent:'天赋',tech:'秘技',trace:'额外能力'}
const srPlain=n=>String(+Number(n).toFixed(5))
const srPercent=n=>srPlain(n*100)+'%'
const tagNumbers=text=>esc(text).replace(/([0-9]+(?:\.[0-9]+)?%?)/g,'<em>$1</em>').replace(/【([^【】]+)】/g,'<strong>【$1】</strong>')
const skillShape=x=>JSON.stringify(x,(key,v)=>key==='at'?undefined:v)
const srTxtApi=srAPI()
function srSummarize(nodes,ctx){
 let budget=180
 const defs=ctx.members,resources=Object.fromEntries(defs.filter(x=>x.k==='resource').map(x=>[x.name,x.label]))
 const vars={self:'自身',enemies:'敌方全体',allies:'我方全体',rank:'星魂',energyPaid:'已支付能量',tech:'已开秘技'}
 const op={'+':' + ','-':' − ','*':' × ','/':' ÷ ','==':'为','!=':'不为','>=':'至少为','<=':'不超过','&&':'且','||':'或','%':' 取余 '}
 function expr(x,percent=false,depth=0){
   if(!x||depth>12||--budget<0)return '…'
   const sub=(y,p=false)=>expr(y,p,depth+1)
   if(x.k==='lit')return typeof x.v==='number'?percent?srPercent(x.v):srPlain(x.v):String(x.v)
   if(x.k==='ref'){
     const v=ctx.values[x.name]
     return v!=null?percent?srPercent(v):srPlain(v):resources[x.name]||vars[x.name]||x.name
   }
   if(x.k==='field')return sub(x.x)+'的'+x.name
   if(x.k==='unary')return (x.op==='!'?'非':'−')+sub(x.x)
   if(x.k==='binary'){
     const a=sub(x.x,percent&&['+','-','*'].includes(x.op)&&!(x.op==='*'&&x.y.k==='lit'))
     const b=sub(x.y,percent&&(['+','-'].includes(x.op)||x.op==='*'&&x.y.k==='lit'))
     return a+(op[x.op]||x.op)+b
   }
   if(x.k==='if')return '（'+sub(x.test)+'时为'+sub(x.x,percent)+'，否则为'+sub(x.y,percent)+'）'
   if(x.k==='call'){
     const args=x.args.map(a=>sub(a.value)),label=srTxtApi.methods.get(x.name)?.names[0]||x.name
     if(label==='主目标')return '指定敌方单体'
     if(label==='等级')return (slotLabels[args[0]]||args[0])+'等级'
     if(label==='行迹'){
       const n=ctx.base?.params?.[args[1]]?.[args[0]==='basic'?5:9]?.[Number(args[2]||0)]
       if(n!=null)return percent?srPercent(n):srPlain(n)
     }
     return label+(args.length?'（'+args.join('、')+'）':'')
   }
   return '…'
 }
 function call(x){
   const fn=srTxtApi.methods.get(x.name),name=fn?.names[0]||x.name
   const arg=i=>x.args.find(a=>a.name&&fn?.params[i]?.names.includes(a.name))?.value??(!x.args[i]?.name&&x.args[i]?.value||undefined)
   const val=(i,p=false)=>expr(arg(i),p)
   if(['记录','label','重命名'].includes(name))return ''
   if(name==='伤害'){
     const opt=[]
     if(arg(6))opt.push('视为'+val(6)+'伤害')
     if(arg(3))opt.push('削减'+val(3)+'点韧性')
     if(arg(4))opt.push('增伤'+val(4)+'%')
     if(arg(5))opt.push('无视'+val(5)+'%防御力')
     if(arg(10)?.v===false)opt.push('无法暴击')
     const target=val(0),el=arg(9)?val(9):ctx.element
     return '对'+target+'造成等同于'+(arg(8)?val(8):'自身攻击力')+val(1,true)+'的'+el+'属性'+(arg(7)?.v?'附加':'')+'伤害'+(opt.length?'，'+opt.join('，'):'')
   }
   if(name==='真实伤害')return '对'+val(0)+'造成等同于'+val(1)+val(2,true)+'的真实伤害'
   if(name==='支付战技点'||name==='pay')return '消耗'+(arg(0)?val(0):1)+'个战技点'
   if(name==='恢复战技点')return '恢复'+val(0)+'个战技点'
   if(['回能','recharge','固定回能','fixedEnergy'].includes(name))return (['固定回能','fixedEnergy'].includes(name)?'固定':'')+'恢复'+val(0)+'点能量'
   if(name==='恢复能量')return '为'+val(0)+(arg(2)?.v?'固定':'')+'恢复'+val(1)+'点能量'
   if(name==='行动提前')return '使'+val(0)+'行动提前'+val(1)+'%'
   if(name==='立即行动')return '使'+val(0)+'立即行动'
   if(name==='提高')return '使'+val(0)+'提高'+val(1)+(['攻击力','生命','防御力','速度'].includes(val(0))?'':'%')
   if(name==='治疗')return '为'+val(0)+'恢复'+val(1)+'点生命值'
   if(name==='提供护盾')return '为'+val(0)+'提供'+val(1)+'点护盾，持续'+val(2)+'回合'
   if(name==='增益')return '使'+val(0)+'的'+val(3)+'提高'+val(4)+'，持续'+val(2)+'回合'
   if(name==='提高攻击力'||name==='attackUp')return '攻击力提高'+val(1,true)+'，持续'+val(2)+'回合'
   return expr(x)
 }
 function render(list,level=0){
   if(level>8||budget<=0)return '…'
   const sub=l=>render(l,level+1)
   return list.map(d=>{
     if(--budget<0)return ''
     switch(d.k){
       case 'setup':return '进入战斗时，'+sub(d.body)
       case 'passive':return sub(d.body)
       case 'on':return d.name+'时，'+sub(d.body)
       case 'let':return d.name+'为'+expr(d.x,['倍率','比例'].includes(d.name))
       case 'attack':return sub(d.body)
       case 'queue':return '发动'+d.kind+'【'+expr(d.label)+'】，'+sub(d.body)
       case 'clock':return '以'+expr(d.speed)+'点速度独立行动。行动时，'+sub(d.body)
       case 'for':return '对'+expr(d.x)+'逐一结算，'+sub(d.body)
       case 'repeat':return '重复'+expr(d.count)+'次，'+sub(d.body)
       case 'if':return '若'+expr(d.test)+'，'+sub(d.yes)+(d.no.length?'。否则，'+sub(d.no):'')
       case 'set':return (d.op==='='?'将【'+(resources[d.name]||d.name)+'】设为':d.op==='+='?'获得':'消耗')+expr(d.x)+(d.op==='='?'':'层【'+(resources[d.name]||d.name)+'】')
       case 'call':return call(d.x)
       case 'emit':return '触发【'+d.name+'】'
       case 'stop':return '结束本次结算'
       case 'return':return '返回'+expr(d.x)
       case 'boost':return slotLabels[d.slot]+'等级提高'+d.n+'级'
       case 'override':return d.name+'调整为'+srPlain(d.n)
       case 'move':return (d.ready?'在'+expr(d.ready)+'时可施放。':'')+sub(d.body)
       default:return ''
     }
   }).filter(Boolean).join('。')
 }
 const text=render(nodes)
 return (text?text+'。':'未声明效果。').replaceAll('。。','。').replaceAll('对敌方全体逐一结算，对敌人造成','对敌方全体造成').replaceAll('对敌方全体逐一结算，对目标造成','对敌方全体造成')
}
function bookText(s,nums){
 return s.text.replace(/#\{series_ref_skill_desc:[^}]+\}/g,'详见对应命途的升格效果。').replace(/#(\d+)\[(?:i|f\d*)\](%)?/g,(_,i,percent)=>{
   const n=nums[i-1]
   return n==null?'〔参数待补〕':percent?srPercent(n):srPlain(n)
 })
}
function describeModule(m,base){
 const props=Object.fromEntries(m.members.filter(d=>d.k==='prop').map(d=>[d.name,d.value]))
 const role={id:m.key,name:props.name||base?.name||m.name,element:props.element||base?.element||'',path:props.path||base?.path||''}
 const values=Object.create(null),cards=[],members=m.members
 const ctx={...role,members,values,base}
 const add=(kind,title,content,at,level,ref=false,lines=[])=>{
   if(base?.name&&role.name!==base.name)content=content.replaceAll(base.name,()=>role.name)
   if(base?.element&&role.element!==base.element)content=content.replaceAll(base.element+'属性',()=>role.element+'属性')
   cards.push({kind,title,content,line:at?.line||0,level,ref,lines})
 }
 const book=DATA.book[m.key]||[]
 for(const d of members){
   if(d.k==='constant')values[d.name]=d.n
   if(d.k==='scale')values[d.name]=d.values[(d.slot==='basic'?6:10)-1]
 }
 if(m.kind==='library'){
   for(const d of members)if(d.k==='fn'||d.k==='signal')add(d.k==='fn'?'函数':'信号',d.name,(d.params.length?'参数有'+d.params.map(p=>p.name).join('、')+'。':'')+(d.body?srSummarize(d.body,ctx):''),d.at)
   return {role,cards,subtitle:'函数库'}
 }
 const moves=members.filter(d=>d.k==='move')
 const baseline=({'1401':'大黑塔.srz','1013':'黑塔.srz','1302':'Argenti.sre'})[m.key]
 const original=baseline&&m.builtinId===null&&!m.parent?srParse(baseline,DATA.srExamples[baseline]):null
 const unchanged=d=>!!original?.members.some(x=>skillShape(d)===skillShape(x))
 const helpersChanged=original&&original.members.filter(d=>d.k==='fn').some(d=>!members.some(x=>skillShape(x)===skillShape(d)))
 const inherited=m.builtinId!==null
 if(inherited){
   const columns=members.filter(d=>d.k==='column')
   for(const s of book){
     if(moves.some(d=>({basic:'01',skill:'02',ultimate:'03'})[d.slot]===s.code))continue
     const row=columns.filter(d=>d.code===s.code)
     const level=s.level||1,nums=[...s.values||[]]
     const params=base?.params?.[s.code]
     if(params)Object.assign(nums,params[Math.min(level,params.length)-1])
     for(const d of row)nums[d.index]=d.values[Math.min(level,d.values.length)-1]
     add(s.kind,s.title,bookText(s,nums),row[0]?.at,s.level,true,row.map(d=>d.at.line))
   }
 }
 for(const d of moves){
   const code={basic:'01',skill:'02',enhanced:'09',ultimate:'03'}[d.slot]
   const s=book.find(x=>x.code===code)
   let content
   if(s&&unchanged(d)&&!helpersChanged&&!(m.key==='1401'&&code==='03'&&!members.some(n=>n.k==='on'&&n.name==='终结技后'&&unchanged(n)))){
     const v=s.values.slice()
     if(m.key==='1401'){
       if(code==='01')v[0]=values.普攻倍率
       if(code==='02')v[0]=values.普通倍率
       if(code==='09'){v[0]=values.强化倍率;v[2]=values.终段倍率}
       if(code==='03'){
         v[0]=values.终结倍率;v[3]=values.终结攻击提升
         v[5]=members.find(x=>x.name==='灵感')?.cap
       }
     }
     content=bookText(s,v)
     if(m.key==='1302'&&code==='03'){const full=book.find(x=>x.code==='14');content+='\n'+full.title+' · '+bookText(full,full.values)}
   }
   const lines=members.filter(x=>x.k==='scale'&&x.slot===(d.slot==='enhanced'?'skill':d.slot)&&
   !(d.slot==='skill'&&['强化倍率','终段倍率'].includes(x.name))&&!(d.slot==='enhanced'&&x.name==='普通倍率')).map(x=>x.at.line)
   add(slotLabels[d.slot],d.name,content||srSummarize([d],ctx),d.at,d.slot==='basic'?6:10,false,lines)
 }
 for(const section of m.sections){
   const group=members.filter(d=>d.section===section)
   const s=book.find(x=>x.title===section.title)
   let content
   if(original&&s&&!helpersChanged&&group.every(unchanged)&&group.length===original.members.filter(x=>x.section?.title===section.title).length){
     const v=[...s.values||[]]
     if(m.key==='1401'){
       if(section.category==='talent'){v[0]=values.主目标每层;v[1]=values.其他每层;v[2]=values.解读上限}
       if(section.title==='饥饿的地景')v[1]=members.find(x=>x.name==='谜底')?.cap
     }
     content=bookText(s,v)
   }
   add(section.index?'星魂 '+section.index:slotLabels[section.category],section.title,content||srSummarize(group,ctx),section.at,section.category==='talent'?10:undefined)
 }
 for(const d of members){
   if(d.section||!['on','passive','setup','clock'].includes(d.k))continue
   if(m.key==='1401'&&unchanged(d)&&d.k==='on'&&moves.some(t=>t.slot==='ultimate'&&unchanged(t)))continue
   if(m.key==='1401'&&unchanged(d)&&d.k==='setup'){add('攻击','开战攻击','主动攻击进入战斗时，对敌方全体削减10点韧性。',d.at);continue}
   add(({on:'触发',passive:'被动',setup:'入场',clock:'行动条'})[d.k],d.name||({setup:'进入战斗',passive:'属性效果'})[d.k],srSummarize([d],ctx),d.at)
 }
 if(!cards.length)for(const d of members)if(d.k==='resource')add('资源',d.label,'上限为'+d.cap+'层，初始为'+d.start+'层。',d.at)
 const order=['普攻','战技','强化战技','终结技','天赋','秘技','欢愉技','忆灵技','忆灵天赋','额外能力']
 const weight=s=>s.kind.startsWith('星魂')?30:order.includes(s.kind)?order.indexOf(s.kind):20
 cards.sort((a,b)=>weight(a)-weight(b))
 return {role,cards,subtitle:m.kind==='path'?'命途规则':m.parent?'继承 '+m.parent:[role.path,role.element].filter(Boolean).join(' · ')}
}
let descCards=[],descFocus,descPos=[],lastTextKey
function refreshDescription(){
 const pane=$('#skillText')
 if(!pane)return
 try{
   const ast=srParse(srName(),srDraft()[srName()])
   const {role,cards,subtitle}=describeModule(ast,nativeRole(ast.key))
   descCards=cards;descFocus=null
   descPos=[...ast.members.filter(d=>!d.section),...ast.sections].map(x=>x.at.line).sort((a,b)=>a-b)
   const key=offsetKey(),prev=lastTextKey===key?pane.querySelector('.textScroll')?.scrollTop:0
   lastTextKey=key
   const header=ast.kind==='library'?'函数说明':ast.kind==='path'?'命途介绍':'技能介绍'
   pane.innerHTML='<div class="textTop">'+icon('BookOpen',17)+header+'<span class="textState">'+(ast.builtinId!=null?'原型文案 · 参数联动':'规则转写')+'</span>'+btn('about','关闭介绍',icon('X'),'icon closeText')+'</div>'+
     '<div class="textScroll"><div class="textProfile" style="'+themeFor(role)+'">'+studioArt(role)+'<div><small>'+esc(subtitle)+'</small><b>'+esc(role.name)+'</b></div></div>'+
     cards.map((c,i)=>'<button class="skillBlock" data-info="'+i+'" '+(c.line?'data-do="go:'+c.line+'" title="在源码中定位"':'disabled')+'><span><small>'+esc(c.kind)+'</small><b>'+esc(c.title)+'</b>'+(c.level>1?'<i>Lv. '+c.level+'</i>':c.ref?'<i>资料</i>':'')+'</span><p>'+tagNumbers(c.content)+'</p></button>').join('')+
     (!cards.length?'<p class="noSkill">这个文件还没有可展示的技能。</p>':'')+'</div>'
   pane.querySelector('.textScroll').scrollTop=prev||0
   const ed=$('#src')
   followDescription(ed.value.slice(0,ed.selectionStart).split('\n').length,false)
   pane.querySelectorAll('[data-info][data-do]').forEach(b=>b.onclick=()=>pane.classList.remove('shown'))
 }catch(e){
   descCards=[];descPos=[]
   pane.innerHTML='<div class="textTop">'+icon('BookOpen',17)+'技能介绍'+btn('about','关闭介绍',icon('X'),'icon closeText end')+'</div><p class="noSkill">修正当前文件的语法后，介绍会自动更新。</p>'
 }
}
function followDescription(line,force){
 const pane=$('#skillText')
 if(!pane||!descCards.length)return
 const at=descPos.findLast(n=>n<=line)
 const index=descCards.findIndex(c=>c.line&&(c.line===at||c.lines.includes(at)))
 if(!force&&index===descFocus)return
 descFocus=index
 pane.querySelector('.located')?.classList.remove('located')
 const block=pane.querySelector('[data-info="'+index+'"]')
 if(!block)return
 block.classList.add('located')
 const scroll=block.parentElement
 const y=block.offsetTop-scroll.scrollTop
 if(force||y<0||y+block.offsetHeight>scroll.clientHeight)scroll.scrollTop=block.offsetTop-8
}
