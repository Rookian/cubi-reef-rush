import * as T from 'three'

// Position-space deformation shared by the shell and membrane overlays.
// Expand each cross section, keeping the outer fins and face close to rigid.
function smooth(a,b,x){
 const u=Math.max(0,Math.min(1,(x-a)/(b-a)))
 return u*u*(3-2*u)
}
function inflate(out,x,y,z){
 // Map the original long flank around a lowered, spherical belly. Tilt
 // the skull up and carry the tail stalk down behind the swollen abdomen.
 const u=x,v=y+.075,w=(z-.17)*(.61+.145*smooth(.28,.65,z))
 const r=Math.hypot(u,v,w)
 const outer=Math.max(0,r-.449-.116*smooth(.35,.91,z))
 const k=(.845+.24*(r-.44-.116*smooth(.35,.91,z))+.69*outer)/Math.max(.14,r)
 const tilt=.30,co=Math.cos(tilt),si=Math.sin(tilt)
 out.x=u*k
 out.y=-.256+(v*co+w*si)*k
 out.z=.126+(w*co-v*si)*k
 // Preserve the eye globes, lips, and distal tail as rigid regions.
 const eye=smooth(.29,.103,Math.hypot(Math.abs(x)-.356,y-.052,z-.638))
 const lip=smooth(.168,.068,Math.hypot(x,y+.14,z-.942))
 const tail=smooth(-.46,-.642,z)
 const face=eye+lip
 out.x=out.x*(1-face)+face*x+eye*Math.sign(x)*.235
 out.y=out.y*(1-face)+face*y+eye*.049+lip*.014
 out.z=out.z*(1-face)+face*z+eye*.042+lip*.056
 out.x+=(x-out.x)*tail
 out.y+=(y-.37-out.y)*tail
 out.z+=(z-.198-out.z)*tail
 return out
}
export function attachInflation(root){
 const tracks=[],p=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
 const n=new T.Vector3(),cross=new T.Vector3()
 const times=[],weights=[],gulp=[],fins=[]
 for(let i=0;i<=180;i++){
   const t=i/30
   times.push(t)
   // Each intake opens the jaw and expands the throat before the trunk.
   let volume=0,open=0
   for(const [start,amount] of [[.06,.21],[.5,.34],[.98,.29],[1.39,.16]]){
     volume+=amount*smooth(start+.13,start+.55,t)
     open+=smooth(start,start+.13,t)*(1-smooth(start+.14,start+.36,t))
   }
   const release=smooth(3.12,5.62,t)
   weights.push(volume*(1-release))
   gulp.push(open+.44*smooth(3.02,3.32,t)*(1-smooth(4.7,5.55,t)))
   fins.push(Math.sin(t*Math.PI*4)*(.55+.35*volume)*smooth(0,.35,t)*(1-smooth(5.5,6,t)))
 }
 root.traverse(o=>{
   if(!o.isMesh)return
   // Eyelids keep their own blink shapes. They only follow the shift of the rigid eye.
   if(o.material.name==='Eyelids'){const rest=o.position.clone();tracks.push(new T.VectorKeyframeTrack(o.uuid+'.position',times,weights.flatMap(w=>[rest.x,rest.y+.049*w,rest.z+.042*w])));return}
   const g=o.geometry,{position,normal}=g.attributes
   const vertices=new Float32Array(position.count*3),normals=new Float32Array(vertices.length)
   const jaw=new Float32Array(vertices.length),stroke=new Float32Array(vertices.length)
   for(let i=0;i<position.count;i++){
     const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
     a.copy(inflate(p,x,y,z)).sub(b.set(x,y,z)).toArray(vertices,3*i)
     const snout=smooth(.77,.925,z)*smooth(.16,.045,Math.abs(x))
     const throat=smooth(.31,.77,z)*(1-smooth(.79,.94,z))*smooth(-.14,-.38,y)
     jaw[i*3+1]=snout*(.01-.047*smooth(-.11,-.18,y))-.045*throat
     jaw[i*3+2]=.02*snout+.019*throat
     const blade=smooth(.428,.64,Math.abs(x))
     stroke[i*3]=.061*smooth(-.6,-.95,z)+Math.sign(x)*.013*blade
     stroke[i*3+1]=blade*.032
     stroke[i*3+2]=blade*.048
     // Inverse transpose of the local deformation preserves smooth UV seam normals.
     inflate(a,x+.0001,y,z).sub(p)
     inflate(b,x,y+.0001,z).sub(p)
     inflate(c,x,y,z+.0001).sub(p)
     n.crossVectors(b,c).multiplyScalar(normal.getX(i))
     n.addScaledVector(cross.crossVectors(c,a),normal.getY(i))
     n.addScaledVector(cross.crossVectors(a,b),normal.getZ(i)).normalize().sub(p.fromBufferAttribute(normal,i)).toArray(normals,3*i)
   }
   g.morphTargetsRelative=true
   g.morphAttributes.position=[vertices,jaw,stroke].map(data=>new T.BufferAttribute(data,3))
   g.morphAttributes.normal=[new T.BufferAttribute(normals,3),new T.BufferAttribute(new Float32Array(vertices.length),3),new T.BufferAttribute(new Float32Array(vertices.length),3)]
   g.computeBoundingSphere()
   o.updateMorphTargets()
   for(const [i,curve] of [weights,gulp,fins].entries())tracks.push(new T.NumberKeyframeTrack(o.uuid+'.morphTargetInfluences['+i+']',times,curve))
 })
 return new T.AnimationClip('Inflate',6,tracks)
}

