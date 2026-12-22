// Take away a surplus eye: level the bump into the head and cover it with skin from beside it. Local and free.
// Usage from cubi-v2: node tools/remove-eye.cjs <in.glb> <out.glb> <y> <z> <radius> <shift>
// y, z: middle of the eye seen straight from the side, the same on both sides. shift: how far along z the covering skin is taken from.
const fs=require('node:fs'),{jpegjs}=require('../node_modules/playwright-core/lib/utilsBundle.js'),{open}=require('./repaint-eyes.cjs')
const smooth=(a,b,x)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u)}
const [src,dst,...v]=process.argv.slice(2),[Y,Z,R,SHIFT]=v.map(Number);if([Y,Z,R,SHIFT].some(Number.isNaN))throw Error('Usage: remove-eye.cjs <in> <out> <y> <z> <radius> <shift>')
const m=open(src),{doc,P,N,U}=m,bin=Buffer.from(m.bin),body=doc.meshes[0].primitives[0],I=m.read(body.indices,Uint32Array,1),n=P.length/3
const terms=(a,b)=>[1,a,b,a*a,a*b,b*b,a*a*a,a*a*b,a*b*b,b*b*b]
function solve(rows,vals){const k=10,A=Array.from({length:k},()=>new Float64Array(k+1));rows.forEach((r,q)=>{for(let i=0;i<k;i++){for(let j=0;j<k;j++)A[i][j]+=r[i]*r[j];A[i][k]+=r[i]*vals[q]}})
 for(let i=0;i<k;i++){let p=i;for(let q=i;q<k;q++)if(Math.abs(A[q][i])>Math.abs(A[p][i]))p=q;[A[i],A[p]]=[A[p],A[i]];for(let q=0;q<k;q++)if(q!==i){const f=A[q][i]/A[i][i];for(let j=i;j<=k;j++)A[q][j]-=f*A[i][j]}}return A.map((r,i)=>r[k]/r[i])}
