// Browser integration test. Serve only the two generated standalone pages
// on a random local port. Each case owns a fresh, disposable browser context.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'

const entry=new URL('../../',import.meta.url)
const files=new Map(['index.html','ide.html'].map(name=>[name,new URL(name,entry)]))
for(const file of files.values())fs.accessSync(file,fs.constants.R_OK)
const screen={width:1440,height:900}
const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true})
const server=http.createServer((req,res)=>{
 const file=files.get(req.url.slice(1).split('?')[0])
 if(!file)return res.writeHead(404).end()
 res.setHeader('Content-Type','text/html;charset=utf-8')
 fs.createReadStream(file).pipe(res)
})
async function suite(name,run){
 const root='http://127.0.0.1:'+server.address().port+'/'
 const c=await b.newContext({viewport:screen,locale:'zh-CN'}),errors=[]
 c.on('page',p=>{
   p.setDefaultTimeout(20000)
   p.on('pageerror',e=>errors.push(e.message))
 })
 const p=await c.newPage()
 const click=async(op,page=p)=>page.locator('[data-do="'+op+'"]:visible').first().click()
 const ready=async(page=p)=>page.waitForFunction(()=>document.querySelector('#srStatus')?.textContent.includes('检查通过'))
 try{
   await run({c,p,b,screen,url:root+'ide.html',sim:root+'index.html',click,ready})
   assert.deepEqual(errors,[])
   console.log('✓ '+name)
 }finally{await c.close()}
}
try{
 await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve))

 await suite('跨项目引用、重命名预检、保留草稿与版本保护',async({p,url,click,ready})=>{
   await p.goto(url+'#rules')
   await click('tideDemo');await click('confirm');await ready()
   const users=p.locator('#skillText .moduleUsers button')
   assert.equal(await users.count(),3)
   await p.locator('#skillText .ruleRelation:not(.moduleUsers) button').filter({hasText:'Surge'}).click()
   await p.waitForFunction(()=>srName()==='Surge.sre')
   await ready()
   assert.equal(await users.count(),4)
   assert.equal(await users.filter({hasText:'经 Tides'}).count(),3)
   await users.filter({hasText:'守灯人'}).click()
   await p.waitForFunction(()=>srName()==='Beacon.sre')
   await ready()
   const showRefs=async name=>{
     await p.evaluate(()=>referenceDialog())
     await p.locator('#refNames button').filter({hasText:name}).click()
   }
   await showRefs('addTide')
   assert.equal(await p.locator('#refDetail .refRows button').count(),3)
   await p.locator('#refDetail .refAt').first().click()
   await p.waitForFunction(()=>srName()==='Tides.sre'&&srEditor.value.slice(srEditor.selection.from).startsWith('addTide'))
   await ready()
   const stored=()=>p.evaluate(()=>srVault.read())
   const before=await stored()
   const rename=async()=>{
     await p.locator('.cm-content').first().focus()
     await p.keyboard.press('F2')
     await p.waitForSelector('#renameTo')
     assert.match(await p.locator('dialog').innerText(),/更新并保存 4 个项目/)
   }
   const button='dialog .modalfoot .primary'
   const enter=async()=>{
     await p.fill('#renameTo','增潮')
     await p.waitForSelector('dialog .modalfoot .primary:enabled')
   }
   await rename()
   await p.fill('#renameTo','surgeDamage')
   await p.waitForSelector('#renameResult.warning')
   assert.equal(await p.isEnabled(button),false)
   await enter()
   // A different tab begins editing a consumer after validation.
   await p.evaluate(()=>{
     const r=srVault.read().find(t=>t.example==='tide:Beacon.sre')
     localStorage.setItem(recordDraft(r),JSON.stringify({version:r.version,files:{'Beacon.sre':'// 另一个窗口尚未保存'}}))
   })
   await click('confirm')
   assert.deepEqual(await stored(),before)
   assert.ok(await p.evaluate(()=>{
     const r=srVault.read().find(t=>t.example==='tide:Beacon.sre')
     const d=localStorage.getItem(recordDraft(r))
     localStorage.removeItem(recordDraft(r))
     return d.includes('另一个窗口尚未保存')
   }))

   await rename();await enter()
   // Simulate a version change just before the single storage write.
   await p.evaluate(()=>{
     const all=srVault.read()
     srVault.commit(all,all.map((x,i)=>i===0?{...x,version:'next'}:x))
   })
   await click('confirm')
   assert.deepEqual((await stored()).map(p=>p.files),before.map(p=>p.files))
   await p.evaluate(records=>srVault.commit(srVault.read(),records),before)
   await rename();await enter();await click('confirm')
   await p.waitForFunction(()=>srVault.read().filter(r=>Object.values(r.files).some(s=>s.includes("增潮"))).length===4)
   await ready()
   const after=await stored()
   assert.equal(after.filter((r,i)=>r.version!==before[i].version).length,4)
   assert.ok(after.find(r=>r.example==='tide:Tides.sre').files['Tides.sre'].includes('调用 addTide'))
   await showRefs('增潮')
   assert.equal(await p.locator('#refDetail .refRows button').count(),3)
   await p.locator('#refDetail .refRows button').filter({hasText:'摆渡人'}).click()
   await p.waitForFunction(()=>srName()==='摆渡人.srz'&&srEditor.value.slice(srEditor.selection.from).startsWith('增潮'))
   await ready()
 })


 await suite('新建库、命途、装备、跨项目引用与移除保护',async({p,url,click,ready,sim})=>{
  const store=()=>p.evaluate(()=>srVault.read())
  let n=0
  for(const [kind,name,lang] of [['library','潮声','srz'],['path','归航','sre'],['cone','潮音','srz'],['outer','海面','sre'],['inner','海岸','srz']]){
    await p.goto(url+'#rules');await p.waitForSelector('.ruleHeading')
    await click('ruleNew')
    await p.selectOption('#ruleKind',kind);await p.selectOption('#ruleLanguage',lang)
    await p.fill('#ruleTitle',name)
    if(kind==='cone')await p.selectOption('#ruleSelectPath','归航')
    const err=await p.locator('#ruleError').innerText()
    assert.equal(err,'');await click('confirm')
    await ready()
    if(kind==='outer'){
      await click('useLibrary')
      await p.fill('#ruleQuery','潮声')
      await p.locator('#useModules button').first().click()
      await p.waitForFunction(()=>srEditor.value.startsWith('use 潮声'))
      await ready()
    }
    await click('save')
    await p.waitForFunction(n=>srVault.read().length===n,++n)
    await ready()
  }
  await p.goto(url+'#rules')
  await p.waitForSelector('.ruleTabs')
  await p.locator('button[data-item]').filter({hasText:'潮声'}).first().click()
  await click('ruleRemove')
  assert.ok((await p.locator('dialog').innerText()).includes('仍在使用'))
  await p.goto(sim)
  await p.waitForFunction(()=>typeof sim!=='undefined'&&sim&&!worker)
  assert.deepEqual(await p.evaluate(()=>[cones[90000]?.name,relics[200],relics[800]]),['潮音','海面','海岸'])
 })


 await suite('叠影、共享资源变化、触发者与源码跳转',async({p,url,click,ready,sim})=>{
  await p.goto(url+'#rules');await click('tideDemo');await click('confirm');await ready()
  for(const [rank,actor,value] of [['1','摆渡人',0],['5','守灯人',4],['0',null,5]]){
    if(rank!=='1')await p.goto(url+'#rules')
    await click('demoTrial')
    await p.selectOption('#tideRank',rank);await click('confirm')
    await p.waitForURL(sim+'*');await p.waitForFunction(()=>typeof sim!=='undefined'&&sim?.rows?.length&&!worker)
    const data=await p.evaluate(()=>({seed:cfg.seed,sp:sim.rows.at(-1).after.shared.潮位,actions:sim.rows.map(x=>[x.actor,x.hits.filter(t=>t.type==='潮涌').map(t=>t.from)]),trace:sim.rows.map(r=>(r.srSources||[]).map(t=>[t.file,t.line,t.label,t.key?'user':'stock']))}))
    assert.equal(data.seed,'tide')
    assert.equal(data.sp,value)
    assert.deepEqual(data.actions.flatMap(x=>x[1]),actor?[actor]:[])
    if(rank==='1'){
      const row=data.actions.findIndex(x=>x[1].length);await click('sel:'+row)
      const changes=await p.locator('.diff').filter({hasText:'潮位'}).allTextContents()
      assert.equal(changes.length,1);assert.match(changes[0],/潮位.*4.*0.*−4/)
      await p.locator('.srLocations summary').click()
      const i=data.trace[row].findIndex(r=>r[0]==='Tides.sre')
      assert.ok(i>=0,'trace missing')
      await click('srLocate:'+i);await ready()
      assert.deepEqual(await p.evaluate(()=>[srName(),srCursorLine()]),data.trace[row][i].slice(0,2))
    }
  }
 })


 await suite('多标签同步、无效修改拦截及 JSON / PNG 交叉导入',async({p,c,b,screen,url,sim,click,ready})=>{
  const key='star-lab:characters:2',list=async q=>q.evaluate(k=>JSON.parse(localStorage.getItem(k)||'[]'),key)
  const open=async name=>{
     await p.evaluate(f=>{const i=srProjects.findIndex(g=>g.record?.files[f]);if(i<0)throw Error('missing '+f);gotoRole(i)},name)
     await p.waitForFunction(f=>srName()===f,name)
     await ready()
     assert.ok(!(await p.locator('.proseNotice:visible').allTextContents()).join(' ').includes('缺少依赖'))
  }
  await p.goto(url+'#rules')
  await click('tideDemo');await click('confirm');await ready()
  assert.equal((await list(p)).length,6)
  const q=await c.newPage();await q.goto(sim)
  await q.waitForFunction(()=>typeof sim!=='undefined'&&sim&&!worker)
  await q.evaluate(()=>{
    const next=axisConfig({team:['tide-beacon','tide-ferry'],limit:115,stage:'单目标训练',meanCrit:true,seed:'tide'},allStages(),catalog)
    next.team[0]=swapGear(next.team[0],{...next.team[0].gear,cone:'91071',super:1})
    cfg=next;run()
  })
  const observe=async n=>{
    await q.waitForFunction(n=>!worker&&sim?.rows.flatMap(a=>a.hits).find(h=>h.type==='潮涌')?.bonus===n,n)
    const res=await q.evaluate(()=>sim.rows.flatMap(a=>a.hits).filter(h=>h.type==='潮涌').map(h=>[h.from,h.bonus,Math.round(h.value)]))
    assert.deepEqual(res,[['摆渡人',n,n===2.5?866:1386]])
  }
  await observe(2.5)
  await open('Surge.sre')
  const edit=async (old,next)=>{
    await p.evaluate(([old,next])=>{const src=srEditor.value;if(!src.includes(old))throw Error('bad replacement');srEditor.insert(src.replace(old,next),0,src.length)},[old,next])
    await p.waitForFunction(s=>srDraft()[srName()].includes(s),next)
    await click('save')
  }
  const rev=await p.evaluate(()=>srProject().record.version)
  await edit(' * 25%', ' * 50%')
  await p.waitForFunction(v=>srProject().record.version!==v,rev);await ready()
  await observe(4)
  const saved=await list(p)
  assert.equal(saved.filter(x=>x.example).length,6)
  await edit('fn surgeDamage', 'fn renamedDamage')
  await p.waitForFunction(()=>!document.querySelector('#diagnostics').hidden)
  assert.deepEqual(await list(p),saved)
  await p.evaluate(()=>{srEditor.insert(srProject().record.files[srName()],0,srEditor.value.length)})
  await ready()
  const packs=[]
  for(const [f,op] of [['Beacon.sre','exportJSON'],['摆渡人.srz','exportCard'],['航标.srz','exportJSON']]){
    await open(f);await click('download')
    const [dl]=await Promise.all([p.waitForEvent('download'),click(op)])
    const buffer=fs.readFileSync(await dl.path()),name=dl.suggestedFilename()
    if(op==='exportJSON'){
      const v=JSON.parse(buffer.toString());assert.equal(v.shared.length,3); assert.equal(Object.keys(v.files).length,4)
      assert.ok(!saved.some(a=>buffer.toString().includes(a.key)))
    }
    const mimeType=op==='exportJSON'?'application/json':'image/png'
    packs.push({name,mimeType,buffer})
  }
  const second=await b.newContext({viewport:screen,locale:'zh-CN'})
  const r=await second.newPage();r.setDefaultTimeout(20000)
  const pageErr=[];r.on('pageerror',e=>pageErr.push(e.message))
  for(const [i,file] of packs.entries()){
    await r.goto(url+'#home');await r.waitForSelector('#homeImport',{state:'attached'})
    await r.locator('#homeImport').setInputFiles(file)
    if(!i)await click('confirm',r)
    await ready(r)
    await click('save',r)
    await r.waitForFunction(([k,n])=>JSON.parse(localStorage.getItem(k)||'[]').length===n,[key,i+4])
  }
  assert.deepEqual(pageErr,[])
  await r.goto(sim)
  await r.waitForFunction(()=>typeof sim!=='undefined'&&sim&&!worker)
  assert.deepEqual(await r.evaluate(()=>[catalog['tide-beacon']?.name,catalog['tide-ferry']?.name,cones['91071']?.name,relics['871']]),['守灯人','摆渡人','潮痕','礁石与灯塔'])
  await second.close()
 })


 await suite('项目集只含源码，自动携带依赖，空白库导入、复用和冲突拦截',async({p,b,url,screen,click,ready,sim})=>{
   await p.goto(url+'#rules')
   await click('tideDemo');await click('confirm');await ready()
   await click('download');await click('exportCollection')
   await p.waitForSelector('#collectionList input')
   const inputs=p.locator('#collectionList input')
   assert.equal(await inputs.count(),6)
   assert.equal(await p.locator('#collectionList input:checked').count(),6)
   assert.equal(await p.locator('#collectionList input:disabled').count(),3)
   const [dl]=await Promise.all([p.waitForEvent('download'),click('confirm')])
   const doc=JSON.parse(fs.readFileSync(await dl.path(),'utf8'))
   assert.deepEqual(Object.keys(doc).sort(),['format','projects'])
   assert.equal(doc.format,'littleica.collection/1')
   assert.equal(doc.projects.length,6)
   for(const part of doc.projects)assert.deepEqual(Object.keys(part),['files'])
   const second=await b.newContext({viewport:screen,locale:'zh-CN'})
   const r=await second.newPage(),pageErr=[]
   r.on('pageerror',e=>pageErr.push(e.message));r.setDefaultTimeout(20000)
   const incoming=async doc=>{
     await r.goto(url+'#rules')
     await r.locator('#homeImport').setInputFiles({name:'潮汐.collection.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(doc))})
     await r.waitForSelector('#incomingCollection')
   }
   await incoming(doc)
   assert.equal(await r.locator('#incomingCollection > div').count(),6)
   assert.equal(await r.evaluate(()=>srVault.read().length),0)
   await click('confirm',r);await ready(r)
   const saved=await r.evaluate(()=>srVault.read())
   assert.equal(saved.length,6)
   assert.equal(saved.filter(a=>a.example).length,6)
   await incoming(doc)
   assert.equal(await r.locator('#incomingCollection em').filter({hasText:'复用'}).count(),6)
   assert.equal(await r.locator('dialog [data-do=confirm]').count(),0)
   await click('close',r)
   const fork=doc.projects.find(p=>p.files['Surge.sre'])
   fork.files['Surge.sre']=fork.files['Surge.sre'].replace(' * 25%', ' * 50%')
   await incoming(doc)
   assert.equal(await r.locator('#incomingCollection .warning').count(),1)
   assert.equal(await r.locator('dialog [data-do=confirm]').count(),0)
   assert.deepEqual(await r.evaluate(()=>srVault.read()),saved)
   await click('close',r)
   await click('tideDemo',r);await ready(r)
   await click('demoTrial',r)
   await click('confirm',r)
   await r.waitForFunction(()=>typeof sim==='object'&&sim&&!worker)
   assert.equal(await r.locator('.resHeading').textContent(),'潮位')
   const hit=async()=>r.evaluate(()=>sim.rows.flatMap(row=>row.hits).find(h=>h.type==='潮涌')?.from)
   assert.equal(await hit(),'摆渡人')
   await click('resources',r)
   const initial=r.locator('dialog [name="shared_0"]')
   assert.equal(await initial.inputValue(),'0')
   await initial.fill('2')
   await r.locator('dialog .modalfoot .primary').click()
   await click('run',r)
   await r.waitForFunction(()=>!worker&&runCfg.shared.潮位===2)
   assert.equal(await hit(),'守灯人')
   await click('resources',r)
   const keep=r.locator('.rulePickFields input[type=checkbox]')
   assert.ok(await keep.isChecked())
   await keep.uncheck()
   await r.locator('dialog .modalfoot .primary').click()
   await click('run',r)
   await r.waitForFunction(()=>!worker&&runCfg.ruleOptions?.['Tides/keep']===false)
   await click('resources',r)
   assert.equal(await keep.isChecked(),false)
   await click('resetRules',r)
   assert.ok(await keep.isChecked())
   await r.locator('dialog .modalfoot .primary').click()
   await click('run',r)
   await r.waitForFunction(()=>!worker&&!runCfg.ruleOptions)
   // A conflict can be opened as a local draft, without changing any live code.
   await incoming(doc)
   await click('compareLibrary:0',r)
   assert.equal(await r.locator('.srPatch pre').count(),2)
   assert.match(await r.locator('.srPatch pre').first().innerText(),/25%/)
   assert.match(await r.locator('.srPatch pre').last().innerText(),/50%/)
   await click('confirm',r);await ready(r)
   assert.equal(await r.evaluate(()=>srName()==='Surge.sre'&&modified()&&srDraft()[srName()].includes('50%')),true)
   assert.deepEqual(await r.evaluate(()=>srVault.read()),saved)
   await incoming(doc)
   await click('compareLibrary:0',r);await click('confirm',r)
   await r.waitForFunction(()=>document.querySelector('#toast')?.textContent.includes('未保存的草稿'))
   assert.deepEqual(await r.evaluate(()=>srVault.read()),saved)
   await r.goto(url+'#ide')
   await r.evaluate(()=>gotoRole(srProjects.findIndex(g=>g.record?.files['Surge.sre'])))
   await ready(r);await click('save',r)
   await r.waitForFunction(()=>srVault.read().some(p=>p.files['Surge.sre']?.includes('50%')))
   await incoming(doc)
   assert.equal(await r.locator('#incomingCollection em').filter({hasText:'复用'}).count(),6)
   await click('close',r)
   assert.deepEqual(pageErr,[])
   await second.close()
 })

 await suite('光锥比较、取消和确认换装',async({p,sim,url,click,ready})=>{
  await p.goto(sim+'#warehouse')
  await p.locator('#instanceEditor select[name=cone]').waitFor()
  const first=await p.inputValue('[name=cone]'),focus=await p.evaluate(()=>document.querySelector('#instanceEditor select[name=cone]').selectedOptions[0].textContent)
  await p.click('#conePreview')
  await p.locator('#coneList button').nth(1).click()
  await p.locator('#coneDetail [data-rank="5"]').click()
  const id=await p.locator('#coneList button[aria-pressed=true]').getAttribute('data-cone')
  assert.notEqual(id,first)
  assert.equal(await p.inputValue('[name=cone]'),first)
  await p.locator('dialog .modalfoot button').first().click()
  assert.equal(await p.inputValue('[name=cone]'),first)
  await p.click('#conePreview')
  await p.fill('#findCone',id)
  await p.locator('#coneList button').first().click()
  await p.locator('#coneDetail [data-rank="5"]').click()
  assert.equal(await p.locator('#coneList button').count(),1)
  await p.setViewportSize({width:390,height:844})
  await p.locator('dialog .modalfoot .primary').click()
  assert.equal(await p.inputValue('[name=cone]'),id)
  assert.equal(await p.inputValue('[name=super]'),'5')
  assert.equal(await p.locator('#saveState').innerText(),'未保存')
 })

}finally{
 server.close()
 await b.close()
}
