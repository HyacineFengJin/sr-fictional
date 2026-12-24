// White values and unconditional equipment stats are already present on each pre-combat sheet.
function performer(b,u,v){
 if(u.gear.outer!=='133')return
 b.buff(v,'戏梦点星 · 欢愉度',3,{el:16},u)
 if(u.state.good>=10)for(const a of b.living())b.buff(a,'戏梦点星 · 暴伤',3,{cd:12},u)
}
defineSystem({
 init(b){
   for(const u of b.party){
     u.lc=cones[u.gear.cone]?.params[u.gear.super-1]||[]
     u.whiteSpeed=whiteSpeed(u.id,u.gear)
     const w=u.role.kit?.white||[u.base.hp,u.base.atk,u.base.def],c=cones[u.gear.cone]?.white||[0,0,0]
     u.white={hp:w[0]+c[0],atk:w[1]+c[1],def:w[2]+c[2],spd:u.role.kit?.white?(kits[u.id]?u.whiteSpeed:w[3]):u.base.spd}
     if(u.gear.cone==='23053'){u.state.promo=0;u.state.broadcast=false}
   }
   if(b.party.some(u=>u.gear.cone==='23053'))b.world.spMax+=Math.min(3,memberCount(b))
 },
 ready(b){
   for(const u of b.party){
     const p=b.stat(u),g=u.gear
     if(g.inner==='329'&&p.el>=40||g.inner==='308'&&p.spd>=120)b.advance(u,40)
   }
 },
 stats(b,v,p,mark){
   const g=v.gear,a=v.lc
   if(g.outer==='129')p.eIgnore+=10+Math.min(10,Math.floor(b.world.earned/5))
   mark?.(relics[g.outer])
   if(g.inner==='325')p.el+=8
   mark?.(relics[g.inner])
   if(['21064','21066'].includes(g.cone))p.el+=a[0]*100
   if(g.cone==='21065')p.el+=a[1]*100*(v.state.lucky||0)
   if(g.cone==='22009')p.cd+=(a[0]*memberCount(b)+(b.world.ahaBase>80?a[1]:0))*100
   if(g.cone==='23057')p.eIgnore+=a[1]*100
   if(g.cone==='23053')p.eIgnore+=a[5]*100*v.state.promo
   if(g.cone==='21066'&&b.action?.kind==='欢愉技'&&b.action.uid===v.uid)p.ignore+=a[1]*100
   mark?.(cones[g.cone]?.name)
   p.el+=b.world.streamBonus||0
   mark?.('推流',b.party.find(t=>t.state.broadcast))
   p.ignore+=b.world.teamIgnore||0
   mark?.(cones['23065'].name,b.party.find(t=>t.gear.cone==='23065'))
 },
 finishStats(b,v,p,mark){
   if(v.gear.inner==='325')p.cd+=Math.max(v.state.punk||0,p.el>=80?32:p.el>=40?20:0)
   mark?.(relics[v.gear.inner])
 },
 on(b,event,x){
   if(event==='boot'||event==='turnEnd'||event==='showEnd'||event==='attackStart'||event==='targetAlly'){
    for(const v of b.living())if(v.gear.inner==='325'){
      const el=b.stat(v).el;v.state.punk=Math.max(v.state.punk||0,el>=80?32:el>=40?20:0)
    }
   }
   const u=x.unit
   if(!u?.role)return
   const g=u.gear,c=g.cone,a=u.lc,s=u.state
   if(event==='turnStart')u.paid=0
   if(event==='spent'){
     u.paid=(u.paid||0)+1
     if(g.inner==='324'&&u.paid===3)b.buff(u,'天国@直播间',3,{cd:32})
     if(c==='23053'){
       s.promo=Math.min(a[4],s.promo+1)
       if(u.paid>=a[6]&&!s.broadcast){
         s.broadcast=true;b.world.streamBonus=Math.max(b.world.streamBonus||0,a[3]*100)
         b.note('推流 · 全队欢愉度 +'+a[3]*100+'%')
       }
     }
   }
   if(event==='showStart'){
     if(c==='21064')for(const t of b.targets())b.buff(t,'菇菇嘎嘎 · '+u.name,a[2],{'欢愉易伤':a[1]*100},u)
     if(c==='21065')s.lucky=Math.min(a[2],(s.lucky||0)+1)
     if(c==='23055'&&u.role.show.allies){
       for(const t of b.targets())b.buff(t,'献给明日的色彩',a[2],{vul:a[3]*100},u)
       b.energy(u,a[1],true,'献给明日的色彩')
       const p=b.stat(u)
       for(const v of b.living())b.heal(v,a[4]*p.def*(1+(p.healing||0)/100),u)
       b.note('真珠专武 · 全队治疗')
     }
   }
   if(event==='targetAlly'&&!x.group&&x.target!==u){
     performer(b,u,x.target)
     if(c==='23065'&&x.kind==='战技'&&(!s.nextCone||u.turn>=s.nextCone)){
       s.nextCone=u.turn+a[2];b.joy(a[1]);b.world.teamIgnore=Math.max(b.world.teamIgnore||0,a[3]*100)
       b.note('星神专武 · 获得 '+a[1]+' 笑点，全队无视防御 '+a[3]*100+'%')
     }
   }
   if(c==='23057'){
     if(event==='selfUltimate'&&!s.rearm){s.rearm=a[3];b.joy(a[2]);b.note('银河城 · 获得 '+a[2]+' 笑点')}
     if(event==='attackEnd'&&['普攻','强化普攻'].includes(x.tag)&&s.rearm>0)s.rearm--
   }
 }
})

