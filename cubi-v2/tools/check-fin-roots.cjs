// For exports that intentionally share vertices at the body/web boundary.
const fs=require('node:fs')
function check(bytes){
 const len=bytes.readUInt32LE(12),doc=JSON.parse(bytes.toString('utf8',20,20+len))
 const types={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}
 function read(i,width){
   const a=doc.accessors[i],v=doc.bufferViews[a.bufferView]
   if(v.byteStride||a.sparse)throw Error('Requires packed accessors')
   return new types[a.componentType](bytes.buffer,bytes.byteOffset+28+len+(v.byteOffset||0)+(a.byteOffset||0),a.count*width)
 }
 const vertices=new Map()
 // Eyelids are a loose part and have no attachment.
 const [body,web]=doc.meshes.filter(m=>doc.materials?.[m.primitives[0].material]?.name!=='Eyelids').map(m=>{
   const p=m.primitives[0],a=p.attributes,idx=read(p.indices,1)
   const pos=read(a.POSITION,3),j=read(a.JOINTS_0,4),w=read(a.WEIGHTS_0,4)
   const keys=new Map(),edges=new Map()
   function key(i){
     if(!keys.has(i)){
       const k=[...pos.subarray(3*i,3*i+3),...j.subarray(4*i,4*i+4),...w.subarray(4*i,4*i+4)].join(',')
       if(!vertices.has(k))vertices.set(k,vertices.size)
       keys.set(i,vertices.get(k))
     }
     return keys.get(i)
   }
   for(let i=0;i<idx.length;i++){
     const a=key(idx[i]),b=key(idx[i%3===2?i-2:i+1])
     const edge=a<b?a+','+b:b+','+a
     edges.set(edge,(edges.get(edge)||0)+1)
   }
   return edges
 })
 let rim=0,unmatched=0
 for(const [e,count] of web){
   if(count>2)throw Error('Non-manifold web')
   if(count===1){rim++;if(body.get(e)!==2)unmatched++}
 }
 if(!rim||unmatched)throw Error(unmatched+' unmatched of '+rim+' boundary edges')
 return rim
}
module.exports=check
if(require.main===module)for(const path of process.argv.slice(2))console.log(path,check(fs.readFileSync(path)))
