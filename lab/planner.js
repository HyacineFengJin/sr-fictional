// Receding horizon. Branch only on this command and its direct target. All later
// commands inside a trial use the fast policy, including all interrupts.
function battlePlanner(b){
 const clear=b.cfg.finish==='clear'
 const span=[60,100,150].includes(+b.cfg.auto.horizon)?+b.cfg.auto.horizon:100
 let work=0,calls=0,pair=null
 function compare(a,c){
   if(clear){
     if(a.wins!==c.wins)return c.wins-a.wins
     if(a.wins&&Math.abs(a.av-c.av)>1e-6)return a.av-c.av
     if(a.wipe!==c.wipe)return a.wipe-c.wipe
     if(Math.abs(a.down-c.down)>1e-6)return a.down-c.down
   }
   if(Math.abs(a.score-c.score)>1e-5)return c.score-a.score
   return Number(c.preferred)-Number(a.preferred)
 }
 function plan({pos,key,type,live,value,log}){
   if(pair&&pair.key===key)return pair.result
   pair=null
   const until=b.cfg.finish==='av'?Math.min(b.time+span,b.cfg.limit):b.time+span
   // Event and rollout caps, never wall time. Reserve a small budget for late environment choices.
   const special=!['move','ult','ally','enemy'].includes(type)
   if(work>(special?16500:13200)||calls>(special?240:200))return null
   function test(id,target){
     let menu
     const risk=type==='gun'&&id==='fire'?live.find(o=>o.id==='fire').risk:undefined
     const trials=[]
     // Each outcome gets the same pair of future draws. Coupling one draw
     // only to a misfire could incorrectly make a dangerous shot look safe.
     const cases=risk?[[false,1-risk],[true,risk]]:[[false,1]]
     for(const [misfire,weight] of cases)for(let sample=0;sample<2;sample++){
       // Reconstruct timers and callback closures by replaying the exact prefix.
       // At the decision switch to common trial randomness, independent of the actual seed.
       const probe={
         pos,key,value:id,prefix:log,end:until,active:false,pair:id!=='wait'&&['ult','move'].includes(type),target,
         start(state,first){
           this.active=true;this.first=first;this.base=state.total;this.progress=0
           // Separate event types. A hundred crit draws must not change the projected
           // hand, dice or enemy target of just one candidate. Pair samples antithetically.
           const streams=new Map()
           let firstShot=Boolean(risk)
           this.random=label=>{
             if(label?.startsWith('暴击 · '))return .5
             if(!streams.has(label))streams.set(label,seedStream('forecast-'+pos+'-'+label))
             const x=streams.get(label)()
             // Resolve both possible outcomes of the current shot, then weight by the
             // displayed risk. Further decisions use the ordinary fast policy.
             if(firstShot&&label==='我方炸膛'){firstShot=false;return misfire?0:1-1/4294967296}
             return sample?1-1/4294967296-x:x
           }
         },
         finish(state,rows,won){
           if(!this.active)throw Error('推演未到达选择点')
           work+=rows.length;calls++
           return {won:+won,winTime:won?state.time:0,wipe:+!state.living().some(v=>!v.form),down:state.party.length-state.living().length,av:state.time,score:clear?this.progress:state.total-this.base}
         }
       }
       const result=srBattleRuntime.isolatedBattle(()=>simulate(b.cfg,true,probe))
       trials.push({...result,weight:probe.varies||sample?weight/2:weight})
       if(!sample)menu=probe.targetMenu
       if(!probe.varies)break
     }
     const avg=k=>trials.reduce((s,p)=>s+p[k]*p.weight,0)
     const wins=avg('won')
     return {id,target:target??menu?.value,menu,score:avg('score'),wins,wipe:avg('wipe'),down:avg('down'),
       preferred:id===value&&target==null,av:wins?avg('winTime')/wins:null}
   }
   function report(options,margin=false){
     const candidates=options.map(({menu,preferred,...item})=>item)
     const winner=candidates[0]
     return {value:winner.id,candidates,clear,until,
       why:'推演至 '+Number(until.toFixed(1))+' AV · '+(clear?(winner.wins?'优先通关，再比清场用时':'优先避免团灭和减员，再比有效伤害'):'比较累计伤害')+
         (margin?'。候选收益差距在 4% 内，保留原策略':'')}
   }
   const best=[]
   for(const option of live){
     const id=String(option.id),first=test(id)
     const variants=[first]
     for(const alt of first.menu?.ids||[])if(alt!==first.target)variants.push(test(id,alt))
     variants.sort(compare)
     best.push({winner:{...variants[0],preferred:id===value},variants})
   }
   best.sort((a,c)=>compare(a.winner,c.winner))
   // Do not spend scarce resources or displace a supported rotation on a
   // negligible advantage from a short, stochastic continuation.
   const base=best.find(x=>x.winner.preferred),top=best[0].winner
   const margin=!special&&top!==base.winner&&top.wins===base.winner.wins&&!top.wins&&(!clear||top.down===base.winner.down&&top.wipe===base.winner.wipe)&&
      (b.cfg.finish!=='av'||until!==b.cfg.limit)&&top.score<=base.winner.score*1.04
   if(margin){
     best.splice(best.indexOf(base),1);best.unshift(base)
   }
   const {winner,variants}=best[0]
   if(winner.menu){
     pair={key:winner.menu.key,result:report(variants.map(x=>({...x,id:x.target})))}
   }
   return report(best.map(x=>x.winner),margin)
 }
 return plan
}
