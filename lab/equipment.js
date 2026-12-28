// Resolve immutable kit rows before the first equipment hook. The active effects
// themselves live in the SRE libraries (Gear*, Relics and the cone libraries).
defineSystem({
 order:-150,
 init(b){
   for(const u of b.party){
     u.lc=cones[u.gear.cone]?.params[u.gear.super-1]||[]
     u.whiteSpeed=whiteSpeed(u.id,u.gear)
     const w=u.role.kit?.white||[u.base.hp,u.base.atk,u.base.def],c=cones[u.gear.cone]?.white||[0,0,0]
     u.white={hp:w[0]+c[0],atk:w[1]+c[1],def:w[2]+c[2],spd:u.role.kit?.white?(kits[u.id]?u.whiteSpeed:w[3]):u.base.spd}
     u.eq={fire:0,stored:0,shows:0,hits:0,aeon:0}
   }
 }
})
