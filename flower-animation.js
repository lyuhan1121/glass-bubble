function smooth(x,a,b){const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u);}
function cycle(age){return {closed:age<.65?smooth(age,0,.65):age<1.75?1:1-smooth(age,1.75,3.3),stage:age<.65?'closing':age<1.75?'holding':'opening'};}
export function flowerAnimation(cooldown,time,phase=0){
 if(cooldown>0)return cycle(3.3-cooldown);
 // Search movements make the whole meadow visibly alive, independently of prey density.
 const period=9+(phase%1)*6,position=((time+phase*2.31)%period+period)%period;
 if(position<period-3.3)return {closed:0,stage:'open'};
 const pose=cycle(position-(period-3.3));return {...pose,stage:'search-'+pose.stage};
}
