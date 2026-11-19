export const SEASONS=['spring','summer','autumn','winter'];
export const SEASON_NAMES={spring:'春天',summer:'夏天',autumn:'秋天',winter:'冬天'};
export const SEASON_PALETTE={spring:{sky:0x9ac7c9,leaves:0x5f854b,sun:0xffeee0,power:3.3},summer:{sky:0x9dd4df,leaves:0x3c652d,sun:0xfff1d8,power:4},autumn:{sky:0xbba99a,leaves:0x99744d,sun:0xffd5b0,power:2.8},winter:{sky:0x99acbc,leaves:0x7b8b83,sun:0xe2edff,power:2.1}};
export class SeasonCycle {
 constructor(duration=60){this.duration=duration;this.index=0;this.time=0;this.year=1;this.automatic=true;}
 get name(){return SEASONS[this.index];}
 set(name){const i=SEASONS.indexOf(name);if(i<0)throw new Error('Unknown season');this.index=i;this.time=0;}
 advance(dt){const changes=[];if(!this.automatic||dt<=0)return changes;this.time+=dt;while(this.time>=this.duration){this.time-=this.duration;this.index=(this.index+1)%4;if(this.index===0)this.year++;changes.push(this.name);}return changes;}
}
