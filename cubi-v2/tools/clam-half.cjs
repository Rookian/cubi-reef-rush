// Giant clam: Meshy built two clams back to back. Keep one, turn its opening upward and narrow the shell down to a keel.
// Local and free. Usage from cubi-v2: STUDIO_LIMIT=900000 node tools/prepare-studio.cjs giant-clam, rename clean.glb to double.glb, then node tools/clam-half.cjs
// Reads work/meshy/giant-clam/<n>/double.glb, writes clean.glb next to it.
const fs=require('node:fs'),path=require('node:path'),{decode,encode,groups}=require('./prepare-studio.cjs'),inspect=require('../.agents/skills/reef-character-3d/scripts/check-body.cjs')
const dir=require('./attempt.cjs')('giant-clam'),m=decode(path.join(dir,'double.glb')),n=m.pos.length/3,CUT=.03,HIGH=.74
const weld=new Map(),same=new Uint32Array(n);for(let i=0;i<n;i++){const k=m.pos[3*i]+','+m.pos[3*i+1]+','+m.pos[3*i+2];if(!weld.has(k))weld.set(k,i);same[i]=weld.get(k)}
let ids=[];for(let i=0;i<m.index.length;i+=3){const t=[0,1,2].map(k=>m.index[i+k]);if(t.every(v=>m.pos[3*v+2]>CUT))ids.push(...t)}
const part=groups(n,Uint32Array.from(ids),same),size=new Map();for(let i=0;i<ids.length;i+=3){const p=part[same[ids[i]]];size.set(p,(size.get(p)||0)+1)}
const main=[...size].sort((a,b)=>b[1]-a[1])[0][0];ids=ids.filter((_,i)=>part[same[ids[i-i%3]]]===main)
// A clean cut: every point on the rim meets exactly two rim edges.
let rim;for(;;){const next=new Map(),bad=new Set(),edge=new Set();for(let i=0;i<ids.length;i+=3)for(let k=0;k<3;k++)edge.add(same[ids[i+k]]+','+same[ids[i+(k+1)%3]])
 for(const e of edge){const [a,b]=e.split(',');if(!edge.has(b+','+a)){if(next.has(+b))bad.add(+b);next.set(+b,+a)}}
 if(!bad.size){rim=next;break}
 const out=[];for(let i=0;i<ids.length;i+=3)if(![0,1,2].some(k=>bad.has(same[ids[i+k]])))out.push(ids[i],ids[i+1],ids[i+2]);ids=out}
const loops=[],open=new Set(rim.keys());while(open.size){const s=open.values().next().value,l=[];let v=s;do{l.push(v);open.delete(v);v=rim.get(v)}while(v!==s);loops.push(l)}
loops.sort((a,b)=>b.length-a.length)
// The outer cut lies flat. Openings that ran through to the other clam end a little higher.
const level=new Map();loops.forEach((l,k)=>l.forEach(v=>level.set(v,k?CUT+.03:CUT)))
// The waves of the rim run down the shell as folds, crossed by rows of scales. Only the outside gets the scales.
const B=96,bin=x=>Math.max(0,Math.min(B-1.001,(x+1)/2*B-.5)),smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
const soft=(q,r,w=q.length)=>q.map((_,i)=>{let s=0,c=0;for(let j=Math.max(0,i-r);j<=Math.min(w-1,i+r);j++){s+=q[j];c++}return s/c}),read=(q,x)=>{const u=bin(x),k=Math.floor(u);return q[k]+(q[k+1]-q[k])*(u-k)}
const LAY=24,layer=z=>Math.max(0,Math.min(LAY-1.001,(z-CUT)/(.5-CUT)*LAY-.5)),wide=Array.from({length:LAY},()=>new Array(B).fill(.02));for(const v of new Set(ids)){const x=m.pos[3*v],k=Math.round(bin(x)),l=Math.round(layer(m.pos[3*v+2]));wide[l][k]=Math.max(wide[l][k],Math.abs(m.pos[3*v+1]))}
const far=wide.map(q=>soft(q,2)),outside=(x,y,z)=>{const u=layer(z),k=Math.floor(u),t=u-k;return Math.abs(y)/(read(far[k],x)*(1-t)+read(far[k+1],x)*t)}
const lip=soft(Array.from({length:B},(_,k)=>Math.max(...wide.slice(10).map(q=>q[k]))),2),fold=lip.map((v,i)=>v-soft(lip,11)[i]),top=Math.max(...fold.slice(12,-12).map(Math.abs)),ROWS=5
const place=(x,y,z)=>{const r=.5*Math.sqrt(Math.max(.05,1-(x/1.02)**2)),f=Math.max(0,(z-CUT)/((.4*.5+.6*r)-CUT)),k=.72+.28*Math.min(1.1,Math.sqrt(f)),wave=read(fold,x)/top,low=1-smooth(.55,.85,f)
 const row=f*ROWS+.16*wave,up=row-Math.floor(row),scale=smooth(.93,1,outside(x,y,z))*low*smooth(.02,.12,f)*(.25+.75*smooth(-.1,.7,wave))*(up<.82?(up/.82)**1.6:(1-up)/.18)
 const g=(.05+1.05*Math.min(1.05,f**.44))*(1+.13*wave*low)
 return [-y*g-Math.sign(y)*.075*scale,HIGH*f**.92+.24*(1-f)*(x/.95)**2-.02*scale,-x*k]}
