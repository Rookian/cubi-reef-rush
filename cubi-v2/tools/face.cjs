// Blinking eyelids and a gently moving mouth for an existing animation. Local and free.
// Usage from cubi-v2: node tools/face.cjs <slug | slug=path/to/swim.glb>...
// Reads the active animation, writes only work/trials/<slug>/swim-face.glb. Install with tools/model.cjs.
// Eyes come from assets/eyes.json, exceptions for eyes and mouths from assets/faces.json.
// The surface, texture layout and textures of the body stay untouched (see lineage.cjs).
const fs=require('node:fs'),path=require('node:path'),{jpegjs}=require('../node_modules/playwright-core/lib/utilsBundle.js')
const {root}=require('./history.cjs'),{open,save}=require('./repair-fins.cjs')
const LIDS='Eyelids',PHASES=6,U=28,V=8
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)},mix=(a,b,t)=>a+(b-a)*t
const linear=c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4}
const seed=s=>[...s].reduce((h,c)=>(h*31+c.charCodeAt(0))%9973,7)/9973
const load=f=>{const p=path.join(root,'assets',f);return fs.existsSync(p)?JSON.parse(fs.readFileSync(p,'utf8')):{}}

// Append data to a model without touching what is already there.
function writer(model){
 const {doc}=model,chunks=[model.bin];let size=model.bin.length
 if(size%4){const pad=4-size%4;chunks.push(Buffer.alloc(pad));size+=pad}
 return {
   add(data,type,range=false){
     const w={SCALAR:1,VEC3:3,VEC4:4,MAT4:16}[type],bytes=Buffer.from(data.buffer,data.byteOffset,data.byteLength),pad=(4-bytes.length%4)%4
     const a={bufferView:doc.bufferViews.push({buffer:0,byteOffset:size,byteLength:bytes.length})-1,componentType:data instanceof Float32Array?5126:5123,type,count:data.length/w}
     if(range){a.min=Array(w).fill(Infinity);a.max=Array(w).fill(-Infinity);data.forEach((v,i)=>{a.min[i%w]=Math.min(a.min[i%w],v);a.max[i%w]=Math.max(a.max[i%w],v)})}
     chunks.push(bytes,Buffer.alloc(pad));size+=bytes.length+pad;return doc.accessors.push(a)-1
   },
   done:()=>save(doc,chunks,size)
 }
}
const lidNode=doc=>doc.nodes.findIndex(n=>n.name===LIDS)
// The same file without eyelids, for tools that expect only body and membranes. Unused data stays behind.
function strip(bytes){
 const m=open(bytes),{doc}=m,id=lidNode(doc);if(id<0)return bytes
 const mesh=doc.nodes[id].mesh
 if(id!==doc.nodes.length-1||mesh!==doc.meshes.length-1)throw Error('Eyelids must be the last part')
 for(const n of doc.nodes)if(n.children){n.children=n.children.filter(c=>c!==id);if(!n.children.length)delete n.children}
 const material=doc.meshes[mesh].primitives[0].material;if(material===doc.materials.length-1)doc.materials.pop()
 doc.nodes.pop();doc.meshes.pop();for(const a of doc.animations)a.channels=a.channels.filter(c=>c.target.node!==id)
 for(const a of doc.animations){const used=[...new Set(a.channels.map(c=>c.sampler))];a.samplers=used.map(i=>a.samplers[i]);a.channels.forEach(c=>c.sampler=used.indexOf(c.sampler))}
 return save(doc,[m.bin],m.bin.length)
}
// Copy the eyelids of one file onto another version of the same animal.
function carry(from,to){
 const a=open(from),id=lidNode(a.doc);if(id<0)return to
 const part=a.doc.meshes[a.doc.nodes[id].mesh].primitives[0],anim=a.doc.animations[0],s=anim.samplers[anim.channels.find(c=>c.target.node===id).sampler]
 const parent=a.doc.nodes.findIndex(n=>n.children?.includes(id))
 return attach(open(to),{positions:[a.read(part.attributes.POSITION),...part.targets.map(t=>a.read(t.POSITION))],normals:[a.read(part.attributes.NORMAL),...part.targets.map(t=>a.read(t.NORMAL))],
   colors:a.read(part.attributes.COLOR_0),index:a.read(part.indices),times:a.read(s.input),weights:a.read(s.output),parent,offset:a.doc.nodes[id].translation,material:a.doc.materials[part.material]})
}
function attach(model,L){
 const {doc}=model,w=writer(model),copy=x=>new x.constructor(x)
 const material=doc.materials.push(L.material)-1
 const mesh=doc.meshes.push({name:LIDS,weights:Array(PHASES).fill(0),primitives:[{attributes:{POSITION:w.add(copy(L.positions[0]),'VEC3',true),NORMAL:w.add(copy(L.normals[0]),'VEC3'),COLOR_0:w.add(copy(L.colors),'VEC3')},indices:w.add(Uint16Array.from(L.index),'SCALAR'),material,
   targets:L.positions.slice(1).map((p,k)=>({POSITION:w.add(copy(p),'VEC3',true),NORMAL:w.add(copy(L.normals[k+1]),'VEC3')}))}]})-1
 const id=doc.nodes.push({name:LIDS,mesh,translation:L.offset})-1;(doc.nodes[L.parent].children??=[]).push(id)
 const a=doc.animations[0],sampler=a.samplers.push({input:w.add(copy(L.times),'SCALAR',true),output:w.add(copy(L.weights),'SCALAR'),interpolation:'LINEAR'})-1
 a.channels.push({sampler,target:{node:id,path:'weights'}})
 return w.done()
}

