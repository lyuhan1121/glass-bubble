import * as T from 'three';
export class PooledCreatureLights {
 constructor(parent,count=6){this.lights=Array.from({length:count},()=>{const l=new T.PointLight(0x74ffeb,0,3.5);l.name='SharedWaterGlow';parent.add(l);return l;});}
 update(roots,camera){const candidates=[];for(const root of roots)root.traverse(o=>{if(o.isPointLight){o.visible=false;if(root.visible&&o.intensity>0)candidates.push({source:o,position:o.getWorldPosition(new T.Vector3())});}});candidates.sort((a,b)=>a.position.distanceToSquared(camera.position)-b.position.distanceToSquared(camera.position));for(const [i,light] of this.lights.entries()){const c=candidates[i];light.intensity=c?.source.intensity||0;if(c){light.position.copy(c.position);light.color.copy(c.source.color);}}}
}
