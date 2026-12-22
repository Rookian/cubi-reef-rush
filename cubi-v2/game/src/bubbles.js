// Bubbles that Cubi blows at the finish and that rise from the seabed where the water rises. They wobble upward, grow a little and burst.
import * as T from 'three'
const {sin,cos,min,max,exp}=Math,N=110
export function createBubbles(scene){
 const g=new T.SphereGeometry(1,20,14),fade=new T.InstancedBufferAttribute(new Float32Array(N),1);g.setAttribute('fade',fade);fade.setUsage(T.DynamicDrawUsage)
 const m=new T.InstancedMesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,
   vertexShader:'attribute float fade;varying float vFade;varying vec3 vN,vV;void main(){vFade=fade;vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);vN=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*normal);vV=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
   // f never drops below zero: pow() would turn it into an invalid color, and the halo would darken the whole picture for a moment.
   // Clear in the middle, bright at the rim, one highlight from the sun above and its reflection below.
   fragmentShader:'varying float vFade;varying vec3 vN,vV;void main(){vec3 n=normalize(vN);float f=max(0.,1.-max(0.,dot(n,normalize(vV)))),rim=pow(f,2.6),spot=smoothstep(.93,.985,dot(n,normalize(vec3(-.45,.7,.55)))),low=smoothstep(.86,.98,dot(n,normalize(vec3(.4,-.6,.5))))*.35;vec3 c=mix(vec3(.62,.90,1.),vec3(1.),rim*.6+spot);gl_FragColor=vec4(c,clamp(.07+rim*.85+spot*.95+low,0.,1.)*vFade);\n#include <colorspace_fragment>\n}'}),N)
 m.frustumCulled=false;m.renderOrder=6;m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.count=N;m.visible=false;scene.add(m)
 const list=Array.from({length:N},()=>({p:new T.Vector3(),v:new T.Vector3(),age:0,life:0,r:0,q:0})),o=new T.Object3D();let next=0
 return {list,
   blow(at,dir){const b=list[next++%N];b.p.copy(at);b.v.copy(dir).multiplyScalar(.7+.5*Math.random());b.v.x+=(Math.random()-.5)*.35;b.v.z+=(Math.random()-.5)*.35;b.age=0;b.life=4.5+2.5*Math.random();b.r=.035+.085*Math.random()**1.6;b.q=Math.random()*40;return b},
   pop(b){b.life=min(b.life,b.age+.14)},clear(){for(const b of list)b.life=0;m.visible=false},
   update(dt){let any=false;list.forEach((b,i)=>{b.age+=dt;const left=b.life-b.age;if(left<=0){b.life=0;o.scale.setScalar(0);o.updateMatrix();m.setMatrixAt(i,o.matrix);return}any=true
     const rise=.42+2.2*b.r,k=1-exp(-2.2*dt);b.v.x+=(.22*sin(b.age*3.1+b.q)-b.v.x)*k;b.v.z+=(.22*cos(b.age*2.7+b.q*2)-b.v.z)*k;b.v.y+=(rise-b.v.y)*k;b.p.addScaledVector(b.v,dt)
     // Out of the mouth small, wobbling on the way, wide for a moment when bursting.
     const grow=min(1,b.age*3.2)*(1+.05*b.age),burst=max(0,1-left/.14),w=.07*sin(b.age*7+b.q);o.position.copy(b.p);o.scale.set(1+w,1-w,1+w).multiplyScalar(b.r*grow*(1+.6*burst));o.updateMatrix();m.setMatrixAt(i,o.matrix);fade.setX(i,1-burst)})
     m.visible=any;m.instanceMatrix.needsUpdate=fade.needsUpdate=true}}
}
