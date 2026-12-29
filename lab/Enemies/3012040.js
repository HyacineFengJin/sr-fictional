// MonsterSkillConfig 301204001 / 301204003. 同种无宿主，不虚构普攻或受击回能。
;(()=>{
 const crown='虚骄冠冕'
 defineEnemy({id:'3012040',name:'忆域迷因「虚荣永无餍足」',act(b,e){
   const t=b.targets().find(v=>v.script!=='3012040'&&!v.state.crown&&!v.passive)
   b.action.label='浮名加封'
   if(!t){b.note('没有可附身的异种目标');return}
   t.state.crown=e.uid;t.tough=t.maxTough;t.frozen=false;t.freezeHit=t.iceBreak=null
   t.buffs=t.buffs.filter(f=>!f.control)
   for(const k of ['物理','火'])b.implant(e,t,k,9999,crown)
   b.buff(t,crown,9999,{'击破易伤':100},e)
   b.dismiss(e)
 }})
 defineSystem({name:crown,on(b,event,x){
   if(event==='attackEnd')for(const t of x.enemies){
     if(t.state.crown&&t.hp>0)t.hp=Math.min(t.base.hp,t.hp+t.base.hp*.35)
   }
   const t=x.enemy
   if((event==='kill'||event==='break')&&t?.state.crown){
     t.buffs=t.buffs.filter(f=>f.by!==t.state.crown||!f.name.startsWith(crown))
     t.weak=t.weak.filter(k=>!['物理','火'].includes(k)||t.natural.includes(k)||t.buffs.some(f=>f.mods.weakness===k))
     delete t.state.crown
   }
 }})
})()
