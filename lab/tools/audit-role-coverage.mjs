// Static review aid, not a gameplay verification or coverage percentage.
//   node tools/audit-role-coverage.mjs [--lab ../Littleica/lab] [--id 1415] [--json]
import {readFileSync,readdirSync,existsSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve,join} from 'node:path'
import {parseArgs} from 'node:util'

const {values,positionals}=parseArgs({options:{lab:{type:'string'},id:{type:'string',multiple:true},json:{type:'boolean'}},allowPositionals:true})
const root=resolve(values.lab||fileURLToPath(new URL('../',import.meta.url)))
const read=f=>readFileSync(join(root,f),'utf8')
const list=d=>existsSync(join(root,d))?readdirSync(join(root,d)).sort():[]
const book=JSON.parse(read('web/skill-text.json'))
const {srParse}=await import(pathToFileURL(join(root,'sre/language.mjs')))
const selected=new Set([...(values.id||[]),...positionals])
const runtime=['engine.js','orders.js','elation.js','equipment.js','autoplay.js','rules.js',
  ...list('Effects').filter(f=>f.endsWith('.js')).map(f=>'Effects/'+f)]
  .filter(f=>existsSync(join(root,f))).flatMap(f=>read(f).split('\n').map((s,i)=>[f+':'+(i+1),s.replace(/\/\/.*/,'')]))
const jsReads=code=>new RegExp(String.raw`(?:\.param\(\s*[^,]+,\s*|\.params(?:\?\.)?\[\s*)['"]${code}['"]`)
function nodes(x,all=[]){
  if(x&&typeof x==='object'){
    if(x.k)all.push(x)
    for(const [k,v] of Object.entries(x))if(!['at','end','section'].includes(k))nodes(v,all)
  }
  return all
}
const distinct=xs=>[...new Set(xs)]
const literals=x=>x?.k==='value'?[x.v]:x?.k==='choice'?[...literals(x.yes),...literals(x.no)]:[]
const summarize=rows=>Object.fromEntries(['unread','unreadColumns','levelMismatch','traceGaps','rankGaps','external'].map(k=>[k,rows.filter(r=>r[k].length).length]))

