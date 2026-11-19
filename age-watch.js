export const AGE_RANGES=[[0,20],[20,40],[40,60]];
export function inAgeRange(life,index){const [min,max]=AGE_RANGES[index];return !!life&&life.state!=='dead'&&life.age>=min&&(index===2?life.age<=max:life.age<max);}
export function selectAgeTarget(candidates,index,current=null){return candidates.find(c=>c.key===current&&inAgeRange(c.life,index)&&c.root.visible)||candidates.find(c=>inAgeRange(c.life,index)&&c.root.visible)||null;}
