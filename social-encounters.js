let eventId=0;
export class SocialEncounters {
 constructor({random=Math.random,onPlay=()=>{}}={}){this.random=random;this.onPlay=onPlay;this.records=new WeakMap();this.actors=[];this.time=0;this.invitations=0;this.rejections=0;this.arguments=0;this.last='';}
 record(key){if(!this.records.has(key))this.records.set(key,{wait:4+this.random()*8,sociability:.35+this.random()*.6,lastPartner:null,refusals:0,lastRefusal:-Infinity});return this.records.get(key);}
 emit(actor,type,partner,reason){actor.key.socialEvent={id:++eventId,type,partner:partner.key,reason,ttl:4};this.last=reason;}
 argument(a,b,reason){this.arguments++;this.emit(a,'argument',b,reason);this.emit(b,'argument',a,reason);this.record(a.key).wait=12;this.record(b.key).wait=12;}
 update(dt,actors,{population=actors.length}={}){
  this.time+=dt;this.actors=actors;
  for(const a of actors){const e=a.key.socialEvent;if(e){e.ttl-=dt;if(e.ttl<=0)a.key.socialEvent=null;}}
  if(population<=5){for(const a of actors)a.key.socialEvent=null;return;}
  // Only an actual nearby invitation can produce rejection or start a game.
  const living=actors.filter(a=>a.life.state==='alive'),cells=new Map();
  for(const a of living){const p=a.position,k=[Math.floor(p.x/4),Math.floor(p.y/4),Math.floor(p.z/4)].join();if(!cells.has(k))cells.set(k,[]);cells.get(k).push(a);}
  for(const a of living){
   const record=this.record(a.key);record.wait-=dt;
   if(record.wait>0||a.key.playGame||a.laying||a.sim.state!=='fly'||a.sim.food<=40||a.sim.energy<=30||a.position.y<=3)continue;
   record.wait=8+this.random()*12;
   const [x,y,z]=[a.position.x,a.position.y,a.position.z].map(v=>Math.floor(v/4));let partner=null,distance=9;
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)for(const b of cells.get([x+i,y+j,z+k].join())||[]){if(b===a||b.position.y<=3)continue;const d=a.position.distanceToSquared(b.position);if(d<distance){partner=b;distance=d;}}
   if(!partner)continue;
   this.invitations++;
   const b=partner,receiver=this.record(b.key),busy=b.key.playGame||b.laying||b.sim.state!=='fly'||b.sim.energy<=30||b.sim.food<=40||b.key.playCooldown>0||b.key.socialEvent?.type==='argument';
   const willing=!busy&&this.random()<receiver.sociability;
   receiver.wait=Math.max(receiver.wait,6);
   if(willing){
    record.refusals=0;this.onPlay([a,b]);this.emit(a,'play',b,'邀請被接受，正在與同伴玩泡泡');this.emit(b,'play',a,'接受邀請，正在與同伴玩泡泡');
   }else{
    this.rejections++;const repeated=record.lastPartner===b.key&&this.time-record.lastRefusal<35;
    record.refusals=repeated?record.refusals+1:1;record.lastPartner=b.key;record.lastRefusal=this.time;
    if(record.refusals>=2){this.argument(a,b,'反覆邀玩遭拒，雙方為是否一起玩發生爭執');record.refusals=0;}
    else this.emit(a,'rejected',b,busy?'邀玩被拒：同伴正在忙或需要休息':'邀玩被拒：同伴這次不想一起玩');
   }
  }
 }
 reset(){for(const a of this.actors)a.key.socialEvent=null;this.actors=[];this.records=new WeakMap();this.time=0;this.invitations=0;this.rejections=0;this.arguments=0;this.last='';}
}
