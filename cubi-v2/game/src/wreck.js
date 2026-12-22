// An old wooden trading ship, broken open. Cubi swims in at the stern, through the hold and out where the bow broke off.
import * as T from 'three'
import {clamp,lerp,smooth,random,noise,fbm} from './noise.js'
import {withSea} from './water.js'
import {middle,slope,base,ground,textures,WRECK} from './world.js'

const LONG=52,{sin,cos,PI,max,min,sqrt,atan}=Math
// A point of the hull. t runs from stern to bow, g from keel to rail, d is the side.
function hull(t,g,d,o=new T.Vector3()){const w=4.75*(1-.22*smooth(.35,0,t))*sqrt(max(.0004,1-max(0,(t-.66)/.34)**2.3)),h=6.6+1.5*(2*t-1)**2;return o.set(d*w*(1-max(0,1-g)**2.7),h*g**1.55-1,-(t-.44)*LONG)}
function outward(t,g,d){const a=hull(t+.004,g,d).sub(hull(t-.004,g,d)),b=hull(t,min(1,g+.01),d).sub(hull(t,max(0,g-.01),d));return a.cross(b).multiplyScalar(-d).normalize()}

function builder(){
 const pos=[],nor=[],uv=[],col=[],idx=[],a=new T.Vector3(),b=new T.Vector3(),n=new T.Vector3()
 // A beam along points; across and up give its width and thickness at each point.
 function beam(points,across,up,w,h,tone,grain=0){
   const N=points.length,ring=points.map((p,i)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>p.clone().addScaledVector(across[i],x*w).addScaledVector(up[i],y*h)));let l=0
   const face=(q,u)=>{a.subVectors(q[1],q[0]);b.subVectors(q[3],q[0]);n.crossVectors(a,b).normalize();const o=pos.length/3;q.forEach((p,i)=>{pos.push(p.x,p.y,p.z);nor.push(n.x,n.y,n.z);uv.push(...u[i]);col.push(tone,tone,tone)});idx.push(o,o+1,o+2,o,o+2,o+3)}
   for(let i=0;i<N-1;i++){const d=points[i].distanceTo(points[i+1]),A=ring[i],B=ring[i+1];for(let k=0;k<4;k++){const j=(k+1)%4,s=(k%2?h:w)*2;face([A[k],A[j],B[j],B[k]],[[l*.3,grain],[l*.3,grain+s*.6],[(l+d)*.3,grain+s*.6],[(l+d)*.3,grain]])}l+=d}
   face([ring[0][3],ring[0][2],ring[0][1],ring[0][0]],[[0,0],[.1,0],[.1,.1],[0,.1]]);face(ring[N-1],[[0,0],[.1,0],[.1,.1],[0,.1]])
 }
 return {beam,mesh(m){const g=new T.BufferGeometry();for(const [k,d,w] of [['position',pos,3],['normal',nor,3],['uv',uv,2],['color',col,3]])g.setAttribute(k,new T.Float32BufferAttribute(d,w));g.setIndex(idx);const o=new T.Mesh(g,m);o.castShadow=o.receiveShadow=true;return o}}
}
function wood(){
 const N=256,d=new Uint8Array(4*N*N);for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N,v=y/N,g=fbm(u*4,v*48,1,3,0),k=noise(u*2,v*9,3),c=smooth(.62,.75,noise(u*5,v*70,8)),l=(.50+.62*(g-.5)+.28*(k-.5))*(1-.55*c);d.set([255*clamp(l*1.02),255*clamp(l*.77),255*clamp(l*.55),255],4*(y*N+x))}
 const t=new T.DataTexture(d,N,N);t.wrapS=t.wrapT=T.MirroredRepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=8;t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true
 const m=new T.MeshStandardMaterial({map:t,vertexColors:true,roughness:.92,side:T.DoubleSide,envMapIntensity:.5}),rock=textures().rock
 m.customProgramCacheKey=()=>'wreck';m.onBeforeCompile=s=>{withSea(s);s.uniforms.rockC={value:rock[0]};s.fragmentShader='uniform sampler2D rockC;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   {mat3 toW=transpose(mat3(viewMatrix));vec3 W=toW*seaView+cameraPosition,G=abs(toW*normalize(vNormal)),B=pow(G,vec3(4.));B/=B.x+B.y+B.z;
   #define TRI(k,o) (texture2D(rockC,W.zy*k+o)*B.x+texture2D(rockC,W.xz*k+o)*B.y+texture2D(rockC,W.xy*k+o)*B.z)
   vec4 a=TRI(.09,0.),b=TRI(.33,.3);float l=.15+1.7*b.a;
   // Turf where light falls, pink and orange crusts elsewhere, bare wood between.
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.20,.08)*l,.45*smoothstep(.62,.98,a.a+.35*(b.a-.4)+.42*(toW*normalize(vNormal)).y));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.44,.17,.22)*l,.28*smoothstep(.52,.80,TRI(.13,.6).a+.25*(b.a-.4)));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.27,.07)*l,.4*smoothstep(.54,.76,TRI(.17,.1).a+.25*(b.a-.4)));}`)}
 return m
}
export function createWreck(parent){
 const rnd=random(41),mat=wood(),perches=[],v=new T.Vector3(),n=new T.Vector3()
 function part(from,to,ragged){
   const b=builder(),spots=[],line=(t,g0,g1,d,steps,inset)=>{const p=[],a=[],u=[];for(let i=0;i<=steps;i++){const g=lerp(g0,g1,i/steps),o=outward(t,clamp(g,.02,.98),d);p.push(hull(t,g,d).addScaledVector(o,-inset));u.push(o);a.push(new T.Vector3(0,0,1))}return [p,a,u]}
   // Planks, some gone, ends torn at the breaks.
   const ROWS=17;for(const d of [-1,1])for(let j=0;j<ROWS;j++){const g=(j+.5)/ROWS,w=hull(.4,g+.5/ROWS,d).distanceTo(hull(.4,g-.5/ROWS,d))*.485;let t=from-(ragged?.03*rnd():0);const end=to+(ragged?.045*(rnd()-.35):0)
     while(t<end){const l=min(end-t,.055+.075*rnd()),gone=noise(t*13+d*5,g*5,2)>.63+.12*(g<.4)||rnd()<.05;if(!gone&&l>.012){const N=max(2,Math.ceil(l*42)),p=[],a=[],u=[],off=.03*(rnd()-.5),sag=rnd()<.12?.25*rnd():0;for(let i=0;i<=N;i++){const q=t+(l-.0012)*i/N,o=outward(q,g,d);p.push(hull(q,g,d).addScaledVector(o,off+sag*(i/N)**2));u.push(o);a.push(hull(q,min(1,g+.02),d).sub(hull(q,g-.02,d)).normalize())}
         b.beam(p,a,u,w,.055,.72+.5*rnd(),rnd()*3);if(g>.25)for(let k=0;k<3;k++){const i=Math.floor(rnd()*(N+1));spots.push([p[i].clone().addScaledVector(u[i],.05),u[i].clone()])}}t+=l}}
   // Ribs, deck beams and what is left of the deck.
   for(let t=from+.012;t<to-.005;t+=.031){for(const d of [-1,1]){const top=1+.06*rnd()-(rnd()<.15?.35*rnd():0);b.beam(...line(t,.03,top,d,11,.2),.13,.13,.62+.25*rnd(),rnd()*3);hull(t,top,d,v);spots.push([v.clone(),new T.Vector3(0,1,0)])}
     const y=.93,w=hull(t,y,1);if(rnd()<.72&&w.x>1){const cut=rnd()<.3?lerp(.2,.7,rnd()):1;const p=[];for(let i=0;i<=6;i++)p.push(new T.Vector3(lerp(-w.x,-w.x+2*w.x*cut,i/6),w.y-.25*(cut<1?(i/6)**2:0),w.z));b.beam(p,p.map(()=>new T.Vector3(0,0,1)),p.map(()=>new T.Vector3(0,1,0)),.13,.14,.6+.3*rnd(),rnd()*3)}}
   for(let j=0;j<20;j++){const x=(j+.5)/20*2-1;let t=from+.03*rnd();while(t<to-.02){const l=.05+.08*rnd(),e=min(to-.006,t+l),y0=hull(t,.93,1),y1=hull(e,.93,1),X=x*min(y0.x,y1.x)*.98;if(noise(x*2.2+9,t*11,5)<.40+.22*Math.abs(x)&&X*x>0){const p=[new T.Vector3(X,y0.y+.2,y0.z),new T.Vector3(X,y1.y+.2-(rnd()<.2?.5*rnd():0),y1.z)];b.beam(p,p.map(()=>new T.Vector3(1,0,0)),p.map(()=>new T.Vector3(0,1,0)),.2,.045,.75+.45*rnd(),rnd()*3);spots.push([p[0].clone().lerp(p[1],rnd()).add(new T.Vector3(0,.05,0)),new T.Vector3(0,1,0)])}t=e+.002}}
   for(const d of [-1,1]){const p=[],a=[],u=[];for(let t=from;t<to;t+=.02){p.push(hull(t,1,d).add(new T.Vector3(0,.08,0)));a.push(new T.Vector3(1,0,0));u.push(new T.Vector3(0,1,0))}b.beam(p.slice(0,-3),a,u,.2,.1,.8,0)}
   return {b,spots}
 }
 const group=(b,x,y,z,ry,rz,rx,spots,every)=>{const o=new T.Group();o.add(b.mesh(mat));o.position.set(x,y,z);o.rotation.set(rx,ry,rz,'YXZ');parent.add(o);o.updateMatrixWorld(true);const N=new T.Matrix3().getNormalMatrix(o.matrixWorld);for(const [p,q] of spots)if(rnd()<every)perches.push({at:p.clone().applyMatrix4(o.matrixWorld),n:q.clone().applyNormalMatrix(N).normalize()})}
 const s=WRECK.at,ry=-atan(slope(s)),main=part(.055,.80,true)
 // The broken mast leans out of the hold.
 const mast=(b,from,to,r)=>{const p=[],up=[],side=[],dir=new T.Vector3().subVectors(to,from).normalize(),q=new T.Vector3().crossVectors(dir,new T.Vector3(0,0,1)).normalize(),w=new T.Vector3().crossVectors(dir,q);for(let i=0;i<=6;i++){p.push(from.clone().lerp(to,i/6));up.push(q.clone().multiplyScalar(1-.04*i));side.push(w.clone().multiplyScalar(1-.04*i))}for(const a of [0,PI/4]){const A=side.map((x,i)=>x.clone().multiplyScalar(cos(a)).addScaledVector(up[i],sin(a))),B=side.map((x,i)=>x.clone().multiplyScalar(-sin(a)).addScaledVector(up[i],cos(a)));b.beam(p,A,B,r,r,.8,a)}}
 mast(main.b,new T.Vector3(3.4,-.5,3),new T.Vector3(7.8,11.4,-1.5),.25);mast(main.b,new T.Vector3(4.6,9,.6),new T.Vector3(8.6,7.6,-3.4),.12)
 group(main.b,middle(s),base(s),-s,ry,.055,0,main.spots,.42)
 const bow=part(.83,.995,false),bs=286;group(bow.b,middle(bs)+8.6,base(bs)+.6,-bs+19.5,ry-.42,-.42,.10,bow.spots,.6)
 // Loose planks and barrels in the sand.
 const loose=builder();for(let i=0;i<34;i++){const a=lerp(228,298,rnd()),u=(rnd()<.5?-1:1)*lerp(3.1,9,rnd()),x=middle(a)+u,y=ground(u,a)[0]+.05,r=rnd()*PI,l=.5+1.4*rnd(),k=new T.Vector3(cos(r)*l,.18*rnd(),sin(r)*l),p=[new T.Vector3(x,y,-a).sub(k),new T.Vector3(x,y,-a).add(k)],c=new T.Vector3(-sin(r),0,cos(r));loose.beam(p,[c,c],[new T.Vector3(0,1,0),new T.Vector3(0,1,0)],.17,.05,.6+.5*rnd(),rnd()*3)}
 parent.add(loose.mesh(mat))
 const stave=[];for(let i=0;i<=10;i++){const y=i/10-.5;stave.push(new T.Vector2(.40*(1-.9*y*y)+(i===2||i===8?.03:0),y*1.05))}const barrel=new T.LatheGeometry(stave,18);barrel.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(3*barrel.attributes.position.count).fill(.8),3))
 for(const [u,a,tilt] of [[-2.9,250,1.5],[-3.2,251.4,0],[3.1,267,1.45],[3.3,244,.1],[-5.6,233,1.5],[4.4,284,1.2]]){const m=new T.Mesh(barrel,mat);m.position.set(middle(a)+u,ground(u,a)[0]+(tilt>1?.28:.42),-a);m.rotation.set(tilt,rnd()*6,.1);m.castShadow=m.receiveShadow=true;parent.add(m)}
 return perches
}
