// Species-specific pigment corrections against the approved concept. Local and free.
// Usage from cubi-v2: node tools/paint-fixes.cjs <slug>...   Reads colored.glb, writes painted.glb.
const fs=require('node:fs'),path=require('node:path'),{jpegjs,PNG}=require('../node_modules/playwright-core/lib/utilsBundle.js'),{root}=require('./history.cjs')
const smooth=(a,b,x)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u)},mix=(d,q,c,t)=>{for(let k=0;k<3;k++)d[q+k]=Math.round(d[q+k]+t*(c[k]-d[q+k]))}
const FIX={
 // The teal of the back is deeper and grayer on the sheet. Measured from above and from the side: about 5 steps darker, a quarter less color.
 barracuda:()=>(d,q)=>{const g=.3*d[q]+.59*d[q+1]+.11*d[q+2],t=smooth(8,60,(d[q+1]+d[q+2])/2-d[q]);for(let k=0;k<3;k++)d[q+k]=Math.round((g+(d[q+k]-g)*(1-.27*t))*(1-.04-.09*t))},
 // Four pink rings belong on the crown. Lay the concept's overhead view onto the upper bell.
 jellyfish(ctx){const im=PNG.sync.read(fs.readFileSync(path.join(root,'assets/characters/jellyfish/views/top.png'))),W=im.width,c=W/2,R=W/1.12/2*.965
   return (d,q,x,y,z,nx,ny)=>{const r=Math.hypot(x,z)/.95,t=smooth(.02,.12,y)*smooth(.02,.2,ny)*smooth(1,.93,r);if(!t||r<.62&&y<.3)return
     const u=c+x/.95*R*.97,v=c+z/.95*R*.97,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=4*(j*W+i),s=n=>(im.data[k+n]*(1-a)+im.data[k+4+n]*a)*(1-b)+(im.data[k+4*W+n]*(1-a)+im.data[k+4*W+4+n]*a)*b
     mix(d,q,[s(0),s(1),s(2)],t)}},
 // The ring around the crown came out as faint rust.
 'long-spined-sea-urchin':()=>(d,q)=>{const warm=smooth(14,46,d[q]-d[q+2]);if(warm){const l=Math.min(1.25,.62+d[q]/190);mix(d,q,[Math.min(255,232*l),Math.min(255,138*l),18*l],warm)}},
 // Neutral gray skin should be blue-gray. Yellow warts and black bands stay as they are.
 'phyllidia-varicosa':()=>(d,q)=>{const M=Math.max(d[q],d[q+1],d[q+2]),m=Math.min(d[q],d[q+1],d[q+2]),t=smooth(60,28,M-m)*smooth(55,95,M)*smooth(245,200,M);if(t)mix(d,q,[M*.68,M*.84,Math.min(255,M*1.2)],t)}
}
for(const slug of process.argv.slice(2)){
 const dir=require('./attempt.cjs')(slug),src=fs.readFileSync(path.join(dir,'colored.glb')),end=20+src.readUInt32LE(12),doc=JSON.parse(src.subarray(20,end)),bin=src.subarray(end+8),p=doc.meshes[0].primitives[0]
 const read=(i,T,w)=>{const a=doc.accessors[i],v=doc.bufferViews[a.bufferView];return new T(Uint8Array.from(bin.subarray(v.byteOffset,v.byteOffset+a.count*w*4)).buffer)}
 const P=read(p.attributes.POSITION,Float32Array,3),N=read(p.attributes.NORMAL,Float32Array,3),U=read(p.attributes.TEXCOORD_0,Float32Array,2),I=read(p.indices,Uint32Array,1),bv=doc.bufferViews[doc.images[0].bufferView]
 const im=jpegjs.decode(bin.subarray(bv.byteOffset,bv.byteOffset+bv.byteLength),{useTArray:true,maxMemoryUsageInMB:2048}),W=im.width,H=im.height,D=im.data,paint=FIX[slug]()
 const done=new Uint8Array(W*H)
 for(let i=0;i<I.length;i+=3){const [a,b,c]=[I[i],I[i+1],I[i+2]],ax=U[2*a]*W-.5,ay=U[2*a+1]*H-.5,bx=U[2*b]*W-.5-ax,by=U[2*b+1]*H-.5-ay,cx=U[2*c]*W-.5-ax,cy=U[2*c+1]*H-.5-ay,det=bx*cy-by*cx;if(Math.abs(det)<1e-12)continue
   for(let y=Math.max(0,Math.floor(ay+Math.min(0,by,cy))-1);y<=Math.min(H-1,ay+Math.max(0,by,cy)+1);y++)for(let q=Math.max(0,Math.floor(ax+Math.min(0,bx,cx))-1);q<=Math.min(W-1,ax+Math.max(0,bx,cx)+1);q++){
     const l=q-ax,k=y-ay,u=(l*cy-k*cx)/det,v=(k*bx-l*by)/det;if(u<-1e-6||v<-1e-6||u+v>1.000001)continue
     const e=y*W+q;if(done[e])continue;done[e]=1;const f=(A,n)=>(1-u-v)*A[3*a+n]+u*A[3*b+n]+v*A[3*c+n];paint(D,4*e,f(P,0),f(P,1),f(P,2),f(N,0),f(N,1),f(N,2))}}
 // Carry the new colors into the borders around each patch.
 let front=[];for(let e=0;e<W*H;e++)if(done[e])front.push(e);for(let s=0;s<16;s++){const next=[];for(const e of front)for(const t of [e-1,e+1,e-W,e+W])if(t>=0&&t<W*H&&!done[t]){done[t]=1;D.copyWithin(4*t,4*e,4*e+3);next.push(t)}front=next}
 const jpg=jpegjs.encode({data:Buffer.from(D.buffer,D.byteOffset,D.length),width:W,height:H},95).data,chunks=[];let size=0
 doc.bufferViews.forEach((v,i)=>{const b=v===bv?jpg:bin.subarray(v.byteOffset,v.byteOffset+v.byteLength),pad=(4-b.length%4)%4;v.byteOffset=size;v.byteLength=b.length;chunks.push(b,Buffer.alloc(pad));size+=b.length+pad});doc.buffers=[{byteLength:size}]
 let j=Buffer.from(JSON.stringify(doc));j=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,32)]);const h=Buffer.from(src.subarray(0,20)),b=Buffer.from(src.subarray(end,end+8));h.writeUInt32LE(28+j.length+size,8);h.writeUInt32LE(j.length,12);b.writeUInt32LE(size);fs.writeFileSync(path.join(dir,'painted.glb'),Buffer.concat([h,j,b,...chunks]));console.log(slug,'painted')
}