// Everything about the resting body that the face needs.
function body(model){
 const {doc,read}=model,part=doc.meshes[0].primitives[0],at=part.attributes,P=read(0),J=read(at.JOINTS_0),W=read(at.WEIGHTS_0),view=doc.bufferViews[doc.images[0].bufferView]
 const joints=doc.skins[0].joints,up=new Map();doc.nodes.forEach((n,i)=>n.children?.forEach(c=>up.set(c,i)))
 const rest=joints.map(j=>{const o=[0,0,0];for(let i=j;joints.includes(i);i=up.get(i)){(doc.nodes[i].translation||o).forEach((v,k)=>o[k]+=v);if(doc.nodes[i].rotation||doc.nodes[i].scale)throw Error('Rest pose with rotation')}return o})
 return {P,N:read(at.NORMAL),T:read(at.TEXCOORD_0),I:read(part.indices),J,W,joints,rest,pic:()=>jpegjs.decode(model.bin.subarray(view.byteOffset||0,(view.byteOffset||0)+view.byteLength),{useTArray:true,maxMemoryUsageInMB:2048})}
}
// The joint that carries the points near a place.
function carrier(B,test,what){
 const sum=new Map();let all=0
 for(let i=0;i<B.P.length/3;i++)if(test(B.P[3*i],B.P[3*i+1],B.P[3*i+2]))for(let k=0;k<4;k++){const w=B.W[4*i+k];if(w){sum.set(B.J[4*i+k],(sum.get(B.J[4*i+k])||0)+w);all+=w}}
 const [best]=[...sum].sort((a,b)=>b[1]-a[1]);if(!best)throw Error('Nothing at the '+what)
 return {joint:best[0],share:best[1]/all}
}
// Height map of the outer surface around M, seen along d. Cells remember the paint.
function relief(B,M,d,u,half,pic){
 const N=140,H=new Float32Array(N*N).fill(-9),C=pic?new Float32Array(N*N*3):null,cell=2*half/N
 const {P,T,I}=B,px=i=>[(P[3*i]-M[0])*u[0]+(P[3*i+2]-M[2])*u[2],P[3*i+1]-M[1],(P[3*i]-M[0])*d[0]+(P[3*i+2]-M[2])*d[2]]
 for(let k=0;k<I.length;k+=3){
   const t=[I[k],I[k+1],I[k+2]];if(t.some(i=>P[3*i]*Math.sign(M[0])<=0||Math.abs(P[3*i]-M[0])>2*half||Math.abs(P[3*i+1]-M[1])>1.2*half||Math.abs(P[3*i+2]-M[2])>2*half))continue
   const [a,b,c]=t.map(px),bx=b[0]-a[0],by=b[1]-a[1],cx=c[0]-a[0],cy=c[1]-a[1],det=bx*cy-by*cx;if(Math.abs(det)<1e-14)continue
   const lo=(q)=>Math.max(0,Math.ceil((Math.min(a[q],b[q],c[q])+half)/cell-.5)),hi=q=>Math.min(N-1,Math.floor((Math.max(a[q],b[q],c[q])+half)/cell-.5))
   for(let y=lo(1);y<=hi(1);y++)for(let x=lo(0);x<=hi(0);x++){
     const X=(x+.5)*cell-half-a[0],Y=(y+.5)*cell-half-a[1],r=(X*cy-Y*cx)/det,s=(Y*bx-X*by)/det;if(r<-.001||s<-.001||r+s>1.001)continue
     const h=a[2]+r*(b[2]-a[2])+s*(c[2]-a[2]),q=y*N+x;if(h<=H[q])continue
     H[q]=h;if(C){const w=[1-r-s,r,s],f=k=>w.reduce((v,e,j)=>v+e*T[2*t[j]+k],0),i=4*(clamp(Math.floor(f(1)*pic.height),0,pic.height-1)*pic.width+clamp(Math.floor(f(0)*pic.width),0,pic.width-1));for(let j=0;j<3;j++)C[3*q+j]=linear(pic.data[i+j])}
   }
 }
 for(let pass=0;pass<N;pass++){let gaps=0;const old=H.slice();for(let q=0;q<H.length;q++)if(old[q]===-9){const x=q%N,y=(q-x)/N,v=[x&&old[q-1],x<N-1&&old[q+1],y&&old[q-N],y<N-1&&old[q+N]].filter(h=>h&&h!==-9);if(v.length)H[q]=Math.min(...v);else gaps++}if(!gaps)break}
 // Open lids rest below this lowered copy.
 const L=H.slice();for(let pass=0;pass<3;pass++){const old=L.slice();for(let y=1;y<N-1;y++)for(let x=1;x<N-1;x++){const q=y*N+x;L[q]=Math.min(old[q],old[q-1],old[q+1],old[q-N],old[q+N])}}
 // Lids glide over a widened, softened copy of the surface, so small edges never poke through.
 for(const widen of [1,1,1,0,0,0,0]){const old=H.slice();for(let y=1;y<N-1;y++)for(let x=1;x<N-1;x++){const q=y*N+x,v=[old[q],old[q-1],old[q+1],old[q-N],old[q+N]];H[q]=widen?Math.max(...v):(2*v[0]+v[1]+v[2]+v[3]+v[4])/6}}
 const at=(a,b,H_=H)=>{const x=clamp((a+half)/cell-.5,0,N-1.001),y=clamp((b+half)/cell-.5,0,N-1.001),i=Math.floor(x),j=Math.floor(y),r=x-i,s=y-j,q=j*N+i;return (1-s)*((1-r)*H_[q]+r*H_[q+1])+s*((1-r)*H_[q+N]+r*H_[q+N+1])}
 // The most typical skin color on one side of the eye: the sample closest to all others.
 const paint=places=>{const p=places.map(([a,b])=>{const x=clamp(Math.floor((a+half)/cell),0,N-1),y=clamp(Math.floor((b+half)/cell),0,N-1);return [...C.subarray(3*(y*N+x),3*(y*N+x)+3)].map(Math.sqrt)}),far=p.map(v=>p.reduce((t,o)=>t+Math.hypot(v[0]-o[0],v[1]-o[1],v[2]-o[2]),0)),mid=p[far.indexOf(Math.min(...far))],like=p.filter(o=>Math.hypot(mid[0]-o[0],mid[1]-o[1],mid[2]-o[2])<.12);return [0,1,2].map(k=>(like.reduce((t,o)=>t+o[k],0)/like.length)**2)}
 return {at,under:(a,b)=>at(a,b,L),paint}
}
// Eyes that stand free as a ball: both lids are shells around that ball. Open lids wait inside it.
function shells(B,e){
 const turn=(e.gaze??32)*Math.PI/180,tilt=(e.lift??0)*Math.PI/180,out=[],colors=[],index=[],pos=Array.from({length:PHASES+1},()=>[]),nor=Array.from({length:PHASES+1},()=>[]),[bx,by,bz]=e.ball,R=e.ball[3],wide=(e.wide??84)*Math.PI/180
 for(const s of [1,-1]){
   const d=[s*Math.cos(turn)*Math.cos(tilt),Math.sin(tilt),Math.sin(turn)*Math.cos(tilt)],u=[-s*Math.sin(turn),0,Math.cos(turn)],v=[-s*Math.cos(turn)*Math.sin(tilt),Math.cos(tilt),-Math.sin(turn)*Math.sin(tilt)],first=pos[0].length/3
   for(const dir of [1,-1]){const skin=(dir>0?e.upper:e.lower).map(linear),from=dir*(e.high??86)*Math.PI/180,meet=(-.16-dir*.006)
     for(let i=0;i<=U;i++)for(let j=0;j<=V;j++){const a=(i/U*2-1)*wide,r=j/V;for(let c=0;c<3;c++)colors.push(clamp(skin[c]*(1-.3*smooth(.8,1,r)),0,1))
       for(let p=0;p<=PHASES;p++){const t=p/PHASES,E=from+(meet-from)*r*t,shown=smooth(0,1/PHASES,t),k=R*mix(.86,1.045-.008*smooth(.92,1,r),shown),q=[Math.cos(E)*Math.cos(a),Math.cos(E)*Math.sin(a),Math.sin(E)],n=[0,1,2].map(c=>q[0]*d[c]+q[1]*u[c]+q[2]*v[c]);pos[p].push(s*bx+k*n[0],by+k*n[1],bz+k*n[2]);nor[p].push(...n)}}}
   for(let g=0;g<2;g++)for(let i=0;i<U;i++)for(let j=0;j<V;j++){const a=first+g*(U+1)*(V+1)+i*(V+1)+j,quad=[a,a+1,a+V+1,a+1,a+V+2,a+V+1],flip=(g===0)===(s<0);index.push(...(flip?quad:[quad[0],quad[2],quad[1],quad[3],quad[5],quad[4]]))}
 }
 const near=carrier(B,(x,y,z)=>Math.hypot(Math.abs(x)-bx,y-by,z-bz)<R*1.05,'eye'),delta=a=>[Float32Array.from(a[0]),...a.slice(1).map(q=>Float32Array.from(q,(x,i)=>x-a[0][i]))]
 return {positions:delta(pos),normals:delta(nor),colors:Float32Array.from(colors),index,joint:near.joint,share:near.share}
}
function lids(B,slug,e){
 if(e.ball)return shells(B,e)
 const pic=B.pic(),turn=(e.gaze??e.turn??32)*Math.PI/180,[ey,ez]=e.eye,[ry,rz]=e.r,R=(ry+rz)/2,k=R/.15,out=[],colors=[],index=[],report=[]
 const pos=Array.from({length:PHASES+1},()=>[]),nor=Array.from({length:PHASES+1},()=>[])
 for(const s of [1,-1]){
   let x0=0;for(let i=0;i<B.P.length;i+=3)if(B.P[i]*s>x0&&Math.hypot((B.P[i+1]-ey)/ry,(B.P[i+2]-ez)/rz)<.3)x0=B.P[i]*s
   if(!x0)throw Error('No surface at the eye')
   const M=[s*x0,ey,ez],flat=relief(B,M,[s,0,0],[0,0,1],2.2*R),d=[s*Math.cos(turn),0,Math.sin(turn)],u=[-s*Math.sin(turn),0,Math.cos(turn)],map=relief(B,M,d,u,2.2*R,pic)
   // The visible edge of the eye, moved from the side view into the plane the eye looks along.
   // Sharks already have a lowered lid. Their blink starts at its edge.
   const line=e.lowered&&require('./revise.cjs').lidLine(slug),drop=(z,y)=>line?Math.min(y,line(ez+z)-ey+.2*ry):y
   const grow=e.grow??1.05,rim=Array.from({length:180},(_,i)=>{const a=i*Math.PI/90,z=rz*grow*Math.cos(a),y=drop(z,ry*grow*Math.sin(a)),x=s*clamp(flat.at(z,y),-1.3*R,R);const a_=x*u[0]+z*u[2];return [a_>0?a_*(1+(e.ahead??0)):a_,y]})
   const lo=Math.min(...rim.map(p=>p[0])),hi=Math.max(...rim.map(p=>p[0])),edge=(a,sign)=>{let best=0,gap=9;for(let i=0;i<180;i++){const p=rim[i],q=rim[(i+1)%180];if((p[1]+q[1])*sign<0||(p[0]-a)*(q[0]-a)>0)continue;const t=Math.abs(q[0]-p[0])<1e-9?0:(a-p[0])/(q[0]-p[0]),y=mix(p[1],q[1],t);if(gap===9||y*sign>best*sign){best=y;gap=0}}return best}
   const first=pos[0].length/3,[near,wide]=e.sample||[1.24,1.6],mx=(lo+hi)/2,tone=[1,-1].map(dir=>paintOf(dir))
   function paintOf(dir){const own=dir>0?e.upper:e.lower;if(own)return own.map(linear);const o=[];for(let i=0;i<24;i++)for(let f=near;f<=wide+1e-6;f+=.06){const a=(.12+.76*i/23)*Math.PI,x=(hi-lo)/2*Math.cos(a)*f,y=ry*Math.sin(a)*f*dir;o.push([mx+x,y])}return map.paint(o)}
   for(const dir of [1,-1])for(let i=0;i<=U;i++){
     const q=clamp(i/U*2-1,-.995,.995),a=mix(lo,hi,(q+1)/2),top=edge(a,1),low=edge(a,-1)
     const from=dir>0?top:low,meet=mix(low,top,e.meet??.34)-dir*.012*R,skin=tone[dir>0?0:1]
     for(let j=0;j<=V;j++){
       const r=j/V;for(let c=0;c<3;c++)colors.push(clamp(skin[c]*(1-.34*smooth(.8,1,r))*(1-.16*smooth(.22,0,r)),0,1))
       for(let p=0;p<=PHASES;p++){
         const t=p/PHASES,y=from+(meet-from)*r*t,shown=smooth(0,.12,r)*smooth(0,1/PHASES,t),h=mix(map.under(a,y),map.at(a,y),shown)+k*((e.lift??.012)-.026*(1-smooth(0,.12,r))-.02*smooth(.9,1,Math.abs(q))-.03*(1-smooth(0,1/PHASES,t))-.003*smooth(.9,1,r))
         pos[p].push(M[0]+a*u[0]+h*d[0],M[1]+y,M[2]+a*u[2]+h*d[2])
         const g=.12*R,da=-(map.at(a+g,y)-map.at(a-g,y))/(2*g),dy=-(map.at(a,y+g)-map.at(a,y-g))/(2*g)-dir*.4*smooth(.85,1,r),n=[u[0]*da+d[0],dy,u[2]*da+d[2]],l=Math.hypot(...n);nor[p].push(n[0]/l,n[1]/l,n[2]/l)
       }
     }
   }
   for(let g=0;g<2;g++)for(let i=0;i<U;i++)for(let j=0;j<V;j++){const a=first+g*(U+1)*(V+1)+i*(V+1)+j,quad=[a,a+1,a+V+1,a+1,a+V+2,a+V+1],flip=(g===0)===(s<0);index.push(...(flip?quad:[quad[0],quad[2],quad[1],quad[3],quad[5],quad[4]]))}
   report.push(x0.toFixed(3))
 }
 const near=carrier(B,(x,y,z)=>Math.hypot((y-ey)/ry,(z-ez)/rz)<1.3&&Math.abs(x)>.5*+report[0],'eye')
 const delta=a=>[Float32Array.from(a[0]),...a.slice(1).map(v=>Float32Array.from(v,(x,i)=>x-a[0][i]))]
 return {positions:delta(pos),normals:delta(nor),colors:Float32Array.from(colors),index,joint:near.joint,share:near.share}
}
// Quick down, short hold, slower up. Two blinks per loop at times that differ between species.
function blinks(slug,length,times=2){
 const at=[0],on=[Array(PHASES).fill(0)],s=seed(slug)
 for(let b=0;b<times;b++){const start=length*(.12+(b+.55*s)/times*.84)
   for(let i=0;i<=PHASES*2;i++){const step=PHASES-Math.abs(i-PHASES);at.push(start+(i<=PHASES?.115*i/PHASES:.16+.17*(i-PHASES)/PHASES));on.push(Array.from({length:PHASES},(_,k)=>+(k+1===step)));if(i===PHASES){at.push(start+.16);on.push(on.at(-1))}}}
 at.push(length);on.push(Array(PHASES).fill(0));return {times:Float32Array.from(at),weights:Float32Array.from(on.flat())}
}

