import {updateGPUWater} from './gpu-water.js';
import * as T from 'three';
function waterBodyPosition(x,y,z,t){
 const nx=x/.285,ny=y/.25,nz=z/.38;
 // Keep the face attached while waves travel around the sides and back.
 const free=T.MathUtils.smoothstep(nz,-.94,-.52);
 const wave=Math.sin(nz*5+ny*3-t*1.18)+.42*Math.sin(nx*4-ny*3+t*.79)+.22*Math.sin(nz*8+nx*3-t*1.93);
 const stretch=Math.sin(t*.63)*.035;
 return [x*(1+free*(wave*.065-stretch*.45)),y*(1+free*(wave*.09+stretch))+free*.008*Math.sin(nz*4-t*.87),z*(1+free*(wave*.047-stretch*.45))];
}
function waterEarPosition(x,y,z,t,side){
 const f=T.MathUtils.clamp(y/.16,0,1),free=f*f,phase=side<0?.2:1.4;
 const wave=Math.sin(t*1.3-f*3.2+phase),stretch=1+.12*Math.sin(t*.93+phase),width=1/Math.sqrt(stretch);
 return [x*width+free*(.024*wave+.010*Math.sin(t*.57+phase)),y*(1+(stretch-1)*f)+.006*free*Math.sin(t*2.1-f*5+phase),z*width+free*.018*Math.sin(t*1.04-f*2.5+phase)];
}
function ribbonOffset(u,v,t,side,strength=1){
 const free=Math.pow(u,1.5),phase=side<0?.35:1.12;
 const breath=1+.16*Math.sin(t*.37+phase)+.09*Math.sin(t*.71+2);
 const sweep=Math.sin(t*.94-u*4.4+v*2.1+phase);
 const curl=Math.sin(t*1.53-u*7.2-v*1.8+phase)*.012;
 return [side*free*.025*Math.sin(t*.51-u*2.8+phase),free*strength*(.105*sweep*breath+curl),free*.045*Math.sin(t*.69-u*3.1+v*2+phase)];
}
export function createCreature({effects=true}={}){
 const root=new T.Group();root.name='GlassBubble';
 const jelly=new T.MeshPhysicalMaterial({color:0xb9e8f0,roughness:.12,metalness:0,transmission:.82,thickness:.18,ior:1.33,clearcoat:1,clearcoatRoughness:.1,attenuationColor:new T.Color(0xbcb7ef),attenuationDistance:.8,transparent:true,opacity:.86,depthWrite:false,side:T.FrontSide});
 const finMaterial=jelly.clone();finMaterial.color.set(0xc4b9f0);finMaterial.transmission=.6;finMaterial.opacity=.7;finMaterial.thickness=.025;finMaterial.side=T.DoubleSide;
 const white=new T.MeshPhysicalMaterial({color:0xe7e3ed,roughness:.86,clearcoat:0,specularIntensity:.08});
 const glowMaterial=new T.MeshStandardMaterial({color:0x8df5e3,emissive:0x47dedc,emissiveIntensity:.4,roughness:.24});
 const fadeMaterials=new Set([jelly,finMaterial,white,glowMaterial]);
 function mesh(parent,geo,mat,name){const m=new T.Mesh(geo,mat);m.name=name;parent.add(m);return m;}
 function ell(parent,name,p,s,mat){const m=mesh(parent,new T.SphereGeometry(1,40,28),mat,name);m.position.set(...p);m.scale.set(...s);return m;}
 const geo=new T.SphereGeometry(1,64,40),pos=geo.attributes.position;
 for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);const taper=1-.13*Math.max(0,z);pos.setXYZ(i,x*.285*taper,y*.25*(1+.08*z),z*.38);}geo.computeVertexNormals();
 const waterSkin=jelly.clone();waterSkin.color.set(0xd0eef4);waterSkin.roughness=.055;waterSkin.transmission=.94;waterSkin.opacity=.8;waterSkin.thickness=.2;waterSkin.attenuationColor.set(0xcbeef4);waterSkin.attenuationDistance=1.4;fadeMaterials.add(waterSkin);
 const bodyRest=Float32Array.from(pos.array);geo.computeBoundingBox();const sensingBounds=geo.boundingBox.clone();
 geo.morphAttributes.position=[0,2.2,4.4].map(t=>{const data=[];for(let k=0;k<pos.count;k++)data.push(...waterBodyPosition(bodyRest[k*3],bodyRest[k*3+1],bodyRest[k*3+2],t));return new T.Float32BufferAttribute(data,3);});
 const body=mesh(root,geo,waterSkin,'JellyBody');body.renderOrder=5;body.userData.rest=bodyRest;body.userData.sensingBounds=sensingBounds;
 const core=new T.Group();core.name='StarCore';root.add(core);core.position.set(0,.012,0);mesh(core,new T.IcosahedronGeometry(.055,1),glowMaterial,'CoreCrystal');
 const coreShell=jelly.clone();coreShell.color.set(0xd3b9ff);coreShell.opacity=.36;coreShell.transmission=.4;fadeMaterials.add(coreShell);ell(core,'CoreBubble',[0,0,0],[.078,.078,.078],coreShell);
 const sparkles=[];for(let i=0;i<25;i++){const a=i*2.39996,r=.09+(i%4)*.018;const p=[Math.cos(a)*r,Math.sin(a*1.7)*.13,Math.sin(a)*.18];const dot=ell(root,'LightDot'+i,p,[.005,.005,.005],glowMaterial);dot.userData.base=p;sparkles.push(dot);}
 const eyes=[];
 for(const s of [-1,1]){const eye=new T.Group();eye.name=s<0?'EyeLeft':'EyeRight';eye.position.set(s*.103,.045,-.322);root.add(eye);eyes.push(eye);
 ell(eye,'BlindEye'+s,[0,0,0],[.066,.079,.033],white);
 }
 const ears=[],earMaterial=jelly.clone();earMaterial.color.set(0xc7edf4);earMaterial.roughness=.09;earMaterial.thickness=.07;fadeMaterials.add(earMaterial);
 for(const s of [-1,1]){const feeler=new T.Group();feeler.name='Feeler'+s;feeler.position.set(s*.115,.18,-.04);root.add(feeler);
 const fg=new T.SphereGeometry(1,40,28),p=fg.attributes.position;for(let k=0;k<p.count;k++){const x=p.getX(k),y=p.getY(k),z=p.getZ(k),f=(y+1)*.5;const taper=.85+.12*Math.sin(f*Math.PI);p.setXYZ(k,x*.040*taper+s*.018*f*f,f*.16,z*.035-.012*f*f);}fg.computeVertexNormals();const rest=Float32Array.from(p.array);
 fg.morphAttributes.position=[0,1.8,3.7].map(t=>{const data=[];for(let k=0;k<p.count;k++)data.push(...waterEarPosition(rest[k*3],rest[k*3+1],rest[k*3+2],t,s));return new T.Float32BufferAttribute(data,3);});
 const nub=mesh(feeler,fg,earMaterial,'WaterEar'+s);nub.userData.rest=rest;ears.push({mesh:nub,side:s});}
 const wings=[];for(const s of [-1,1]){const wing=new T.Group();wing.name=s<0?'RibbonLeft':'RibbonRight';wing.position.set(s*.20,.005,0);root.add(wing);wings.push(wing);
 const vertices=[],uv=[],idx=[];for(let i=0;i<=36;i++)for(let j=0;j<=24;j++){const u=i/36,v=j/24,x=.025+u*.52,z=(v-.5)*(.46*(1-u*.72));const edge=Math.sin(v*Math.PI)*(.96+.04*Math.cos(v*Math.PI*6));vertices.push(s*x*edge,Math.sin(u*Math.PI)*.024,z);uv.push(u,v);if(i<36&&j<24){const n=i*25+j;idx.push(n,n+1,n+25,n+1,n+26,n+25);}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 g.morphAttributes.position=[0,2.1,4.4].map(t=>{const data=[];for(let k=0;k<vertices.length/3;k++){const offset=ribbonOffset(uv[k*2],uv[k*2+1],t,s);data.push(vertices[k*3]+offset[0],vertices[k*3+1]+offset[1],vertices[k*3+2]+offset[2]);}return new T.Float32BufferAttribute(data,3);});
 const fin=mesh(wing,g,finMaterial,'FrillyFin'+s);fin.userData.rest=Float32Array.from(g.attributes.position.array);}
 const tendrils=[];for(let i=0;i<3;i++){const group=new T.Group();group.name='Tendril'+i;group.position.set((i-1)*.075,-.065,.28);root.add(group);const curve=new T.CatmullRomCurve3([new T.Vector3(0,0,0),new T.Vector3((i-1)*.02,-.045,.12),new T.Vector3((i-1)*.045,-.06,.24),new T.Vector3((i-1)*.07,-.025,.29)]);mesh(group,new T.TubeGeometry(curve,32,.012,10,false),finMaterial,'SoftTail'+i);ell(group,'TailGlow'+i,[(i-1)*.07,-.025,.29],[.018,.018,.02],glowMaterial);tendrils.push(group);}
 const auraLight=new T.PointLight(0x74ffeb,0,3.5);root.add(auraLight);
 jelly.emissive.set(0x329eaa);finMaterial.emissive.set(0x3b929e);earMaterial.emissive.set(0x329eaa);
 waterSkin.emissive.set(0x329eaa);waterSkin.emissiveIntensity=0;
 jelly.emissiveIntensity=0;finMaterial.emissiveIntensity=0;earMaterial.emissiveIntensity=0;
 const halos=[];if(effects){const size=64,data=new Uint8Array(size*size*4);for(let y=0;y<size;y++)for(let x=0;x<size;x++){const r=Math.hypot((x+.5)/size*2-1,(y+.5)/size*2-1),a=Math.max(0,1-r);const k=(y*size+x)*4;data[k]=78;data[k+1]=255;data[k+2]=225;data[k+3]=Math.round(255*a*a);}const texture=new T.DataTexture(data,size,size);texture.colorSpace=T.SRGBColorSpace;texture.needsUpdate=true;
 for(const scale of [.95,.48]){const mat=new T.SpriteMaterial({map:texture,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});const halo=new T.Sprite(mat);halo.name='WaterGlowHalo';halo.scale.set(scale,scale,1);root.add(halo);halos.push(halo);}}
 const baseOpacity=new Map([...fadeMaterials].map(m=>[m,m.opacity]));
 function rotation(name,axis,values,times){const q=[];for(const v of values){const e=new T.Euler();e[axis]=v;q.push(...new T.Quaternion().setFromEuler(e).toArray());}return new T.QuaternionKeyframeTrack(name+'.quaternion',times,q);}
 const clips=[new T.AnimationClip('Float',4,[rotation('RibbonLeft','z',[0,-.18,.09,-.08,0],[0,.7,1.8,3,4]),rotation('RibbonRight','z',[0,.17,-.1,.09,0],[0,.7,1.8,3,4]),new T.VectorKeyframeTrack('JellyBody.scale',[0,1,2.3,4],[1,1,1,1.03,.97,1,.98,1.025,1,1,1,1])]),new T.AnimationClip('Swim',2.4,[new T.VectorKeyframeTrack('JellyBody.scale',[0,.45,1.25,2.4],[1,1,1,.91,1.08,1.06,1.04,.95,.95,1,1,1]),rotation('Tendril1','x',[0,.2,-.12,0],[0,.45,1.25,2.4])]),new T.AnimationClip('Sleep',5,[new T.VectorKeyframeTrack('JellyBody.scale',[0,2.1,5],[1,1,1,1.015,.98,1.015,1,1,1]),new T.VectorKeyframeTrack('EyeLeft.scale',[0,5],[1,.12,1,1,.12,1]),new T.VectorKeyframeTrack('EyeRight.scale',[0,5],[1,.12,1,1,.12,1])])];
 const ribbonTimes=[0,1.3,2.8,4,5.5,6.8,8],ribbonWeights=[1,0,0,.35,.65,0,0,1,0,0,.3,.7,0,0,1,.5,0,.5,1,0,0];
 clips[0].duration=8;for(const s of [-1,1])clips[0].tracks.push(new T.NumberKeyframeTrack('FrillyFin'+s+'.morphTargetInfluences',ribbonTimes,ribbonWeights));
 for(const s of [-1,1])clips[0].tracks.push(new T.NumberKeyframeTrack('WaterEar'+s+'.morphTargetInfluences',[0,1.4,2.8,4.2,5.7,7,8],[1,0,0,.4,.6,0,0,1,0,0,.3,.7,0,0,1,.5,0,.5,1,0,0]));
 clips[0].tracks.push(new T.NumberKeyframeTrack('JellyBody.morphTargetInfluences',ribbonTimes,ribbonWeights));
 for(let i=1;i<clips.length;i++){const d=clips[i].duration;clips[i].tracks.push(new T.NumberKeyframeTrack('JellyBody.morphTargetInfluences',[0,d*.25,d*.5,d*.75,d],[1,0,0,.4,.6,0,0,1,0,0,.3,.7,1,0,0]));}
 root.userData={species:'璃泡獸',units:'metres',design:'transparent soft-bodied fantasy creature',abilities:'flight, brief diving, bioluminescence, camouflage'};
 return {root,body,core,sparkles,eyes,wings,ears,tendrils,auraLight,halos,glowSurfaces:[waterSkin,finMaterial,earMaterial],glowMaterial,fadeMaterials,baseOpacity,clips,cloak:0,blink:0,blinkTimer:3.7};
}
export function animateBubble(animal,motion,dt,state,settings){
 const {root,body,wings,eyes,core,tendrils}=animal;root.position.copy(motion.position);root.quaternion.copy(motion.rotation);const t=motion.time,wet=motion.position.y<0||settings.glow;
 const danger=settings.intruder||settings.flowerThreat||settings.insectThreat;animal.cloak=T.MathUtils.lerp(animal.cloak,danger?1:0,1-Math.exp(-dt*2.5));
 const visibility=1-animal.cloak*.997;for(const mat of animal.fadeMaterials){mat.transparent=true;mat.depthWrite=false;mat.opacity=animal.baseOpacity.get(mat)*visibility;}
 const brightness=danger?0:wet?8:.12;animal.glowMaterial.emissiveIntensity=brightness*visibility;animal.auraLight.intensity=wet&&!danger?6:0;
 for(const mat of animal.glowSurfaces)mat.emissiveIntensity=wet&&!danger?.32*visibility:0;
 for(const halo of animal.halos)halo.material.opacity=wet&&!danger?.55*visibility:0;
 const pulse=state==='dive'?Math.sin(motion.beat*.6):Math.sin(t*1.7)*.45;const shrink=danger?.83:state==='rest'?.88:1;
 body.scale.set(shrink*(1+pulse*.025),shrink*(1-pulse*.035),shrink*(1+pulse*.018));core.rotation.y=t*.4;core.rotation.z=Math.sin(t*.53)*.12;
 for(let i=0;i<2;i++){const s=i===0?-1:1,phase=i===0?.35:1.12;
 wings[i].rotation.z=s*(.035+Math.sin(t*.57+phase)*.045+motion.turn*.08);wings[i].rotation.y=-s*(state==='dive'?.5:state==='rest'?1.1:0);
 }
 if(settings.deform!==false)animateGeometry(animal,motion,state,settings);
 for(let i=0;i<tendrils.length;i++){tendrils[i].rotation.y=Math.sin(t*(1.5+i*.13)+i)*.19;tendrils[i].rotation.x=Math.sin(t*1.12+i)*.12;}
 for(let i=0;i<animal.sparkles.length;i++){const dot=animal.sparkles[i],p=dot.userData.base;dot.position.set(p[0]+Math.sin(t*.65+i)*.006,p[1]+Math.sin(t*.8+i)*.009,p[2]);}if(animal.gpuWater&&settings.deform!==false)updateGPUWater(animal,motion,state,settings);
 animal.blinkTimer-=dt;if(animal.blinkTimer<=0){animal.blink=.22;animal.blinkTimer=3+Math.random()*5;}animal.blink=Math.max(0,animal.blink-dt);const eyeScale=state==='rest'?.12:animal.blink>0?Math.max(.06,Math.abs(animal.blink-.11)/.11):1;for(const eye of eyes)eye.scale.y=eyeScale;
}

