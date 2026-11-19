export const EMOTION_NAMES={normal:'一般',joy:'喜悅',anger:'憤怒',sadness:'悲傷',fear:'恐懼',curiosity:'好奇'};
export const NORMAL_SEASON_FLOOR=.2;
const REASONS={normal:'日常活動',disabled:'族群尚未超過 5 隻，社交情緒尚未啟用',play:'正在與同伴一起玩泡泡',fear:'感知附近的實際威脅'};
function mixedSeed(seed){let x=seed>>>0;x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);return (x^(x>>>16))>>>0;}
export class Emotion {
 constructor(seed=1){
  this.seed=mixedSeed(seed);this.total=0;this.normal=0;this.season=null;this.seasonTotal=0;this.seasonNormal=0;
  this.state='normal';this.remaining=0;this.duration=0;this.cooldown=.8+this.random()*1.6;
  this.lastEventId=null;this.pendingSocial=null;
  this.reason='日常活動';
 }
 random(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296;}
 get share(){return this.seasonTotal>0?this.seasonNormal/this.seasonTotal:1;}
 get lifetimeShare(){return this.total>0?this.normal/this.total:1;}
 get strength(){if(this.state==='normal')return 0;if(this.duration<=0)return 1;const x=Math.max(0,Math.min(1,(this.duration-this.remaining)/1.2,this.remaining/.8));return x*x*(3-2*x);}
 get speed(){return this.state==='sadness'?1-.5*this.strength:1;}
 disable(){this.state='normal';this.remaining=0;this.duration=0;this.pendingSocial=null;this.reason=REASONS.disabled;}
 beginSeason(key){
  if(this.season===key)return;
  this.season=key;this.seasonTotal=0;this.seasonNormal=0;this.state='normal';this.remaining=0;this.duration=0;
  this.cooldown=.8+this.random()*1.6;this.reason='新一季的日常活動';
  this.pendingSocial=null;
 }
 update(dt,context={}){
  if(!Number.isFinite(dt)||dt<=0)return;
  if(context.season!==undefined)this.beginSeason(context.season);
  const {population=0,playing=false,danger=false,socialEvent=null,ending=false,model=false}=context;
  if(population<=5||ending||model){
   this.state='normal';this.remaining=0;this.duration=0;this.pendingSocial=null;
   this.total+=dt;this.normal+=dt;this.seasonTotal+=dt;this.seasonNormal+=dt;
   this.reason=population<=5?REASONS.disabled:REASONS.normal;
   if(socialEvent)this.lastEventId=socialEvent.id;return;
  }
  if(this.pendingSocial){this.pendingSocial.ttl-=dt;if(this.pendingSocial.ttl<=0)this.pendingSocial=null;}
  const mapping={play:'joy',argument:'anger',rejected:'sadness'};
  if(socialEvent&&socialEvent.id!==this.lastEventId&&socialEvent.ttl>0&&mapping[socialEvent.type]){
   this.lastEventId=socialEvent.id;this.pendingSocial={state:mapping[socialEvent.type],reason:socialEvent.reason,ttl:socialEvent.ttl,duration:4+this.random()*4};
   if(this.state!=='normal'&&this.state!==this.pendingSocial.state){this.state='normal';this.remaining=0;this.duration=0;this.cooldown=0;}
  }
  if(this.state!=='normal'){
   const used=Math.min(dt,this.remaining);this.total+=used;this.seasonTotal+=used;this.remaining-=used;dt-=used;
   if(this.remaining>1e-9)return;
   this.state='normal';this.reason=REASONS.normal;this.cooldown=.8+this.random()*1.6;
  }
  this.total+=dt;this.normal+=dt;this.seasonTotal+=dt;this.seasonNormal+=dt;this.cooldown=Math.max(0,this.cooldown-dt);
  if(this.cooldown>0||dt===0)return;
  const next=this.pendingSocial?.state||(playing?'joy':danger?'fear':null);
  if(!next)return;
  const duration=this.pendingSocial?.duration??(4+this.random()*4);
  if(this.seasonNormal/(this.seasonTotal+duration)<NORMAL_SEASON_FLOOR)return;
  this.state=next;this.reason=this.pendingSocial?.reason||(playing?REASONS.play:REASONS.fear);this.remaining=duration;this.duration=duration;this.pendingSocial=null;
 }
}