for(const side of [1,-1]){
 const rows=[],vals=[];for(let i=0;i<n;i++){const d=Math.hypot(P[3*i+1]-Y,P[3*i+2]-Z);if(P[3*i]*side>0&&N[3*i]*side>.1&&d>R*1.05&&d<R*1.7){rows.push(terms((P[3*i+1]-Y)/R,(P[3*i+2]-Z)/R));vals.push(P[3*i])}}
 const c=solve(rows,vals),f=(a,b)=>terms(a,b).reduce((s,t,i)=>s+t*c[i],0),miss=rows.map((r,q)=>Math.abs(r.reduce((s,t,i)=>s+t*c[i],0)-vals[q])).sort((a,b)=>a-b);let moved=0,most=0
 for(let i=0;i<n;i++){const y=P[3*i+1],z=P[3*i+2],d=Math.hypot(y-Y,z-Z),w=smooth(R*1.05,R*.88,d);if(P[3*i]*side<=0||N[3*i]*side<-.2||w<=0)continue
  const a=(y-Y)/R,b=(z-Z)/R,x=f(a,b);if(Math.abs(x-P[3*i])>R)continue;const e=1e-3,g=[side,-side*(f(a+e,b)-f(a-e,b))/(2*e*R),-side*(f(a,b+e)-f(a,b-e))/(2*e*R)],h=Math.hypot(...g)
  most=Math.max(most,Math.abs(x-P[3*i]));P[3*i]+=w*(x-P[3*i]);const q=[0,1,2].map(k=>N[3*i+k]*(1-w)+w*g[k]/h),l=Math.hypot(...q);for(let k=0;k<3;k++)N[3*i+k]=q[k]/l;moved++}
 console.log(side>0?'right':'left',rows.length+' ring points, fit '+miss[Math.floor(miss.length*.9)].toFixed(4)+', moved '+moved+', most '+most.toFixed(4))
}
const store=(i,T)=>{const a=doc.accessors[i],w=doc.bufferViews[a.bufferView];Buffer.from(T.buffer,T.byteOffset,T.byteLength).copy(bin,(w.byteOffset||0)+(a.byteOffset||0))};store(body.attributes.POSITION,P);store(body.attributes.NORMAL,N)
const mat=doc.materials[body.material],source=t=>doc.textures[t.index].source,fresh=new Map(),kinds=[['paint',source(mat.pbrMetallicRoughness.baseColorTexture)],['gloss',source(mat.pbrMetallicRoughness.metallicRoughnessTexture)],['relief',source(mat.normalTexture)]]
for(const [kind,k] of kinds){const bv=doc.bufferViews[doc.images[k].bufferView],img=jpegjs.decode(bin.subarray(bv.byteOffset||0,(bv.byteOffset||0)+bv.byteLength),{useTArray:true,maxMemoryUsageInMB:2048}),W=img.width,H=img.height,D=img.data
 const each=(fn)=>{for(let i=0;i<I.length;i+=3){const [A,B,C]=[I[i],I[i+1],I[i+2]];if(Math.hypot(P[3*A+1]-Y,P[3*A+2]-Z)>R*2.4+Math.abs(SHIFT))continue;const ax=U[2*A]*W-.5,ay=U[2*A+1]*H-.5,bx=U[2*B]*W-.5-ax,by=U[2*B+1]*H-.5-ay,cx=U[2*C]*W-.5-ax,cy=U[2*C+1]*H-.5-ay,det=bx*cy-by*cx;if(Math.abs(det)<1e-12)continue
   for(let y=Math.max(0,Math.ceil(ay+Math.min(0,by,cy)-1));y<=Math.min(H-1,ay+Math.max(0,by,cy)+1);y++)for(let x=Math.max(0,Math.ceil(ax+Math.min(0,bx,cx)-1));x<=Math.min(W-1,ax+Math.max(0,bx,cx)+1);x++){const l=x-ax,j=y-ay,u=(l*cy-j*cx)/det,q=(j*bx-l*by)/det;if(u<-.02||q<-.02||u+q>1.02)continue;const f=(T,c)=>(1-u-q)*T[3*A+c]+u*T[3*B+c]+q*T[3*C+c];fn(y*W+x,f(P,0),f(P,1),f(P,2),f(N,0))}}}
 // Side picture of the skin beside the eye, one per side.
 const M=600,half=R*1.15,pic=[0,1].map(()=>new Float32Array(M*M*4)),at=(y,z)=>{const a=Math.floor((y-Y+half)/(2*half)*M),b=Math.floor((z-Z-SHIFT+half)/(2*half)*M);return a<0||b<0||a>=M||b>=M?-1:a*M+b}
 each((e,x,y,z,nx)=>{if(nx*x<=0)return;const c=pic[x>0?0:1],o=at(y,z);if(o<0)return;for(let i=0;i<3;i++)c[4*o+i]+=D[4*e+i];c[4*o+3]++})
 const get=(c,y,z)=>{const o=at(y,z);if(o<0)return null;for(let r=0;r<12;r++){const s=[0,0,0,0];for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++){const q=o+a*M+b;if(q>=0&&q<M*M&&c[4*q+3])for(let i=0;i<4;i++)s[i]+=c[4*q+i]}if(s[3])return s.slice(0,3).map(t=>t/s[3])}return null}
 const done=new Uint8Array(W*H),todo=[];let painted=0,lost=0
 each((e,x,y,z,nx)=>{if(done[e]||nx*x<=0)return;done[e]=1;const w=smooth(R*1.12,R*.93,Math.hypot(y-Y,z-Z));if(w<=0)return;const t=kind==='relief'?[128,128,255]:get(pic[x>0?0:1],y,z+SHIFT);if(!t){lost++;return}todo.push([e,w,t])})
 for(const [e,w,t] of todo){for(let i=0;i<3;i++)D[4*e+i]=Math.round(D[4*e+i]+w*(t[i]-D[4*e+i]));painted++}
 console.log(kind,painted+' texels covered, without source '+lost);fresh.set(k,jpegjs.encode({data:Buffer.from(D.buffer,D.byteOffset,D.length),width:W,height:H},95).data)
}
const pa=doc.accessors[body.attributes.POSITION];pa.min=[1e9,1e9,1e9];pa.max=[-1e9,-1e9,-1e9];for(let i=0;i<P.length;i++){pa.min[i%3]=Math.min(pa.min[i%3],P[i]);pa.max[i%3]=Math.max(pa.max[i%3],P[i])}
const chunks=[];let size=0;doc.bufferViews.forEach((w,i)=>{const k=doc.images.findIndex(x=>x.bufferView===i),b=fresh.get(k)??bin.subarray(w.byteOffset||0,(w.byteOffset||0)+w.byteLength),pad=(4-b.length%4)%4;w.byteOffset=size;w.byteLength=b.length;chunks.push(b,Buffer.alloc(pad));size+=b.length+pad});doc.buffers=[{byteLength:size}]
let j=Buffer.from(JSON.stringify(doc));j=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,32)]);const h=Buffer.from(m.b.subarray(0,20)),bh=Buffer.from(m.b.subarray(m.end,m.end+8));h.writeUInt32LE(28+j.length+size,8);h.writeUInt32LE(j.length,12);bh.writeUInt32LE(size);fs.writeFileSync(dst,Buffer.concat([h,j,bh,...chunks]))