export function animateGeometry(animal,motion,state,settings={}){if(animal.gpuWater){updateGPUWater(animal,motion,state,settings);return;}const {body,wings}=animal,t=motion.time;
 const bodyPos=body.geometry.attributes.position,bodyRest=body.userData.rest;for(let k=0;k<bodyPos.count;k++)bodyPos.setXYZ(k,...waterBodyPosition(bodyRest[k*3],bodyRest[k*3+1],bodyRest[k*3+2],t));bodyPos.needsUpdate=true;body.geometry.computeVertexNormals();
 for(const ear of animal.ears){const p=ear.mesh.geometry.attributes.position,rest=ear.mesh.userData.rest;for(let k=0;k<p.count;k++)p.setXYZ(k,...waterEarPosition(rest[k*3],rest[k*3+1],rest[k*3+2],t,ear.side));p.needsUpdate=true;ear.mesh.geometry.computeVertexNormals();}
 for(let i=0;i<2;i++){const s=i===0?-1:1;const fin=wings[i].children[0],p=fin.geometry.attributes.position,uv=fin.geometry.attributes.uv,rest=fin.userData.rest;
 const strength=(state==='rest'?.25:state==='dive'?.65:1)*(1+Math.min(settings.wind??3,12)*.018);
 for(let k=0;k<p.count;k++){const offset=ribbonOffset(uv.getX(k),uv.getY(k),t,s,strength);p.setXYZ(k,rest[k*3]+offset[0],rest[k*3+1]+offset[1],rest[k*3+2]+offset[2]);}
 p.needsUpdate=true;fin.geometry.computeVertexNormals();}
}
