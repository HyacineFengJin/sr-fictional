// Normal level caps are authoring rules, independent of the source parameter-table length.
const CAPS={普攻:6,忆灵技:6,忆灵天赋:6,欢愉技:6,战技:10,终结技:10,天赋:10};
export const normalSkillCap=kind=>CAPS[kind]||1;
export const isFixedSourceSkill=m=>m.category==='skills'&&m.levels?.length===1&&String(m.levels[0])==='1';
export const sourceLevelOptions=(module,special=false)=>{
  if(module.category!=='skills')return ['1'];
  const cap=normalSkillCap(module.kind);
  const source=(module.levels||[]).map(Number).filter(n=>Number.isInteger(n)&&n>0);
  if(!source.length)return Array.from({length:cap},(_,i)=>String(i+1));
  return source.filter(n=>special||n<=cap).sort((a,b)=>a-b).map(String);
};
export function sourceLevel(module,requested,special=false){
  const options=sourceLevelOptions(module,special);
  if(requested==null)return options.at(-1)||'1';
  const level=String(requested);
  if(!options.includes(level))throw Error(`${module.name}的等级不在${special?'来源数据':'常规'}范围内`);
  return level;
}
export function sortRoster(characters){
  const isTrailblazer=c=>['开拓者','Trailblazer'].includes(c.name);
  return [...characters].sort((a,b)=>isTrailblazer(a)!==isTrailblazer(b)?isTrailblazer(a)?1:-1:isTrailblazer(a)?Number(a.id)-Number(b.id):Number(b.id)-Number(a.id));
}
