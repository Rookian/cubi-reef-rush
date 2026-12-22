// Two faults that only show under light or in motion. Local and free, writes trial copies only.
//   Eyes: old relief left in the normal map draws threads across a smooth eyeball. In game files the shrunken paint
//         also bleeds across texture cuts. Relief and gloss are evened out, and paint is extended past the cuts.
//   Fins: the solid body ends in a stump inside each clear fin. Its edge shines through as a curved line once the fin
//         bends or is seen from behind. The fin stays solid until it is past the stump and fades after that.
// Usage from cubi-v2: node tools/polish-surface.cjs <slug> <studio|swim|game>...   Writes work/trials/<slug>/<stage>-polished.glb
// Shape, UVs, skinning and animation are untouched. Only shading normals on the eyeball, eye textures and fin opacity change.
const fs=require('node:fs'),path=require('node:path'),{jpegjs}=require('../node_modules/playwright-core/lib/utilsBundle.js'),{root}=require('./history.cjs'),{EYES,gaze}=require('./repaint-eyes.cjs')
const smooth=(a,b,x)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u)}
const TYPE={5120:[1,'readInt8',127],5121:[1,'readUInt8',255],5122:[2,'readInt16LE',32767],5123:[2,'readUInt16LE',65535],5125:[4,'readUInt32LE',1],5126:[4,'readFloatLE',1]},WIDTH={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}
function layout(doc,i){const a=doc.accessors[i],v=doc.bufferViews[a.bufferView],[size,fn,max]=TYPE[a.componentType],w=WIDTH[a.type];return {a,w,size,fn,max:a.normalized?max:1,at:(v.byteOffset||0)+(a.byteOffset||0),step:v.byteStride||w*size}}
function read(doc,bin,i,Out=Float32Array){const l=layout(doc,i),out=new Out(l.a.count*l.w);for(let k=0;k<l.a.count;k++)for(let q=0;q<l.w;q++)out[k*l.w+q]=bin[l.fn](l.at+k*l.step+q*l.size)/l.max;return out}
function polish(bytes,e){
 const end=20+bytes.readUInt32LE(12),doc=JSON.parse(bytes.toString('utf8',20,end)),bin=Buffer.from(bytes.subarray(end+8)),notes=[]
 if((doc.extensionsRequired||[]).length)throw Error('Compressed file, not supported: '+doc.extensionsRequired)
 const prims=doc.meshes.flatMap(m=>m.primitives),body=prims[0],fin=prims.find(p=>doc.materials[p.material].alphaMode==='BLEND'),mat=doc.materials[body.material],source=t=>t==null?null:doc.textures[t.index].source
 const P=read(doc,bin,body.attributes.POSITION),N=read(doc,bin,body.attributes.NORMAL),U=read(doc,bin,body.attributes.TEXCOORD_0),I=read(doc,bin,body.indices,Uint32Array),fresh=new Map()
 if(e?.eye){
  const G=[1,-1].map(s=>gaze(P,N,e,s)),kinds=[['paint',source(mat.pbrMetallicRoughness.baseColorTexture)],['gloss',source(mat.pbrMetallicRoughness.metallicRoughnessTexture)],['relief',source(mat.normalTexture)]].filter(x=>x[1]!=null)
  // Few triangles: the rim of the eye mirrors light in shards, so it loses its gloss there.
  const coarse=I.length<3e5
  // Texture islands: vertices joined by triangles.
  const up=Uint32Array.from({length:P.length/3},(_,i)=>i),find=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i};for(let i=0;i<I.length;i+=3){const a=find(I[i]);up[find(I[i+1])]=a;up[find(I[i+2])]=a}
  const inEye=(x,y,z,nx)=>{const g=G[x>0?0:1],s=x>0?1:-1,oval=Math.hypot((y-e.eye[0])/e.r[0],(z-e.eye[1])/e.r[1]);const far=coarse?1.35:1.08;if(oval>far||x*s<g.top-(coarse?2:1.6)*g.r||nx*s<-.1)return [0,oval];return [smooth(far,far-.1,oval),oval]}
  // Light the eyeball as the round ball it is. Coarse triangles and grooves at the lid otherwise tilt the reflections.
  {const l=layout(doc,body.attributes.NORMAL),put=l.fn.replace('read','write');let turned=0;for(let i=0;i<P.length/3;i++){const x=P[3*i],y=P[3*i+1],z=P[3*i+2],g=G[x>0?0:1],s=x>0?1:-1,oval=Math.hypot((y-e.eye[0])/e.r[0],(z-e.eye[1])/e.r[1]);if(oval>1.02||x*s<g.top-1.6*g.r)continue
   const v=[x-g.c[0],y-g.c[1],z-g.c[2]],d=Math.hypot(...v),w=smooth(.09,.05,Math.abs(d-g.R)/g.r)*smooth(1.02,.96,oval);if(w<=0)continue;const n=[0,1,2].map(c=>N[3*i+c]*(1-w)+w*v[c]/d),h=Math.hypot(...n)||1;for(let c=0;c<3;c++)bin[put](l.max===1?n[c]/h:Math.round(n[c]/h*l.max),l.at+i*l.step+c*l.size);turned++}notes.push('eyeball normals '+turned)}
  for(const [kind,k] of kinds){
   const view=doc.bufferViews[doc.images[k].bufferView],img=jpegjs.decode(bin.subarray(view.byteOffset||0,(view.byteOffset||0)+view.byteLength),{useTArray:true,maxMemoryUsageInMB:2048}),W=img.width,H=img.height,D=img.data
   const chart=new Int32Array(W*H).fill(-1),cover=new Float32Array(W*H),ring=new Float32Array(W*H)
   for(let i=0;i<I.length;i+=3){const [A,B,C]=[I[i],I[i+1],I[i+2]],id=find(A),ax=U[2*A]*W-.5,ay=U[2*A+1]*H-.5,bx=U[2*B]*W-.5-ax,by=U[2*B+1]*H-.5-ay,cx=U[2*C]*W-.5-ax,cy=U[2*C+1]*H-.5-ay,det=bx*cy-by*cx;if(Math.abs(det)<1e-12)continue
    const near=[A,B,C].some(j=>Math.hypot((P[3*j+1]-e.eye[0])/e.r[0],(P[3*j+2]-e.eye[1])/e.r[1])<1.6)
    for(let y=Math.max(0,Math.ceil(ay+Math.min(0,by,cy)));y<=Math.min(H-1,ay+Math.max(0,by,cy));y++)for(let x=Math.max(0,Math.ceil(ax+Math.min(0,bx,cx)));x<=Math.min(W-1,ax+Math.max(0,bx,cx));x++){const l=x-ax,j=y-ay,u=(l*cy-j*cx)/det,v=(j*bx-l*by)/det;if(u<-1e-6||v<-1e-6||u+v>1.000001)continue
     const q=y*W+x;chart[q]=id;if(near){const f=(T,n)=>(1-u-v)*T[3*A+n]+u*T[3*B+n]+v*T[3*C+n];[cover[q],ring[q]]=inEye(f(P,0),f(P,1),f(P,2),f(N,0))}}}
   let changed=0
   if(kind!=='paint')for(let q=0;q<W*H;q++)if(cover[q]>0&&(kind==='gloss'||ring[q]<1.08)){changed++;const goal=kind==='relief'?[128,128,255]:[null,coarse?34+176*smooth(.7,.92,ring[q]):34,null];for(let c=0;c<3;c++)if(goal[c]!=null)D[4*q+c]=Math.round(D[4*q+c]+(kind==='relief'?smooth(1.08,.98,ring[q]):cover[q])*(goal[c]-D[4*q+c]))}
   // Repaint the outermost texel of each island in the eye from its inner neighbour, then extend past the cut.
   const done=new Uint8Array(W*H);let front=[];for(let q=0;q<W*H;q++)if(cover[q]>0){const x=q%W,rim=[x?q-1:q,x<W-1?q+1:q,q>=W?q-W:q,q<W*H-W?q+W:q].some(t=>chart[t]!==chart[q]);if(!rim)done[q]=1}
   for(let q=0;q<W*H;q++)if(done[q])front.push(q)
   // The gap between two islands is shared: texels at least as near to paint outside the eye keep their colour. Otherwise eye paint shows as specks there.
   const theirs=new Uint8Array(W*H);{const mine=new Uint8Array(W*H);let a=[],b=[];for(let q=0;q<W*H;q++)if(chart[q]>=0)(cover[q]>0?b:a).push(q);const grow=(L,M)=>{const o=[];for(const q of L){const x=q%W;for(let j=-W;j<=W;j+=W)for(let i=-1;i<=1;i++){const t=q+i+j;if(x+i<0||x+i>=W||t<0||t>=W*H||chart[t]>=0||mine[t]||theirs[t])continue;M[t]=1;o.push(t)}}return o};for(let n=0;n<11;n++){a=grow(a,theirs);b=grow(b,mine)}}
   for(let s=0;s<10;s++){const next=[];for(const q of front)for(const t of [q-1,q+1,q-W,q+W])if(t>=0&&t<W*H&&!done[t]&&(chart[t]<0&&!theirs[t]||cover[t]>0&&chart[t]===chart[q])){done[t]=1;D.copyWithin(4*t,4*q,4*q+3);changed++;next.push(t)}front=next}
   fresh.set(k,jpegjs.encode({data:Buffer.from(D.buffer,D.byteOffset,D.length),width:W,height:H},95).data);notes.push(kind+' '+W+'px, '+changed+' texels')
  }
 }
 if(fin?.attributes.COLOR_0!=null){
  const F=read(doc,bin,fin.attributes.POSITION),J=read(doc,bin,fin.indices,Uint32Array),l=layout(doc,fin.attributes.COLOR_0);if(l.w!==4)throw Error('Fin colors without alpha')
  const key=(T,i)=>Math.round(T[3*i]*2e5)+','+Math.round(T[3*i+1]*2e5)+','+Math.round(T[3*i+2]*2e5),solid=new Set();for(let i=0;i<P.length/3;i++)solid.add(key(P,i))
  const ids=new Map(),of=new Uint32Array(F.length/3),pos=[],joint=[];for(let i=0;i<of.length;i++){const k=key(F,i);let n=ids.get(k);if(n==null){n=ids.size;ids.set(k,n);pos.push([F[3*i],F[3*i+1],F[3*i+2]]);joint.push(solid.has(k))}of[i]=n}
  const n=pos.length,next=Array.from({length:n},()=>[]),up=Uint32Array.from({length:n},(_,i)=>i),find=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i},alpha=new Float32Array(n).fill(1)
  for(let i=0;i<J.length;i+=3){const t=[of[J[i]],of[J[i+1]],of[J[i+2]]];for(let a=0;a<3;a++){const p=t[a],q=t[(a+1)%3];next[p].push(q);next[q].push(p);up[find(p)]=find(q)}}
  const val=i=>bin[l.fn](l.at+i*l.step+3*l.size)/l.max;for(let i=0;i<of.length;i++)alpha[of[i]]=Math.min(alpha[of[i]],val(i))
  // Distance from the joint along the fin.
  const dist=new Float64Array(n).fill(Infinity),B=[];const push=(d,i)=>(B[Math.floor(d/.002)]??=[]).push(i);for(let i=0;i<n;i++)if(joint[i]){dist[i]=0;push(0,i)}
  for(let b=0;b<B.length;b++)if(B[b])for(let h=0;h<B[b].length;h++){const i=B[b][h];if(Math.floor(dist[i]/.002)<b)continue;for(const t of next[i]){const d=dist[i]+Math.hypot(pos[i][0]-pos[t][0],pos[i][1]-pos[t][1],pos[i][2]-pos[t][2]);if(d<dist[t]-1e-9){dist[t]=d;push(d,t)}}}
  const parts=new Map();for(let i=0;i<n;i++){const r=find(i);let p=parts.get(r);if(!p)parts.set(r,p={count:0,joint:[],reach:0,low:1,c:[0,0,0]});p.count++;if(joint[i])p.joint.push(i);if(dist[i]<Infinity)p.reach=Math.max(p.reach,dist[i]);p.low=Math.min(p.low,alpha[i]);for(let c=0;c<3;c++)p.c[c]+=pos[i][c]}
  for(const p of parts.values()){if(p.joint.length<4||p.reach<.01)continue
   // Thickness of the stump. The joint is a flat loop: its middle principal spread is the thickness, the smallest is just the cut.
   const J3=p.joint.map(k=>pos[k]),m=[0,1,2].map(c=>J3.reduce((a,v)=>a+v[c],0)/J3.length),C=[0,1,2].map(a=>[0,1,2].map(b=>J3.reduce((q,v)=>q+(v[a]-m[a])*(v[b]-m[b]),0)/J3.length))
   for(let r=0;r<30;r++)for(const [a,b] of [[0,1],[0,2],[1,2]]){if(Math.abs(C[a][b])<1e-14)continue;const h=.5*Math.atan2(2*C[a][b],C[a][a]-C[b][b]),co=Math.cos(h),si=Math.sin(h);for(let k=0;k<3;k++){const x=C[k][a],y=C[k][b];C[k][a]=co*x+si*y;C[k][b]=co*y-si*x}for(let k=0;k<3;k++){const x=C[a][k],y=C[b][k];C[a][k]=co*x+si*y;C[b][k]=co*y-si*x}}
   const thick=2.83*Math.sqrt(Math.max(0,[C[0][0],C[1][1],C[2][2]].sort((a,b)=>a-b)[1]))
   p.thick=thick;p.hold=Math.min(1.8*thick+.015,.5*p.reach);p.full=p.low>=.78;p.leak=0;for(let i=0;i<n;i++)if(find(i)===find(p.joint[0])&&Math.abs(dist[i]-1.2*thick)<.12*thick+.004)(p.seen??=[]).push(1-alpha[i]);if(p.seen?.length){p.seen.sort((a,b)=>a-b);p.leak=p.seen[p.seen.length>>1]}}
  let changed=0;for(let i=0;i<of.length;i++){const p=parts.get(find(of[i]));if(p.hold==null)continue;const a=val(i),d=dist[of[i]],keep=p.full?1:1-smooth(p.hold,p.hold+.45*p.reach,d),b=a+(1-a)*keep;if(b>a+1e-4){changed++;const at=l.at+i*l.step+3*l.size;bin[l.fn.replace('read','write')](l.max===1?b:Math.round(b*l.max),at)}}
  for(const p of [...parts.values()].filter(p=>p.hold!=null&&p.count>40).sort((a,b)=>b.count-a.count).slice(0,8))notes.push('fin at '+p.c.map(v=>(v/p.count).toFixed(2))+' reach '+p.reach.toFixed(2)+' stump '+p.thick.toFixed(3)+' shows '+(100*p.leak).toFixed(0)+'%'+(p.full?' kept solid':' solid to '+p.hold.toFixed(3)))
  notes.push('fin vertices changed '+changed+' of '+of.length)
 }
 const chunks=[];let size=0;doc.bufferViews.forEach((v,i)=>{const k=doc.images.findIndex(x=>x.bufferView===i),b=fresh.get(k)??bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength),pad=(4-b.length%4)%4;v.byteOffset=size;v.byteLength=b.length;chunks.push(b,Buffer.alloc(pad));size+=b.length+pad});doc.buffers=[{byteLength:size}]
 let j=Buffer.from(JSON.stringify(doc));j=Buffer.concat([j,Buffer.alloc((4-j.length%4)%4,32)]);const h=Buffer.from(bytes.subarray(0,20)),bh=Buffer.from(bytes.subarray(end,end+8));h.writeUInt32LE(28+j.length+size,8);h.writeUInt32LE(j.length,12);bh.writeUInt32LE(size)
 return {bytes:Buffer.concat([h,j,bh,...chunks]),notes}
}
module.exports={polish,read}
if(require.main===module){const [slug,...stages]=process.argv.slice(2);if(!stages.length)throw Error('Usage: polish-surface.cjs <slug> <studio|swim|game>...')
 for(const s of stages){const r=polish(fs.readFileSync(path.join(root,'assets/characters',slug,s+'.glb')),EYES[slug]),out=path.join(root,'work/trials',slug);fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,s+'-polished.glb'),r.bytes);console.log(slug,s,'\n  '+r.notes.join('\n  '))}}