// The gap between the lips on the middle line.
function lips(P){
 const line=new Map();let front=-9;for(let i=0;i<P.length;i+=3)if(Math.abs(P[i])<.012&&P[i+2]>.2){const k=Math.round(P[i+1]/.004);line.set(k,Math.max(line.get(k)??-9,P[i+2]));front=Math.max(front,P[i+2])}
 let best=null;for(const [k,z] of line){if(z<front-.35)continue;let up=[-9],low=[-9];for(let q=1;q<=30;q++){const a=line.get(k+q),b=line.get(k-q);if(a>up[0])up=[a,k+q];if(b>low[0])low=[b,k-q]}const dip=Math.min(up[0],low[0])-z;if(dip>.002&&(!best||dip>best.dip))best={dip,y:k*.004,z,front:low[0],high:up[1]*.004,low:low[1]*.004}}
 return best
}
const JAW=/jaw|(?<![a-z])lip|beak|nip/i
function mouth(model,B,slug,m,w){
 const {doc}=model,a=doc.animations[0],swim=a.channels.map(c=>a.samplers[c.sampler].input),times=model.read(swim.sort((x,y)=>doc.accessors[y].count-doc.accessors[x].count)[0]),length=times.at(-1),n=B.P.length/3
 const beats=Math.max(2,Math.round(length/(m.pace??1.7))),phase=seed(slug)*6.28
 // Slow breaths of changing depth, closed at the start and end of the loop.
 const breath=t=>(.5-.5*Math.cos(2*Math.PI*beats*t/length))*(.72+.28*Math.sin(2*Math.PI*t/length+phase))
 const old=a.channels.filter(c=>c.target.path==='rotation'&&JAW.test(doc.nodes[c.target.node].name||''))
 if(old.length){
   const c=old[0],s=a.samplers[c.sampler],id=B.joints.indexOf(c.target.node),v=model.read(s.output),t=model.read(s.input),angle=Array.from(t,(_,i)=>2*Math.atan2(v[4*i],v[4*i+3])),peak=Math.max(...angle);let reach=0
   for(let i=0;i<n;i++)for(let k=0;k<4;k++)if(B.J[4*i+k]===id)reach=Math.max(reach,B.W[4*i+k]*Math.hypot(B.P[3*i+1]-B.rest[id][1],B.P[3*i+2]-B.rest[id][2]))
   const goal=(m.travel??.020)/reach,own=Math.max(peak,goal);const out=new Float32Array(v.length)
   t.forEach((x,i)=>{const r=Math.max(angle[i]*own/peak,goal*breath(x));out[4*i]=Math.sin(r/2);out[4*i+3]=Math.cos(r/2)})
   a.samplers[c.sampler]={...s,output:w.add(out,'VEC4')};return 'mouth '+(peak*reach*1000).toFixed(0)+' to '+(own*reach*1000).toFixed(0)
 }
 const g={...lips(B.P),...m};if(g.y==null||g.z==null)return 'NO MOUTH FOUND'
 const h=g.gape??Math.max(.012,(g.high-g.low)*.5),len=g.front-g.z,wide=g.wide??9,taper=g.taper??.35
 const lip=z=>g.y+(g.slope||0)*(z-g.z) // the lip line may slope
 const part=(x,y,z)=>smooth(g.z-(g.back??.02),g.z+.7*len,z)*smooth(lip(z)+.15*h,lip(z)-.55*h,y)*smooth(wide,wide*.6,Math.abs(x))*smooth(g.y-taper,g.y-taper*.45,y)*(g.stop?smooth(g.stop,g.stop-.015,z):1)
 const {joint,share}=carrier(B,(x,y,z)=>part(x,y,z)>.5,'mouth'),id=B.joints.length;if(id>255)throw Error('Too many joints')
 let moved=0,reach=0
 for(const mesh of doc.meshes){const at=mesh.primitives[0].attributes;if(at.JOINTS_0==null)continue;const J=model.read(at.JOINTS_0),W=model.read(at.WEIGHTS_0);if(J.length!==4*n)throw Error('Expected a shared vertex layout')
   for(let i=0;i<n;i++){const f=part(B.P[3*i],B.P[3*i+1],B.P[3*i+2]);if(f<.002)continue;let slot=-1;for(let k=0;k<4;k++){if(J[4*i+k]===id)slot=-2;else if(slot===-1&&W[4*i+k]<1e-6)slot=k}
     if(slot===-2)continue;if(slot<0)throw Error('No free influence at the mouth');for(let k=0;k<4;k++)W[4*i+k]*=1-f;J[4*i+slot]=id;W[4*i+slot]=f;moved++;reach=Math.max(reach,f*Math.hypot(B.P[3*i+1]-g.y,B.P[3*i+2]-g.z))}}
 const node=doc.nodes.push({name:'Lower jaw',translation:[0,g.y-B.rest[joint][1],g.z-B.rest[joint][2]].map((v,k)=>k?v:-B.rest[joint][0])})-1,skin=doc.skins[0],old0=model.read(skin.inverseBindMatrices)
 ;(doc.nodes[B.joints[joint]].children??=[]).push(node);skin.joints.push(node)
 skin.inverseBindMatrices=w.add(Float32Array.from([...old0,1,0,0,0,0,1,0,0,0,0,1,0,0,-g.y,-g.z,1]),'MAT4')
 const angle=(g.travel??.020)/reach,out=new Float32Array(4*times.length);times.forEach((t,i)=>{const r=angle*breath(t);out[4*i]=Math.sin(r/2);out[4*i+3]=Math.cos(r/2)})
 a.channels.push({sampler:a.samplers.push({input:w.add(new Float32Array(times),'SCALAR',true),output:w.add(out,'VEC4'),interpolation:'LINEAR'})-1,target:{node,path:'rotation'}})
 return 'new mouth at y '+g.y.toFixed(3)+' z '+g.z.toFixed(3)+' angle '+angle.toFixed(3)+' points '+moved+' share '+share.toFixed(2)
}
function face(bytes,slug){
 const eyes=load('eyes.json')[slug]||{},own=load('faces.json')[slug]||{},model=open(strip(bytes));if(!model.doc.animations?.length)throw Error('Requires an animation')
 const notes=[];let out
 {const B=body(model),w=writer(model);notes.push(own.mouth===false?'mouth unchanged':mouth(model,B,slug,own.mouth||{},w));out=w.done()}
 const e={...eyes,...own.eyes};if(own.eyes===false||!e.eye){notes.push('NO EYES MEASURED');return {out,notes}}
 const m=open(out),B=body(m),L=lids(B,slug,e),clip=m.doc.animations[0],length=Math.max(...clip.samplers.map(s=>m.doc.accessors[s.input].max[0]))
 notes.push('lids on '+m.doc.nodes[B.joints[L.joint]].name+' share '+L.share.toFixed(3))
 out=attach(m,{...L,...blinks(slug,length,own.blinks),parent:B.joints[L.joint],offset:B.rest[L.joint].map(v=>-v),material:{name:LIDS,doubleSided:true,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.5}}})
 return {out,notes,blink:blinks(slug,length,own.blinks).times[8]/length}
}
module.exports={face,strip,carry,lips}
if(require.main===module)for(const job of process.argv.slice(2)){
 const [slug,file]=job.split('=');try{const {out,notes,blink}=face(fs.readFileSync(file||path.join(root,'assets/characters',slug,'swim.glb')),slug),dir=path.join(root,'work/trials',slug);fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'swim-face.glb'),out);console.log(slug.padEnd(27),notes.join(' | '),blink?'closed at '+blink.toFixed(4):'')}catch(e){console.error(slug,e.message);process.exitCode=1}
}
