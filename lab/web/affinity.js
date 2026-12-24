// Independent authoring draft. Only an explicit import replaces the battle lineup.
const trialNames=['原角色','仅加增伤','完整奇缘']
let labDraft,labResults,labConfigs,labIndex=2,labTimer
function blankLab(){
 return {patch:structuredClone(DATA.augment),team:['1401','','',''],keys:[],stage:'training-3',limit:450,seed:cfg.seed,custom:false}
}
function labBuilds(id){return getBuilds(id).map(v=>[keyOf(v),v])}
function labBuild(id,i){
 const builds=labBuilds(id)
 return (builds.find(([key])=>key===labDraft.keys[i])||builds[0])[1]
}
function labSelect(label,key,value,options){
 return '<label>'+label+'<select aria-label="'+label+'" data-lab="'+key+'">'+options.map(([id,name])=>'<option value="'+esc(id)+'" '+(String(value)===String(id)?'selected':'')+'>'+esc(name)+'</option>').join('')+'</select></label>'
}
function labField(label,key,value,max,unit='',min=0){
 return '<label>'+label+'<span><input type="number" data-lab="'+key+'" aria-label="'+label+'" min="'+min+'" max="'+max+'" step="1" value="'+value+'">'+unit+'</span></label>'
}
function labAttack(p){return p.事件.冷漠的诚实[0][3][0][2]}
function labText(){
 const p=labDraft.patch
 if(labDraft.custom)return '本次使用自定义规则，展开下方规则文件查看实际触发条件和效果。'
 const [hit,mark]=labAttack(p)
 return '大黑塔造成的伤害提高 <b>'+p.增幅.dmg+'%</b>。行迹【冷漠的诚实】每计入 <b>'+p.事件.冷漠的诚实[0][2]+'</b> 个目标，大黑塔发动追加攻击，对敌方全体造成等同于大黑塔 <b>'+hit[2]+'%</b> 攻击力的冰属性伤害，并对其中【解读】层数最多的目标额外施加 <b>'+mark[2]+'</b> 层【解读】。本次追加攻击造成伤害时，被视为造成了战技伤害。'
}
function affinityPage(){
 if(!labDraft)labDraft=blankLab()
 const d=labDraft,p=d.patch,hit=d.custom?null:labAttack(p),u=labBuild('1401',0)
 if(!stageBy(d.stage))d.stage='training-3'
 const stage=stageBy(d.stage)
 const builds=(id,i)=>labSelect(i?'队友实例 '+i:'大黑塔实例','build'+i,keyOf(labBuild(id,i)),labBuilds(id).map(([k,t])=>[k,t.rank+'魂 · '+t.instance]))
 const others=d.team.slice(1).map((id,i)=>'<div class="labLine">'+labSelect('队友 '+(i+1),'mate'+(i+1),id,[['','空位'],...Object.values(catalog).filter(r=>r.id===id||!d.team.includes(r.id)).map(r=>[r.id,r.name])])+(id?builds(id,i+1):'')+'</div>').join('')
 $('#main').innerHTML='<section class="labPane">'+
 '<div class="panel labDesign"><div class="labHero">'+art('1401')+'<div><small>'+icon('Sparkles',15)+' 奇缘星魂　/　同人试作</small><h1>'+esc(p.名称)+'</h1><span>大黑塔　·　冰　/　智识</span></div></div>'+
 '<div class="labCopy"><p id="labDesc">'+labText()+'</p>'+
 (hit?'<div class="labNum">'+labField('伤害提高','dmg',p.增幅.dmg,10000,'%')+labField('追击倍率','scale',hit[0][2],10000,'%')+labField('施加解读','mark',hit[1][2],42,' 层')+labField('累计目标数','threshold',p.事件.冷漠的诚实[0][2],100,' 个',6)+labField('攻击段数','segments',hit[0][3],50,' 段',1)+labField('追击削韧','tough',hit[0][4],1000)+'</div>':'')+
 '<div class="labTools">'+btn('affCode','查看原角色脚本',icon('CodeXml',15)+'原角色','link')+btn('affEdit','编辑奇缘规则',icon('Braces',15)+'奇缘规则','link')+btn('affReset','还原奇缘草案',icon('RotateCcw',14)+'还原草案','link end')+'</div>'+
 '<div id="labEditor" hidden><textarea spellcheck="false" aria-label="奇缘规则"></textarea><div class="labTools">'+btn('affSave','导出规则文件',icon('Download',15)+'导出','link')+btn('affApply','校验规则并试算',icon('Play',14)+'校验并试算','secondary end')+'</div></div></div></div>'+
 '<div class="panel labSetup"><div class="labTitle">'+icon('UsersRound')+'试算配置'+btn('affBuild','在实例仓库调整实例','调整配装'+icon('ChevronRight',13),'link end')+'</div><div class="labLine">'+builds('1401',0)+labSelect('关卡','stage',d.stage,allStages().map(t=>[t.stageId,(t.mode==='free'?'':roundModes[t.mode]+(aaPeriod(t)?' '+editionLabel(aaPeriod(t)):'')+' · ')+t.preset]))+'</div>'+
 '<small class="labGear">'+esc(coneName(u))+' · '+esc(relics[u.gear.outer]||'散件')+' · '+esc(relics[u.gear.inner]||'散件')+'</small>'+
 '<div class="labLine">'+(stage.finish==='av'?labField('行动值上限','limit',d.limit,100000,' AV',1):'<small>'+esc(stageMeta(stage))+'</small>')+'<label>随机种子<input aria-label="随机种子" data-lab="seed" value="'+esc(d.seed)+'" maxlength="32"></label></div>'+
 '<details '+(d.team.filter(Boolean).length>1?'open':'')+'><summary>'+icon('Users',15)+'手动选队友　'+(d.team.filter(Boolean).length-1)+' / 3 '+icon('ChevronDown',15)+'</summary>'+others+'</details></div></section>'+
 '<section id="labPanel" class="labPane" aria-live="polite"></section>'
 $('#labEditor textarea').value=JSON.stringify(p,null,2)
 for(const el of $$('[data-lab]')){
   el.addEventListener(el.matches('select')?'change':'input',()=>{
     const k=el.dataset.lab,v=el.value
     if(el.matches('select')){
       if(k.startsWith('mate')){d.team[+k.at(-1)]=v;d.keys[+k.at(-1)]=null}
       if(k.startsWith('build'))d.keys[+k.at(-1)]=v
       if(k==='stage'){d.stage=v;d.limit=stageBy(v).limit}
       return affinityPage()
     }
     clearTimeout(labTimer)
     if(k==='seed')d.seed=v
     else if(k==='limit')d.limit=+v
     else{
       if(k==='dmg')p.增幅.dmg=+v
       if(k==='scale')hit[0][2]=+v
       if(k==='tough')hit[0][4]=+v
       if(k==='mark')hit[1][2]=+v
       if(k==='threshold'){p.事件.冷漠的诚实[0][2]=+v;p.资源.追击进度=+v-1}
       if(k==='segments')hit[0][3]=+v
       $('#labDesc').innerHTML=labText()
       $('#labEditor textarea').value=JSON.stringify(p,null,2)
     }
     labConfigs=null
     labTimer=setTimeout(labRun,230)
   })
 }
 labRun()
}
function labError(t){
 if(page==='affinity')$('#labPanel').innerHTML='<div class="panel labSetup"><p class="down">'+esc(t)+'</p></div>'
}
function labRun(proposal){
 clearTimeout(labTimer)
 if(page!=='affinity')return
 labResults=labConfigs=null
 const d=labDraft,patch=proposal??d.patch,base=fresh()
 for(const el of $$('[data-lab]'))if(!el.checkValidity()||el.value===''&&el.type==='number')return labError('检查「'+el.getAttribute('aria-label')+'」的取值范围。')
 base.team=d.team.map((id,i)=>id?battleCopy(labBuild(id,i)):null).filter(Boolean)
 base.meanCrit=true;base.seed=d.seed.trim()||'0'
 loadStage(base,stageBy(d.stage))
 if(base.finish==='av')base.limit=d.limit
 const configs=[null,{...patch,事件:{}},patch].map(p=>p?{...base,augments:{1401:p}}:base)
 $('#labPanel').innerHTML='<div class="panel labSetup"><p>正在运行三组对照…</p></div>'
 exec('affinity',{configs},sources,({trials})=>{
   if(page!=='affinity')return
   if(proposal){d.patch=proposal;d.custom=true;affinityPage();return}
   labConfigs=configs;labResults=trials;labReport()
 },labError)
}
function labReport(){
 const a=labResults,c=labConfigs[0],trial=a[labIndex],max=Math.max(1,...a.map(r=>r.total))
 const change=(x,y)=>y?((x>=y?'+':'')+n(100*(x/y-1),1)+'%'):'—'
 const gain=x=>(x>=0?'+':'')+n(x)
 const fixed=c.finish==='av'&&a.every(r=>Math.abs(r.av-c.limit)<.01)
 const rowLabel=x=>x.name==='我有一个大胆的想法'?'强化战技':x.kind
 const team=c.team.map(t=>face(t.id)).join('')
 const count=(r,k)=>r.rows.filter(x=>rowLabel(x)===k).length
 const cols=a.map((r,i)=>'<button class="labBar b'+i+(labIndex===i?' picked':'')+'" data-do="affShow:'+i+'"><span>'+trialNames[i]+'</span><span><i style="width:'+100*r.total/max+'%"></i></span><b>'+n(r.total)+'</b><small>'+(fixed?(i?change(r.total,a[0].total):'基准'):n(r.av,1)+' AV')+'</small></button>').join('')
 const log=trial.rows.map((x,j)=>'<tr data-do="affOpen:'+x.i+'" class="'+(x.kind==='追加攻击'?'labFollow':'')+'"><td>'+n(x.av,2)+'</td><td><button type="button" title="'+esc(x.name)+'">'+esc(rowLabel(x))+'</button></td><td>'+n(x.damage)+'</td><td>'+n(x.energy,1)+'</td><td>'+x.sp+'</td><td>'+x.inspiration+'</td><td>'+x.answer+'</td><td>'+(x.progress??'–')+'</td><td>'+esc(x.marks)+'</td></tr>').join('')
 $('#labPanel').innerHTML='<div class="panel labReport"><div class="labTitle">'+icon('BarChart3',20)+'全队伤害对照<span class="end">'+team+'</span></div>'+
 '<small class="labMeta">'+esc(c.preset)+'　·　'+esc(endLabel(c))+'　·　期望暴击　·　同一组实例</small>'+
 '<div class="labBars">'+cols+'</div>'+
 (fixed?'<div class="labGain"><div><small>仅增伤与原角色之差</small><b>'+gain(a[1].total-a[0].total)+'</b></div><div><small>新机制额外贡献</small><b>'+gain(a[2].total-a[1].total)+'</b></div><div><small>完整奇缘相对原角色</small><b>'+change(a[2].total,a[0].total)+'</b></div></div>':
 '<p class="muted">每组按关卡条件独立结束。清场时优先对比用时，累计伤害含溢出。</p>')+
 '</div><div class="panel labLog"><div class="labTitle">'+icon('Activity',18)+'大黑塔行动记录'+btn('affOpen','将本组配置送入战斗模拟','导入战斗模拟'+icon('ArrowRight',15),'link end')+'</div>'+
 '<div class="labTabs">'+trialNames.map((t,i)=>btn('affShow:'+i,t,t,i===labIndex?'on':'')).join('')+'</div>'+
 '<div class="labStats"><span>个人伤害 <b>'+n(trial.personal)+'</b></span><span>强化战技 <b>'+count(trial,'强化战技')+'</b></span><span>追加攻击 <b>'+count(trial,'追加攻击')+'</b></span><span>'+esc(trial.reason)+'</span></div>'+
 '<div class="labTable scroll"><table><thead><tr>'+['行动值','行动','伤害','能量','战技点','灵感','谜底','进度','解读 · 站位顺序'].map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+log+'</tbody></table></div>'+
 '<small class="labNote">'+(trial.rows.length?'资源显示行动后数值。点击任一行，将本组导入战斗模拟并定位该动作。':'本组没有角色行动。')+'</small></div>'
}
function affinityAction(op,arg){
 if(op==='affOff'){delete cfg.augments['1401'];changed();render();run();return}
 const d=labDraft
 if(op==='affBuild')return openLibrary('1401',labBuild('1401',0).key)
 if(op==='affCode'){chosenFile='1401.js';return navigate('code')}
 if(op==='affEdit'){$('#labEditor').hidden=!$('#labEditor').hidden;return}
 if(op==='affSave')return download('奇缘星魂-大黑塔.json',$('#labEditor textarea').value)
 if(op==='affApply'){
   try{
     const patch=JSON.parse($('#labEditor textarea').value)
     if(!patch||typeof patch!=='object')throw Error('需要规则对象')
     labRun(patch)
   }catch(err){labError(err.message)}
   return
 }
 if(op==='affReset'){d.patch=structuredClone(DATA.augment);d.custom=false;return affinityPage()}
 if(!labConfigs||!labResults)return
 if(op==='affShow'){labIndex=+arg;labReport();return}
 if(op==='affOpen'){
   const copy=structuredClone(labConfigs[labIndex])
   const ix=arg==null?labResults[labIndex].rows.find(t=>t.kind==='追加攻击')?.i??0:+arg
   exec('simulate',{cfg:copy},sources,({result})=>{
     if(page!=='affinity')return
     cfg=copy;runCfg=structuredClone(copy);sim=result;sel=ix;tab=viewer=0;dirty=false;actor=filter='全部'
     navigate('sim')
     $('.act[aria-selected="true"]')?.scrollIntoView({block:'nearest'})
     if(innerWidth<860&&arg!=null)$('.detail')?.classList.add('open')
   },labError)
 }
}
