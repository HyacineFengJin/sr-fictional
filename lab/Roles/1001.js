defineRole({
 kit:kits['1001'],maxRank:6,traces:{basic:6,skill:10,ultimate:10,talent:10},
 id:'1001',name:'三月七',path:'存护',element:'冰',rank:0,energy:120,start:60,
 stats:{hp:3500,atk:1550,def:3000,spd:142,cr:30,cd:80},
 techName:'冻人的瞬间',coverage:'单层护盾模型。未模拟战技驱散，叠盾来源以最后一次为准。',
 shield(b,u,v,n,flat,turns,skill=false){
   delete v.state.gepShieldUntil
   const p=b.stat(u)
   v.shield=(p.def*n+flat)*(1+p.shieldBonus/100)
   v.state.marchTaunt=skill&&v.hp>=v.base.hp*u.param('skill','02',2)
   v.state.marchSkillOwner=skill?u.uid:null
   v.state.shieldTurns=turns;v.state.marchShieldBorn=v.turn
   b.emit('shield',{unit:v,from:u})
 },
 setup(b,u){
   u.state.counters=u.param('talent','04',1)+(u.rank>=4?1:0)
   if(u.rank>=2){
     const v=[...b.living()].sort((a,c)=>a.hp/a.base.hp-c.hp/c.base.hp)[0]
     if(v)u.role.shield(b,u,v,.24,320,3)
   }
   if(u.tech)b.enqueue(u,'秘技','冻人的瞬间',()=>{
     const e=b.pick(b.targets(),'冻结目标')
     if(e&&b.random('秘技冻结')<(1+b.stat(u).ehr/100)*(1-(e.effectRes||0)/100)){e.frozen=true;e.freezeHit={unit:u,n:.5}}
   },0)
 },
 modifiers(b,u,v,p){if(v.shield>0&&v.state.marchTaunt)p.aggro+=500},
 state:{counters:2},fields:{counters:['反击剩余',2]},
 on(b,u,event,x){
   if(event==='turnStart'){
     const v=x.unit
     if(v===u&&!x.extra)u.state.counters=u.param('talent','04',1)+(u.rank>=4?1:0)
     if(u.rank>=6&&v.shield>0&&v.state.marchSkillOwner===u.uid)
       b.heal(v,.04*v.base.hp+106,u)
   }
   if(event==='turnEnd'&&!x.extra){
     const v=x.unit
     if(v.state.shieldTurns>0&&v.turn!==v.state.marchShieldBorn&&!--v.state.shieldTurns)v.shield=0
   }
   if(event==='hurt'&&b.foes.includes(x.from)&&x.shielded&&u.state.counters>0){
     u.state.counters--
     b.enqueue(u,'追加攻击','少女的特权',()=>{
       if(x.from.hp<=0)return
       b.strike(u,'反击',()=>{
         const p=b.stat(u)
         const base=p.atk*u.param('talent','04')+(u.rank>=4?p.def*.3:0)
         b.deal(u,x.from,1,{base,label:'对攻击者反击',breakPower:10})
       })
       b.energy(u,10)
     },5)
   }
 },
 basic:basicAttack('极寒的弓矢'),
 skill:{kind:'战技',name:'可爱即是正义',run(b,u){
   b.pay(u);const v=b.first(),p=i=>u.param('skill','02',i)
   b.emit('targetAlly',{unit:u,target:v,kind:'战技'})
   u.role.shield(b,u,v,p(0),p(3),p(1)+1,true)
   b.note(v.name+' 获得护盾 '+Math.round(v.shield));b.energy(u,30)
 }},
 ultimate:{name:'冰刻箭雨之时',run(b,u){
   b.strike(u,'终结技',()=>{for(const e of b.targets()){
     b.deal(u,e,u.param('ultimate','03'),{label:'冰刻箭雨',breakPower:20})
     if(e.hp>0&&b.random('冻结 · '+e.name)<(u.param('ultimate','03',1)+.15)*(1+b.stat(u).ehr/100)*(1-(e.effectRes||0)/100)){
       e.frozen=true;e.freezeHit={unit:u,n:u.param('ultimate','03',3)}
       if(u.rank>=1)b.energy(u,6)
     }
   }});b.energy(u,5)
 }}
})
