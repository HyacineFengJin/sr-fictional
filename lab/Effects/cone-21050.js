defineSystem({
 on(b,event,x){
  if(event!=='memoSupport'||x.unit.gear.cone!=='21050')return
  const u=x.unit
  for(const v of b.living())b.buff(v,'胜利只在朝夕间',u.lc[2],{dmg:100*u.lc[1]},u)
 }
})
