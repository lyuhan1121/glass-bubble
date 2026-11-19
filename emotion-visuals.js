import * as T from 'three';
import {Emotion,EMOTION_NAMES} from './emotions.js';
import {flowerDistance,FLOWER_CLOAK_DISTANCE} from './flower-proximity.js';
import {insectDistance,INSECT_CLOAK_DISTANCE} from './insect-proximity.js';
const COLORS={joy:0xffd21c,anger:0xff2636,sadness:0x297eff,fear:0xa9d4ed,curiosity:0xaff2ad};
export class CreatureEmotions {
 constructor({seed=Math.floor(Math.random()*0xffffffff)}={}){this.population=0;this.seedBase=seed>>>0;this.records=new WeakMap();this.serial=0;this.undo=[];this.seasonKey=null;this.halos=new Map();}
 get(key){if(!this.records.has(key)){const e=new Emotion(this.seedBase^Math.imul(++this.serial,7919));if(this.seasonKey!==null)e.beginSeason(this.seasonKey);this.records.set(key,e);}return this.records.get(key);}
 reset(){this.restore();for(const halo of this.halos.values()){halo.removeFromParent();halo.material.dispose();}this.halos.clear();this.records=new WeakMap();this.serial=0;this.seasonKey=null;this.population=0;}
 beginSeason(key,candidates){this.seasonKey=key;for(const c of candidates){this.get(c.key).beginSeason(key);c.key.emotionSpeedFactor=1;}}
 halo(key,model){
  if(!this.texture){const size=32,data=new Uint8Array(size*size*4);for(let y=0;y<size;y++)for(let x=0;x<size;x++){const d=Math.max(0,1-Math.hypot((x+.5)/size*2-1,(y+.5)/size*2-1)),i=(y*size+x)*4;data.set([255,255,255,Math.round(255*d*d)],i);}this.texture=new T.DataTexture(data,size,size);this.texture.magFilter=T.LinearFilter;this.texture.minFilter=T.LinearFilter;this.texture.needsUpdate=true;}
  if(!this.halos.has(key)){const sprite=new T.Sprite(new T.SpriteMaterial({map:this.texture,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));sprite.name='EmotionGlow';this.halos.set(key,sprite);}
  const sprite=this.halos.get(key);if(sprite.parent!==model.root)model.root.add(sprite);return sprite;
 }
 restore(){for(const undo of this.undo)undo();this.undo=[];}
 update(dt,candidates,{ecology,intruder=false,main,model=false}={}){
  if(dt<=0)return;
  const alive=candidates.filter(c=>c.life.state!=='dead'),keys=new Set(alive.map(c=>c.key));
  this.population=alive.filter(c=>c.life.state==='alive').length;
  for(const [key,halo] of this.halos)if(!keys.has(key)){halo.removeFromParent();halo.material.dispose();this.halos.delete(key);}
  const sensors={flowers:new Map(),insects:new Map()};
  for(const c of alive){
   const child=c.child,visual=child?(child.adult?.model||child.youngVisual):main.animal;if(!visual)continue;
   if(this.population<=5)c.key.socialEvent=null;
   const danger=this.population>5&&((!child&&intruder)||flowerDistance(visual,ecology.flowers,sensors)<=FLOWER_CLOAK_DISTANCE+1e-9||insectDistance(visual,ecology.insects,sensors)<=INSECT_CLOAK_DISTANCE+1e-9);
   const playing=!!c.key.playGame&&c.key.playGame.members.length>=2;
   const emotion=this.get(c.key);emotion.update(dt,{population:this.population,danger,playing,socialEvent:c.key.socialEvent,ending:c.life.ending,model:!child&&model});
   c.key.emotionSpeedFactor=c.life.ending?1:emotion.speed;
  }
 }
 apply(candidates,main){
  this.population=candidates.filter(c=>c.life.state==='alive').length;
  if(this.population<=5){for(const c of candidates){this.records.get(c.key)?.disable();c.key.emotionSpeedFactor=1;}return;}
  for(const c of candidates){
   const emotion=this.records.get(c.key);if(!emotion||emotion.state==='normal'||c.life.ending)continue;
   const model=c.child?(c.child.adult?.model||c.child.youngVisual):main;
   if(!model||!model.root.visible)continue;
   const state=emotion.state,t=emotion.total,color=new T.Color(COLORS[state]),strength=emotion.strength,primary=['joy','anger','sadness'].includes(state);
   const cloak=model.cloak??c.child?.cloak??0,visible=cloak>.02?0:1;
   // Capture only creature materials and local poses; restore before the next simulation frame.
   // This also keeps lifecycle whitening and camouflage authoritative.
   const materials=new Set([...model.fadeMaterials,model.glowMaterial]);
   for(const mat of materials){if(!mat)continue;const original=mat.color.clone(),emissive=mat.emissive?.clone(),intensity=mat.emissiveIntensity;
    this.undo.push(()=>{mat.color.copy(original);if(emissive)mat.emissive.copy(emissive);mat.emissiveIntensity=intensity;});
    mat.color.lerp(color,(primary?.7:.22)*strength);
    if(primary&&mat.emissive&&(mat===model.glowMaterial||mat===model.body.material||model.glowSurfaces?.includes(mat))){
     mat.emissive.lerp(color,strength);const glow=mat===model.glowMaterial?5:mat===model.body.material?.85:.35;
     mat.emissiveIntensity=(intensity*(1-strength)+glow*strength)*visible;
    }else if(mat===model.glowMaterial){mat.emissive.lerp(color,.65*strength);mat.emissiveIntensity*=state==='fear'?.4:1+.22*Math.sin(t*3);}
   }
   if(primary){
    const halo=this.halo(c.key,model),opacity=halo.material.opacity,oldColor=halo.material.color.clone(),oldScale=halo.scale.clone();this.undo.push(()=>{halo.material.opacity=opacity;halo.material.color.copy(oldColor);halo.scale.copy(oldScale);});
    halo.material.color.copy(color);halo.material.opacity=.48*strength*visible;halo.scale.setScalar(state==='anger'?1.6:1.25);
    if(model.auraLight){const light=model.auraLight,oldColor=light.color.clone(),intensity=light.intensity;this.undo.push(()=>{light.color.copy(oldColor);light.intensity=intensity;});light.color.lerp(color,strength);light.intensity=Math.max(intensity,2.5*strength)*visible;}
   }
   if(state==='anger'){
    const inflation=new T.Vector3(1+.7*strength,1+.8*strength,1+.25*strength),scale=model.body.scale.clone();this.undo.push(()=>model.body.scale.copy(scale));model.body.scale.multiply(inflation);
    for(const name of ['EyeLeft','EyeRight','RibbonLeft','RibbonRight','Feeler-1','Feeler1','Tendril0','Tendril1','Tendril2']){const part=model.root.getObjectByName(name);if(!part)continue;const position=part.position.clone();this.undo.push(()=>part.position.copy(position));part.position.multiply(inflation);}
   }
   const wings=[model.root.getObjectByName('RibbonLeft'),model.root.getObjectByName('RibbonRight')];
   for(const [i,wing] of wings.entries()){if(!wing)continue;const rotation=wing.rotation.clone();this.undo.push(()=>wing.rotation.copy(rotation));const side=i===0?-1:1;wing.rotation.z+=side*(state==='joy'?Math.sin(t*5)*.12:state==='anger'?.2:state==='sadness'?-.18:state==='fear'?-.1:.06*Math.sin(t*2));if(state==='fear')wing.rotation.y-=side*.25;}
   for(const name of ['Feeler-1','Feeler1']){const feeler=model.root.getObjectByName(name);if(!feeler)continue;const rotation=feeler.rotation.clone();this.undo.push(()=>feeler.rotation.copy(rotation));feeler.rotation.x+=state==='curiosity'?-.25:state==='sadness'?.2:state==='joy'?.1*Math.sin(t*4):0;}
   const core=model.root.getObjectByName('StarCore');if(core){const scale=core.scale.clone();this.undo.push(()=>core.scale.copy(scale));core.scale.multiplyScalar(state==='sadness'?.85:state==='fear'?.8:1+.1*Math.sin(t*(state==='anger'?7:3)));}
  }
 }
 summary(c){const e=this.get(c.key);return {state:EMOTION_NAMES[e.state],reason:e.reason,normalPercent:e.share*100,seconds:e.seasonTotal,lifetimeSeconds:e.total,enabled:this.population>5,population:this.population,speed:e.speed};}
}
