// Looks for skin that an animation pulls apart or squashes: edges that grow much longer than in the 3D model.
// node tools/check-stretch.cjs <slug[=file]>...   Default file: work/trials/<slug>/swim-new.glb
const fs=require('node:fs'),path=require('node:path'),THREE=require('three'),{open}=require('./repair-fins.cjs'),root=path.resolve(__dirname,'..')
for(const arg of process.argv.slice(2)){const [slug,file]=arg.split('='),{doc,read}=open(fs.readFileSync(path.resolve(root,file||`work/trials/${slug}/swim-new.glb`))),p=doc.meshes[0].primitives[0],P=read(0),J=read(p.attributes.JOINTS_0),W=read(p.attributes.WEIGHTS_0),I=read(p.indices),n=P.length/3
 const nodes=doc.nodes.map(q=>{const o=new THREE.Object3D();if(q.translation)o.position.fromArray(q.translation);if(q.rotation)o.quaternion.fromArray(q.rotation);if(q.scale)o.scale.fromArray(q.scale);return o});doc.nodes.forEach((q,i)=>q.children?.forEach(c=>nodes[i].add(nodes[c])));const top=new THREE.Object3D();nodes.forEach(q=>{if(!q.parent)top.add(q)})
 const inv=read(doc.skins[0].inverseBindMatrices),joints=doc.skins[0].joints,a=doc.animations[0],tracks=a.channels.filter(c=>c.target.path!=='weights').map(c=>({c,t:read(a.samplers[c.sampler].input),v:read(a.samplers[c.sampler].output)})),end=Math.max(...tracks.map(k=>k.t.at(-1)))
 let worst={r:0},count=0;const bad=new Set(),Q=new Float32Array(3*n),v=new THREE.Vector3(),STEPS=10
 for(let s=0;s<STEPS;s++){const time=end*(s+.37)/STEPS
   for(const {c,t,v:o} of tracks){let i=0;while(i<t.length-2&&t[i+1]<=time)i++;const f=(time-t[i])/(t[i+1]-t[i]||1),q=nodes[c.target.node];if(c.target.path==='rotation'){q.quaternion.fromArray(o,4*i).slerp(new THREE.Quaternion().fromArray(o,4*i+4),f)}else q[c.target.path==='scale'?'scale':'position'].fromArray(o,3*i).lerp(new THREE.Vector3().fromArray(o,3*i+3),f)}
   top.updateMatrixWorld(true);const M=joints.map((j,k)=>new THREE.Matrix4().multiplyMatrices(nodes[j].matrixWorld,new THREE.Matrix4().fromArray(inv,16*k)).elements)
   for(let i=0;i<n;i++){let x=0,y=0,z=0;const a=P[3*i],b=P[3*i+1],c=P[3*i+2];for(let k=0;k<4;k++){const w=W[4*i+k];if(!w)continue;const e=M[J[4*i+k]];x+=w*(e[0]*a+e[4]*b+e[8]*c+e[12]);y+=w*(e[1]*a+e[5]*b+e[9]*c+e[13]);z+=w*(e[2]*a+e[6]*b+e[10]*c+e[14])}Q[3*i]=x;Q[3*i+1]=y;Q[3*i+2]=z}
   for(let k=0;k<I.length;k++){const a=3*I[k],b=3*I[k%3===2?k-2:k+1],l=Math.hypot(P[a]-P[b],P[a+1]-P[b+1],P[a+2]-P[b+2]),m=Math.hypot(Q[a]-Q[b],Q[a+1]-Q[b+1],Q[a+2]-Q[b+2]);if(m>l*1.8&&m-l>.004){bad.add(a);if(m-l>worst.r)worst={r:m-l,at:[P[a],P[a+1],P[a+2]].map(v=>v.toFixed(2)).join(' '),x:(m/l).toFixed(1),s:((s+.37)/STEPS).toFixed(2)}}}
 }
 console.log((slug+' '.repeat(30)).slice(0,30),bad.size?`stretched points ${bad.size}, worst +${worst.r.toFixed(3)} (${worst.x}x) at ${worst.at} time ${worst.s}`:'ok')
}
