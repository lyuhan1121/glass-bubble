import * as T from 'three';
export function createCityRooms(parent,buildings,materials,addLeaf){
 const group=new T.Group();group.name='HabitableTowers';parent.add(group);const walls=[],floors=[],beds=[],vineVertices=[],roosts=[];
 const push=(array,size,pos)=>array.push({size,pos});
 for(let b=0;b<buildings.length;b++){const {x,z,width,depth,height,side}=buildings[b],levels=Math.floor(height/3),columns=Math.max(1,Math.min(3,Math.floor(depth/2.2))),cell=depth/columns;
 for(let level=0;level<=levels;level++)push(floors,[width+.12,.2,depth+.12],[x,1.65+level*3,z]);
 for(let level=0;level<levels;level++){const base=1.65+level*3,y=base+1.5;
 push(walls,[.18,2.8,depth],[x,y,z]);for(let k=0;k<=columns;k++)push(walls,[width,2.8,.16],[x,y,z-depth/2+k*cell]);
 for(const face of [-1,1])for(let k=0;k<columns;k++){const front=x+face*width/2,cz=z-depth/2+(k+.5)*cell,hole=1.65,post=(cell-hole)/2;
 for(const s of [-1,1])push(walls,[.18,2.8,post],[front,y,cz+s*(hole/2+post/2)]);
 push(walls,[.18,.65,hole],[front,base+.425,cz]);push(walls,[.18,.65,hole],[front,base+2.575,cz]);
 const nestX=front-face*width*.31,entry=new T.Vector3(front+face*.22,base+1.5,cz),approach=new T.Vector3(front+face*1.8,base+1.5,cz);
 const nest=new T.Vector3(nestX,base+.4,cz),inner=face===-side,top=1.65+levels*3+2;
 // The Rust navigator reaches the outside approach through safe building gaps.
 // Both faces use their actual doorway; no mandatory roof-level elevator.
 const restRoute=[approach,entry,nest];
 const exitRoute=[entry,approach];
 const minX=face>0?x:front,maxX=face>0?front:x;const bounds=new T.Box3(new T.Vector3(minX+.12,base+.1,cz-cell/2+.1),new T.Vector3(maxX-.12,base+2.9,cz+cell/2-.1));
 const slots=[nest.clone().add(new T.Vector3(0,0,-.43)),nest.clone().add(new T.Vector3(0,0,.43))];if(width/2>=3)slots.push(nest.clone().add(new T.Vector3(face*.7,0,0)));
 const roost={id:`B${b+1}-F${level+1}-${face>0?'E':'W'}${k+1}`,building:b+1,floor:level+1,face,inner,nest,slots,restRoute,exitRoute,bounds,camera:new T.Vector3(front-face*.5,base+1.9,cz+.65),occupants:[],visits:0,lastUser:null};roosts.push(roost);
 for(const p of slots)push(beds,[.65,.055,.65],[p.x,base+.15,p.z]);
 const path=[[front+face*.05,base+2.15,cz+.57],[front-face*.4,base+1.75,cz+.4],[nestX,base+.16,cz+.3],[nestX-face*.35,base+.16,cz-.25]];
 for(let j=0;j<path.length-1;j++)vineVertices.push(...path[j],...path[j+1]);for(let j=0;j<10;j++){const segment=Math.min(2,Math.floor(j/4)),f=(j%4)/4,p=new T.Vector3(...path[segment]).lerp(new T.Vector3(...path[segment+1]),f);addLeaf(p,face+j*.6);}
 }
 }
 }
 function batch(items,mat,name){const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),mat,items.length),dummy=new T.Object3D();mesh.name=name;items.forEach((item,i)=>{dummy.position.set(...item.pos);dummy.scale.set(...item.size);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);}
 batch(walls,materials.wall,'RoomWallsAndHoleFrames');batch(floors,materials.floor,'FloorSlabs');batch(beds,materials.moss,'SharedRoostBeds');const vineGeo=new T.BufferGeometry();vineGeo.setAttribute('position',new T.Float32BufferAttribute(vineVertices,3));const vines=new T.LineSegments(vineGeo,new T.LineBasicMaterial({color:0x547b3c}));vines.name='VinesEnteringRooms';group.add(vines);
 return {group,roosts};
}
