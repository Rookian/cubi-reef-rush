// Paints the texture onto the points of a model, so that it can be made lighter without texture cuts in the way.
const {jpegjs}=require('../node_modules/playwright-core/lib/utilsBundle.js'),{save}=require('./repair-fins.cjs')
const widths={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16},code=d=>({Uint8Array:5121,Uint16Array:5123,Uint32Array:5125,Float32Array:5126})[d.constructor.name]
function writer(doc){
 const chunks=[];let size=0;doc.accessors=[];doc.bufferViews=[]
 const view=(d,target)=>{const b=Buffer.from(d.buffer,d.byteOffset,d.byteLength),pad=(4-b.length%4)%4;doc.bufferViews.push({buffer:0,byteOffset:size,byteLength:b.length,...(target?{target}:{})});chunks.push(b,Buffer.alloc(pad));size+=b.length+pad;return doc.bufferViews.length-1}
 return {view,add(d,type,{target,range,normalized}={}){const w=widths[type],a={bufferView:view(d,target),type,count:d.length/w,componentType:code(d)};if(normalized)a.normalized=true
   if(range){a.min=Array(w).fill(Infinity);a.max=Array(w).fill(-Infinity);d.forEach((v,i)=>{a.min[i%w]=Math.min(a.min[i%w],v);a.max[i%w]=Math.max(a.max[i%w],v)})}
   return doc.accessors.push(a)-1},done:()=>save(doc,chunks,size)}
}
const picture=(m,i)=>{const v=m.doc.bufferViews[m.doc.images[i].bufferView],o=v.byteOffset||0;return m.bin.subarray(o,o+v.byteLength)}
function shrink(bytes,side){
 const {width:W,height:H,data}=jpegjs.decode(bytes,{useTArray:true});if(W<=side)return {bytes,W,H,data};const k=W/side,out=Buffer.alloc(side*side*4,255)
 for(let y=0;y<side;y++)for(let x=0;x<side;x++)for(let c=0;c<3;c++){let s=0;for(let v=0;v<k;v++)for(let u=0;u<k;u++)s+=data[4*((y*k+v)*W+x*k+u)+c];out[4*(y*side+x)+c]=s/k/k}
 return {bytes:jpegjs.encode({width:side,height:side,data:out},90).data,W:side,H:side,data:out}
}
function attributes(m,part){const P=m.read(part.attributes.POSITION),N=m.read(part.attributes.NORMAL),U=m.read(part.attributes.TEXCOORD_0),n=P.length/3,A=new Float32Array(5*n);for(let i=0;i<n;i++){A.set(N.subarray(3*i,3*i+3),5*i);A.set(U.subarray(2*i,2*i+2),5*i+3)}return {P,N,U,A,n}}