// The secondary rules use the attack's damage tag, independent of the move that scheduled it.
{
const follow=tag=>['追加攻击','反击'].includes(tag)
const normal=tag=>['普攻','强化普攻'].includes(tag)
const allyUlt=u=>u.role.ultimate?.allies
function lucky(b,u){
 b.buff(u,'上上签',u.lc[3],{err:100*u.lc[4]})
}
defineSystem({
 ready(b){
  for(const u of b.party){
   const {cone:c,inner,outer}=u.gear,a=u.lc
   if(c==='20000')b.buff(u,'锋镝',a[1],{cr:100*a[0]})
   if(c==='20004')b.buff(u,'幽邃',a[1],{ehr:100*a[0]})
   if(c==='20008')for(const t of b.party)b.energy(t,a[0])
   if(c==='21013')b.energy(u,a[1])
   if(c==='23054'){lucky(b,u);b.energy(u,a[5],true,'当她决定看见')}
   if(outer==='101')b.sp(1)
   if(inner==='314'&&b.party.some(t=>t!==u&&u.role.path===t.role.path))b.buff(u,'出云显世',9999,{cr:12})
   if(inner==='330'&&b.stat(u).spd>=145)b.world.teamBreak=18
  }
 },
 stats(b,u,p,mark){
  const {cone:c,inner:i,outer:o}=u.gear,a=u.lc
  const kind=b.action?.uid===u.uid?(b.action.moveKind||b.action.kind):null
  if(c==='20001'&&['战技','终结技'].includes(kind))p.healing+=100*a[0]
  if(c==='21000'&&kind==='终结技')p.healing+=100*a[1]
  if(c==='20003'&&u.hp<u.base.hp*a[1])p.def+=u.white.def*a[2]
  if(c==='20023'&&b.world.show!=null)p.el+=100*a[0]
  if(c==='20024'&&b.world.joy>=a[0])p.cd+=100*a[1]
  if(c==='21003'&&b.targets().length<=2)p.cr+=100*a[1]
  if(c==='21027')p.atk+=(u.state.breakfast||0)*a[1]*u.white.atk
  if(c==='21034')p.dmg+=100*Math.min(u.maxEnergy,a[1])*a[0]
  if(c==='23005'){p.aggro+=a[0]*100;if(u.state.victory)p.def+=a[3]*u.white.def}
  mark?.(cones[c]?.name)
  if(o==='103')p.shieldBonus+=20
  if(o==='130')p.cr+=u.base.spd>=160?18:u.base.spd>=120?10:0
  mark?.(relics[o])
  if(b.world.divinerSet)p.el+=10
  mark?.(relics['130'],b.party.find(v=>v.gear.outer==='130'))
  if(i==='304'&&p.ehr>=50)p.def+=u.white.def*.15
  if(i==='301'&&p.spd>=120)p.atk+=u.white.atk*.12
  if(i==='307'&&p.spd>=145)p.be+=20
  if(i==='311')p.dmg+=p.spd>=160?18:p.spd>=135?12:0
  if(i==='313')p.cd+=(u.state.sigonia||0)*4
  if(i==='328')p.dmg+=Math.max(0,Math.min(32,(u.maxEnergy-200)*.2))
  mark?.(relics[i])
  p.cd+=b.world.arenaCrit||0
  mark?.(relics['326'],b.party.find(v=>v.gear.inner==='326'))
  p.be+=b.world.teamBreak||0
  mark?.(relics['330'],b.party.find(v=>v.gear.inner==='330'))
 },
 sharedStats(b,u,p,mark){
   let hymn=0
   for(const a of b.party){
     if(a.hp<=0)continue
     const g=a.gear
     if(g.cone==='20005')hymn=Math.max(hymn,a.lc[0])
     if(g.cone==='23054'&&a.buffs.some(z=>z.name==='上上签')){
       p.cr+=a.lc[1]*100;p.cd+=a.lc[2]*100
     }
     mark?.('上上签',a,a.buffs.find(t=>t.name==='上上签')?.turns)
     if(g.inner==='302'&&b.stat(a,true).spd>=120)p.atk+=u.white.atk*.08
     if(g.inner==='310'&&b.stat(a,true).effectRes>=30)p.cd+=10
     if(g.inner==='312'&&a!==u&&a.element===u.element)p.dmg+=10
     if(g.inner==='317'&&a.slot!==0&&u.slot===0)p.atk+=u.white.atk*.12
     mark?.(relics[g.inner],a)
   }
   p.atk+=hymn*u.white.atk
   if(hymn)mark?.(cones['20005'].name,b.party.find(a=>a.hp>0&&a.gear.cone==='20005'&&a.lc[0]===hymn))
 },
 hit(b,{u,e,s,p,tag,type,element}){
  const {inner:i,outer:o,cone:c}=u.gear,a=u.lc
  if(o==='108')p.ignore+=e.weak.includes('量子')?20:10
  if(c==='24001'&&e.hp<=e.base.hp*a[1])s.cr+=a[2]*100
  if(type!=='直伤')return
  const ult=tag==='终结技',skill=tag==='战技',basic=normal(tag),f=b.isFollow(tag)
  if(o==='102'&&basic)s.dmg+=10
  for(const pair of u.gear.pairs||[o])if(({104:'冰',108:'量子',110:'风'})[pair]===element)s.dmg+=10
  if(c==='23037'&&(skill||ult)&&u.buffs.some(z=>z.name===cones[c].name))s.dmg+=100*a[3]
  if(o==='122'&&(skill||ult))s.dmg+=20+(skill&&u.state.study?25:0)
  if(i==='306'&&s.cr>=50&&(ult||f))s.dmg+=15
  if(i==='309'&&s.cr>=70&&(basic||skill))s.dmg+=20
  if(c==='20006'&&ult)s.dmg+=100*a[0]
  if(c==='21006'&&f)s.dmg+=100*(a[0]+(e.hp<=e.base.hp*a[1]?a[2]:0))
  if(c==='21013'&&ult)s.dmg+=100*a[0]
  if(c==='21008'&&tag==='持续伤害')s.dmg+=100*a[1]
  if(c==='23018'&&ult)s.dmg+=100*a[1]*Math.min(u.maxEnergy,a[2])
  if(c==='23001'){
    const n=cap(Math.floor((s.spd-100)/a[1]),0,a[4])
    if(ult)s.cd+=100*n*a[3]
    if(basic||skill)s.dmg+=100*n*a[2]
  }
 },
 on(b,event,x){
   if(event==='beforeHurt'){
     const resist=Math.max(0,...b.living().filter(t=>t.gear.cone==='21002').map(t=>t.lc[1]))
     x.amount*=1-resist
   }
   if(event==='kill'){
     for(const t of b.living()){
       if(t.gear.inner==='313')t.state.sigonia=Math.min(10,(t.state.sigonia||0)+1)
       if(t.gear.inner==='326')b.world.arenaCrit=12
     }
   }
   const u=x.unit
   if(!u?.role)return
   const {cone:c,outer:o,inner:i}=u.gear,a=u.lc,s=u.state
   if(event==='showStart'&&o==='130')b.world.divinerSet=true
   if(event==='turnStart'){
     for(const t of b.living())if(t!==u&&t.state.nextAllyDamage){
       b.buff(u,cones[t.gear.cone].name,1,{dmg:t.state.nextAllyDamage},t)
       t.state.nextAllyDamage=0
     }
   }
   if(event==='turnEnd'&&c==='23005'&&!x.extra)s.victory=false
   if(event==='hurt'&&c==='23005')s.victory=true
   if(event==='ultimate'){
     if(c==='23037')b.buff(u,cones[c].name,a[4],{})
     if(o==='104')b.buff(u,'密林卧雪',2,{cd:25})
     if(allyUlt(u)&&c==='23054')lucky(b,u)
     if(allyUlt(u)&&c==='23003'){
       s.battleRefund=!s.battleRefund
       if(s.battleRefund)b.sp(1)
     }
   }
   if(event==='ultimateEnd'){
     if(o==='110')b.advance(u,25)
     if(c==='23037'&&u.energyPaid>=a[2])b.sp(1)
     if(o==='122')s.study=true
     if(o==='114'&&allyUlt(u))for(const t of b.living())b.buff(t,'骇域漫游',1,{spd:t.white.spd*.12})
     if(c==='21018')b.advanceGroup(b.living().flatMap(t=>
       t.memosprite?.active&&!t.memosprite.unit.paused?[t,t.memosprite.unit]:[t]),100*a[0],u)
     if(c==='22007')for(const t of b.living())b.buff(t,'未来，有我们一起',a[2],{el:100*a[1]},u)
   }
   if(event==='targetAlly'&&!x.group){
     const v=x.target
     if(c==='24006')b.buff(v,'欢愉满溢祝福',a[2],{el:100*a[1]},u)
     if(o==='121'){
       const old=v.buffs.find(z=>z.by===u.uid&&z.name==='重循苦旅')
       b.buff(v,'重循苦旅',2,{cd:old?36:18},u)
     }
   }
   if(event==='moveEnd'&&x.move.kind==='战技'){
     if(o==='122')s.study=false
     if(c==='20013')b.energy(u,a[0])
     if(c==='21007')for(const t of b.living())b.energy(t,a[1])
     if(c==='21025'||c==='23003')s.nextAllyDamage=100*(c==='21025'?a[0]:a[1])
   }
   if(event==='damage'&&c==='21015'&&x.hit.attack&&x.hit.type!=='真实'){
     const t=x.enemy
     if(!t.buffs.some(z=>z.name==='攻陷')&&b.random('决心 · 攻陷')<a[0]*(1+b.stat(u).ehr/100)*(1-(t.effectRes||0)/100))
       b.buff(t,'攻陷',a[2],{defDown:a[1]*100},u)
   }
   if(event==='attackStart'&&i==='326'&&b.isFollow(x.tag))b.buff(u,'千星荟萃',2,{atk:u.white.atk*.24})
   if(event==='attackEnd'){
     if(c==='20015'&&normal(x.tag))b.advance(u,100*a[0])
     if(c==='22000'&&[...x.enemies].some(t=>t.buffs.some(z=>z.mods.defDown>0)))b.energy(u,a[1])
   }
   if(c==='20012'&&['attackEnd','hurt'].includes(event)&&u.lastEnergy!==b.turnIndex){
     u.lastEnergy=b.turnIndex;b.energy(u,a[0])
   }
   if(event==='break'&&o==='111')b.energy(u,3)
   if(event==='kill'){
     if(c==='21020')b.buff(u,'天才们的休憩',a[2],{cd:a[1]*100})
     if(c==='21027')s.breakfast=Math.min(a[2],(s.breakfast||0)+1)
     if(c==='24001')b.buff(u,'星海巡航',a[4],{atk:u.white.atk*a[3]})
   }
 }
})
}

