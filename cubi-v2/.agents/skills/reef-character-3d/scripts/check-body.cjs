// Static inspection of a single body mesh across material and UV boundaries.
const fs = require('node:fs');
const assert = require('node:assert/strict');

function inspect(b, meshIndex=0) {
  assert.equal(b.toString('ascii',0,4),'glTF');
  assert.equal(b.readUInt32LE(4),2);
  assert.equal(b.readUInt32LE(8),b.length);
  const end=20+b.readUInt32LE(12);
  const g=JSON.parse(b.toString('utf8',20,end));
  assert.equal(b.readUInt32LE(end+4),0x004e4942,'Expected embedded binary data');
  function accessor(id,width) {
    const a=g.accessors[id],v=g.bufferViews[a.bufferView];
    assert(!v.buffer && !a.sparse && !v.extensions?.EXT_meshopt_compression,'Unpack the mesh first');
    assert.equal({SCALAR:1,VEC3:3,VEC4:4}[a.type],width);
    const T={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
    assert(T,'Unsupported attribute format');
    const stride=v.byteStride?v.byteStride/T.BYTES_PER_ELEMENT:width;
    const length=(a.count-1)*stride+width;
    assert((a.byteOffset||0)+length*T.BYTES_PER_ELEMENT<=v.byteLength);
    const data=new T(b.buffer,b.byteOffset+end+8+(v.byteOffset||0)+(a.byteOffset||0),length);
    const factor=a.normalized?1/(2**(8*T.BYTES_PER_ELEMENT)-1):1;
    return (i,c=0)=>{
      assert(i>=0 && i<a.count && Number.isInteger(i),'Bad vertex index');
      return data[i*stride+c]*factor;
    };
  }
  const points=new Map(),edges=new Map(),weights=[];
  const r={meshIndex,triangles:0,open:0,nonManifold:0,winding:0,collapsed:0,seamWeights:0};
  for(const part of g.meshes[meshIndex].primitives){
    assert((part.mode??4)===4 && part.indices!=null && !part.extensions?.KHR_draco_mesh_compression,
      'Expected indexed, uncompressed triangles');
    const attrs=part.attributes,pos=accessor(attrs.POSITION,3);
    const index=accessor(part.indices,1),count=g.accessors[part.indices].count;
    assert.equal(count%3,0);
    const joints=Object.keys(attrs).filter(k=>k.startsWith('JOINTS_')).map(k=>
      [accessor(attrs[k],4),accessor(attrs[k.replace('JOINTS','WEIGHTS')],4)]);
    const cache=new Map();
    function weld(i){
      if(cache.has(i))return cache.get(i);
      const xyz=[pos(i),pos(i,1),pos(i,2)];
      assert(xyz.every(Number.isFinite));
      const key=xyz.join(',');
      const influence=new Map();
      for(const [joint,weight] of joints)for(let k=0;k<4;k++){
        const j=joint(i,k),w=weight(i,k);
        if(w>1e-6)influence.set(j,(influence.get(j)||0)+w);
      }
      if(!points.has(key)){
        points.set(key,points.size);
        weights.push(influence);
      }
      const id=points.get(key),ref=weights[id];
      if(ref.size!==influence.size || [...ref].some(([j,w])=>Math.abs((influence.get(j)||0)-w)>1e-5))r.seamWeights++;
      cache.set(i,id);
      return id;
    }
    for(let i=0;i<count;i+=3){
      const ids=[weld(index(i)),weld(index(i+1)),weld(index(i+2))];
      r.triangles++;
      if(new Set(ids).size<3)r.collapsed++;
      for(let k=0;k<3;k++){
        const a=ids[k],c=ids[(k+1)%3];
        const key=Math.min(a,c)+','+Math.max(a,c);
        const edge=edges.get(key)||[0,0];
        edge[0]++;
        edge[1]+=a<c?1:-1;
        edges.set(key,edge);
      }
    }
  }
  assert(r.triangles>0);
  for(const [n,direction] of edges.values()){
    if(n===1)r.open++;
    else if(n!==2)r.nonManifold++;
    else if(direction!==0)r.winding++;
  }
  return {...r,edges:edges.size};
}
if(require.main===module){
  const r=inspect(fs.readFileSync(process.argv[2]),Number(process.argv[3]||0));
  console.log(JSON.stringify(r));
  if(r.open||r.nonManifold||r.winding||r.collapsed||r.seamWeights)process.exitCode=1;
}
module.exports=inspect;
