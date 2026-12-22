// Turn a raw Meshy GLB into a clean studio candidate. Local and free. The raw file is only read.
// Usage from cubi-v2: node tools/prepare-studio.cjs <slug>...
// Reads work/meshy/<slug>/1/raw.glb, writes work/meshy/<slug>/1/clean.glb:
//  - drops loose crumbs, reduces very dense meshes, keeps a sealed surface
//  - gives every texture patch a border of its own color, so patches cannot bleed into each other
//  - nonmetallic, opaque "Closed body" material
const fs=require('node:fs'),path=require('node:path')
const {jpegjs}=require('../node_modules/playwright-core/lib/utilsBundle.js')
const inspect=require('../.agents/skills/reef-character-3d/scripts/check-body.cjs')
const {root,sha}=require('./history.cjs')
const LIMIT=+process.env.STUDIO_LIMIT||700000,GUTTER=5,ERODE=2

function decode(file){
 const b=fs.readFileSync(file),end=20+b.readUInt32LE(12),g=JSON.parse(b.toString('utf8',20,end)),bin=b.subarray(end+8)
 const bytes=v=>bin.subarray(g.bufferViews[v].byteOffset||0,(g.bufferViews[v].byteOffset||0)+g.bufferViews[v].byteLength)
 const read=(i,T,w)=>{const a=g.accessors[i],s=bytes(a.bufferView),o=s.byteOffset+(a.byteOffset||0);return new T(b.buffer.slice(b.byteOffset-b.byteOffset+o,o+a.count*w*T.BYTES_PER_ELEMENT))}
 const p=g.meshes[0].primitives[0],m=g.materials[0],img=t=>jpegjs.decode(bytes(g.images[g.textures[t.index].source].bufferView),{useTArray:true,maxMemoryUsageInMB:2048})
 if(g.accessors[p.indices].componentType!==5125)throw Error('Expected 32-bit indices')
 return {pos:read(p.attributes.POSITION,Float32Array,3),normal:read(p.attributes.NORMAL,Float32Array,3),uv:read(p.attributes.TEXCOORD_0,Float32Array,2),
   index:read(p.indices,Uint32Array,1),maps:[m.pbrMetallicRoughness.baseColorTexture,m.pbrMetallicRoughness.metallicRoughnessTexture,m.normalTexture].map(img),hash:sha(b)}
}
const groups=(n,index,map)=>{
 const p=new Uint32Array(n);for(let i=0;i<n;i++)p[i]=i
 const f=i=>{while(p[i]!==i)i=p[i]=p[p[i]];return i}
 for(let i=0;i<index.length;i+=3){const a=f(map?map[index[i]]:index[i]);for(let k=1;k<3;k++)p[f(map?map[index[i+k]]:index[i+k])]=a}
 for(let i=0;i<n;i++)p[i]=f(i);return p
}
function reduce(m,S,log){
 const n=m.pos.length/3,weld=S.generatePositionRemap(m.pos,3),part=groups(n,m.index,weld),size=new Map()
 for(let i=0;i<m.index.length;i+=3){const p=part[weld[m.index[i]]];size.set(p,(size.get(p)||0)+1)}
 const biggest=Math.max(...size.values()),keep=new Set([...size].filter(([,c])=>c>biggest*.004).map(([p])=>p))
 log.parts=size.size;log.dropped=[...size].filter(([p])=>!keep.has(p)).map(([,c])=>c)
 let ids=m.index
 if(log.dropped.length){const out=[];for(let i=0;i<ids.length;i+=3)if(keep.has(part[weld[ids[i]]]))out.push(ids[i],ids[i+1],ids[i+2]);ids=Uint32Array.from(out)}
 // Larger loose parts belong to the animal but float beside it. Seat each one slightly into the main surface.
 const main=[...size].find(([,c])=>c===biggest)[0],C=.05,cells=new Map(),cell=(i,k)=>Math.floor(m.pos[3*i+k]/C)
 if(keep.size>1)for(let i=0;i<n;i++)if(weld[i]===i&&part[i]===main){const k=cell(i,0)+','+cell(i,1)+','+cell(i,2);(cells.get(k)||cells.set(k,[]).get(k)).push(i)}
 for(const p of keep){if(p===main)continue
   let best=1,shift
   for(let i=0;i<n;i++)if(weld[i]===i&&part[i]===p)for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(let c=-1;c<2;c++)for(const j of cells.get((cell(i,0)+a)+','+(cell(i,1)+b)+','+(cell(i,2)+c))||[]){const v=[0,1,2].map(k=>m.pos[3*j+k]-m.pos[3*i+k]),d=Math.hypot(...v);if(d<best){best=d;shift=v}}
   if(!shift)throw Error('Loose part is too far from the body')
   for(let i=0;i<n;i++)if(part[weld[i]]===p)for(let k=0;k<3;k++)m.pos[3*i+k]+=shift[k]*(1+.012/Math.max(best,.001));(log.seated??=[]).push(+best.toFixed(4))
 }
 log.rawTriangles=m.index.length/3
 if(ids.length/3>LIMIT){
   const attr=new Float32Array(5*n);for(let i=0;i<n;i++){attr.set(m.normal.subarray(3*i,3*i+3),5*i);attr.set(m.uv.subarray(2*i,2*i+2),5*i+3)}
   const locks=new Uint8Array(n)
   for(let attempt=0;;attempt++){
     const [r,error]=S.simplifyWithAttributes(ids,m.pos,3,attr,5,[.02,.02,.02,.3,.3],locks,LIMIT*3,.01,[])
     const E=new Float64Array(r.length);for(let i=0;i<r.length;i++){const a=weld[r[i]],b=weld[r[i%3===2?i-2:i+1]];E[i]=Math.min(a,b)*n+Math.max(a,b)}
     E.sort();const bad=new Set();for(let i=0;i<E.length;){let j=i;while(j<E.length&&E[j]===E[i])j++;if(j-i!==2){bad.add(Math.floor(E[i]/n));bad.add(E[i]%n)}i=j}
     if(!bad.size){ids=r;log.error=+error.toFixed(5);break}
     if(attempt===12)throw Error('Reduction left invalid edges')
     for(let i=0;i<ids.length;i+=3)if([0,1,2].some(k=>bad.has(weld[ids[i+k]])))for(let k=0;k<3;k++)locks[weld[ids[i+k]]]=1
     for(let i=0;i<n;i++)locks[i]=locks[weld[i]]
   }
 }
 const lookup=new Int32Array(n).fill(-1),used=[];for(const i of ids)if(lookup[i]<0){lookup[i]=used.length;used.push(i)}
 const pick=(s,w)=>{const d=new Float32Array(used.length*w);used.forEach((v,i)=>{for(let k=0;k<w;k++)d[i*w+k]=s[v*w+k]});return d}
 log.triangles=ids.length/3
 return {...m,pos:pick(m.pos,3),normal:pick(m.normal,3),uv:pick(m.uv,2),index:Uint32Array.from(ids,i=>lookup[i])}
}
// Shrink each patch slightly around its own center, copy its pixels, then grow its colors outward.
function regutter(m,log){
 const n=m.pos.length/3,W=m.maps[0].width,H=m.maps[0].height,patch=groups(n,m.index),box=new Map()
 for(let i=0;i<n;i++){let b=box.get(patch[i]);if(!b)box.set(patch[i],b=[1e9,1e9,-1e9,-1e9]);const u=m.uv[2*i],v=m.uv[2*i+1];b[0]=Math.min(b[0],u);b[1]=Math.min(b[1],v);b[2]=Math.max(b[2],u);b[3]=Math.max(b[3],v)}
 log.patches=box.size
 const uv=new Float32Array(m.uv.length)
 for(let i=0;i<n;i++){const b=box.get(patch[i]);for(let k=0;k<2;k++){const size=(b[2+k]-b[k])*(k?H:W),s=size<4*GUTTER?.5:(size-2*GUTTER)/size,c=(b[k]+b[2+k])/2;uv[2*i+k]=c+(m.uv[2*i+k]-c)*s}}
 const src=new Float32Array(2*W*H),own=new Int32Array(W*H).fill(-1),x=m.index
 for(let i=0;i<x.length;i+=3){
   const [a,b,c]=[x[i],x[i+1],x[i+2]],ax=uv[2*a]*W-.5,ay=uv[2*a+1]*H-.5,bx=uv[2*b]*W-.5-ax,by=uv[2*b+1]*H-.5-ay,cx=uv[2*c]*W-.5-ax,cy=uv[2*c+1]*H-.5-ay,det=bx*cy-by*cx
   if(Math.abs(det)<1e-12)continue
   const x0=Math.max(0,Math.ceil(ax+Math.min(0,bx,cx))),x1=Math.min(W-1,Math.floor(ax+Math.max(0,bx,cx))),y0=Math.max(0,Math.ceil(ay+Math.min(0,by,cy))),y1=Math.min(H-1,Math.floor(ay+Math.max(0,by,cy)))
   for(let y=y0;y<=y1;y++)for(let q=x0;q<=x1;q++){
     const l=q-ax,k=y-ay,u=(l*cy-k*cx)/det,v=(k*bx-l*by)/det
     if(u<-1e-6||v<-1e-6||u+v>1.000001)continue
     const p=y*W+q,w=1-u-v;own[p]=patch[a];src[2*p]=w*m.uv[2*a]+u*m.uv[2*b]+v*m.uv[2*c];src[2*p+1]=w*m.uv[2*a+1]+u*m.uv[2*b+1]+v*m.uv[2*c+1]
   }
 }
 // Border pixels already carry a neighbor's color. Refill them from inside the same patch.
 const count=new Map();for(const o of own)if(o>=0)count.set(o,(count.get(o)||0)+1)
 let edge=own.slice()
 for(let step=0;step<ERODE;step++){const next=edge.slice();for(let y=0;y<H;y++)for(let q=0;q<W;q++){const p=y*W+q,o=edge[p];if(o<0||count.get(o)<400)continue;if(q===0||y===0||q===W-1||y===H-1||edge[p-1]!==o||edge[p+1]!==o||edge[p-W]!==o||edge[p+W]!==o)next[p]=-1}edge=next}
 const from=new Int32Array(W*H).fill(-1),queue=new Int32Array(W*H);let h=0,e=0
 for(let p=0;p<edge.length;p++)if(edge[p]>=0){from[p]=p;queue[e++]=p}
 // Inside a patch only its own pixels may refill the border. Outside, the nearest patch wins.
 for(const inside of [true,false]){h=0;if(!inside){e=0;for(let p=0;p<from.length;p++)if(from[p]>=0)queue[e++]=p}
   while(h<e){const p=queue[h++],q=p%W;for(const [t,ok] of [[p-1,q>0],[p+1,q<W-1],[p-W,p>=W],[p+W,p<W*(H-1)]])if(ok&&from[t]<0&&(!inside||own[t]===own[from[p]])){from[t]=from[p];queue[e++]=t}}}
 const maps=m.maps.map((im,which)=>{
   const w=im.width,hh=im.height,scale=W/w,out=Buffer.alloc(4*w*hh,255),d=im.data
   for(let y=0;y<hh;y++)for(let q=0;q<w;q++){
     const p=from[Math.min(H-1,Math.floor((y+.5)*scale))*W+Math.min(W-1,Math.floor((q+.5)*scale))];if(p<0)continue
     const fx=Math.max(0,Math.min(w-1.001,src[2*p]*w-.5)),fy=Math.max(0,Math.min(hh-1.001,src[2*p+1]*hh-.5)),ix=Math.floor(fx),iy=Math.floor(fy),tx=fx-ix,ty=fy-iy,k=4*(iy*w+ix),o=4*(y*w+q)
     for(let c=0;c<3;c++)out[o+c]=Math.round((d[k+c]*(1-tx)+d[k+4+c]*tx)*(1-ty)+(d[k+4*w+c]*(1-tx)+d[k+4*w+4+c]*tx)*ty)
   }
   return {data:out,width:w,height:hh}
 })
 return {...m,uv,maps}
}
function encode(m,extra={}){
 const doc={asset:{version:'2.0',generator:'cubi-v2 prepare-studio'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[],accessors:[],bufferViews:[],buffers:[],images:[],textures:[],samplers:[{magFilter:9729,minFilter:9987,wrapS:33071,wrapT:33071}],
   materials:[{name:'Closed body',pbrMetallicRoughness:{baseColorTexture:{index:0},metallicRoughnessTexture:{index:1},metallicFactor:0,roughnessFactor:1},normalTexture:{index:2,scale:extra.normalScale??.6},alphaMode:'OPAQUE',doubleSided:true}]}
 const chunks=[];let size=0
 const view=(d,target)=>{const b=Buffer.from(d.buffer,d.byteOffset,d.byteLength),pad=(4-b.length%4)%4;doc.bufferViews.push({buffer:0,byteOffset:size,byteLength:b.length,...(target?{target}:{})});chunks.push(b,Buffer.alloc(pad));size+=b.length+pad;return doc.bufferViews.length-1}
 const acc=(d,type,w,target,range)=>{const a={bufferView:view(d,target),componentType:d instanceof Float32Array?5126:5125,type,count:d.length/w};if(range){a.min=[1e9,1e9,1e9];a.max=[-1e9,-1e9,-1e9];for(let i=0;i<d.length;i++){a.min[i%3]=Math.min(a.min[i%3],d[i]);a.max[i%3]=Math.max(a.max[i%3],d[i])}}return doc.accessors.push(a)-1}
 const POSITION=acc(m.pos,'VEC3',3,34962,true),NORMAL=acc(m.normal,'VEC3',3,34962),TEXCOORD_0=acc(m.uv,'VEC2',2,34962)
 doc.meshes.push({primitives:[{attributes:{POSITION,NORMAL,TEXCOORD_0},indices:acc(m.index,'SCALAR',1,34963),material:0}]})
 m.maps.forEach((im,i)=>{doc.images.push({mimeType:'image/jpeg',bufferView:view(jpegjs.encode(im,[95,90,93][i]).data)});doc.textures.push({source:i,sampler:0})})
 doc.buffers=[{byteLength:size}]
 let j=Buffer.from(JSON.stringify(doc));j=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,32)]);const head=Buffer.alloc(20),bh=Buffer.alloc(8)
 head.write('glTF');head.writeUInt32LE(2,4);head.writeUInt32LE(28+j.length+size,8);head.writeUInt32LE(j.length,12);head.write('JSON',16);bh.writeUInt32LE(size);bh.write('BIN\0',4)
 return Buffer.concat([head,j,bh,...chunks])
}
module.exports={decode,reduce,regutter,encode,groups}
if(require.main===module)(async()=>{
 const {MeshoptSimplifier:S}=await import('../node_modules/meshoptimizer/meshopt_simplifier.module.js').then(m=>m).catch(()=>import('meshoptimizer'));await S.ready;S.useExperimentalFeatures=true
 for(const slug of process.argv.slice(2))try{
   const dir=require('./attempt.cjs')(slug),log={slug},t=Date.now(),raw=decode(path.join(dir,'raw.glb'))
   const out=encode(regutter(reduce(raw,S,log),log)),r=inspect(out,0)
   if(r.open||r.nonManifold||r.winding||r.collapsed)throw Error('Body check failed '+JSON.stringify(r))
   fs.writeFileSync(path.join(dir,'clean.glb'),out);console.log(JSON.stringify({...log,MB:+(out.length/1e6).toFixed(1),s:Math.round((Date.now()-t)/1000)}))
 }catch(e){console.log(slug,'FAILED',e.message);process.exitCode=1}
})()
