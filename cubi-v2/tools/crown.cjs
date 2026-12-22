// Feather star: Meshy built a standing fan, arms only on one side. Bend it into half a bowl and add the same half turned by 180 degrees.
// Local and free. Usage from cubi-v2: STUDIO_LIMIT=390000 node tools/prepare-studio.cjs feather-star, rename clean.glb to half.glb, then node tools/crown.cjs
// Reads work/meshy/feather-star/<n>/half.glb, writes clean.glb next to it. Claws and base stay as generated.
const fs=require('node:fs'),path=require('node:path'),{decode,encode,groups}=require('./prepare-studio.cjs'),inspect=require('../.agents/skills/reef-character-3d/scripts/check-body.cjs')
const dir=require('./attempt.cjs')('feather-star'),m=decode(path.join(dir,'half.glb')),n=m.pos.length/3
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)}
const Y0=-.44,TILT=[30,58],LEAN=.75,STEPS=200
// Line of an arm from the base outward: steep first, then leaning out.
const line=[[0,0,0]];for(let i=1;i<=STEPS;i++){const r=i*1.3/STEPS,t=(TILT[0]+(TILT[1]-TILT[0])*smooth(0,.95,r))*Math.PI/180,[a,b]=line[i-1];line.push([a+Math.sin(t)*1.3/STEPS,b+Math.cos(t)*1.3/STEPS,t])}
const arm=i=>{const x=m.pos[3*i],y=m.pos[3*i+1];return Math.abs(x)<.62?smooth(-.45,-.40,y):1}
// How far the fan opens at each distance from the base. Every half must fill its 180 degrees, also close to the base.
const BIN=.04,wide=Array.from({length:40},()=>[]);for(let i=0;i<n;i++)if(arm(i)>.9){const x=m.pos[3*i],dy=Math.max(0,m.pos[3*i+1]-Y0);wide[Math.min(39,Math.floor(Math.hypot(x,dy)/BIN))].push(Math.abs(Math.atan2(x,dy||1e-6)))}
let open0=wide.map(l=>l.length>50?l.sort((a,b)=>a-b)[Math.floor(l.length*.97)]:null);open0=open0.map((v,i)=>v??open0.find((q,j)=>j>i&&q)??open0.findLast(q=>q));for(let k=0;k<4;k++)open0=open0.map((v,i)=>(open0[Math.max(0,i-1)]+2*v+open0[Math.min(39,i+1)])/4)
const spread=r=>{const u=clamp(r/BIN-.5,0,38.999),k=Math.floor(u);return clamp(1.62/(open0[k]+(open0[k+1]-open0[k])*(u-k)),.9,2.6-1.15*smooth(.2,.55,r))}
const half=turn=>{const out=new Float32Array(3*n)
 for(let i=0;i<n;i++){const x=m.pos[3*i],y=m.pos[3*i+1],z=m.pos[3*i+2],dy=Math.max(0,y-Y0),rho=Math.hypot(x,dy),a=Math.atan2(x,dy||1e-6),w=arm(i)*smooth(.03,.16,rho)
   const u=clamp(rho/1.3*STEPS,0,STEPS-1e-3),k=Math.floor(u),f=u-k,[r0,h0,t0]=line[k],[r1,h1,t1]=line[k+1],t=t0+(t1-t0)*f,wave=.13*Math.sin(a*9+1)*smooth(.1,.6,rho)
   // The fan's front becomes the outside of the bowl, so the feathers curl outward.
   const lean=z*LEAN,R=Math.max(.02,r0+(r1-r0)*f+Math.cos(t)*lean+.05),H=h0+(h1-h0)*f-Math.sin(t)*lean,th=-a*spread(rho),R2=R*Math.cos(wave)+H*Math.sin(wave),H2=H*Math.cos(wave)-R*Math.sin(wave)
   const q=[x+w*(-R2*Math.sin(th)-x),y+w*(Y0+H2-y),z+w*(R2*Math.cos(th)-z)]
   if(turn){q[0]=-q[0];q[2]=-q[2]}out.set(q,3*i)}
 return out}