const pos=[],uv=[],index=[],map=new Map(),add=(p,q)=>{pos.push(...p);uv.push(...q);return pos.length/3-1},raw=v=>[m.pos[3*v],m.pos[3*v+1],level.get(same[v])??m.pos[3*v+2]],of=v=>{let k=map.get(v);if(k===undefined)map.set(v,k=add(place(...raw(v)),m.uv.subarray(2*v,2*v+2)));return k}
for(const v of ids)index.push(of(v))
loops.forEach((l,j)=>{
 // One color for the whole lid, or it would show scraps of the texture. It hangs on a spine that follows the curved keel.
 const skin=m.uv.subarray(2*l[0],2*l[0]+2),L=l.length,X=l.map(v=>raw(v)[0]),lo=X.indexOf(Math.min(...X)),hi=X.indexOf(Math.max(...X)),K=j?6:60,Z=raw(l[0])[2],y=l.reduce((q,v)=>q+raw(v)[1],0)/L
 const spine=Array.from({length:K},(_,k)=>{const p=place(X[lo]+(X[hi]-X[lo])*(k+.5)/K,j?y:0,Z);p[1]+=j?.004:-.006;return add(p,skin)}),edge=l.map(v=>add(place(...raw(v)),skin)),near=i=>Math.max(0,Math.min(K-1,Math.floor((X[i]-X[lo])/(X[hi]-X[lo])*K)))
 for(const [from,to,up] of [[lo,hi,1],[hi,lo,-1]]){let k=up>0?0:K-1;for(let i=from;i!==to;i=(i+1)%L){const e=(i+1)%L,aim=e===to?(up>0?K-1:0):up>0?Math.max(k,near(e)):Math.min(k,near(e));index.push(edge[i],edge[e],spine[k]);while(k!==aim){index.push(edge[e],spine[k+up],spine[k]);k+=up}}}
})
const P=Float32Array.from(pos),N=new Float64Array(P.length),K=new Map(),id=new Uint32Array(P.length/3);for(let i=0;i<id.length;i++){const k=P[3*i]+','+P[3*i+1]+','+P[3*i+2];if(!K.has(k))K.set(k,i);id[i]=K.get(k)}
for(let i=0;i<index.length;i+=3){const [a,b,c]=[index[i],index[i+1],index[i+2]].map(v=>3*id[v]),u=[0,1,2].map(k=>P[b+k]-P[a+k]),v=[0,1,2].map(k=>P[c+k]-P[a+k]),q=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];for(const s of [a,b,c])for(let k=0;k<3;k++)N[s+k]+=q[k]}
const normal=new Float32Array(P.length);for(let i=0;i<id.length;i++){const s=3*id[i],l=Math.hypot(N[s],N[s+1],N[s+2])||1;for(let k=0;k<3;k++)normal[3*i+k]=N[s+k]/l}
const lo=[9,9,9],hi=[-9,-9,-9];for(let i=0;i<P.length;i++){lo[i%3]=Math.min(lo[i%3],P[i]);hi[i%3]=Math.max(hi[i%3],P[i])}const s=1.9/Math.max(...hi.map((v,k)=>v-lo[k]));for(let i=0;i<P.length;i++)P[i]=(P[i]-(lo[i%3]+hi[i%3])/2)*s
const out=encode({pos:P,normal,uv:Float32Array.from(uv),index:Uint32Array.from(index),maps:m.maps}),r=inspect(out,0);fs.writeFileSync(path.join(dir,'half.glb'),out)
console.log(JSON.stringify({s:+s.toFixed(4),low:+lo[1].toFixed(4),loops:loops.map(l=>l.length),size:hi.map((v,k)=>+((v-lo[k])*s).toFixed(2)),...r}));if(r.open||r.nonManifold||r.winding||r.collapsed)throw Error('Body check failed');fs.copyFileSync(path.join(dir,'half.glb'),path.join(dir,'clean.glb'))
