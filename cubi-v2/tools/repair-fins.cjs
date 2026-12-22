// Rejoin fin membranes to the opaque body so no gap can open at the attachment.
// Usage from cubi-v2: node tools/repair-fins.cjs <slug> [studio] [swim] [game]
// Reads active models, writes only to work/trials/<slug>/. Install with tools/model.cjs.
// "game" is always rebuilt from the repaired animation and keeps the current game textures.
const fs=require('node:fs'),path=require('node:path')
const inspect=require('../.agents/skills/reef-character-3d/scripts/check-body.cjs')
const checkRoots=require('./check-fin-roots.cjs')
const {root}=require('./history.cjs')
const types={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}
// Hidden cap depth, in model units (body length is about 2). Very thin fins need none,
// because an inset cap would emerge through the opposite face.
const INSET=.006,THIN=['trumpetfish']
const widths={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}

function open(bytes){
 bytes=Buffer.from(bytes)
 const len=bytes.readUInt32LE(12),doc=JSON.parse(bytes.toString('utf8',20,20+len)),bin=bytes.subarray(28+len)
 const read=i=>{
   const a=doc.accessors[i],v=doc.bufferViews[a.bufferView]
   if(v.byteStride||a.sparse)throw Error('Requires packed accessors')
   return new types[a.componentType](bin.buffer,bin.byteOffset+(v.byteOffset||0)+(a.byteOffset||0),a.count*widths[a.type])
 }
 return {bytes,doc,bin,read}
}
function save(doc,chunks,size){
 doc.buffers=[{byteLength:size}]
 let json=Buffer.from(JSON.stringify(doc));json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)])
 const head=Buffer.alloc(20),bin=Buffer.alloc(8)
 head.write('glTF');head.writeUInt32LE(2,4);head.writeUInt32LE(28+json.length+size,8)
 head.writeUInt32LE(json.length,12);head.write('JSON',16)
 bin.writeUInt32LE(size);bin.write('BIN\0',4)
 return Buffer.concat([head,json,bin,...chunks])
}
function verify(out,skinned){
 const r=inspect(out,0)
 if(r.open||r.nonManifold||r.winding||r.collapsed||r.seamWeights)throw Error('Invalid body '+JSON.stringify(r))
 return skinned?checkRoots(out):null
}

