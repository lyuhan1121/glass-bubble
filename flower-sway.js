function hash(n,seed){const a=((n+seed)%251+251)%251;return (a*a*17+a*59+37)%251/250;}
function smooth(x,a,b){const f=Math.max(0,Math.min(1,(x-a)/(b-a)));return f*f*(3-2*f);}
function noise(x,seed){const n=Math.floor(x),f=x-n,w=f*f*(3-2*f);return hash(n,seed)*(1-w)+hash(n+1,seed)*w;}
export function flowerSwayTraits(f){
 if(!f.sway){const phase=f.phase??0,seed=Math.floor(phase*997)%251;f.sway={seed,rate:.28+hash(3,seed)*.62,amplitude:.45+hash(7,seed)*.6,delay:phase*4.73};}
 return f.sway;
}
export function irregularFlowerOffset(f,time,u,target){
 const {seed,rate,amplitude,delay}=flowerSwayTraits(f);
 const activity=.08+.92*smooth(noise(time*.09+seed*.37,seed+87),.23,.72);
 const x=(noise(time*rate+u*.8+delay,seed)*2-1)*.95+(noise(time*rate*2.17+u*1.2+delay,seed+31)*2-1)*.23;
 const z=(noise(time*rate*.81+u*.7+delay,seed+59)*2-1)*.85+(noise(time*rate*1.73+u*1.1+delay,seed+113)*2-1)*.18;
 const scale=(f.size??1)*u*u*amplitude*activity;return target.set(x*scale,0,z*scale);
}
// Integer-valued polynomial hash keeps CPU sensing and GPU animation in agreement.
export const FLOWER_SWAY_GLSL=`
float flowerHash(float n,float seed){float a=mod(n+seed,251.);return mod(a*a*17.+a*59.+37.,251.)/250.;}
float flowerNoise(float x,float seed){float n=floor(x),f=fract(x);return mix(flowerHash(n,seed),flowerHash(n+1.,seed),f*f*(3.-2.*f));}
vec2 irregularFlowerSway(float time,float u,vec4 motion){
 float seed=motion.x,rate=motion.y,amplitude=motion.z,delay=motion.w;
 float activity=.08+.92*smoothstep(.23,.72,flowerNoise(time*.09+seed*.37,seed+87.));
 float x=(flowerNoise(time*rate+u*.8+delay,seed)*2.-1.)*.95+(flowerNoise(time*rate*2.17+u*1.2+delay,seed+31.)*2.-1.)*.23;
 float z=(flowerNoise(time*rate*.81+u*.7+delay,seed+59.)*2.-1.)*.85+(flowerNoise(time*rate*1.73+u*1.1+delay,seed+113.)*2.-1.)*.18;
 return vec2(x,z)*amplitude*activity;
}`;