// Additional cones and relics. Unconditional sheet values come from gearEffect.
{
const has=(u,name)=>u.buffs.find(f=>f.name===name)
const basic=t=>t==='普攻'||t==='强化普攻'
const pioneer=u=>/^80\d\d$/.test(u.id)||['1001','1002','1003','1004','1213','1224','1313','1413','1414','1510'].includes(u.id)
const breaking=t=>t==='击破'||t==='超击破'
function stack(b,u,name,turns,cap,mods){
 const count=Math.min(cap,(has(u,name)?.count||0)+1)
 b.buff(u,name,turns,mods(count)).count=count
}
function drink(b,u){

 b.buff(u,'冰饮',3)
}
function support(b,u){
 const a=u.lc
 if(u.gear.outer==='131')u.eq.fire=Math.min(3,u.eq.fire+1)
 if(u.gear.cone==='23060'){
   b.energy(u,a[1])
   stack(b,u,'启航',2,a[2],()=>({}))
 }
}
defineSystem({
 init(b){
   for(const u of b.party)u.eq={fire:0,stored:0,shows:0,hits:0,aeon:0}
 },
 stats(b,u,p,mark){
   if(!u.eq)return
   const {outer:o,inner:i,cone:c}=u.gear,q=u.eq,a=u.lc
   if((u.gear.pairs||[o]).includes('128'))p.shieldBonus+=o==='128'?22:10
   if(o==='124')p.cr+=u.base.spd<95?32:u.base.spd<110?20:0
   mark?.(relics[o])
   if(i==='318'&&(u.summonActive||q.memo||u.partner?.hp>0))p.cd+=32
   if(i==='327'&&pioneer(u)&&b.party.some(v=>v!==u&&pioneer(v)))p.cd+=32
   mark?.(relics[i])
   if(c==='23060')p.ignore+=100*a[6]
   if(c==='23064'){
     if(q.shows)p.spd+=u.white.spd*a[1]
     if(q.trend)p.el+=100*a[2]
   }
   if(c==='24000')p.atk+=u.white.atk*q.aeon*a[0]
   mark?.(cones[c]?.name)
   if(q.growth)p.hp+=.24*u.white.hp
   mark?.(relics[o])
   if(has(u,'卫戍')&&(q.memo||u.partner?.hp||u.id==='1510'||u.id==='1514'))p.dmg+=has(u,'卫戍').extra||0
   mark?.('卫戍',u,has(u,'卫戍')?.turns)
   let fast=false,rain=false,shadow=0
   for(const v of b.party){
     if(!v.hp||!v.eq)continue
     const g=v.gear,n=v.lc,r=v.eq
     if(g.inner==='323'&&r.memo)fast=true
     if(g.outer==='125'&&has(v,'甘霖'))rain=true
     if(r.growth)p.dmg+=15
     if(g.outer==='128'&&u.shield>0&&u.buffs.some(f=>f.by===v.uid&&f.name==='地载八荒'))p.cd+=15
     mark?.(relics[g.outer],v)
     if(g.cone==='23056'&&has(v,'影噬'))shadow=Math.max(shadow,n[4])
     if(g.cone==='23063'&&has(v,'新声'))p.spd+=n[2]*u.white.spd
     if(g.cone==='23063')mark?.('新声',v,has(v,'新声')?.turns)
     if(g.cone==='23038'&&has(v,'谕示'))p.cd+=100*n[3]
     if(g.cone==='23038')mark?.('谕示',v,has(v,'谕示')?.turns)
     if(g.cone==='23067'&&has(v,'你我的旋律'))p.cd+=100*n[2]
     if(g.cone==='23067')mark?.('你我的旋律',v,has(v,'你我的旋律')?.turns)
     if(g.cone==='23052'){
       const bonus=r.poem&&r.blank?1+n[3]:1
       if(r.poem)p.cd+=100*n[1]*bonus
       if(r.blank)p.vul=(p.vul||0)+100*n[2]*bonus
     }
     if(g.cone==='23049'&&r.night&&u===v)p.dmg+=100*n[2]
     mark?.(cones[g.cone]?.name,v)
   }
   if(fast){
     p.spd+=.08*u.white.spd
     mark?.(relics['323'],b.living().find(t=>t.gear.inner==='323'&&t.eq.memo))
   }
   if(rain){
     p.cd+=15
     if(mark){
       const v=b.living().filter(t=>t.gear.outer==='125'&&has(t,'甘霖')).sort((a,c)=>has(c,'甘霖').turns-has(a,'甘霖').turns)[0]
       mark('甘霖',v,has(v,'甘霖').turns,'全队暴击伤害提高，同类效果不叠加。')
     }
   }
   if(shadow){
     p.vul=(p.vul||0)+100*shadow
     if(mark){
       const v=b.living().find(t=>t.gear.cone==='23056'&&has(t,'影噬')&&t.lc[4]===shadow)
       mark('影噬',v,has(v,'影噬').turns)
     }
   }
 },
 finishStats(b,u,p,mark){
   if(u.gear.inner==='319'&&p.hp>=5000)p.cd+=28
   if(u.gear.inner==='320')p.healing+=p.spd>=180?20:p.spd>=135?12:0
   mark?.(relics[u.gear.inner])
 },
 hit(b,{u,e,s,p,o,tag,type,element,attack}){
   const {outer:set,cone:c,inner:i}=u.gear,q=u.eq,a=u.lc
   const skill=tag==='战技'||(!o.additional&&attack?.skill)
   const memo=o.memo||tag==='忆灵技'
   if(memo)p.ignore+=100*Math.max(0,...b.living().filter(v=>v.eq.night).map(v=>v.lc[1]))
   if((u.gear.pairs||[set]).includes('124')&&element==='量子')s.dmg+=10
   if((u.gear.pairs||[set]).includes('115')&&b.isFollow(tag))s.dmg+=20
   if(set==='132'&&(e.buffs.some(f=>f.mods.defDown>0)||b.party.some(v=>v.hp&&v.id==='1504'&&v.state.bait)))s.cd+=28
   if(set==='134'&&basic(tag))s.dmg+=36
   if(set==='131'&&(skill||tag==='终结技'))s.dmg+=18*q.fire
   if(i==='316'&&e.weak.includes('火')&&!o.additional&&!breaking(type)&&e.hp>0){
     if(!has(u,'劫火')){s.be+=40;p.be+=40}
     if(has(u,'劫火')?.born!==u.turn)b.buff(u,'劫火',1,{be:40})
   }
   if(breaking(type)){
     if(set==='119'&&p.be>=150)p.ignore+=10+(type==='超击破'&&p.be>=250?15:0)
     if(c==='23025'&&e.buffs.some(f=>f.name==='溃败'&&f.by===u.uid))p.vul=(p.vul||0)+100*a[1]
   }
   const hell=has(e,'炼狱')
   if(hell)s.cd+=hell.publicCD+(u.uid===hell.by?hell.selfCD:0)
   if(c==='23066'&&(basic(tag)||tag==='终结技')&&has(u,'冰饮'))p.ignore+=100*(a[2]+(has(u,'零食')?a[3]:0))
   if(c==='23060'){
     const n=has(u,'启航')?.count||0
     if(o.assist)s.dmg+=100*n*a[3]
     if(n>=a[4]&&tag==='终结技')s.dmg+=100*n*a[5]
   }
 },
 on(b,event,x){
   if(event==='waveStart'){
     for(const u of b.living()){
       if(u.gear.cone==='23054')b.energy(u,u.lc[5],true,'当她决定看见')
       if(u.gear.cone==='23059')u.eq.start=false
       if(u.gear.cone==='23064')b.sp(1)
     }
   }
   if(event==='boot'){
     for(const u of b.party){
       const c=u.gear.cone,a=u.lc
       if(u.gear.outer==='131')u.eq.fire=1
       if(c==='23056')b.buff(u,'影噬',a[2],{atk:u.white.atk*a[3]})
       if(c==='23063'){b.advance(u,100*a[1]);b.buff(u,'新声',a[3])}
       if(c==='23064')b.sp(1)
       if(c==='23038'){b.energy(u,a[4],false,'如果时间是一朵花 · 开场');b.buff(u,'谕示',a[5])}
       if(c==='23066')drink(b,u)
       if(c==='23050'){
         const other=b.party.find(v=>v!==u&&v.tech&&v.role.attackTech)||b.party.filter(v=>v!==u).sort((v,w)=>b.stat(w).be-b.stat(v).be)[0]
         for(const v of [u,other])if(v&&!has(v,'击破增幅'))b.buff(v,'击破增幅',999,{breakBonus:100*a[1]},u)
       }
     }
     return
   }
   if(event==='break')for(const v of b.living())if(v.gear.cone==='23035'){
     const n=v.lc,e=x.enemy,k=Math.min(n[4],(has(e,'焚灼')?.count||0)+1)
     if(n[1]*(1+b.stat(v).ehr/100)*(1-(e.effectRes||0)/100)<b.random('焚灼命中'))continue
     b.buff(e,'焚灼',n[3],{击破易伤:100*k*n[2]},v).count=k
   }
   if(event==='healed'&&x.from?.gear?.outer==='125'&&x.from!==x.unit&&x.from.eq.rainTurn!==b.turnIndex){
     x.from.eq.rainTurn=b.turnIndex
     b.buff(x.from,'甘霖',2,{spd:.06*x.from.white.spd})
   }
   const u=x.unit
   if(!u?.eq)return
   const q=u.eq,a=u.lc,{cone:c,outer:o}=u.gear
   if(event==='turnStart'){
     if(c==='23059'&&!q.start){q.start=true;b.energy(u,a[1],true,'灼尽炼狱的新骸')}
     if(o==='131')q.fire=Math.max(0,q.fire-1)
   }
   if(event==='assist')support(b,u)
   if(event==='moveStart'){
     if(o==='131'&&x.move.kind==='战技')q.fire=Math.min(3,q.fire+1)
     if(basic(x.move.kind)){
       if(c==='23066')b.buff(u,'零食',2,{atk:a[1]*u.white.atk})
       if(o==='134')b.buff(u,'普攻强化',2,{atk:.2*u.white.atk})
     }
   }
   if(event==='moveEnd'){
     if(o==='127'&&(basic(x.move.kind)||x.move.kind==='战技')&&!!q.growth!==!!q.memo){
       const ratio=u.hp/b.stat(u).hp
       q.growth=!!q.memo
       u.hp=ratio*b.stat(u).hp
     }
     if(c==='24005'&&x.move.kind==='战技')for(const v of b.living())b.buff(v,'战技鼓舞',a[2],{dmg:100*a[1]},u)
   }
   if(event==='waveShow'&&c==='23064'){
     if(q.shows&&q.last!==x.enhanced)q.trend=true
     q.last=x.enhanced
     if(++q.shows%a[3]===0)b.sp(1)
   }
   if(event==='summon')q.memo=true
   if(event==='dismiss'){
     q.memo=q.blank=q.poem=false
     if(c==='23040'&&!q.advanced){q.advanced=true;b.advance(u,a[3]*100)}
     if(c==='23049'&&q.night){q.night=false;b.energy(u,a[3])}
   }
   if(event==='ultimate'){
     q.advanced=q.weak=false
     if(c==='23066')drink(b,u)
     if(c==='23051'){
       const atk=b.stat(u).atk
       for(const v of b.living()){
         b.heal(v,atk*a[4],u)
         b.buff(v,'卫戍',a[3],{dmg:100*a[1]},u).extra=100*a[2]
       }
       b.heal(b.living().sort((v,w)=>v.hp-w.hp)[0],atk*a[5],u)
     }
   }
   if(event==='ultimateEnd'){
     if(c==='23063')b.sp(1)
     if(c==='23067'){
       b.buff(u,'你我的旋律',a[3])
       b.advanceGroup(b.living().flatMap(t=>
         t.memosprite?.active&&!t.memosprite.unit.paused?[t,t.memosprite.unit]:[t]),100*a[1],u)
     }
     if(o==='131')q.fire=Math.max(0,q.fire-1)
   }
   if(c==='23042'&&(event==='ultimate'||event==='moveStart'&&(basic(x.move.kind)||x.move.kind==='战技'))){
     for(const v of b.living())q.stored+=b.drain(v,v.hp*a[1],u)
   }
   if(c==='23040'&&['hpLoss','memoLoss','hurt'].includes(event)&&x.loss>0&&b.action?.uid===u.uid)b.buff(u,'冥花',a[2],{ignore:a[1]*100})
   if(event==='memoAction'||event==='attackStart'&&x.tag==='忆灵技'){
     if(c==='23052'){if(event==='memoAction')q.blank=true;else q.poem=true}
     if(c==='23049')q.night=true
     if(c==='23042')for(const e of b.targets())b.buff(e,'忆灵易伤',a[4],{vul:100*a[3]},u)
   }
   if(event==='defDown'&&o==='132'&&!q.boost){
     q.boost=true
     for(const v of b.living())if(!has(v,'助燃')||has(v,'助燃').by===u.uid)b.buff(v,'助燃',2,{dmg:15},u)
   }
   if(event==='weakness'&&c==='23050'&&!q.weak){b.sp(1);q.weak=true}
   if(event==='attackStart'){
     if(c==='24000')q.aeon=Math.min(a[1],q.aeon+1)
     if(b.isFollow(x.tag)){
       if(o==='115')u.buffs=u.buffs.filter(f=>f.name!=='大公')
       if(c==='23056'&&++q.hits%a[1]===0)b.buff(u,'影噬',a[2],{atk:u.white.atk*a[3]})
     }
   }
   if(event==='damage'){
     if(o==='115'&&b.isFollow(x.hit.tag)&&x.hit.type==='直伤')stack(b,u,'大公',3,8,n=>({atk:.06*n*u.white.atk}))
     if(c==='23025'&&breaking(x.hit.type))b.buff(x.enemy,'溃败',a[3],{slow:100*a[2]},u)
   }
   if(event==='break'&&c==='24000')b.buff(u,'星神陨落',a[3],{dmg:100*a[2]})
   if(event==='attackEnd'){
     q.boost=false
     if(c==='23038'&&b.isFollow(x.tag)){b.energy(u,a[1],false,'如果时间是一朵花 · 追击');b.buff(u,'谕示',a[2])}
     if(c==='23042'&&x.tag==='忆灵技'&&q.stored){
       const base=q.stored;q.stored=0
       for(const e of x.enemies)b.deal(u,e,a[5],{base,label:'忆灵 · 生命消耗附伤',additional:true,memo:true})
     }
     if(c==='23059'&&(x.skill||x.tag==='战技'))for(const e of x.enemies)
       Object.assign(b.buff(e,'炼狱',a[2],{},u),{publicCD:100*a[3],selfCD:100*a[4]})
     if(c==='23032'&&x.tag==='终结技')for(const e of x.enemies)b.buff(e,'忘忧',a[4],{vul:100*(a[1]+(b.stat(u).be>=a[2]*100?a[3]:0))},u)
   }
 }
})
}