// Accessor 0 of every studio and swim export is the uncut surface. Body and web index the same vertices.
function rejoin(input,S,inset=INSET){
 const model=open(input),{doc,read}=model
 const [skin,web]=doc.meshes.map(m=>m.primitives[0].attributes)
 const raw=read(0),shell=read(skin.POSITION),membrane=read(web.POSITION),normal=read(web.NORMAL)
 const faces=read(doc.meshes[1].primitives[0].indices)
 if(shell.length!==raw.length||membrane.length!==raw.length||skin.POSITION===0)throw Error('Expected a shared vertex layout')
 const weld=S.generatePositionRemap(raw,3),edges=new Map(),inWeb=new Uint8Array(weld.length),isRim=new Uint8Array(weld.length)
 for(let i=0;i<faces.length;i++){
   const a=weld[faces[i]],b=weld[faces[i%3===2?i-2:i+1]],k=Math.min(a,b)*weld.length+Math.max(a,b)
   edges.set(k,(edges.get(k)||0)+1);inWeb[a]=1
 }
 for(const [k,n] of edges)if(n===1){isRim[Math.floor(k/weld.length)]=1;isRim[k%weld.length]=1}
 // Group each fin with its own ring, since a cap may only span its own opening.
 const parent=Int32Array.from(weld,(_,i)=>i),find=i=>{while(parent[i]!==i)i=parent[i]=parent[parent[i]];return i}
 for(let i=0;i<faces.length;i+=3){const p=find(weld[faces[i]]);for(let k=1;k<3;k++)parent[find(weld[faces[i+k]])]=p}
 const rings=new Map()
 for(let i=0;i<weld.length;i++)if(isRim[i]&&weld[i]===i){const p=find(i);if(!rings.has(p))rings.set(p,[]);rings.get(p).push(raw[3*i],raw[3*i+1],raw[3*i+2])}
 // Hidden cap: average the ring points around each covered vertex. The result stays within
 // the opening and follows curved tails. The inset keeps facets from piercing the web between rays.
 function cap(i){
   const ring=rings.get(find(i));let total=0,x=0,y=0,z=0
   if(!ring)throw Error('Fin without attachment')
   for(let k=0;k<ring.length;k+=3){
     const d=(raw[3*i]-ring[k])**2+(raw[3*i+1]-ring[k+1])**2+(raw[3*i+2]-ring[k+2])**2,w=1/(d*d+1e-14)
     total+=w;x+=w*ring[k];y+=w*ring[k+1];z+=w*ring[k+2]
   }
   return [x/total,y/total,z/total]
 }
 const rim=new Set();let weightShift=0
 for(let i=0;i<weld.length;i++){
   const k=3*i,w=weld[i],covered=inWeb[w]&&!isRim[w]
   for(let c=k;c<k+3;c++)membrane[c]=raw[c]
   if(isRim[w])rim.add(i)
   if(!covered)for(let c=k;c<k+3;c++)shell[c]=raw[c]
   else if(w===i)shell.set(cap(i).map((v,c)=>v-inset*normal[k+c]),k)
   else for(let c=0;c<3;c++)shell[k+c]=shell[3*w+c]
 }
 if(skin.JOINTS_0!=null){
   const [bj,bw,wj,ww]=[skin.JOINTS_0,skin.WEIGHTS_0,web.JOINTS_0,web.WEIGHTS_0].map(read)
   for(const i of rim){
     const s=4*weld[i],m=new Map()
     for(let c=0;c<4;c++){m.set(bj[4*i+c],(m.get(bj[4*i+c])||0)+bw[4*i+c]);m.set(wj[s+c],(m.get(wj[s+c])||0)-ww[s+c])}
     weightShift=Math.max(weightShift,...[...m.values()].map(Math.abs))
   }
   // One set of weights per ring point, including its UV twins, on both meshes.
   for(const i of rim)for(let c=0;c<4;c++){const s=4*weld[i]+c,t=4*i+c;bj[t]=wj[t]=wj[s];bw[t]=ww[t]=ww[s]}
 }
 for(const [i,data] of [[skin.POSITION,shell],[web.POSITION,membrane]]){
   const a=doc.accessors[i];a.min=[Infinity,Infinity,Infinity];a.max=[-Infinity,-Infinity,-Infinity]
   for(let k=0;k<data.length;k++){a.min[k%3]=Math.min(a.min[k%3],data[k]);a.max[k%3]=Math.max(a.max[k%3],data[k])}
 }
 return {...model,rim,weightShift,out:save(doc,[model.bin],model.bin.length)}
}

