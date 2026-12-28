// Build a fresh project catalog from linked modules. Never register equipment
// or bind effects here. Installed catalog conflicts belong to the caller.
function srGearDeclarations(modules){
 const paths=new Set(['毁灭','巡猎','智识','同谐','虚无','存护','丰饶','记忆','欢愉'])
 for(const m of modules)if(m.kind==='path')paths.add(m.name)
 const cones={},sets={},owners=new Map()
 const attributes=new Map([['hp',0],['生命',0],['atk',1],['攻击力',1],['def',2],['防御力',2]])
 function panel(field){
   const white=[]
   for(const v of field.values){
     const i=attributes.get(v.name)
     if(i===undefined)srError(v,'光锥白值只接受生命、攻击力、防御力，读到 '+v.name)
     if(white[i]!==undefined)srError(v,'重复的光锥白值 '+v.name)
     if(!Number.isFinite(v.n)||v.n<=0||v.n>Number.MAX_SAFE_INTEGER)srError(v.valueAt,'光锥白值需要有效正数')
     white[i]=v.n
   }
   if(field.values.length!==3)srError(field,'光锥白值需要生命、攻击力和防御力')
   return white
 }
 function parameters(item,ranks,description){
   const rows=[]
   for(let i=1;i<=5;i++){
     const row=ranks.get(i)
     if(!row)srError(item.end,'光锥 '+item.id+' 缺少叠影 '+i)
     if(!row.values.length)srError(row,'叠影参数不能为空')
     if(rows.length&&row.values.length!==rows[0].length)srError(row,'各级叠影的参数列数必须一致')
     rows.push(row.values.map(v=>{
       if(!Number.isFinite(v.n)||Math.abs(v.n)>Number.MAX_SAFE_INTEGER)srError(v,'叠影参数超出有效范围')
       return v.n
     }))
   }
   // The loadout and atlas resolve #1[i] and #2[f1]% against the chosen rank.
   for(const [,index] of description.value.matchAll(/#(\d+)\[[^\]]*\]/g)){
     if(Number(index)<1||Number(index)>rows[0].length)srError(description.valueAt,'描述引用了不存在的叠影参数 #'+index)
   }
   return rows
 }
 // The engine stores HP / ATK / DEF bonuses as ratios, but crit and
 // similar stats in percentage points. Authors always write percentages.
 function staticPanel(field,rows){
   const out={},api=srAPI()
   for(const value of field.values){
     const key=api.statKey(value.name)
     const ratio=['hpPct','atkPct','defPct','spdPct'].includes(key)
     if(!ratio&&!['cr','cd','be','ehr','effectRes','healing','err','dmg','火','物理','雷','冰','风','量子','虚数'].includes(key))
       srError(value,'常驻不支持该属性 '+value.name+'，条件属性请写在战斗规则里')
     if(Object.hasOwn(out,key))srError(value,'重复的常驻属性 '+value.name)
     const scale=ratio?1:100
     if(rows){
       const index=value.index-1
       if(!Number.isSafeInteger(index)||index<0||rows.some(row=>!Number.isFinite(row[index]*scale)))
         srError(value.valueAt,'叠影参数列不存在或数值无效 '+value.index)
       out[key]=[index,scale]
     }else{
       if(!Number.isFinite(value.n*scale))srError(value.valueAt,'套装常驻数值无效')
       out[key]=Number((value.n*scale).toPrecision(14))
     }
   }
   return out
 }
 for(const m of modules)for(const item of m.gear||[]){
   const {id,name,k}=item
   if(m.kind!=='library')srError(item,'装备只能声明在库顶层')
   if(k!=='lightcone'&&k!=='relicSet')srError(item,'未知装备类型 '+k)
   const cone=k==='lightcone'
   if(typeof id!=='string'||!(cone?/^9\d{4}$/:/^[28]\d{2}$/).test(id)){
     srError(item.idAt,cone?'自定义光锥编号需要 9 开头的五位数字':'自定义套装编号需要 2 或 8 开头的三位数字')
   }
   const prior=owners.get(id)
   if(prior)srError(item.idAt,'重复的装备编号 '+id+'，首次声明在 '+prior.file+':'+prior.line+':'+prior.col)
   owners.set(id,item.idAt)
   if(!name.trim())srError(item.nameAt,'装备名称不能为空')
   const fields=new Map(),ranks=new Map(),panels=new Map()
   for(const f of item.fields){
     if(f.k==='panel'){
       if(panels.has(f.count))srError(f,'重复的常驻面板 '+(f.count||''))
       panels.set(f.count,f)
     }else if(f.k==='rank'){
       if(!Number.isInteger(f.index)||f.index<1||f.index>5)srError(f.indexAt,'叠影等级必须是 1 至 5 的整数')
       if(ranks.has(f.index))srError(f.indexAt,'重复的叠影等级 '+f.index)
       ranks.set(f.index,f)
     }else{
       if(fields.has(f.k))srError(f,'重复的装备字段 '+f.k)
       fields.set(f.k,f)
     }
   }
   const required=key=>fields.get(key)??srError(item.end,'装备 '+id+' 缺少 '+key)
   const description=required('description')
   if(!description.value.trim())srError(description.valueAt,'装备描述不能为空')
   if(cone){
     const path=required('path')
     if(!paths.has(path.value))srError(path.valueAt,'未知的光锥命途 '+path.value)
     cones[id]={name,white:panel(required('baseStats')),params:parameters(item,ranks,description),path:path.value,text:description.value}
     if(panels.size)cones[id].panel=staticPanel(panels.get(0),cones[id].params)
   }else{
     const slot=required('slot'),inner=slot.value==='inner'
     if(inner!==id.startsWith('8'))srError(slot.valueAt,'套装 '+id+' 部位不符，外圈用 2xx，内圈用 8xx')
     sets[id]={name,inner,help:description.value}
     if(inner&&panels.has(4))srError(panels.get(4).countAt,'内圈饰品只能声明 2 件常驻属性')
     if(panels.size)sets[id].panel=Object.fromEntries([...panels].map(([n,f])=>[n,staticPanel(f)]))
   }
 }
 return {cones,sets}
}
