import * as T from 'three';
export const ACTIVITY_NAMES={explorer:'遠處探索',waterside:'水域附近',roamer:'中距離巡遊'};
// Balanced ten-birth cycle: four explorers, four waterside residents, two roamers.
const SCHEDULE=['waterside','explorer','roamer','waterside','explorer','waterside','explorer','roamer','waterside','explorer'];
export function activityProfile(index=0,kind=SCHEDULE[index%10]){
 const band=Math.floor(index/10),slot=index%10;
 const homeZ=kind==='explorer'?((slot+band)%2?1:-1)*(27+(index%3)*5):kind==='waterside'?[-6,0,6][(slot+band)%3]:((slot+band)%2?1:-1)*(14+index%7);
 return {kind,name:ACTIVITY_NAMES[kind],homeZ,index};
}
export class ActivityPopulation {
 constructor(){this.reset();}
 reset(){this.profiles=new WeakMap();this.next=0;}
 assign(key){if(!this.profiles.has(key))this.profiles.set(key,activityProfile(this.next++));return this.profiles.get(key);}
}
export function activityTarget(profile,random){
 const {kind,homeZ}=profile;
 const x=kind==='waterside'?1.2+random()*6.1:-3+random()*13;
 const y=kind==='explorer'?7+random()*15:kind==='waterside'?3.5+random()*4.5:5+random()*11;
 const spread=kind==='explorer'?7:kind==='waterside'?5:9;
 const z=T.MathUtils.clamp(homeZ+(random()-.5)*spread*2,-42,42);
 return new T.Vector3(x,y,z);
}
