// Make thin fins partly see-through while the body underneath stays sealed and opaque. Local and free.
// Usage from cubi-v2: node tools/split-membranes.cjs <slug>...
// Reads work/meshy/<slug>/1/colored.glb, writes candidate.glb. Species without an entry are copied unchanged.
const fs=require('node:fs'),path=require('node:path')
const {root}=require('./history.cjs'),{groups}=require('./prepare-studio.cjs'),{rejoin,verify}=require('./repair-fins.cjs')
// thin: largest sheet thickness that counts as fin (body length is about 2). alpha: opacity at the outer web.
// fade: distance from the root to full transparency. where: limits the search, x is taken as distance from the middle.
const FINS={
 'lionfish':{thin:.035,alpha:.66,fade:.22,where:(x,y,z)=>x>.2||z<-.32||y<-.15&&z<.1},
 'scorpionfish':{thin:.035,alpha:.7,fade:.2,where:(x,y,z)=>x>.2&&y<.05&&z>-.3||z<-.62},
 'crocodilefish':{thin:.03,alpha:.62,fade:.14,where:(x,y,z)=>x>.2&&y<0&&z<.62||z<-.55||z<.03&&(y>.06||y<-.12)},
 'schooling-bannerfish':{thin:.03,alpha:.55,fade:.16,where:(x,y,z)=>x>.17&&y<.3},
 'cleaner-wrasse':{thin:.03,alpha:.55,fade:.12,where:(x,y,z)=>x>.14||y>.2||y<-.2||z<-.7},
 'banded-snake-eel':{thin:.055,alpha:.5,fade:.09,where:(x,y,z)=>x>.1&&z>.4},
 'seahorse':{thin:.055,alpha:.55,fade:.12,where:(x,y,z)=>x>.17&&y>.15&&y<.5||z<-.27&&y>-.4&&y<.35},
 'bigfin-reef-squid':{thin:.06,alpha:.55,fade:.14,where:(x,y,z)=>z<.1&&x>.06},
 'jellyfish':{bell:true,cut:.155,alpha:.6,fade:.3}
}
function load(bytes){
 const end=20+bytes.readUInt32LE(12),doc=JSON.parse(bytes.toString('utf8',20,end)),bin=bytes.subarray(end+8),p=doc.meshes[0].primitives[0]
 const read=(i,T,w)=>{const a=doc.accessors[i],v=doc.bufferViews[a.bufferView];return new T(Uint8Array.from(bin.subarray(v.byteOffset,v.byteOffset+a.count*w*4)).buffer)}
 return {doc,bin,part:p,pos:read(p.attributes.POSITION,Float32Array,3),normal:read(p.attributes.NORMAL,Float32Array,3),index:read(p.indices,Uint32Array,1)}
}
function thinSheet(m,weld,o){
 const {pos,normal}=m,n=weld.length,C=o.thin,cells=new Map(),key=(x,y,z)=>(x+512)*1048576+(y+512)*1024+z+512
 for(let i=0;i<n;i++)if(weld[i]===i){const k=key(Math.floor(pos[3*i]/C),Math.floor(pos[3*i+1]/C),Math.floor(pos[3*i+2]/C));let c=cells.get(k);if(!c)cells.set(k,c=[]);c.push(i)}
 const thin=new Uint8Array(n)
 for(let i=0;i<n;i++)if(weld[i]===i&&o.where(Math.abs(pos[3*i]),pos[3*i+1],pos[3*i+2])){
   const [x,y,z]=[0,1,2].map(c=>pos[3*i+c]),[u,v,w]=[0,1,2].map(c=>normal[3*i+c]),f=[x,y,z].map(t=>Math.floor(t/C))
   search:for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++)for(const j of cells.get(key(f[0]+a,f[1]+b,f[2]+c))||[]){
     if(normal[3*j]*u+normal[3*j+1]*v+normal[3*j+2]*w>-.35)continue
     const dx=x-pos[3*j],dy=y-pos[3*j+1],dz=z-pos[3*j+2],d=dx*u+dy*v+dz*w
     if(d>0&&d<C&&dx*dx+dy*dy+dz*dz-d*d<(.35*C)**2){thin[i]=1;break search}
   }}
 return thin
}
// Smooth the selection, close pinholes and drop scattered bits, so each fin is one clean piece.
function clean(m,weld,sel,minimum){
 const {index}=m,n=weld.length,T=index.length/3,v=[0,1,2]
 for(let pass=0;pass<14;pass++){const s=new Float32Array(n),c=new Float32Array(n);for(let i=0;i<index.length;i++){const a=weld[index[i]],b=weld[index[i%3===2?i-2:i+1]];s[a]+=sel[b];c[a]++;s[b]+=sel[a];c[b]++}for(let i=0;i<n;i++)if(c[i])sel[i]=(sel[i]+s[i]/c[i])/2>.5?1:0}
 let face=new Uint8Array(T);for(let t=0;t<T;t++)face[t]=v.reduce((s,k)=>s+sel[weld[index[3*t+k]]],0)>=2?1:0
 for(let round=0;round<6;round++){
   // Join faces by edges, then flip every small island in either direction.
   const edge=new Map(),p=Int32Array.from({length:T},(_,i)=>i),f=i=>{while(p[i]!==i)i=p[i]=p[p[i]];return i}
   for(let i=0;i<index.length;i++){const a=weld[index[i]],b=weld[index[i%3===2?i-2:i+1]],k=Math.min(a,b)*n+Math.max(a,b),t=(i/3)|0,q=edge.get(k);if(q===undefined)edge.set(k,t);else{if(face[q]===face[t])p[f(q)]=f(t);edge.delete(k)}}
   const size=new Int32Array(T);for(let t=0;t<T;t++)size[f(t)]++
   let flips=0;for(let t=0;t<T;t++)if(size[f(t)]<minimum){flips++;size[f(t)]>0;face[t]|=2}
   for(let t=0;t<T;t++)if(face[t]&2)face[t]=1-(face[t]&1)
   // A rim may not touch itself in a single point. Remove such corners from the fin.
   const deg=new Map();for(let i=0;i<index.length;i++)if(face[(i/3)|0]){const a=weld[index[i]],b=weld[index[i%3===2?i-2:i+1]];deg.set(a*n+b,1)}
   const rim=new Uint8Array(n);for(const k of deg.keys()){const a=Math.floor(k/n),b=k%n;if(!deg.has(b*n+a)){rim[a]++;rim[b]++}}
   for(let t=0;t<T;t++)if(face[t]&&v.some(k=>rim[weld[index[3*t+k]]]>2)){face[t]=0;flips++}
   if(!flips)break
 }
 return face
}
function append(bytes,doc,bin,data,desc,target){const b=Buffer.from(data.buffer,data.byteOffset,data.byteLength),pad=Buffer.alloc((4-b.length%4)%4);doc.bufferViews.push({buffer:0,byteOffset:bin.size,byteLength:b.length,target});bin.list.push(b,pad);bin.size+=b.length+pad.length;return doc.accessors.push({bufferView:doc.bufferViews.length-1,...desc})-1}
function pack(doc,list,size){doc.buffers=[{byteLength:size}];let j=Buffer.from(JSON.stringify(doc));j=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,32)]);const h=Buffer.alloc(20),b=Buffer.alloc(8);h.write('glTF');h.writeUInt32LE(2,4);h.writeUInt32LE(28+j.length+size,8);h.writeUInt32LE(j.length,12);h.write('JSON',16);b.writeUInt32LE(size);b.write('BIN\0',4);return Buffer.concat([h,j,b,...list])}
function split(bytes,o,S,log){
 const m=load(bytes),{doc,pos,index}=m,n=pos.length/3,weld=S.generatePositionRemap(pos,3)
 let sel
 if(o.bell){let top=-9,R=0;for(let i=0;i<n;i++){top=Math.max(top,pos[3*i+1]);R=Math.max(R,Math.hypot(pos[3*i],pos[3*i+2]))}
   sel=new Uint8Array(n);for(let i=0;i<n;i++)sel[i]=Math.hypot(pos[3*i],pos[3*i+2])>.6*R||pos[3*i+1]>o.cut?1:0;for(let i=0;i<n;i++)sel[i]=sel[weld[i]]}
 else sel=o.select?o.select(m,weld):thinSheet(m,weld,o)
 const face=clean(m,weld,sel,o.minimum??1500),fins=[];for(let t=0;t<face.length;t++)if(face[t])fins.push(index[3*t],index[3*t+1],index[3*t+2])
 if(!fins.length)throw Error('No membrane found')
 // Opacity falls with the distance from the attachment, measured along the surface.
 const inFin=new Uint8Array(n),count=new Map();for(let i=0;i<fins.length;i++){inFin[weld[fins[i]]]=1;const a=weld[fins[i]],b=weld[fins[i%3===2?i-2:i+1]],k=Math.min(a,b)*n+Math.max(a,b);count.set(k,(count.get(k)||0)+1)}
 const dist=new Float32Array(n).fill(1e9),nb=new Map();for(const [k,c] of count){const a=Math.floor(k/n),b=k%n;if(c===1)dist[a]=dist[b]=0;(nb.get(a)||nb.set(a,[]).get(a)).push(b);(nb.get(b)||nb.set(b,[]).get(b)).push(a)}
 let wave=[...nb.keys()].filter(i=>dist[i]===0);while(wave.length){const next=new Set();for(const a of wave)for(const b of nb.get(a)){const d=dist[a]+Math.hypot(pos[3*a]-pos[3*b],pos[3*a+1]-pos[3*b+1],pos[3*a+2]-pos[3*b+2]);if(d<dist[b]-1e-6){dist[b]=d;next.add(b)}}wave=[...next]}
 const color=new Uint8Array(4*n).fill(255);for(let i=0;i<n;i++)if(inFin[weld[i]]){const t=Math.min(1,dist[weld[i]]/o.fade),s=t*t*(3-2*t);color[4*i+3]=Math.min(s>0?254:255,Math.round(255*(o.opacity?1-(1-o.opacity(weld[i]))*s:1-(1-o.alpha)*s)))}
 const bin={list:[m.bin.subarray(0,doc.buffers[0].byteLength)],size:doc.buffers[0].byteLength},a=m.part.attributes,range={min:doc.accessors[a.POSITION].min,max:doc.accessors[a.POSITION].max},P={componentType:5126,type:'VEC3',count:n}
 const body={...a,POSITION:append(0,doc,bin,pos.slice(),{...P,...structuredClone(range)},34962)},web={...a,POSITION:append(0,doc,bin,pos.slice(),{...P,...structuredClone(range)},34962),COLOR_0:append(0,doc,bin,color,{componentType:5121,normalized:true,type:'VEC4',count:n},34962)}
 const ids=append(0,doc,bin,Uint32Array.from(fins),{componentType:5125,type:'SCALAR',count:fins.length},34963)
 m.part.attributes=body;doc.materials.push({...structuredClone(doc.materials[0]),name:'Fin membranes',alphaMode:'BLEND',doubleSided:false});doc.meshes.push({primitives:[{attributes:web,indices:ids,material:1}]});doc.nodes[0].children=[doc.nodes.push({mesh:1})-1]
 if(a.POSITION!==0)throw Error('Accessor 0 must hold the uncut surface')
 log.finTriangles=fins.length/3
 return rejoin(pack(doc,bin.list,bin.size),S,o.inset??.003).out
}
module.exports={FINS,split}
if(require.main===module)(async()=>{
 const {MeshoptSimplifier:S}=await import('meshoptimizer');await S.ready
 for(const slug of process.argv.slice(2))try{const dir=require('./attempt.cjs')(slug),input=fs.readFileSync(path.join(dir,fs.existsSync(path.join(dir,'painted.glb'))?'painted.glb':'colored.glb')),log={slug}
   if(!FINS[slug]){fs.writeFileSync(path.join(dir,'candidate.glb'),input);console.log(slug,'opaque');continue}
   const out=split(input,FINS[slug],S,log);verify(out,false);fs.writeFileSync(path.join(dir,'candidate.glb'),out);console.log(JSON.stringify(log),'body sealed')
 }catch(e){console.log(slug,'FAILED',e.message.slice(0,300));process.exitCode=1}
})()
