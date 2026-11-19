import * as T from 'three';
export class LifeCycle {
 constructor(age=0){this.age=age;this.state=age>=60?'returning':'alive';this.elapsed=0;this.nutrients=0;this.colors=new Map();}
 get whitening(){return T.MathUtils.clamp((this.age-40)/20,0,1);}
 get speed(){return this.age<20?.65+this.age/20*.55:this.age<=40?1.2:Math.max(.35,1.2-(this.age-40)/20*.85);}
 get ending(){return this.state!=='alive';}
 advance(dt,aging=true){if(aging&&this.state==='alive'){this.age=Math.min(60,this.age+dt/240);if(this.age>=60-1e-9)this.state='returning';}}
 observe(position,dt,ecology){if(this.state==='returning'&&position.y<-.3)this.state='dissolving';if(this.state==='dissolving'){this.elapsed=Math.min(20,this.elapsed+dt);const released=this.elapsed/20*24,delta=released-this.nutrients;if(delta>0)ecology?.addNutrients(delta,position);this.nutrients=released;if(this.elapsed>=20)this.state='dead';}}
 setAge(age){this.age=T.MathUtils.clamp(Number(age),0,60);this.state=this.age>=60?'returning':'alive';this.elapsed=0;this.nutrients=0;this.disposeParticles();}
 disposeParticles(){if(this.particles){this.particles.parent?.remove(this.particles);this.particles.geometry.dispose();this.particles.material.dispose();this.particles=null;}}
 apply(model,{ecology=null,baseScale=1,resetOpacity=false}={}){const fading=this.state==='dissolving'||this.state==='dead',progress=fading?this.elapsed/20:0,fade=1-progress;
 for(const mat of model.fadeMaterials){if(!this.colors.has(mat))this.colors.set(mat,mat.color.clone());mat.color.copy(this.colors.get(mat)).lerp(new T.Color(0xf3f5f4),this.whitening*.88);if(resetOpacity)mat.opacity=model.baseOpacity.get(mat);mat.opacity*=fade;}
 if(model.glowMaterial)model.glowMaterial.emissiveIntensity*=fade;if(model.auraLight)model.auraLight.intensity*=fade;for(const halo of model.halos||[])halo.material.opacity*=fade;model.root.scale.setScalar(baseScale*(1-progress*.35));model.root.visible=this.state!=='dead';
 if(fading&&ecology){if(!this.particles){const p=new Float32Array(48*3),geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(p,3));this.particles=new T.Points(geo,new T.PointsMaterial({color:0xb5ffee,size:.025,transparent:true,opacity:.65,blending:T.AdditiveBlending,depthWrite:false}));this.particles.name='DecompositionNutrients';ecology.group.add(this.particles);}const center=model.root.getWorldPosition(new T.Vector3()),p=this.particles.geometry.attributes.position;for(let i=0;i<p.count;i++){const a=i*2.39996,r=.06+((this.elapsed*.08+i*.027)%1)*.65;p.setXYZ(i,center.x+Math.cos(a)*r,Math.min(-.12,center.y+Math.sin(a*1.3)*r+progress*.65),center.z+Math.sin(a)*r);}p.needsUpdate=true;this.particles.material.opacity=this.state==='dead'?0:.65*Math.sin(Math.PI*Math.max(.08,progress));}
 }
 label(){return this.state==='returning'?'回水域終老':this.state==='dissolving'?'身體分解 · 養分釋放':this.state==='dead'?'已回歸水域養分':this.age>=40?'老化 · 逐漸泛白':this.age>=20?'全盛時期':'成長期';}
}
