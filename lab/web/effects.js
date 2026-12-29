// Reading a past row never calls live combat logic. All deltas come from that row's snapshots.
const effectLabels={fatigue:"造成伤害变化",dirtyHp:'可恢复生命上限降低',partner:'同袍',selfPoem:'真我之诗',pending:'待触发',expiring:'临时资源持有者',budStacks:'荒芜层数',foxStacks:'玑星太素层数',defDown:'防御降低',slow:'速度降低',natWeaken:'造成伤害降低',weakness:'植入弱点',taunt:'嘲讽目标',冰ResDown:'冰抗性降低',publicCD:'攻击此目标时暴击伤害',selfCD:'施加者额外暴击伤害',bait:'饲饵',basicCrit:'普攻暴击率保底',resurgence:'再现判定',lifePoem:'生命之诗',years:'岁月之诗',sky:'晴空之诗剩余次数',overload:'过载',refunded:'首次返还已触发',marchShieldBorn:'护盾施加回合',active:'助战生效',penActive:'穿透生效',memory:'回忆',last:'上次触发行动',butterflyFromAlly:'乱蝶来源为队友',counters:'剩余反击',hpNow:'当前生命',damageReduction:'受到伤害降低'}
const effectLabel=k=>effectLabels[k]||K[k]||affixNames[k]||k
const effectUnit=(frame,id)=>!id?null:frame.units.find(v=>v.uid===id)||frame.units.find(v=>v.memo?.uid===id)?.memo||frame.foes.find(v=>v.uid===id)
const signed=x=>(x>0?'+':'')+n(x,4)
const orderNum=(v,s)=>v==null?'':v+' '+s
const effectKey=f=>JSON.stringify([f.by,f.name])
const displayMod=(frame,k,v)=>{
 if(typeof v!=='number')return effectUnit(frame,v)?.name||String(v)
 if(k==='rainbow')return signed(v*100)+'%'
 if(k==='foxStacks'||k==='budStacks')return n(v)+' 层'
 if(k==='fatigue')return signed(-v)+'%'
 return signed(v)+pct(k)
}
const stateHints={
 灵感:'拥有灵感时战技强化，每次消耗 1 层，最多 4 层。',谜底:'每层使终结技伤害倍率增加 1%，最多 99 层。',追击进度:'行迹累计的目标数，达到试作奇缘阈值时发动追击并保留余数。',
 selfPoem:'花与箭的舞曲可追加真我弹射。',pursuit:'下一次符合条件的伤害提高 20%。',extraUsed:'本回合额外行动已使用。',penReady:'下次攻击可触发抗性穿透。',refunded:'入场后首次战技已返还 1 个战技点。',received:'已通过队友的治疗或护盾获得 1 点愿力。',firstUltimate:'六魂首次终结技的阿哈行动提前和 100 点笑点已结算。',
 firstSummon:'首次召唤小伊卡时，风堇基础回能 45 点。后续召唤基础回能 15 点。',
 marchTaunt:'持有护盾期间受击权重提高 500%。',study:'下一次战技的直伤额外提高 25%。',
 refund:'底本为欢愉角色且施放终结技时，真珠固定恢复 90 点能量。',broadcast:'全队欢愉度提高。具体数值见推流的面板加成。',
 revived:'本场自救已消耗。',selfHealUsed:'本场低生命值自救已消耗。',followUsed:'本回合的追击次数已消耗。',victory:'受到攻击后，获得光锥的额外防御加成。'
}
function collectEffects(frame,u){
 const list=new Map(),isFoe=!u.stats
 function add(f){
   const key=effectKey(f),old=list.get(key)
   if(old){
     for(const [k,v] of Object.entries(f.mods||{}))old.mods[k]=(old.mods[k]||0)+v
     if(f.info)old.info=[old.info,f.info].filter(Boolean).join(' ')
     return
   }
   list.set(key,{...f,mods:{...f.mods}})
 }
 if(u.away)add({by:u.uid,name:'离场',info:'暂时离开战场，行动条暂停，不能被指定。'})
 if(u.capturedBy)add({by:u.capturedBy,name:'被大手抓走',info:'无法行动或被选为目标。消灭抓走自己的手后获救。'})
 if(u.captive)add({by:u.uid,name:'紧握',info:'抓住了'+(frame.units.find(v=>v.uid===u.captive)?.name||'队友')+'。'})
 if(!isFoe)for(const f of u.buffs)add(f.srShield?{...f,info:'该护盾剩余 '+n(f.remaining,3)+' 点。多种护盾同时承受伤害，当前最多抵挡 '+n(u.shield,3)+' 点。'}:f)
 for(const f of u.effects||[])add(f)
 if(u.isMemo){
   if(u.shield>0&&!u.buffs.some(f=>f.srShield))add({by:u.shieldSource||u.owner,name:'护盾',info:'可吸收 '+n(u.shield,3)+' 点伤害。'})
   return list
 }
 if(isFoe){
   const s=u.state
   if(['ready','pending'].includes(s?.shieldStage))add({by:u.uid,name:'血脑屏障 · 锁血',info:'触发线 '+n(u.maxHp*.7)+'（70%）。开盾前本轮攻击最低保留 '+n(u.maxHp*.3)+' 生命（30%）。'})
   if(s?.barrier>0){
     add({by:u.uid,name:'血脑屏障',info:'剩余 '+n(s.barrier)+' / '+n(s.barrierMax)+'。锁定韧性，非欢愉伤害降低 75%。'+(u.phase===2?'速度提高 50%，解除时延后 100%。':'')})
     add({by:u.uid,name:'稳态失衡',count:s.charges,info:'速度 '+(u.phase===1?66:40)+'，下次削减屏障 '+n((u.phase===1?5:2.5)*(1+2*s.charges),2)+'%。累计削减 '+n(100*s.unbalanced,2)+'%，破盾时额外流失最多 '+n(35*(1-s.unbalanced),3)+'% 生命。'})
   }
   if(u.shield>0)add({by:u.uid,name:'护盾',info:'可吸收 '+n(u.shield,2)+' 点伤害。护盾存在时无法削韧。'})
   if(s?.diceCount)add({by:u.uid,name:'收束命运的博弈',info:'第 '+s.diceCount+' 次掷骰，我方选择'+({700023:'阿哈时刻',700025:'屏障',700027:'护盾',700029:'火属性伤害与强烈震荡',700031:'虚弱'}[s.dice]||s.dice)+'，其余两项由敌方获得。'})
   if(s?.eyes)add({by:u.uid,name:'贪饕之眼',count:s.eyes,info:'累计 6 个后在回合结束时触发「万物于我之中」。'})
   if(u.frozen)add({by:u.uid,name:'冻结',info:'下一次行动解除冻结，随后行动提前 50%。'})
   if(u.scales)add({by:'stage',name:'鳞甲',count:u.scales,mods:{damageReduction:u.scales*2},info:'每次受到攻击后失去 1 层。'})
   if(u.debt)add({by:'stage',name:'欢愉负债',info:'占用生命上限 '+n(u.debt,2)+' 点（'+n(100*u.debt/u.maxHp,3)+'%）。'})
   if(u.corrosion)add({by:'stage',name:'贪饕污染 · 4 级',info:'压制 '+n(u.corrosion.ratio*100,3)+'% / 77%，已累计流失 '+n(u.corrosion.suppressed,2)+' 点生命。'})
   return list
 }
 const s=u.state
 if(u.form)add({by:u.uid,name:'幻身',turns:u.form.turns,info:u.form.original+' 已离场，由'+u.form.name+'代替。持续时间结束或受到致命攻击时解除。全员陷入幻身时战斗失败。'})
 if(frame.shared.sharedShield>0)add({by:'stage',name:'悲剧内核',info:'全队共享护盾剩余 '+n(frame.shared.sharedShield,2)+' 点，先于个人护盾吸收伤害。'})
 if(u.shield>0&&!u.buffs.some(f=>f.srShield))add({by:u.shieldSource||u.uid,name:'护盾',turns:s.shieldTurns||s.gepShieldUntil-u.turn||undefined,info:'当前可吸收 '+n(u.shield,3)+' 点伤害。'})
 if(s.good>0)add({name:'好活当赏',by:u.uid,info:'当前 '+n(s.good,2)+' 点。'+(u.goodParts?.length?u.goodParts.map(t=>n(t.n,2)+' 点剩余 '+t.left+' 回合').join('，')+'。':'由抵御值折算，每 200 点计 1 点。')})
 if(s.barrier>0)add({name:'艺术壁垒',by:u.uid,info:'剩余抵御值 '+n(s.barrier,3)+'。单次最多抵消当次伤害的 60%。'})
 if(u.id==='1409'&&s.stacks){
   const spec=runCfg.team[u.slot],kit=kits[u.id],lv=traceLevel(kit,u.rank,spec.traces,'talent')
   add({name:'小伊卡 · 治疗增伤',by:u.uid,count:s.stacks,turns:s.stackTurns,info:'忆灵技增伤 '+n(kit.params['04'][lv-1][2]*100*s.stacks,3)+'%，随小伊卡的行动结算。'})
 }
 if(frame.shared.asc)add({name:'升格',by:frame.units.find(v=>v.id==='1511')?.uid,turns:frame.shared.asc,info:'按星神★阿哈的通常回合计时，当前为第 '+frame.shared.ascTier+' 档。'})
 for(const [key,v] of Object.entries(s)){
   if(!v||typeof v==='number'||key==='lifePoem'||key==='years')continue
   const f={by:v.owner||u.uid,name:catalog[u.id]?.fields[key]?.[0]||effectLabel(key),turns:v.turns}
   if(v===true)f.info=stateHints[key]||'当前已生效。'
   else if(typeof v==='string')f.info='关联目标 · '+(effectUnit(frame,v)?.name||v)
   else if(v.n!=null&&v.flat!=null)f.info='通常回合开始时治疗。基础量为施加者生命上限的 '+n(v.n*100,3)+'% + '+n(v.flat,3)+' 点。'
   else f.info=Object.entries(v).map(([k,x])=>effectLabel(k)+' '+String(x)).join(' · ')
   add(f)
 }
 for(const f of frame.globalEffects||[])add(f)
 return list
}
function describeEffect(f,frame,u){
 const owner=effectUnit(frame,f.by),spec=owner?.stats&&runCfg.team[owner.slot],gear=spec?.gear
 const lc=gear&&cones[gear.cone],p=lc?.params[gear.super-1]||[]
 const title=f.source||owner?.name||(f.by==='stage'?'关卡':'队伍')
 const names={'甘霖':'125','重循苦旅':'121','大公':'115','千星荟萃':'326','戏梦点星 · 暴伤':'133','戏梦点星 · 欢愉度':'133'}
 let source=title
 if(names[f.name])source+=' · '+relics[names[f.name]]
 else if(lc&&['新声','谕示','你我的旋律','上上签','影噬','启航','冰饮','零食','卫戍','冥花','炼狱'].includes(f.name))source+=' · '+lc.name
 let info=f.info||''
 if(f.control)info=f.skip?'无法施放终结技。回合开始时跳过本次行动。':'控制类负面状态。'
 if(f.firewall)info='免疫敌方施加的控制类负面状态。每波最多触发一次。'
 if(f.cocoonUntil)info='当前生命提高或获得护盾时解除。'+(f.cocoonUntil-u.turn>1?'可再行动一次。':'下个通常回合开始时未解除则退场。')
 if(f.name==='甘霖')info=(owner===u?'为其他队友提供治疗后，每回合最多触发一次。自身速度提高基础速度的 6%。':'')+'全队暴击伤害提高 15%，同类效果不叠加。'
 if(f.name==='欢愉令使')info='该目标通常回合开始时，星神★阿哈获得 1 点愿力。'
 if(f.name==='我们自成旋律')info='秘技入场时为全队提供增伤。'
 if(f.name==='地载八荒'&&!f.srShield)info='当前剩余护盾 '+n(u.shield,3)+' 点，到期后移除护盾。'
 if(f.name==='十方无赦')info='受到的伤害降低 90%。'
 if(f.name==='屏障')info=u.stats?'抵挡下一次敌方伤害，触发后移除。':'抵挡下一次攻击及其削韧，触发后移除。'
 if(f.name==='堕神衰腐')info='每次施放技能后减少 1 层。达到 3 层时进入幻身状态。'
 if(f.name==='爆梗')info='爆梗狂欢逐层引爆，每层各结算一次受击。未受护盾或屏障保护时叠加噬命。'
 if(f.name==='乱蝶')info='被攻击后额外受到希儿终结技倍率 15% 的伤害。'
 if(f.name==='咬痕')info='鲨牙布及连线攻击优先选中此目标。'
 if(f.name==='启航')info='助战技增伤 '+n(f.count*p[3]*100,2)+'%，达到 '+p[4]+' 层后终结技增伤 '+n(f.count*p[5]*100,2)+'%。'
 if(f.name==='冰饮')info='普攻与终结技无视防御 '+n(p[2]*100,2)+'%。'
 if(f.name==='零食')info='持有冰饮时，普攻与终结技再无视 '+n(p[3]*100,2)+'% 防御。'
 if(f.name==='锤砧战术')info='受到的伤害降低 25%。'
 const parts=Object.keys(f.mods).filter(k=>f.converted?.includes(k))
 if(parts.length)info+=' '+parts.map(effectLabel).join('、')+'的这部分转化值不参与二次转化。'
 const turns=f.name==='虹光为你闪耀'?owner?.state.chorus:f.turns
 const layers=f.count||f.layers||f.mods.budStacks||f.mods.foxStacks
 const duration=f.cocoonUntil?'待救援':turns>900?(f.name==='屏障'||f.name==='爆梗'?'待触发':'持续生效'):turns?orderNum(turns,'回合'):''
 const tag=f.by?.startsWith('global-')?'仓库技':[layers?orderNum(layers,'层'):'',duration].filter(Boolean).join(' · ')||'生效'
 return {source,info,tag}
}
function effectBlock(row,u,pre){
 const post=collectEffects(row.after,u),prior=pre?collectEffects(row.before,pre):new Map()
 const removed=[...prior].filter(([k])=>!post.has(k))
 function card(f,key,gone=false){
   const frame=gone?row.before:row.after
   const old=prior.get(key),desc=describeEffect(f,frame,gone?pre:u)
   const previous=!gone&&old?describeEffect(old,row.before,pre):null
   const attrs=x=>({...x?.mods,...(x?.publicCD!=null?{publicCD:x.publicCD,selfCD:x.selfCD}:{})})
   const after=attrs(f),before=attrs(old)
   const diff=Object.entries(after).map(([k,v])=>{
     const was=before[k],changed=!gone&&was!=null&&was!==v
     return '<div><span>'+esc(effectLabel(k))+'</span><b>'+(changed?'<s>'+esc(displayMod(row.before,k,was))+'</s> → ':'')+esc(displayMod(frame,k,v))+'</b></div>'
   }).join('')
   const fresh=!gone&&!old
   return '<details class="effectCard '+(gone?'expired':fresh?'gained':'')+'"><summary>'+icon('ChevronRight',13)+'<span>'+esc(f.name||'战斗效果')+'</span><small>'+esc(gone?'已结束':desc.tag)+'</small></summary>'+
    '<div class="effectBody"><div class="effectBy">'+esc(desc.source)+'<em>'+esc(gone?'行动前 · '+desc.tag:fresh?'本次新增':previous&&previous.tag!==desc.tag?previous.tag+' → '+desc.tag:'')+'</em></div>'+
    diff+(desc.info?'<p>'+esc(desc.info)+'</p>':'')+'</div></details>'
 }
 if(!u.stats&&!post.size&&!removed.length)return ''
 return '<section class="effectList"><h4>'+esc(u.isMemo?'忆灵独立效果':u.stats?'行动后效果':u.name)+' <small>'+post.size+'</small>'+
 (post.size+removed.length?btn('expandEffects','展开或收起本组效果','全部展开','link end'):'')+'</h4>'+
 ([...post].map(([k,f])=>card(f,k)).join('')||'<small class="muted">暂无生效中的状态</small>')+
 (removed.length?'<h4>本次结束 <small>'+removed.length+'</small></h4>'+removed.map(([k,f])=>card(f,k,true)).join(''):'')+'</section>'
}

