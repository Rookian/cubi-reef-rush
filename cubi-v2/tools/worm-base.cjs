// Christmas tree worm: Meshy put a second set of horns and a loose thread at the back of the tube. Sink them into the rim.
// Usage from cubi-v2: node tools/worm-base.cjs <in.glb> <out.glb>   Moves points only, the surface stays closed.
const fs=require('node:fs'),{open}=require('./repair-fins.cjs'),{jpegjs}=require('../node_modules/playwright-core/lib/utilsBundle.js')
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
const [from,to]=process.argv.slice(2),bytes=Buffer.from(fs.readFileSync(from)),m=open(bytes),{doc,read,bin}=m,prim=doc.meshes[0].primitives[0],at=prim.attributes
const P=Float32Array.from(read(at.POSITION)),N=Float32Array.from(read(at.NORMAL)),T=read(at.TEXCOORD_0),I=read(prim.indices),n=P.length/3
const v=doc.bufferViews[doc.images[0].bufferView],pic=jpegjs.decode(bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength),{useTArray:true,maxMemoryUsageInMB:2048})
const gold=i=>{const x=Math.min(pic.width-1,T[2*i]*pic.width|0),y=Math.min(pic.height-1,T[2*i+1]*pic.height|0),q=4*(y*pic.width+x),r=pic.data[q];return pic.data[q+1]>.6*r&&pic.data[q+2]<.5*r}
const key=new Map(),W=new Uint32Array(n);for(let i=0;i<n;i++){const k=P[3*i]+','+P[3*i+1]+','+P[3*i+2];if(!key.has(k))key.set(k,i);W[i]=key.get(k)}
// Only the lower part matters: neighbours along the skin there.
const link=new Map(),low=i=>P[3*i+1]<-.25&&Math.abs(P[3*i])<.4;for(let k=0;k<I.length;k++){const a=W[I[k]],b=W[I[k%3===2?k-2:k+1]];if(low(a)&&low(b)){if(!link.has(a))link.set(a,new Set());if(!link.has(b))link.set(b,new Set());link.get(a).add(b);link.get(b).add(a)}}
const gap=(a,b)=>Math.hypot(P[3*a]-P[3*b],P[3*a+1]-P[3*b+1],P[3*a+2]-P[3*b+2])
function walk(seeds,limit,pass=()=>true){const d=new Map(seeds.map(s=>[s,0]));let ring=[...seeds];while(ring.length){const next=new Set();for(const a of ring)for(const b of link.get(a)||[]){const q=d.get(a)+gap(a,b);if(q<=limit&&pass(b)&&q<(d.get(b)??9)){d.set(b,q);next.add(b)}}ring=[...next]}return d}
// The thread: thin, near the middle, behind the tube. It sinks into the rim together with the horns.
const near=[...link.keys()].filter(i=>Math.abs(P[3*i])<.05&&P[3*i+1]>-.5&&P[3*i+1]<-.32&&P[3*i+2]<-.1&&P[3*i+2]>-.42),log={near:near.length}
const seen=new Set(),parts=[];for(const s of near)if(!seen.has(s)){const d=walk([s],.4,i=>Math.abs(P[3*i])<.075&&P[3*i+1]<-.29&&P[3*i+2]<-.08);for(const i of d.keys())seen.add(i);parts.push([...d.keys()])}
log.parts=parts.map(l=>[l.length,...[0,1,2].map(k=>Math.min(...l.map(i=>P[3*i+k])).toFixed(3)+'..'+Math.max(...l.map(i=>P[3*i+k])).toFixed(3))])
const moved=new Set(),CX=-.01,CZ=-.07,RIM=-.528
for(const l of parts)for(const i of l)if(P[3*i+1]>RIM+.02)moved.add(i)
// The horns at the back: from each tip along the skin down to the rim.
const nearest=p=>[...link.keys()].reduce((a,i)=>Math.hypot(P[3*i]-p[0],P[3*i+1]-p[1],P[3*i+2]-p[2])<Math.hypot(P[3*a]-p[0],P[3*a+1]-p[1],P[3*a+2]-p[2])?i:a)
const tips=[[-.223,-.434,-.202],[-.115,-.39,-.2],[.086,-.418,-.2]].map(nearest),horns=walk(tips,.23,i=>P[3*i+1]>RIM&&P[3*i+2]<-.07&&Math.abs(P[3*i])<.25);let count=0
log.tips=tips.map(i=>[0,1,2].map(k=>P[3*i+k].toFixed(3)).join(' '));log.gold=[...horns.keys()].filter(gold).length
for(const i of new Set([...horns.keys(),...moved])){const x=P[3*i]-CX,y=P[3*i+1],z=P[3*i+2]-CZ,f=smooth(RIM,RIM+.012,y)*(moved.has(i)?1:smooth(.23,.2,horns.get(i)));if(!f)continue
 const r=Math.hypot(x,z)||1e-6,thread=parts.some(l=>l.includes(i))&&(gold(i)||y>-.41),s=thread?.1/r:r>.125?(.125+(r-.125)*.05)/r:1;P[3*i]+=(CX+x*s-P[3*i])*f;P[3*i+2]+=(CZ+z*s-P[3*i+2])*f;P[3*i+1]=y+(RIM+(thread?-.03:.008)+(y-RIM)*.04-y)*f;moved.add(i);count++}
log.horns=count
for(let i=0;i<n;i++)if(W[i]!==i&&moved.has(W[i])){for(let k=0;k<3;k++)P[3*i+k]=P[3*W[i]+k]}
// Fresh normals where points moved.
const sum=new Map([...moved].map(i=>[i,[0,0,0]]));for(let k=0;k<I.length;k+=3){const t=[I[k],I[k+1],I[k+2]].map(i=>W[i]);if(!t.some(i=>sum.has(i)))continue;const [a,b,c]=t.map(i=>[P[3*i],P[3*i+1],P[3*i+2]]),u=b.map((q,j)=>q-a[j]),w=c.map((q,j)=>q-a[j]),g=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];for(const i of t)if(sum.has(i))for(let j=0;j<3;j++)sum.get(i)[j]+=g[j]}
for(let i=0;i<n;i++){const g=sum.get(W[i]);if(!g)continue;const l=Math.hypot(...g);if(l>1e-14)for(let j=0;j<3;j++)N[3*i+j]=g[j]/l}
const put=(id,data)=>{const a=doc.accessors[id],b=doc.bufferViews[a.bufferView];Buffer.from(data.buffer).copy(bin,(b.byteOffset||0)+(a.byteOffset||0))};put(at.POSITION,P);put(at.NORMAL,N)
fs.writeFileSync(to,Buffer.from(bin.buffer,bin.byteOffset-(bytes.length-bin.length),bytes.length));console.log(JSON.stringify(log))
