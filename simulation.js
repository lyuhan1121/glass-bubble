export class Survival {
 constructor(){this.reset();}
 reset(){this.energy=80;this.food=65;this.air=100;this.time=0;this.phase=0;this.state='fly';this.catches=0;this.recovery=0;}
 capture(nutrition=22){this.food=Math.min(100,this.food+nutrition);this.catches++;}
 setState(s){if(this.state!==s){this.state=s;this.phase=0;}}
 update(dt,mode,wind,context={submerged:true,perched:true,gliding:false}){if(dt<=0)return;this.time+=dt;this.phase+=dt;this.recovery=Math.max(0,this.recovery-dt);if(mode==='model'){this.setState('model');return;}
 if(mode==='auto'){if(this.state==='model')this.setState('fly');if(this.state==='fly'&&(this.energy<24||this.food<40))this.setState(this.energy<24?'rest':'dive');if(this.state==='rest'&&this.energy>92)this.setState(this.food<55?'dive':'fly');if(this.state==='dive'&&(this.air<25||this.phase>18)){this.setState('fly');this.recovery=10;}}
 else if(mode==='dive'){if(this.recovery>0)this.setState('fly');else if(this.air<25||this.state==='dive'&&this.phase>18){this.setState('fly');this.recovery=10;}else this.setState('dive');}else this.setState(mode);
 if(this.state==='rest'){this.energy+=dt*(context.perched?3:-.25);this.food-=dt*.08;this.air+=dt*20;}else if(this.state==='dive'){this.energy-=dt*.85;this.air+=dt*(context.submerged?-4:14);this.food-=dt*.12;}else{this.energy-=dt*((context.gliding?.18:.42)+wind*.025);this.food-=dt*.22;this.air+=dt*14;}for(const p of ['energy','food','air'])this[p]=Math.max(0,Math.min(100,this[p]));
 }
}
