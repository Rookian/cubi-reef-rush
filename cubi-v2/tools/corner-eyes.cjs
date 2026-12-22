// Repaint eyes that sit on a corner of the head and look partly forward, where repaint-eyes.cjs cannot reach. Local and free.
// Usage from cubi-v2: node tools/corner-eyes.cjs <in.glb> <out.glb> '<json>'
// json: {turn, iris:[r,g,b], pupil, clear:[w,h], eyes:[{c:[x,y,z], r:[w,h]} for x>0, the same for x<0]}. c and r are measured looking straight at
// the eye. clear: how far the old smeared paint reaches, in eye sizes. The skin there is refilled from the skin around it.
const fs=require('node:fs'),{jpegjs}=require('../node_modules/playwright-core/lib/utilsBundle.js'),{open}=require('./repaint-eyes.cjs')
const smooth=(a,b,x)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u)},[src,dst,json]=process.argv.slice(2),E=JSON.parse(json),t=E.turn*Math.PI/180
const m=open(src),{doc,bin,P,N,U}=m,body=doc.meshes[0].primitives[0],I=m.read(body.indices,Uint32Array,1),mat=doc.materials[body.material],source=x=>doc.textures[x.index].source,fresh=new Map()
const flat=(x,y,z)=>{const s=x>0?1:-1,q=E.eyes[x>0?0:1],dx=x-q.c[0],dz=z-q.c[2],a=(-s*dx*Math.sin(t)+dz*Math.cos(t))/q.r[0],b=(y-q.c[1])/q.r[1],deep=s*dx*Math.cos(t)+dz*Math.sin(t);return {k:x>0?0:1,a,b,deep,e:Math.hypot(a,b),o:Math.hypot(a/E.clear[0],b/E.clear[1]),q}}
for(const [kind,k] of [['paint',source(mat.pbrMetallicRoughness.baseColorTexture)],['gloss',source(mat.pbrMetallicRoughness.metallicRoughnessTexture)],['relief',source(mat.normalTexture)]]){
 const bv=doc.bufferViews[doc.images[k].bufferView],img=jpegjs.decode(bin.subarray(bv.byteOffset||0,(bv.byteOffset||0)+bv.byteLength),{useTArray:true,maxMemoryUsageInMB:2048}),W=img.width,H=img.height,D=img.data,list=[],seen=new Uint8Array(W*H)
 for(let i=0;i<I.length;i+=3){const [A,B,C]=[I[i],I[i+1],I[i+2]];if(P[3*A]===0||flat(P[3*A],P[3*A+1],P[3*A+2]).o>2)continue
  const ax=U[2*A]*W-.5,ay=U[2*A+1]*H-.5,bx=U[2*B]*W-.5-ax,by=U[2*B+1]*H-.5-ay,cx=U[2*C]*W-.5-ax,cy=U[2*C+1]*H-.5-ay,det=bx*cy-by*cx;if(Math.abs(det)<1e-12)continue
  for(let y=Math.max(0,Math.ceil(ay+Math.min(0,by,cy)-1));y<=Math.min(H-1,ay+Math.max(0,by,cy)+1);y++)for(let x=Math.max(0,Math.ceil(ax+Math.min(0,bx,cx)-1));x<=Math.min(W-1,ax+Math.max(0,bx,cx)+1);x++){const l=x-ax,j=y-ay,u=(l*cy-j*cx)/det,v=(j*bx-l*by)/det;if(u<-.02||v<-.02||u+v>1.02||seen[y*W+x])continue
   const f=(T,c)=>(1-u-v)*T[3*A+c]+u*T[3*B+c]+v*T[3*C+c],g=flat(f(P,0),f(P,1),f(P,2)),s=g.k?-1:1,face=s*f(N,0)*Math.cos(t)+f(N,2)*Math.sin(t);if(Math.abs(g.deep)>1.6*g.q.r[0]||face<.12||g.o>1.6)continue;seen[y*W+x]=1;g.p=y*W+x;g.face=face;list.push(g)}}
 // Skin around the smear, by direction. The middle value of each direction ignores the white dots.
 const n=48,ring=[0,1].map(()=>Array.from({length:n},()=>[]));for(const g of list)if(g.o>1.04&&g.o<1.35)ring[g.k][Math.floor((Math.atan2(g.b,g.a)/(2*Math.PI)+.5)*n)%n].push([D[4*g.p],D[4*g.p+1],D[4*g.p+2]])
 const mid=ring.map(R=>R.map(L=>L.length?[0,1,2].map(c=>L.map(v=>v[c]).sort((a,b)=>a-b)[L.length>>1]):null)),even=mid.map(R=>R.map((_,i)=>{const s=[0,0,0,0];for(let j=-3;j<=3;j++){const v=R[(i+j+n)%n],w=4-Math.abs(j);if(v){for(let c=0;c<3;c++)s[c]+=w*v[c];s[3]+=w}}return s[3]?s.slice(0,3).map(v=>v/s[3]):[90,120,145]}))
 const skin=g=>{const u=((Math.atan2(g.b,g.a)/(2*Math.PI)+.5)*n-.5+n)%n,i=Math.floor(u),A=even[g.k][i],B=even[g.k][(i+1)%n];return A.map((v,c)=>v+(B[c]-v)*(u-i))}
 let eye=0,around=0
 for(const g of list){const q=4*g.p,cover=smooth(1,.86,g.o);if(cover<=0&&g.e>1.1)continue
  if(kind==='relief'){const w=Math.max(cover,smooth(1.1,1,g.e));for(let c=0;c<3;c++)D[q+c]=Math.round(D[q+c]+w*([128,128,255][c]-D[q+c]));continue}
  let c=skin(g);if(kind==='gloss'){c[1]+=(34-c[1])*smooth(1.03,.97,g.e)}
  else{const grain=1+.03*Math.sin(g.a*61+3*Math.sin(g.b*47))*Math.sin(g.b*53),r=Math.min(g.q.r[0],g.q.r[1]),d=Math.hypot(g.a*g.q.r[0],g.b*g.q.r[1])/r,ang=Math.atan2(g.b,g.a);c=c.map(v=>v*grain*(1-.5*smooth(1.32,1.02,g.e)))
   const ray=.93+.07*Math.sin(ang*37)+.05*Math.sin(ang*61+1),glow=.84+.3*smooth(.35,-.55,g.b),rim=smooth(.74,.96,g.e),iris=E.iris.map((v,i)=>{const w=Math.min(255,v*ray*glow*(.66+.34*smooth(E.pupil,E.pupil+.16,d)));return w+([24,16,14][i]-w)*rim}).map((v,i)=>v+([9,7,9][i]-v)*smooth(E.pupil+.03,E.pupil-.02,d)),w=smooth(1.05,.98,g.e);c=c.map((v,i)=>v+(iris[i]-v)*w)}
  const w=Math.max(cover,smooth(1.1,1.04,g.e));for(let i=0;i<3;i++)D[q+i]=Math.round(D[q+i]+w*(c[i]-D[q+i]));g.e<1?eye++:around++}
 let front=list.filter(g=>g.o<1).map(g=>g.p);for(let s=0;s<3;s++){const next=[];for(const p of front)for(const z of [p-1,p+1,p-W,p+W])if(z>=0&&z<W*H&&!seen[z]){let own=false;seen[z]=1;if(!own)D.copyWithin(4*z,4*p,4*p+3);next.push(z)}front=next}
 console.log(kind,W+'px','eye',eye,'skin',around);fresh.set(k,jpegjs.encode({data:Buffer.from(D.buffer,D.byteOffset,D.length),width:W,height:H},95).data)
}
const chunks=[];let size=0;doc.bufferViews.forEach((w,i)=>{const k=doc.images.findIndex(x=>x.bufferView===i),b=fresh.get(k)??bin.subarray(w.byteOffset||0,(w.byteOffset||0)+w.byteLength),pad=(4-b.length%4)%4;w.byteOffset=size;w.byteLength=b.length;chunks.push(b,Buffer.alloc(pad));size+=b.length+pad});doc.buffers=[{byteLength:size}]
let j=Buffer.from(JSON.stringify(doc));j=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,32)]);const h=Buffer.from(m.b.subarray(0,20)),bh=Buffer.from(m.b.subarray(m.end,m.end+8));h.writeUInt32LE(28+j.length+size,8);h.writeUInt32LE(j.length,12);bh.writeUInt32LE(size);fs.writeFileSync(dst,Buffer.concat([h,j,bh,...chunks]))