// Memosprites have a separate action clock and shield ledger. Rows on
// either side of a summon/dismiss boundary can legitimately have no sprite.
function spriteView(row,pre,unit,line){
 const a=pre.memo,b=unit.memo,m=b||a
 if(!m)return ''
 const badge=!b?'已离场':!a?'已召唤':!m.inField?'界外':m.targetable?'在场':m.allyTargetable?'仅我方可选':'不可选中'
 const value=(q,key,d=0)=>q?.[key]==null?'—':n(q[key],d)
 const compare=(name,k,d)=>line(name,value(a,k,d),value(b,k,d))
 const focus=m.stats||{}
 const keys=['spd','atk','def','cr','cd','dmg','pen','be','effectRes','healing']
 const stat=(q,k)=>q?.stats?n(q.stats[k]||0,3)+pct(k):'—'
 const meter=Math.max(0,Math.min(100,100*(b?.hp||0)/(m.maxHp||1)))
 const oldHp=a?.hp||0,change=meter&&a&&b?b.hp-oldHp:0
 const health=(b?n(b.hp)+' / '+n(b.maxHp):'—')+(change&&Math.abs(change)>.0005?' ('+signed(change)+')':'')
 // The header stays compact even for a role with a very long display name.
 const departed={...a,hp:0,shield:0,buffs:[],effects:[]}
 return '<details class="spritePanel"><summary>'+icon('ChevronRight',14)+'<b>'+esc(m.name)+'</b><small>'+badge+'</small><span>'+esc(health)+'</span>'+
    '<i style="--hp:'+meter+'%"></i></summary>'+
    '<div class="spriteLedger"><div class="triple hd"><strong>忆灵面板</strong><span>行动前</span><span>行动后</span></div>'+
    compare('生命','hp',2)+compare('生命上限','maxHp',2)+compare('护盾','shield',2)+
    (a?.next!=null||b?.next!=null?compare('距行动 AV','next',2):'')+
    keys.filter(k=>focus[k]||a?.stats?.[k]).map(k=>line(effectLabel(k),stat(a,k),stat(b,k))).join('')+
    (m.buffs.length||a?.buffs.length||m.shield||a?.shield?effectBlock(row,b||departed,a):'')+
    '<p class="muted">面板已计入从角色继承的属性。'+(m.inField?(m.targetable?'可被单独选中。':m.allyTargetable?'可被我方选中，敌方不能单独选中。':'不单独受击。'):'界外忆灵没有独立行动条。')+'</p></div></details>'
}
