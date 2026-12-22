// First animation for a species that only has a 3D model. Local and free.
// Usage from cubi-v2: node tools/animate.cjs <slug>...
// Reads the active 3D model, writes only work/trials/<slug>/swim-new.glb. Add eyelids and mouth with tools/face.cjs.
// Surface, texture layout and textures stay byte-identical (see lineage.cjs).
const fs=require('node:fs'),path=require('node:path'),{root}=require('./history.cjs'),{open,save}=require('./repair-fins.cjs')
const {sin,cos,PI,abs,sign,min,max,hypot}=Math,clamp=(x,a,b)=>min(b,max(a,x)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
// Rise, hold and fall inside one loop.
const hold=(t,a,b,c,d)=>smooth(a,b,t)*(1-smooth(c,d,t))

const SPECIES={
 // Glider: slow side to side tail sweeps, wing-like pectorals. Once per loop it opens wide and filters plankton.
 'whale-shark':{
   name:'Slow cruise and plankton feeding',length:16,
   build({P,N,weld,edges}){
     const n=P.length/3,turn=2*PI/16,feed=t=>hold(t,4.6,6.6,10.2,12.2),gulp=t=>feed(t)*(1+.07*sin(turn*12*t))
     // The slit: height and depth of its back edge, and where each lip ends, in slices along the width.
     const C=60,at=i=>min(C-1,Math.round(abs(P[3*i])/.005)),table=f=>{const t=new Float32Array(C).fill(-9);f(t);for(let k=1;k<C;k++)if(t[k]===-9||k>56)t[k]=t[k-1]; // the slit ends at .28
       const o=t.slice();for(let k=0;k<C;k++)t[k]=(o[max(0,k-1)]+2*o[k]+o[min(C-1,k+1)])/4;return t}
     const near=(i,a,b)=>P[3*i+1]>a&&P[3*i+1]<b&&P[3*i+2]>.8&&abs(P[3*i])<.3
     const low=table(t=>{for(let i=0;i<n;i++)if(near(i,-.115,-.09))t[at(i)]=max(t[at(i)],P[3*i+2])}),top=table(t=>{for(let i=0;i<n;i++)if(near(i,-.066,-.045))t[at(i)]=max(t[at(i)],P[3*i+2])})
     const deep=new Float32Array(C).fill(9),back=table(t=>{for(let i=0;i<n;i++)if(near(i,-.09,-.06)&&P[3*i+2]<deep[at(i)]){deep[at(i)]=P[3*i+2];t[at(i)]=P[3*i+2]}}),line=table(t=>{const z=new Float32Array(C).fill(9);for(let i=0;i<n;i++)if(near(i,-.09,-.06)&&P[3*i+2]<z[at(i)]){z[at(i)]=P[3*i+2];t[at(i)]=P[3*i+1]}})
     // 0 at the lip, 1 at the back edge.
     // Toward the corners the slit is a thin pocket. Everything in it counts as inside.
     const pocket=i=>{const k=at(i),x=abs(P[3*i]);return x>.19&&x<.287&&P[3*i+2]>.8&&abs(P[3*i+1]-line[k])<.013?smooth(.010,.026,min(low[k],top[k])-P[3*i+2]):0}
     const depth=i=>max(pocket(i),fold(i)),fold=i=>{const k=at(i),x=abs(P[3*i]),y=P[3*i+1],z=P[3*i+2];if(x>.285||z<.8)return 0;const under=y<line[k];if(under?!(N[3*i+1]>.1&&y>-.105):!(N[3*i+1]<-.1&&y<-.056))return z<back[k]+.004&&y>-.09&&y<-.06?1:0;const lip=under?low[k]:top[k];return clamp((lip-z)/max(.008,lip-back[k]),0,1)}
     const jaw=new Float32Array(n),throat=new Float32Array(n),shade=new Float32Array(n).fill(1),free=new Uint8Array(n)
     for(let i=0;i<n;i++){
       const x=abs(P[3*i]),y=P[3*i+1],z=P[3*i+2],d=depth(i),edge=line[at(i)],below=y<edge?1:0
       const corner=smooth(.262,.30,x),soft=smooth(edge-.008,edge-.085,y)
       jaw[i]=(below*(1-corner)+soft*corner)*smooth(.44,.80,z)*(1-.5*smooth(.06,.30,x)**1.0)
       throat[i]=smooth(.3,1,d)*smooth(.305,.262,x)
       // Dark inside, so the stretched skin of the open mouth reads as a deep throat.
       shade[i]=1-.94*smooth(.12,.55,d)
       free[i]=x>.235&&z>.3?1:0
     }
     // Even out the corners of the mouth along the skin.
     const eye=i=>hypot(P[3*i+1]+.0485,P[3*i+2]-.869)<.03
     for(let round=0;round<140;round++){const sum=new Float32Array(n),c=new Uint16Array(n);for(let k=0;k<edges.length;k+=2){const a=edges[k],b=edges[k+1];sum[a]+=jaw[b];sum[b]+=jaw[a];c[a]++;c[b]++}
       for(let i=0;i<n;i++)if(weld[i]===i&&free[i]&&c[i]&&!eye(i))jaw[i]=.4*jaw[i]+.6*sum[i]/c[i]}
     // The same for the inside, and shade every fold between the lips there.
     for(let i=0;i<n;i++){const k=at(i),x=abs(P[3*i]),y=P[3*i+1],z=P[3*i+2];if(x>.2&&x<.3&&z>.84&&y>-.09&&y<-.058&&abs(N[3*i+1])>.6)shade[i]=min(shade[i],1-.94*smooth(.0,.007,min(low[k],top[k])-z)*smooth(.3,.288,x))}
     for(let round=0;round<30;round++){const sum=new Float32Array(n),c=new Uint16Array(n);for(let k=0;k<edges.length;k+=2){const a=edges[k],b=edges[k+1];sum[a]+=throat[b];sum[b]+=throat[a];c[a]++;c[b]++}
       for(let i=0;i<n;i++)if(weld[i]===i&&c[i]&&abs(P[3*i])>.21&&shade[i]<.6)throat[i]=.5*throat[i]+.5*sum[i]/c[i]}
     for(let i=0;i<n;i++){jaw[i]=eye(i)?0:jaw[weld[i]];throat[i]=throat[weld[i]];shade[i]=shade[weld[i]]}
     const beat=(t,lag)=>sin(turn*4*t-lag),calm=t=>1-.35*feed(t)
     return {
       color:i=>[shade[i],shade[i]**1.25,shade[i]**1.2],
       joints:[
         ['Body',null,[0,-.05,.3]],
         ['Spine','Body',[0,-.05,.02],{r:t=>[0,.050*calm(t)*beat(t,.5),0]}],
         ['Peduncle','Spine',[0,-.04,-.36],{r:t=>[0,.115*calm(t)*beat(t,1.25),0]}],
         ['Caudal','Peduncle',[0,-.035,-.64],{r:t=>[0,.20*calm(t)*beat(t,2.0),0]}],
         ...[-1,1].map(s=>['Pectoral'+s,'Body',[s*.215,-.11,.38],{r:t=>[.035*sin(turn*2*t+.6),0,s*(.085*sin(turn*2*t+s*.1)-.03*feed(t))]}]),
         ['Lower jaw','Body',[0,-.07,.55],{r:t=>[.44*gulp(t)+.010*(1-cos(turn*6*t))*(1-feed(t)),0,0]}],
         ['Throat','Body',[0,-.076,.905],{t:t=>[0,-.085*gulp(t),-.33*gulp(t)],s:t=>[1-.40*feed(t),1+1.5*feed(t),1]}]
       ],
       move:{t:t=>[.012*sin(turn*4*t+.4),.014*sin(turn*2*t),.02*sin(turn*t)],r:t=>[-.055*feed(t)+.012*sin(turn*2*t+.8),-.022*calm(t)*beat(t,-.5),.018*sin(turn*2*t)]},
       weights:i=>{
         const x=abs(P[3*i]),y=P[3*i+1],z=P[3*i+2]
         const fin=smooth(.215,.33,x)*smooth(.56,.46,z)*smooth(-.03,-.075,y)*smooth(.0,.06,z),j=jaw[i],t=throat[i]
         if(fin>0||j>0||t>0||z>.24)return {['Pectoral'+sign(P[3*i]||1)]:fin,'Lower jaw':(1-fin)*j*(1-t),Throat:(1-fin)*t,Body:(1-fin)*(1-j)*(1-t)}
         if(z>-.17){const w=smooth(.24,-.16,z);return {Body:1-w,Spine:w}}
         if(z>-.50){const w=smooth(-.18,-.49,z);return {Spine:1-w,Peduncle:w}}
         const w=smooth(-.52,-.76,z);return {Peduncle:1-w,Caudal:w}
       }
     }
   }
 }
}
const {kit,MOTIONS}=require('./motions.cjs')
for(const [slug,[name,length,make]] of Object.entries(MOTIONS))SPECIES[slug]={name,length,build:g=>make(kit(g,length))}
function quaternion([x,y,z]){const a=cos(x/2),b=cos(y/2),c=cos(z/2),d=sin(x/2),e=sin(y/2),f=sin(z/2);return [d*b*c+a*e*f,a*e*c-d*b*f,a*b*f+d*e*c,a*b*c-d*e*f]}
async function animate(bytes,slug){
 const R=SPECIES[slug];if(!R)throw Error('No animation recipe');const {MeshoptSimplifier:S}=await import('meshoptimizer');await S.ready
 const model=open(bytes),{doc,read}=model;if(doc.skins||doc.meshes.length>2)throw Error('Expected a still body, with or without clear fins')
 const at=doc.meshes[0].primitives[0].attributes,P=read(0),N=read(at.NORMAL),I=read(doc.meshes[0].primitives[0].indices),n=P.length/3,weld=S.generatePositionRemap(P,3),seen=new Set(),edges=[]
 for(let k=0;k<I.length;k++){const a=weld[I[k]],b=weld[I[k%3===2?k-2:k+1]],q=min(a,b)*n+max(a,b);if(!seen.has(q)){seen.add(q);edges.push(a,b)}}
 // Clear parts share the points of the body. Their edges count too, so a tentacle moves as one piece.
 const clear=new Set();if(doc.meshes[1]){const C=read(doc.meshes[1].primitives[0].indices);for(let k=0;k<C.length;k++){const a=weld[C[k]],b=weld[C[k%3===2?k-2:k+1]],q=min(a,b)*n+max(a,b);clear.add(a);if(!seen.has(q)){seen.add(q);edges.push(a,b)}}}
 let pic;const T=read(at.TEXCOORD_0),paint=i=>{if(!pic){const v=doc.bufferViews[doc.images[0].bufferView];pic=require('../node_modules/playwright-core/lib/utilsBundle.js').jpegjs.decode(model.bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength),{useTArray:true,maxMemoryUsageInMB:2048})}const x=clamp(Math.floor(T[2*i]*pic.width),0,pic.width-1),y=clamp(Math.floor(T[2*i+1]*pic.height),0,pic.height-1),q=4*(y*pic.width+x);return [pic.data[q],pic.data[q+1],pic.data[q+2]]}
 // Twins at texture seams share one normal for sorting, so both sides get the same influence.
 const even=new Float32Array(3*n);for(let i=0;i<n;i++)for(let k=0;k<3;k++)even[3*i+k]=N[3*weld[i]+k]
 const B=R.build({P,N:even,weld,edges,clear,paint}),names=B.joints.map(j=>j[0]),J=new Uint8Array(4*n),W=new Float32Array(4*n)
 for(let i=0;i<n;i++){const w=weld[i];if(w!==i){J.set(J.subarray(4*w,4*w+4),4*i);W.set(W.subarray(4*w,4*w+4),4*i);continue}
   const e=Object.entries(B.weights(i)).filter(q=>q[1]>1e-4).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=e.reduce((s,q)=>s+q[1],0);if(!(sum>.2))throw Error('Point without influence');e.forEach(([name,v],k)=>{const id=names.indexOf(name);if(id<0)throw Error('Unknown joint '+name);J[4*i+k]=id;W[4*i+k]=v/sum})}
 const chunks=[model.bin];let size=model.bin.length;const add=(data,type,range)=>{const w={SCALAR:1,VEC3:3,VEC4:4,MAT4:16}[type],b=Buffer.from(data.buffer,data.byteOffset,data.byteLength),pad=(4-b.length%4)%4,a={bufferView:doc.bufferViews.push({buffer:0,byteOffset:size,byteLength:b.length})-1,componentType:data instanceof Float32Array?5126:5121,type,count:data.length/w};if(range){a.min=[Math.min(...data)];a.max=[Math.max(...data)]}chunks.push(b,Buffer.alloc(pad));size+=b.length+pad;return doc.accessors.push(a)-1}
 if(size%4)throw Error('Unaligned data')
 if(B.color){const C=new Uint8Array(4*n);for(let i=0;i<n;i++){const c=B.color(weld[i]);for(let k=0;k<3;k++)C[4*i+k]=Math.round(255*clamp(c[k],0,1));C[4*i+3]=255}at.COLOR_0=add(C,'VEC4');doc.accessors[at.COLOR_0].normalized=true}
 const ja=add(J,'VEC4'),wa=add(W,'VEC4');for(const mesh of doc.meshes){const a=mesh.primitives[0].attributes;if(doc.accessors[a.POSITION].count!==n)throw Error('Expected a shared vertex layout');a.JOINTS_0=ja;a.WEIGHTS_0=wa}
 const pos=Object.fromEntries(B.joints.map(j=>[j[0],j[2]])),first=doc.nodes.length;for(const q of doc.nodes)if(q.mesh!=null)q.skin=0
 for(const [name,parent,p] of B.joints)doc.nodes.push({name,translation:p.map((v,k)=>v-(parent?pos[parent][k]:0))})
 B.joints.forEach(([,parent],i)=>{if(parent)(doc.nodes[first+names.indexOf(parent)].children??=[]).push(first+i)})
 const swim=doc.nodes.push({name:'Swim',children:[first]})-1;doc.scenes[doc.scene||0].nodes.push(swim)
 doc.skins=[{joints:names.map((_,i)=>first+i),skeleton:first,inverseBindMatrices:add(Float32Array.from(B.joints.flatMap(j=>[1,0,0,0,0,1,0,0,0,0,1,0,...j[2].map(v=>-v),1])),'MAT4')}]
 const times=Float32Array.from({length:R.length*30+1},(_,i)=>i/30),input=add(times,'SCALAR',true),clip={name:R.name,samplers:[],channels:[]};doc.animations=[clip]
 const track=(node,path,f,type)=>{const v=[...times].flatMap((t,i)=>f(i===times.length-1?0:t));clip.channels.push({sampler:clip.samplers.push({input,output:add(Float32Array.from(v),type),interpolation:'LINEAR'})-1,target:{node,path}})}
 B.joints.forEach(([,,,m],i)=>{if(!m)return;const base=doc.nodes[first+i].translation;if(m.r)track(first+i,'rotation',t=>quaternion(m.r(t)),'VEC4');if(m.t)track(first+i,'translation',t=>m.t(t).map((v,k)=>v+base[k]),'VEC3');if(m.s)track(first+i,'scale',m.s,'VEC3')})
 track(swim,'rotation',t=>quaternion(B.move.r(t)),'VEC4');track(swim,'translation',B.move.t,'VEC3')
 return save(doc,chunks,size)
}
module.exports={animate}
if(require.main===module)(async()=>{for(const slug of process.argv.slice(2)){const dir=path.join(root,'work/trials',slug),out=await animate(fs.readFileSync(path.join(root,'assets/characters',slug,'studio.glb')),slug);fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'swim-new.glb'),out);const r=require('../.agents/skills/reef-character-3d/scripts/check-body.cjs')(out,0);console.log(slug,'body',r.open||r.nonManifold||r.winding||r.collapsed||r.seamWeights?JSON.stringify(r):'ok',(out.length/1e6).toFixed(1)+' MB')}})().catch(e=>{console.error(e);process.exitCode=1})
