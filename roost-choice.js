import * as T from 'three';
let nextId=0;
export function initializeRoostOwner(motion){motion.roostId=++nextId;}
export function releaseRoost(motion){if(motion.roost){motion.roost.occupants=motion.roost.occupants.filter(o=>o.id!==motion.roostId);motion.roost=null;}}
export function chooseRoost(motion){const rooms=motion.habitat?.roosts;if(!rooms?.length)return;
 if(motion.roost)return;const style=motion.preferredRestStyle||['solo','shared','rotate'][Math.floor(motion.random()*3)];motion.restStyle=style;
 let candidates=rooms.filter(r=>r.occupants.length<r.slots.length&&!r.occupants.some(o=>o.style==='solo'));
 if(style==='solo')candidates=candidates.filter(r=>r.occupants.length===0);
 if(style==='shared'){const occupied=candidates.filter(r=>r.occupants.length>0);if(occupied.length)candidates=occupied;}
 if(style==='rotate'){const used=candidates.filter(r=>r.occupants.length===0&&r.visits>0&&r.lastUser!==motion.roostId);if(used.length)candidates=used;else candidates=candidates.filter(r=>r.occupants.length===0);}
 if(!candidates.length)candidates=rooms.filter(r=>r.occupants.length<r.slots.length);if(!candidates.length)return;
 candidates.sort((a,b)=>motion.position.distanceToSquared(a.nest)-motion.position.distanceToSquared(b.nest));const room=candidates[Math.floor(motion.random()*Math.min(8,candidates.length))],used=new Set(room.occupants.map(o=>o.slot));const slot=room.slots.findIndex((_,i)=>!used.has(i));room.occupants.push({id:motion.roostId,slot,style});room.visits++;room.lastUser=motion.roostId;motion.roost=room;motion.roostSlot=slot;
}
export function restDestination(motion){return motion.roost?.slots[motion.roostSlot]||motion.habitat?.nest||new T.Vector3(-6,2.87,0);}
export function restPath(motion){if(!motion.roost)return motion.habitat?.restRoute;const route=motion.roost.restRoute.map(p=>p.clone());route[route.length-1]=restDestination(motion).clone();return route;}
export function exitPath(motion){return motion.roost?.exitRoute||motion.habitat?.exitRoute;}