function reduce(model,texturesFrom,S,budget){
 const {doc:source,read,rim}=model,doc=structuredClone(source),old=source.accessors,parts=[]
 source.meshes.forEach((mesh,index)=>{
   const part=mesh.primitives[0],a=part.attributes,pos=read(a.POSITION),uv=read(a.TEXCOORD_0),normal=read(a.NORMAL)
   const rgba=a.COLOR_0==null?null:read(a.COLOR_0),attr=new Float32Array(pos.length/3*7)
   for(let i=0;i<pos.length/3;i++){
     attr.set(normal.subarray(3*i,3*i+3),7*i);attr.set(uv.subarray(2*i,2*i+2),7*i+3)
     attr[7*i+5]=rgba?rgba[4*i]/255:1;attr[7*i+6]=rgba?rgba[4*i+3]/255:1
   }
   const indices=Uint32Array.from(read(part.indices)),weld=S.generatePositionRemap(pos,3),locks=new Uint8Array(weld.length)
   for(const i of rim)locks[i]=locks[weld[i]]=1
   for(let attempt=0;;attempt++){
     const [ids,error]=S.simplifyWithAttributes(indices,pos,3,attr,7,[.012,.012,.012,.22,.22,.035,.025],locks,budget[index]*3,.035,['LockBorder','Sparse'])
     const edges=new Map(),bad=new Set()
     for(let i=0;i<ids.length;i++){const p=weld[ids[i]],q=weld[ids[i%3===2?i-2:i+1]],k=Math.min(p,q)*weld.length+Math.max(p,q);edges.set(k,(edges.get(k)||0)+1)}
     for(const [k,n] of edges)if(n>2||!index&&n!==2){bad.add(Math.floor(k/weld.length));bad.add(k%weld.length)}
     if(!bad.size&&Number.isFinite(error)){parts.push({ids,part});break}
     if(attempt===15)throw Error('Simplification left invalid edges')
     for(let i=0;i<indices.length;i+=3)if([0,1,2].some(k=>bad.has(weld[indices[i+k]])))for(let k=0;k<3;k++)locks[weld[indices[i+k]]]=1
     for(let i=0;i<locks.length;i++)locks[i]=locks[weld[i]]
   }
 })
 doc.accessors=[];doc.bufferViews=[];const chunks=[];let size=0
 function view(data,target){
   const bytes=Buffer.from(data.buffer,data.byteOffset,data.byteLength),pad=(4-bytes.length%4)%4
   doc.bufferViews.push({buffer:0,byteOffset:size,byteLength:bytes.length,...(target?{target}:{})})
   chunks.push(bytes,Buffer.alloc(pad));size+=bytes.length+pad;return doc.bufferViews.length-1
 }
 function write(data,desc,target,range){
   const {type,normalized}=desc,w=widths[type],a={bufferView:view(data,target),type,count:data.length/w,componentType:+Object.keys(types).find(k=>data instanceof types[k])}
   if(normalized)a.normalized=true
   if(range){a.min=Array(w).fill(Infinity);a.max=Array(w).fill(-Infinity);data.forEach((v,i)=>{a.min[i%w]=Math.min(a.min[i%w],v);a.max[i%w]=Math.max(a.max[i%w],v)})}
   return doc.accessors.push(a)-1
 }
 parts.forEach(({ids,part},m)=>{
   const used=[...new Set(ids)],lookup=new Map(used.map((v,i)=>[v,i]))
   if(used.length>65535)throw Error('16-bit index overflow')
   const attributes={}
   for(const [name,id] of Object.entries(part.attributes)){
     const w=widths[old[id].type],s=read(id),d=new s.constructor(used.length*w)
     used.forEach((v,i)=>d.set(s.subarray(v*w,v*w+w),i*w))
     attributes[name]=write(d,old[id],34962,name==='POSITION')
   }
   doc.meshes[m].primitives=[{...part,attributes,indices:write(Uint16Array.from(ids,i=>lookup.get(i)),{type:'SCALAR'},34963)}]
 })
 const copies=new Map(),copy=i=>{if(!copies.has(i))copies.set(i,write(read(i),old[i],undefined,!!old[i].min));return copies.get(i)}
 for(const s of doc.skins||[])s.inverseBindMatrices=copy(s.inverseBindMatrices)
 for(const c of doc.animations||[])for(const s of c.samplers){s.input=copy(s.input);s.output=copy(s.output)}
 const t=open(texturesFrom)
 if(t.doc.images.length!==doc.images.length)throw Error('Texture layout changed')
 doc.images=t.doc.images.map(({bufferView,...image})=>{const v=t.doc.bufferViews[bufferView];return {...image,bufferView:view(t.bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength))}})
 return save(doc,chunks,size)
}

async function main(slug,stages){
 const roster=require('../assets/roster.json')
 if(!Object.values(roster).some(r=>r.slug===slug)||!stages.length||stages.some(s=>!['studio','swim','game'].includes(s)))throw Error('Use a roster slug and studio, swim or game')
 const {MeshoptSimplifier:S}=await import('meshoptimizer');await S.ready
 const active=s=>fs.readFileSync(path.join(root,'assets/characters',slug,s+'.glb'))
 const inset=THIN.includes(slug)?0:INSET
 const dir=path.join(root,'work/trials',slug);fs.mkdirSync(dir,{recursive:true})
 const put=(stage,out)=>{
   const rim=verify(out,stage!=='studio'),file=path.join(dir,stage+'-joined.glb')
   fs.writeFileSync(file,out);console.log(slug,stage,'shared edges',rim??'(static)',out.length,'bytes')
 }
 if(stages.includes('studio'))put('studio',rejoin(active('studio'),S,inset).out)
 if(stages.includes('swim')||stages.includes('game')){
   const m=rejoin(active('swim'),S,inset);console.log(slug,'ring weight adjustment',m.weightShift.toFixed(3))
   if(stages.includes('swim'))put('swim',m.out)
   if(stages.includes('game'))put('game',reduce(m,active('game'),S,[20000,slug==='orange-lined-triggerfish'?12000:8500]))
 }
}
module.exports={rejoin,reduce,verify,open,save}
if(require.main===module)main(process.argv[2],process.argv.slice(3)).catch(e=>{console.error(process.argv[2],e);process.exitCode=1})