// A painted surface without texture cuts, so it can become as light as needed.
function painted(m,S,W,mesh,budget,side,joints,color=.03){
 const part=mesh.primitives[0],tex=m.doc.materials[part.material].pbrMetallicRoughness.baseColorTexture,{P,N,U,n}=attributes(m,part),T=shrink(picture(m,m.doc.textures[tex.index].source),side),weld=S.generatePositionRemap(P,3),I=Uint32Array.from(m.read(part.indices),i=>weld[i])
 const linear=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4},C=new Float32Array(3*n),q=new Float32Array(n),M=new Float32Array(3*n)
 for(let i=0;i<n;i++){const x=Math.min(T.W-1,Math.max(0,Math.floor(U[2*i]*T.W))),y=Math.min(T.H-1,Math.max(0,Math.floor(U[2*i+1]*T.H))),k=4*(y*T.W+x),j=weld[i];for(let c=0;c<3;c++){C[3*j+c]+=linear(T.data[k+c]);M[3*j+c]+=N[3*i+c]}q[j]++}
 for(let i=0;i<n;i++)if(q[i]){for(let c=0;c<3;c++)C[3*i+c]/=q[i];const l=Math.hypot(M[3*i],M[3*i+1],M[3*i+2])||1;for(let c=0;c<3;c++)M[3*i+c]/=l}
 const A=new Float32Array(6*n);for(let i=0;i<n;i++){A.set(M.subarray(3*i,3*i+3),6*i);A.set(C.subarray(3*i,3*i+3),6*i+3)}
 let [ids]=S.simplifyWithAttributes(I,P,3,A,6,[.01,.01,.01,color,color,color],null,3*budget,1,["Permissive"])
 let extra0=null;if(joints&&budget>2000&&m.doc.materials[part.material].alphaMode!=='BLEND'){extra0=separate(P,ids);ids=extra0.ids}
 const n0=P.length/3,origin=v=>v<n0?v:extra0.copies[v-n0]
 const used=[...new Set(ids)],at=new Map(used.map((v,i)=>[v,i])),take=(s,w)=>{const d=new s.constructor(used.length*w);used.forEach((v,i)=>{const o=origin(v);d.set(v>=n0&&s===P?extra0.at[v-n0]:s.subarray(o*w,o*w+w),i*w)});return d}
 const extra={};if(joints)for(const name of ['JOINTS_0','WEIGHTS_0']){const id=part.attributes[name];extra[name]=W.add(take(m.read(id),4),'VEC4',{target:34962,normalized:m.doc.accessors[id].normalized})}
 if(joints&&part.attributes.COLOR_0!=null){const a=m.doc.accessors[part.attributes.COLOR_0],w=widths[a.type],s=m.read(part.attributes.COLOR_0),max=a.normalized?(s instanceof Uint8Array?255:65535):1,d=new Float32Array(4*used.length);used.forEach((v,i)=>{v=origin(v);d.set([C[3*v],C[3*v+1],C[3*v+2],w===4?s[4*v+3]/max:1],4*i)});extra.COLOR_0=W.add(d,'VEC4',{target:34962})}
 return {attributes:{COLOR_0:W.add(take(C,3),'VEC3',{target:34962}),...extra,POSITION:W.add(take(P,3),'VEC3',{target:34962,range:true}),NORMAL:W.add(take(M,3),'VEC3',{target:34962})},indices:W.add((used.length>65535?Uint32Array:Uint16Array).from(ids,i=>at.get(i)),'SCALAR',{target:34963}),material:0,count:ids.length/3}
}
// Reducing can press two surfaces together until they share an edge. Give each surface its own points again, a hair apart.
// Returns the faces, and for every added point the point it was copied from and where it lies.
function separate(P,ids){
 const GAP=4e-4,point=i=>[P[3*i],P[3*i+1],P[3*i+2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)}
 let faces=[];for(let i=0;i<ids.length;i+=3)if(ids[i]!==ids[i+1]&&ids[i+1]!==ids[i+2]&&ids[i]!==ids[i+2])faces.push([ids[i],ids[i+1],ids[i+2]])
 // Two equal faces back to back enclose nothing.
 const flat=new Map();faces.forEach((f,i)=>{const k=[...f].sort((a,b)=>a-b).join();(flat.get(k)||flat.set(k,[]).get(k)).push(i)});const gone=new Set(),turn=f=>{const m=f.indexOf(Math.min(...f));return f[(m+1)%3]<f[(m+2)%3]}
 for(const l of flat.values()){const a=l.filter(i=>turn(faces[i])),b=l.filter(i=>!turn(faces[i]));while(a.length&&b.length){gone.add(a.pop());gone.add(b.pop())}}faces=faces.filter((_,i)=>!gone.has(i))
 const copies=[],at=[];let next=P.length/3;const place=i=>i<P.length/3?point(i):at[i-P.length/3],root=i=>i<P.length/3?i:copies[i-P.length/3]
 const taken=new Set();for(const f of faces)for(const v of f)taken.add(Math.fround(P[3*v])+','+Math.fround(P[3*v+1])+','+Math.fround(P[3*v+2]))
 // No two points may land on the same spot, or the surfaces would touch again.
 const make=(from,p)=>{let k;while(taken.has(k=p.map(Math.fround).join()))p=[p[0]+3.1e-5,p[1]-2.3e-5,p[2]+1.7e-5];taken.add(k);copies.push(root(from));at.push(p);return next++}
 for(let round=0;round<10;round++){
   const edges=new Map();faces.forEach((f,i)=>{for(let k=0;k<3;k++){const a=f[k],b=f[(k+1)%3],q=Math.min(a,b)+','+Math.max(a,b);(edges.get(q)||edges.set(q,[]).get(q)).push([i,a<b])}})
   const partner=new Map(),bad=[];for(const [q,l] of edges){if(l.length===2){partner.set(q,[[l[0][0],l[1][0]]]);continue}
     // Around a shared edge, every face belongs to the one that closes the solid behind it.
     const [a,b]=q.split(',').map(Number),e=unit(sub(place(b),place(a))),dir=([i])=>{const c=faces[i].find(v=>v!==a&&v!==b),d=sub(place(c),place(a)),s=dot(d,e);return unit([d[0]-s*e[0],d[1]-s*e[1],d[2]-s*e[2]])},x=dir(l[0]),y=cross(e,x),angle=l.map(o=>{const d=dir(o);return Math.atan2(dot(d,y),dot(d,x))}),free=new Set(l.map((_,i)=>i)),pairs=[]
     l.forEach((o,i)=>{if(!o[1]||!free.has(i))return;let best=-1,near=9;for(const j of free)if(!l[j][1]){let t=(angle[i]-angle[j])%(2*Math.PI);if(t<0)t+=2*Math.PI;if(t<near){near=t;best=j}}if(best>=0){free.delete(i);free.delete(best);pairs.push([o[0],l[best][0]])}});partner.set(q,pairs);if(l.length>2)bad.push([q,pairs])}
   if(!bad.length)break
   if(round%2===0){
     // Faces around a point that hang together keep it, every other group gets a copy.
     const touched=new Set(bad.flatMap(([q])=>q.split(',').map(Number))),around=new Map();faces.forEach((f,i)=>f.forEach(v=>{if(touched.has(v))(around.get(v)||around.set(v,[]).get(v)).push(i)}))
     const change=[];for(const [v,l] of around){const up=new Map(l.map(i=>[i,i])),find=i=>{while(up.get(i)!==i)i=up.get(i);return i};for(const i of l)for(const w of faces[i])if(w!==v)for(const [a,b] of partner.get(Math.min(v,w)+','+Math.max(v,w)))if(up.has(a)&&up.has(b))up.set(find(a),find(b))
       const groups=new Map();for(const i of l)(groups.get(find(i))||groups.set(find(i),[]).get(find(i))).push(i);let first=true;for(const g of groups.values()){if(first){first=false;continue}const n=[0,0,0];for(const i of g){const [a,b,c]=faces[i].map(place),m=cross(sub(b,a),sub(c,a));for(let k=0;k<3;k++)n[k]+=m[k]}const u=unit(n),p=place(v);change.push([g,v,make(v,p.map((x,k)=>x-u[k]*GAP*(1+.13*(copies.length%5))))])}}
     for(const [g,v,w] of change)for(const i of g)faces[i]=faces[i].map(x=>x===v?w:x)
   }else{
     // Pinched at both ends: each pair gets its own middle point.
     const cut=new Map();for(const [q,pairs] of bad){const [a,b]=q.split(',').map(Number);pairs.slice(1).forEach(pair=>{const n=[0,0,0];for(const i of pair){const [x,y,z]=faces[i].map(place),m=cross(sub(y,x),sub(z,x));for(let k=0;k<3;k++)n[k]+=m[k]}const u=unit(n),A=place(a),B=place(b),w=make(a,A.map((x,k)=>(x+B[k])/2-u[k]*GAP));for(const i of pair)(cut.get(i)||cut.set(i,[]).get(i)).push([a,b,w])})}
     const add=[];for(const [i,list] of cut){let parts=[faces[i]];for(const [a,b,w] of list)parts=parts.flatMap(f=>{const k=[0,1,2].find(k=>(f[k]===a&&f[(k+1)%3]===b)||(f[k]===b&&f[(k+1)%3]===a));return k===undefined?[f]:[[f[k],w,f[(k+2)%3]],[w,f[(k+1)%3],f[(k+2)%3]]]});faces[i]=parts[0];add.push(...parts.slice(1))}faces.push(...add)
   }
 }
 return {ids:Uint32Array.from(faces.flat()),copies,at}
}
module.exports={separate,writer,picture,shrink,attributes,painted,widths}