function audit(file){
  const ast=srParse(file,read('sre/roster/'+file)),id=ast.key
  const info=book[id]||[],prop=k=>ast.members.find(n=>n.k==='prop'&&n.name===k)?.value
  const battle=ast.members.find(m=>m.k==='battle')
  const all=nodes(battle),constants=new Set(all.filter(x=>x.k==='value').map(x=>x.v))
  const tables=new Map(),reads=new Map(),ranks=new Set(),gates=new Set()
  const legacy=existsSync(join(root,'Roles/'+id+'.js'))?read('Roles/'+id+'.js'):null
  const traces=all.find(n=>n.k==='data'&&n.name==='traces')?.x.items||[]
  const levels=Object.fromEntries(traces.map(p=>[p.key,p.x.v]))
  const external=[],unread=[],unreadColumns=[],levelMismatch=[],dynamic=[],exitHooks=[]
  for(const m of ast.members){
    if(m.k==='column'){
      if(!tables.has(m.code))tables.set(m.code,[])
      tables.get(m.code).push(m)
    }
    if(m.section?.category==='rank')ranks.add(m.section.index)
    if(m.section?.category==='trace')gates.add(m.section.title)
  }
  function note(code,col,t,slot){
    const codes=literals(code)
    if(!codes.length){dynamic.push(t.at.line);return}
    for(const key of codes){
      const use=reads.get(key)||{lines:[],cols:new Set()}
      use.lines.push(t.at.line)
      const indices=col?literals(col):[0]
      if(!indices.length)use.unknownColumn=true
      for(const n of indices)use.cols.add(n)
      reads.set(key,use)
      const count=tables.get(key)?.[0].values.length
      if(count&&levels[slot]>count)levelMismatch.push({line:t.at.line,code:key,slot,level:levels[slot],rows:count})
    }
  }
  // Follow a lexically bound skillValues row into nested hit callbacks.
  // A local variable with the same name in another skill gets its own table.
  function scanRows(node,scope=new Map()){
    if(!node||typeof node!=='object')return
    if(Array.isArray(node)){
      const local=new Map(scope)
      for(const next of node)scanRows(next,local)
      return
    }
    const call=x=>x?.k==='chain'&&x.x?.name==='skillValues'&&x.steps[0]?.k==='invoke'
    if(node.k==='let'&&node.dest?.k==='binding'){
      scanRows(node.x,scope)
      const v=node.x,name=node.dest.name
      if(call(v)&&v.steps.length===1)scope.set(name,v.steps[0].args)
      else scope.delete(name)
      return
    }
    if(node.k==='assign'&&node.x?.k==='var')scope.delete(node.x.name)
    if(node.k==='lambda'||node.k==='routine'||node.k==='repeat'||node.k==='for'){
      scope=new Map(scope)
      for(const p of node.params||[])scope.delete(p.name)
      scope.delete(node.name)
    }
    if(node.k==='chain'){
      const inline=call(node)
      const args=inline?node.steps[0].args:scope.get(node.x?.name)
      const key=node.steps[inline?1:0]
      if(args&&key?.k==='access'&&key.x)note(args[2],key.x,key,args[1]?.v)
    }
    for(const [k,v] of Object.entries(node))if(!['at','end','section'].includes(k))scanRows(v,scope)
  }
  scanRows(battle)
  for(const n of all){
    if(n.k==='op'&&n.x?.steps?.at(-1)?.name==='rank'&&n.y.k==='value'){
      ranks.add(n.y.v+(['>','<='].includes(n.op)?1:0))
    }
    if((n.k==='routine'&&n.name==='onDefeat')||(n.k==='value'&&['dismiss','death','enemyLeave','waveStart'].includes(n.v)))exitHooks.push(n.at.line)
    if(n.k!=='chain')continue
    n.steps.forEach((step,i)=>{
      if(step.k==='access'&&step.name==='params'&&n.steps[i+1]?.x)note(n.steps[i+1].x,{k:'unknown'},step)
      if(step.k!=='invoke')return
      const key=i?n.steps[i-1].name:n.x.name,a=step.args
      if(i&&key==='param')note(a[1],a[2],step,a[0]?.v)
      if(!i&&key==='talentParam')note(a[2]||{k:'value',v:'04'},a[1],step,'talent')
      if(!i&&key==='tableParam')note(a[1],a[3],step)
      if(!i&&key==='traceEnabled'&&a[1]?.k==='value')gates.add(a[1].v)
      if(key==='includes'&&n.steps.some(s=>s.name==='disabledTraces')&&a[0]?.v)gates.add(a[0].v)
    })
  }
  for(const [code,columns] of tables){
    const row=info.find(t=>t.code===code)
    const refs=new Set([...String(row?.text||'').matchAll(/#(\d+)\[/g)].map(m=>+m[1]-1))
    const varying=columns.filter(c=>refs.has(c.index)&&new Set(c.values).size>1)
    const use=reads.get(code),pattern=jsReads(code)
    // JS or a dynamically chosen table can provide the missing read. Keep these separate.
    const js=runtime.filter(([file,s])=>!file.startsWith('engine.js:')&&pattern.test(s)).map(([file])=>file)
    if(js.length)external.push({code,js})
    if(!row||!varying.length||js.length)continue
    const detail={code,title:row.title,line:columns[0].at.line,legacyTableRead:legacy===null?null:pattern.test(legacy)}
    if(!use){
      if(constants.has(code))continue
      // Identical full series sometimes share one implementation. Do not equate this with a verified alias.
      const sameSeries={}
      for(const c of varying){
        const matches=[...reads].flatMap(([other,read])=>(tables.get(other)||[])
          .filter(v=>(read.unknownColumn||read.cols.has(v.index))&&v.values.length===c.values.length&&v.values.every((x,i)=>x===c.values[i]))
          .map(v=>other+'.'+v.index))
        if(matches.length)sameSeries[c.index]=matches
      }
      unread.push({...detail,sameSeries})
    }else if(!use.unknownColumn){
      const cols=varying.filter(c=>!use.cols.has(c.index)).map(c=>c.index)
      if(cols.length)unreadColumns.push({...detail,cols})
    }
  }
  const extra=info.filter(t=>t.kind==='额外能力').map(t=>t.title)
  const rankGaps=[1,2,3,4,5,6].filter(i=>!ranks.has(i))
  const traceGaps=extra.filter(t=>!gates.has(t))
  const unlinked=[...tables.keys()].filter(k=>!reads.has(k)&&!constants.has(k)&&!external.some(r=>r.code===k))
  return {id,name:prop('name')||ast.name,legacy:legacy!==null,coverage:prop('coverage'),tables:tables.size,
    scales:ast.members.filter(m=>m.k==='scale').length,unread,unreadColumns,levelMismatch,unlinked,
    reference:{entries:info.length,traces:extra.length,ranks:info.filter(s=>s.kind.startsWith('星魂')).length},
    traceGaps,rankGaps,dynamic:distinct(dynamic),exitHooks:distinct(exitHooks),external,
    jsIdentity:runtime.filter(([,s])=>s.includes("'"+id+"'")||s.includes('"'+id+'"')).map(([line])=>line)}
}
const rows=list('sre/roster').filter(f=>/\.sr[ez]$/.test(f)&&(!selected.size||selected.has(f.slice(0,-4)))).map(audit)
if(!rows.length||selected.size&&rows.length!==selected.size)throw Error('未找到指定角色，请核对编号或 --lab 目录')
if(values.json)console.log(JSON.stringify({roles:rows.length,flaggedRoles:summarize(rows),rows},null,2))
else{
  console.log('静态线索，不能据此判定机制缺失。只列文案引用过且随等级变化的参数。表号后的 .N 为从 0 开始的列。')
  for(const r of rows){
    const ids=[...r.unread.map(x=>x.code),...r.unreadColumns.flatMap(x=>x.cols.map(n=>x.code+'.'+n))]
    console.log(r.id,r.name,'未见读取',ids.join(',')||'—','未见行迹开关',r.reference.traces?r.traceGaps.length+'/'+r.reference.traces:'文案缺',
      '未见星魂条件',r.rankGaps.join(',')||'—',r.levelMismatch.length?'等级越表 '+r.levelMismatch.map(x=>x.code+'@L'+x.line).join(','):'',
      r.external.length?'JS 另读 '+r.external.map(x=>x.code).join(','):'',r.dynamic.length?'动态表@L'+r.dynamic.join(','):'')
  }
  console.log('角色',rows.length,'。加 --json 可查表名、行号、JS 线索、旧脚本对照和自述限制。')
}
