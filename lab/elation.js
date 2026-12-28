// JS 兼容层。战斗数据、时钟行为、公式、触发条件与操作队列均由 Elation.sre 管理。
function memberCount(b) {
 return b.elation.members(b)
}
function elHit(b,...args){return b.elation.hit(b,...args)}
function charge(b,...args){return b.elation.charge(b,...args)}
function performance(b,...args){return b.elation.perform(b,...args)}
function extraGoodTurns(b,...args){return b.elation.extension(b,...args)}
defineSystem({
  order:-200,
  init(b){
    const api=b.elation={base:{...defaults}}
    Object.defineProperty(b,'aha',{get:()=>api.clock})
    b.joy=amount=>api.gain(b,amount)
    b.charge=charge
    b.extraGoodTurns=extraGoodTurns
  }
})
