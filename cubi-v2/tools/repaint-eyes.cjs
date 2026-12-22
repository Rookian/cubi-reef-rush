// Replace doubled or smeared eyes with one pupil, one iris and one gaze per eye. Local and free.
// Usage from cubi-v2: node tools/repaint-eyes.cjs <slug | slug=path/to/file.glb>...   Reads the installed studio model or the given file, writes
// work/trials/<slug>/studio-eyes.glb. Geometry is untouched. assets/eyes.json holds each eye as seen
// straight from the side: eye [y,z], r [height,length] half sizes, iris and white colors from the concept.
// Optional: white "iris" when no white shows, top = iris color at the upper edge, rim = [tolerance, reach] to clear
// remains of the old eye on eyeballs that are not quite round, turn = degrees the gaze points forward (32 unless measured).
const fs=require('node:fs'),path=require('node:path'),{jpegjs}=require('../node_modules/playwright-core/lib/utilsBundle.js'),{root}=require('./history.cjs')
const EYES=require('../assets/eyes.json'),smooth=(a,b,x)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u)}
const TURN=32*Math.PI/180,PUPIL=.57,IRIS=.86
// Least squares sphere through the outer surface of the eyeball.
function sphere(P,N,e,side){
 const A=Array.from({length:4},()=>new Float64Array(5)),pts=[]
 for(let i=0;i<P.length;i+=3){const x=P[i],y=P[i+1],z=P[i+2];if(x*side<=0||N[i]*side<.25||Math.hypot((y-e.eye[0])/e.r[0],(z-e.eye[1])/e.r[1])>.72)continue;pts.push([x,y,z])}
 const top=Math.max(...pts.map(p=>p[0]*side)),use=pts.filter(p=>p[0]*side>top-1.1*Math.max(...e.r))
 for(const [x,y,z] of use){const v=[x,y,z,1,-(x*x+y*y+z*z)];for(let i=0;i<4;i++)for(let j=0;j<5;j++)A[i][j]+=v[i]*v[j]}
 for(let i=0;i<4;i++){let p=i;for(let k=i;k<4;k++)if(Math.abs(A[k][i])>Math.abs(A[p][i]))p=k;[A[i],A[p]]=[A[p],A[i]];for(let k=0;k<4;k++)if(k!==i){const f=A[k][i]/A[i][i];for(let j=i;j<5;j++)A[k][j]-=f*A[i][j]}}
 const s=A.map((r,i)=>r[4]/r[i]),c=[-s[0]/2,-s[1]/2,-s[2]/2],R=Math.sqrt(c[0]**2+c[1]**2+c[2]**2-s[3])
 const miss=use.map(p=>Math.abs(Math.hypot(p[0]-c[0],p[1]-c[1],p[2]-c[2])-R)).sort((a,b)=>a-b)
 return {c,R,top,points:use.length,miss:miss[Math.floor(miss.length*.9)]}
}
// Where the gaze leaves the eyeball. Shared with tools/check-eyes.cjs.
function gaze(P,N,e,side){
 const s=sphere(P,N,e,side),r=(e.r[0]+e.r[1])/2,turn=e.turn==null?TURN:e.turn*Math.PI/180,d=[side*Math.cos(turn),0,Math.sin(turn)]
 // Flat eyeballs give large spheres. Keep the pupil near the middle of the visible eye.
 const reach=Math.min(s.R,r*1.15),mid=[side*(s.top-reach),e.eye[0],e.eye[1]]
 return {...s,r,d,mid,u:[-side*Math.sin(turn),0,Math.cos(turn)]}
}
function open(file){
 const b=fs.readFileSync(file),end=20+b.readUInt32LE(12),doc=JSON.parse(b.toString('utf8',20,end)),bin=b.subarray(end+8)
 const read=(i,T,w)=>{const a=doc.accessors[i],v=doc.bufferViews[a.bufferView],o=(v.byteOffset||0)+(a.byteOffset||0);return new T(Uint8Array.from(bin.subarray(o,o+a.count*w*4)).buffer)}
 const at=doc.meshes[0].primitives[0].attributes
 return {b,end,doc,bin,read,P:read(0,Float32Array,3),N:read(at.NORMAL,Float32Array,3),U:read(at.TEXCOORD_0,Float32Array,2)}
}
module.exports={EYES,gaze,open}
if(require.main===module)for(const job of process.argv.slice(2)){
 const [slug,given]=job.split('='),e=EYES[slug];if(!e)throw Error('Add '+slug+' to assets/eyes.json first')
 const m=open(given?path.resolve(given):path.join(root,'assets/characters',slug,'studio.glb')),{doc,bin,P,N,U}=m,body=doc.meshes[0].primitives[0],I=m.read(body.indices,Uint32Array,1)
 const view=k=>doc.bufferViews[doc.images[k].bufferView],img=[0,1,2].map(k=>jpegjs.decode(bin.subarray(view(k).byteOffset,view(k).byteOffset+view(k).byteLength),{useTArray:true,maxMemoryUsageInMB:2048}))
 const G=[1,-1].map(s=>gaze(P,N,e,s));console.log(slug,G.map(g=>'eyeball radius '+g.R.toFixed(3)+' fit error '+g.miss.toFixed(4)).join(' | '))
 const mask=img.map(i=>new Uint8Array(i.width*i.height))
 function shade(k,q,p,n){
   const side=p[0]>0?0:1,g=G[side];if(p[0]*g.d[0]<=0)return false
   // Iris paint that ran onto a gray lid.
   if(e.stain&&k===0){const D=img[0].data,near=Math.hypot(...[0,1,2].map(i=>p[i]-g.c[i]))/g.R;if(near>1.1&&near<1.6&&D[q]-D[q+2]>95&&D[q]>120){D[q]=58;D[q+1]=52;D[q+2]=48;return true}}
   const oval=Math.hypot((p[1]-e.eye[0])/e.r[0],(p[2]-e.eye[1])/e.r[1]);const ball=Math.abs(Math.hypot(p[0]-g.c[0],p[1]-g.c[1],p[2]-g.c[2])-g.R)<(e.rim?.[0]??.02)*g.R,far=e.rim?.[1]??1.3
   // The front rim of the ball lies outside the side outline. Clear leftovers of the old eye there too.
   if(oval>(ball?far:1.06)||!(ball&&e.rim)&&(p[0]*Math.sign(g.d[0])<g.top-1.5*g.r||n[0]*Math.sign(g.d[0])<-.1))return false
   const cover=ball?smooth(far,far-.08,oval):smooth(1.05,.97,oval),D=img[k].data,v=[0,1,2].map(i=>p[i]-g.mid[i]),a=(v[0]*g.u[0]+v[2]*g.u[2])/g.r,b=v[1]/g.r,d=Math.hypot(a,b)
   if(k===0){
     const ring=Math.atan2(b,a),ray=.93+.07*Math.sin(ring*37)+.05*Math.sin(ring*61+1),glow=.82+.3*smooth(.35,-.55,b)
     const tone=e.top?e.iris.map((c,i)=>c+(e.top[i]-c)*smooth(-.35,.6,b)):e.iris,iris=tone.map(c=>Math.min(255,c*ray*glow*(.62+.38*smooth(PUPIL,PUPIL+.16,d)))),rim=smooth(IRIS-.13,IRIS-.02,d)
     for(let c=0;c<3;c++){let t=iris[c]*(1-.8*rim)+[26,14,9][c]*.8*rim;t+=smooth(IRIS-.01,IRIS+.05,d)*((e.white==='iris'?tone:e.white)[c]-t);t+=smooth(PUPIL+.03,PUPIL-.02,d)*([10,7,9][c]-t);t*=1-.45*smooth(.86,1,oval)-.4*smooth(1,1.1,oval);D[q+c]=Math.round(D[q+c]+cover*(t-D[q+c]))}
   }else if(k===1)D[q+1]=Math.round(D[q+1]+cover*(34-D[q+1]))
   else for(let c=0;c<3;c++)D[q+c]=Math.round(D[q+c]+cover*([128,128,255][c]-D[q+c]))
   return true
 }
 for(let k=0;k<3;k++){const W=img[k].width,H=img[k].height
   for(let i=0;i<I.length;i+=3){const t=[I[i],I[i+1],I[i+2]];if(t.every(j=>Math.hypot((P[3*j+1]-e.eye[0])/e.r[0],(P[3*j+2]-e.eye[1])/e.r[1])>1.4))continue
     const [A,B,C]=t,ax=U[2*A]*W-.5,ay=U[2*A+1]*H-.5,bx=U[2*B]*W-.5-ax,by=U[2*B+1]*H-.5-ay,cx=U[2*C]*W-.5-ax,cy=U[2*C+1]*H-.5-ay,det=bx*cy-by*cx;if(Math.abs(det)<1e-12)continue
     for(let y=Math.max(0,Math.ceil(ay+Math.min(0,by,cy)));y<=Math.min(H-1,ay+Math.max(0,by,cy));y++)for(let x=Math.max(0,Math.ceil(ax+Math.min(0,bx,cx)));x<=Math.min(W-1,ax+Math.max(0,bx,cx));x++){const l=x-ax,j=y-ay,u=(l*cy-j*cx)/det,v=(j*bx-l*by)/det;if(u<-1e-6||v<-1e-6||u+v>1.000001||mask[k][y*W+x])continue
       const f=(T,n)=>(1-u-v)*T[3*A+n]+u*T[3*B+n]+v*T[3*C+n];mask[k][y*W+x]=shade(k,4*(y*W+x),[f(P,0),f(P,1),f(P,2)],[f(N,0),f(N,1),f(N,2)])?1:2}}
   let front=[];for(let p=0;p<mask[k].length;p++)if(mask[k][p]===1)front.push(p);for(let s=0;s<8;s++){const next=[];for(const p of front)for(const t of [p-1,p+1,p-W,p+W])if(t>=0&&t<W*H&&!mask[k][t]){mask[k][t]=1;img[k].data.copyWithin(4*t,4*p,4*p+3);next.push(t)}front=next}}
 const fresh=img.map((i,k)=>jpegjs.encode({data:Buffer.from(i.data.buffer,i.data.byteOffset,i.data.length),width:i.width,height:i.height},[95,92,93][k]).data),chunks=[];let size=0
 doc.bufferViews.forEach((v,i)=>{const k=doc.images.findIndex(x=>x.bufferView===i),b=k>=0?fresh[k]:bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength),pad=(4-b.length%4)%4;v.byteOffset=size;v.byteLength=b.length;chunks.push(b,Buffer.alloc(pad));size+=b.length+pad});doc.buffers=[{byteLength:size}]
 let j=Buffer.from(JSON.stringify(doc));j=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,32)]);const h=Buffer.from(m.b.subarray(0,20)),bh=Buffer.from(m.b.subarray(m.end,m.end+8));h.writeUInt32LE(28+j.length+size,8);h.writeUInt32LE(j.length,12);bh.writeUInt32LE(size)
 const out=path.join(root,'work/trials',slug);fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'studio-eyes.glb'),Buffer.concat([h,j,bh,...chunks]))
}
