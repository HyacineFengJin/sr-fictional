// 在“角色脚本”中加载此文件。该角色不依赖欢愉命途。
// 每次普攻、战技都产生一次回响，下一次回响由独立的状态决定倍率。
defineRole({
  id:'echo', name:'回响观测员', path:'实验', element:'风', rank:0,maxRank:2,traces:{basic:6,skill:10,ultimate:10},
  stats:{hp:3200,atk:2700,def:1200,spd:146,cr:60,cd:125},
  energy:100,start:50, state:{layers:0},fields:{layers:['回响层数',4]},
  basic:{name:'轻叩',kind:'普攻',run(b,u){
    b.strike(u,'普攻',()=>b.deal(u,b.main(),0.4+0.1*u.traces.basic,{label:'轻叩',breakPower:10}))
    b.energy(u,20);b.sp(1)
  }},
  skill:{name:'共鸣',kind:'战技',run(b,u){
    b.pay(u)
    b.strike(u,'战技',()=>b.deal(u,b.main(),0.5+u.traces.skill*0.1,{label:'共鸣',breakPower:20}))
    b.energy(u,30)
  }},
  on(b,u,event,x){
    if(event!=='attackEnd'||x.unit!==u||!['普攻','战技'].includes(x.tag))return
    const count=u.state.layers=Math.min(4,u.state.layers+1)
    b.enqueue(u,'追加攻击','余响 × '+count,()=>{
      const scale=(u.rank>=1?0.4:0.25)*count
      b.strike(u,'追加攻击',()=>b.deal(u,b.main(),scale,{label:'余响',breakPower:5}))
      b.note('脚本读取层数 '+count+'，本次倍率 '+scale)
    },5)
  },
  ultimate:{name:'回声过载',run(b,u){
    const scale=u.traces.ultimate*0.1+u.state.layers*0.8
    u.state.layers=0
    b.strike(u,'终结技',()=>{
      for(const e of b.targets())b.deal(u,e,scale,{label:'过载',breakPower:20})
    })
    b.advance(u,u.rank>=2?100:50)
    b.energy(u,5)
  }}
})
