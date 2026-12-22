// Barracuda: Meshy left out the small pair of belly fins that the sheet shows. They are copied from the model's own side fins,
// smaller and turned down, and sit in the belly with a closed root. Local and free.
// Usage from cubi-v2: node tools/belly-fins.cjs <in.glb> <out.glb>   The rest of the model keeps its points and pictures.
const fs=require('node:fs'),{open,save,verify}=require('./repair-fins.cjs')
const CUT=.07,SIZE=.62,TURN=.95,ROOT=[.016,-.066,.452]
const [from,to]=process.argv.slice(2),m=open(fs.readFileSync(from)),{doc,read,bin}=m,prim=doc.meshes[0].primitives[0],at=prim.attributes
const P=Float32Array.from(read(at.POSITION)),N=Float32Array.from(read(at.NORMAL)),U=Float32Array.from(read(at.TEXCOORD_0)),I=Uint32Array.from(read(prim.indices))
const pos=[...[]],nor=[],uv=[],idx=[],log=[],n=P.length/3
for(const s of [1,-1]){
 const inFin=i=>P[3*i]*s>CUT&&P[3*i+1]<.02&&P[3*i+2]>.25&&P[3*i+2]<.6,lookup=new Map(),tri=[]
 for(let k=0;k<I.length;k+=3){const t=[I[k],I[k+1],I[k+2]];if(t.every(inFin))tri.push(t)}
 // Only the largest connected piece.
 const key=i=>P[3*i]+','+P[3*i+1]+','+P[3*i+2],up=new Map(),find=a=>{while(up.get(a)!==a){up.set(a,up.get(up.get(a)));a=up.get(a)}return a};for(const t of tri)for(const i of t)if(!up.has(key(i)))up.set(key(i),key(i));for(const t of tri){up.set(find(key(t[1])),find(key(t[0])));up.set(find(key(t[2])),find(key(t[0])))}
 const size=new Map();for(const t of tri){const r=find(key(t[0]));size.set(r,(size.get(r)||0)+1)}const main=[...size].sort((a,b)=>b[1]-a[1])[0][0],use=tri.filter(t=>find(key(t[0]))===main)
 // The open edge at the root, in order.
 const edges=new Map(),ids=new Map();for(const t of use)for(let j=0;j<3;j++){const a=key(t[j]),b=key(t[(j+1)%3]);ids.set(a,t[j]);if(edges.has(b+'|'+a))edges.delete(b+'|'+a);else edges.set(a+'|'+b,[a,b])}
 const c=[0,0,0];for(const [a] of edges.values())for(let k=0;k<3;k++)c[k]+=P[3*ids.get(a)+k]/edges.size
 const co=Math.cos(TURN),si=Math.sin(TURN)*-s,place=(x,y,z,w)=>[x*co-y*si,x*si+y*co,z].map((v,k)=>w?v*SIZE+[ROOT[0]*s,ROOT[1],ROOT[2]][k]:v)
 const put=(i)=>{if(lookup.has(i))return lookup.get(i);const q=n+pos.length/3;lookup.set(i,q);pos.push(...place(P[3*i]-c[0],P[3*i+1]-c[1],P[3*i+2]-c[2],1));nor.push(...place(N[3*i],N[3*i+1],N[3*i+2]));uv.push(U[2*i],U[2*i+1]);return q}
 for(const t of use)idx.push(...t.map(put))
 // Close the root inside the belly.
 const mid=n+pos.length/3,first=ids.get([...edges.values()][0][0]);pos.push(...[ROOT[0]*s,ROOT[1],ROOT[2]]);nor.push(...place(-s,0,0));uv.push(U[2*first],U[2*first+1]);for(const [a,b] of edges.values())idx.push(put(ids.get(b)),put(ids.get(a)),mid)
 log.push({side:s,triangles:use.length,ring:edges.size,root:c.map(v=>+v.toFixed(3))})
}
const join=(a,b)=>{const o=new a.constructor(a.length+b.length);o.set(a);o.set(b,a.length);return o},fresh=new Map([[at.POSITION,join(P,pos)],[at.NORMAL,join(N,nor)],[at.TEXCOORD_0,join(U,uv)],[prim.indices,join(I,idx)]]),chunks=[];let size=0
const byView=new Map([...fresh].map(([a,d])=>[doc.accessors[a].bufferView,[a,d]]))
doc.bufferViews.forEach((v,i)=>{const f=byView.get(i),b=f?Buffer.from(f[1].buffer):bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength),pad=(4-b.length%4)%4;v.byteOffset=size;v.byteLength=b.length;chunks.push(b,Buffer.alloc(pad));size+=b.length+pad})
for(const [a,d] of fresh){const w={SCALAR:1,VEC2:2,VEC3:3}[doc.accessors[a].type];doc.accessors[a].count=d.length/w;if(doc.accessors[a].min){doc.accessors[a].min=Array(w).fill(1e9);doc.accessors[a].max=Array(w).fill(-1e9);for(let i=0;i<d.length;i++){doc.accessors[a].min[i%w]=Math.min(doc.accessors[a].min[i%w],d[i]);doc.accessors[a].max[i%w]=Math.max(doc.accessors[a].max[i%w],d[i])}}}
const out=save(doc,chunks,size);verify(out,false);fs.writeFileSync(to,out);console.log(JSON.stringify(log),'closed')
