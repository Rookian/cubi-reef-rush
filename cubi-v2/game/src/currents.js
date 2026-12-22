// Currents carry Cubi, the fish and the toxin. Streaks in the water show where they run and which way.
import * as T from 'three'
import {smooth,random} from './noise.js'
import {middle,base} from './world.js'

const {sin}=Math
// push: sideways, up, forward. swell: seconds for one full swing to and fro, 0 for a steady flow.
export const CURRENTS=[
 {from:40,to:55,push:[0,4,0],word:'Rising water lifts you'},
 {from:62,to:80,push:[1.5,0,0],word:'A current from the left'},
 {from:118,to:136,push:[0,0,2.4],word:'The narrows pull you along'},
 {from:163,to:177,push:[0,-3.6,0],word:'Falling water pushes you down'},
 {from:180,to:208,push:[2.7,0,0],swell:5,word:'Swell: it swings to and fro'},
 {from:318,to:333,push:[0,3.9,.4],word:'Rising water lifts you'},
 {from:348,to:368,push:[2.9,0,0],word:'The drop-off pulls you out'},
 {from:402,to:418,push:[-1,-3.6,0],word:'Falling water pushes you down'}]
export function flow(s,t,o){o.set(0,0,0);for(const c of CURRENTS){const k=smooth(c.from,c.from+4,s)*(1-smooth(c.to-4,c.to,s));if(k>0){const w=k*(c.swell?sin(t*6.283/c.swell):1);o.x+=c.push[0]*w;o.y+=c.push[1]*w;o.z+=c.push[2]*w}}return o}
export function createCurrents(scene){
 const N=150,g=new T.InstancedBufferGeometry(),flat=new T.PlaneGeometry(1,1,20,1),rnd=random(9);g.index=flat.index;g.setAttribute('position',flat.attributes.position);g.setAttribute('uv',flat.attributes.uv);const seed=new Float32Array(4*N);for(let i=0;i<4*N;i++)seed[i]=rnd();g.setAttribute('seed',new T.InstancedBufferAttribute(seed,4));g.instanceCount=N
 const u={at:{value:new T.Vector3()},dir:{value:new T.Vector3(1,0,0)},run:{value:0},power:{value:0}},m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:u,vertexShader:`attribute vec4 seed;uniform vec3 at,dir;uniform float run,power;varying vec2 v;varying float a;
   void main(){v=uv;vec3 box=vec3(13.,7.,18.),h=seed.xyz*box+dir*run*(.8+.5*seed.w);vec3 c=at;vec3 p=mod(h-c,box)-.5*box+c;float x=position.x*(1.2+1.9*seed.w);p+=dir*x;p+=.09*vec3(0.,1.,0.)*sin(x*1.7+seed.x*30.+run);
     vec3 side=normalize(cross(dir,p-cameraPosition));p+=side*position.y*(.022+.03*seed.y);vec3 e=abs(p-c)/box;float l=distance(p,cameraPosition);a=power*smoothstep(.5,.34,max(e.x,max(e.y,e.z)))*smoothstep(1.2,3.,l)*(.35+.65*seed.w);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
   fragmentShader:'varying vec2 v;varying float a;void main(){float e=smoothstep(0.,.5,v.x)*smoothstep(1.,.8,v.x)*smoothstep(0.,.5,v.y)*smoothstep(1.,.5,v.y);gl_FragColor=vec4(vec3(.72,.95,1.)*e*a*.75,1.);}'})
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=6;scene.add(mesh);let told=-1;const f=new T.Vector3(),w=new T.Vector3()
 return {force:f,get power(){return u.power.value},reset(){told=-1},update(dt,t,P,say){
   // The streaks run ahead of Cubi, so a current can be read before it takes hold.
   // They stay until it lets go: whatever pushes Cubi can be seen.
   flow(P.s+6,t,w);flow(P.s,t,f);if(f.lengthSq()>w.lengthSq()||f.lengthSq()>.2)w.copy(f);const l=w.length();u.power.value+=((l>.15?Math.min(1,l/1.3):0)-u.power.value)*(1-Math.exp(-4*dt));if(l>.15)u.dir.value.set(w.x,w.y,-w.z).normalize();const c=CURRENTS.findIndex(c=>P.s+6>c.from&&P.s<c.to),sway=c>=0&&CURRENTS[c].swell;if(sway&&l>.15&&w.x<0){u.dir.value.negate();u.run.value-=l*2.2*dt}else u.run.value+=l*2.2*dt
   u.at.value.set(middle(P.s+6),base(P.s+6)+3.4,-(P.s+6));mesh.visible=u.power.value>.02;if(c>=0&&c!==told&&say){told=c;say(CURRENTS[c].word)}
   return flow(P.s,t,f)}}
}
