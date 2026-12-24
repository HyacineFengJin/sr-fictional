// 惊魂夜。常驻充能来自 Sources/cone-23017.json。
defineSystem({
 on(b,event,x){
   if(event==='ultimate')for(const v of b.available())if(v.gear.cone==='23017'){
     const t=b.available().sort((a,d)=>a.hp/b.stat(a).hp-d.hp/b.stat(d).hp)[0]
     if(t)b.heal(t,b.stat(t).hp*v.lc[1]*(1+b.stat(v).healing/100),v)
   }
   if(event==='healed'&&x.from?.gear?.cone==='23017'){
     const v=x.from,t=x.unit,n=v.lc
     const count=Math.min(n[3],1+(t.buffs.find(f=>f.name==='惊魂夜'&&f.by===v.uid)?.count||0))
     b.buff(t,'惊魂夜',n[4],{atk:t.white.atk*n[2]*count},v).count=count
   }
 }
})