// The first half keeps the base. The second is cut off inside it and closed.
const A=half(false),B=half(true),weld=new Map(),same=new Uint32Array(n);for(let i=0;i<n;i++){const k=m.pos[3*i]+','+m.pos[3*i+1]+','+m.pos[3*i+2];if(!weld.has(k))weld.set(k,i);same[i]=weld.get(k)}
const CUT=-.42,keep=[];for(let i=0;i<m.index.length;i+=3){const t=[0,1,2].map(k=>m.index[i+k]);if(t.every(v=>m.pos[3*v+1]>CUT||Math.abs(m.pos[3*v])>.62))keep.push(...t)}
// Only the arms: loose leftovers of the cut are dropped, and points shared by two rims are split off.
let part=groups(n,Uint32Array.from(keep),same),size=new Map();for(let i=0;i<keep.length;i+=3){const p=part[same[keep[i]]];size.set(p,(size.get(p)||0)+1)}
const parts=[...size].sort((a,b)=>b[1]-a[1]);let ids=[];for(let i=0;i<keep.length;i+=3)if(size.get(part[same[keep[i]]])>400)ids.push(keep[i],keep[i+1],keep[i+2])
for(;;){const next=new Map(),bad=new Set(),edge=new Map();for(let i=0;i<ids.length;i+=3)for(let k=0;k<3;k++)edge.set(same[ids[i+k]]+','+same[ids[i+(k+1)%3]],1)
 for(const e of edge.keys()){const [a,b]=e.split(',');if(!edge.has(b+','+a)){if(next.has(+b))bad.add(+b);next.set(+b,+a)}}
 if(!bad.size){var rim=next;break}
 const out=[];for(let i=0;i<ids.length;i+=3)if(![0,1,2].some(k=>bad.has(same[ids[i+k]])))out.push(ids[i],ids[i+1],ids[i+2]);ids=out}
const pos=[...A],uv=[...m.uv],index=[...m.index],map=new Map(),add=(p,q)=>{pos.push(...p);uv.push(...q);return pos.length/3-1},of=v=>{let k=map.get(v);if(k===undefined)map.set(v,k=add(B.subarray(3*v,3*v+3),m.uv.subarray(2*v,2*v+2)));return k}
for(const v of ids)index.push(of(v))
const open=new Set(rim.keys());let loops=0;while(open.size){const s=open.values().next().value,l=[];let v=s;do{l.push(v);open.delete(v);v=rim.get(v)}while(v!==s);loops++
 const c=[0,1,2].map(k=>l.reduce((q,v)=>q+B[3*v+k],0)/l.length);c[1]-=.02;const mid=add(c,m.uv.subarray(2*l[0],2*l[0]+2));l.forEach((v,i)=>index.push(of(v),of(l[(i+1)%l.length]),mid))}
// Fresh normals from the bent shape.
const P=Float32Array.from(pos),N=new Float64Array(P.length),K=new Map(),id=new Uint32Array(P.length/3);for(let i=0;i<id.length;i++){const k=P[3*i]+','+P[3*i+1]+','+P[3*i+2];if(!K.has(k))K.set(k,i);id[i]=K.get(k)}
for(let i=0;i<index.length;i+=3){const [a,b,c]=[index[i],index[i+1],index[i+2]].map(v=>3*id[v]),u=[0,1,2].map(k=>P[b+k]-P[a+k]),v=[0,1,2].map(k=>P[c+k]-P[a+k]),q=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];for(const s of [a,b,c])for(let k=0;k<3;k++)N[s+k]+=q[k]}
const normal=new Float32Array(P.length);for(let i=0;i<id.length;i++){const s=3*id[i],l=Math.hypot(N[s],N[s+1],N[s+2])||1;for(let k=0;k<3;k++)normal[3*i+k]=N[s+k]/l}
// Same frame as every studio model: centered, 1.9 long.
const lo=[9,9,9],hi=[-9,-9,-9];for(let i=0;i<P.length;i++){lo[i%3]=Math.min(lo[i%3],P[i]);hi[i%3]=Math.max(hi[i%3],P[i])}const s=1.9/Math.max(...hi.map((v,k)=>v-lo[k]));for(let i=0;i<P.length;i++)P[i]=(P[i]-(lo[i%3]+hi[i%3])/2)*s
const out=encode({pos:P,normal,uv:Float32Array.from(uv),index:Uint32Array.from(index),maps:m.maps}),r=inspect(out,0);fs.writeFileSync(path.join(dir,'crown.glb'),out)
console.log(JSON.stringify({parts:parts.slice(0,5),loops,size:hi.map((v,k)=>+(v-lo[k]).toFixed(2)),...r}));if(r.open||r.nonManifold||r.winding||r.collapsed)throw Error('Body check failed');fs.copyFileSync(path.join(dir,'crown.glb'),path.join(dir,'clean.glb'))
