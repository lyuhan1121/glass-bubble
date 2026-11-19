import * as T from 'three';
import {sensingBounds} from './sensing-bounds.js';
export const FLOWER_CLOAK_DISTANCE=.03;
// Estimate outer-surface separation using world-space bounds, excluding glow halos.
export function flowerDistance(animal,flowers,cache=null){
 animal.root.updateWorldMatrix(true,false);
 const neutralBody=new T.Matrix4().compose(animal.body.position,animal.body.quaternion,new T.Vector3(1,1,1));
 const bodyBox=sensingBounds(animal.body).clone().applyMatrix4(animal.root.matrixWorld.clone().multiply(neutralBody));
 const flowerBox=new T.Box3();let closest=Infinity;
 for(const flower of flowers){let saved=flower.bounds||cache?.flowers.get(flower);if(!saved){flower.plant.updateWorldMatrix(true,true);flowerBox.setFromObject(flower.plant);saved=flowerBox.clone();cache?.flowers.set(flower,saved);}flowerBox.copy(saved);const dx=Math.max(0,flowerBox.min.x-bodyBox.max.x,bodyBox.min.x-flowerBox.max.x),dy=Math.max(0,flowerBox.min.y-bodyBox.max.y,bodyBox.min.y-flowerBox.max.y),dz=Math.max(0,flowerBox.min.z-bodyBox.max.z,bodyBox.min.z-flowerBox.max.z);closest=Math.min(closest,Math.hypot(dx,dy,dz));}
 return closest;
}
