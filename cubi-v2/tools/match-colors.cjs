// Shift a studio candidate's skin colors toward its approved concept views. Local and free.
// Usage from cubi-v2: node tools/match-colors.cjs <slug>...
// Reads work/meshy/<slug>/1/clean.glb, writes colored.glb next to it. Geometry stays byte-identical.
// The model is rendered without light from the concept's angles. Matching pixels give the typical
// concept color for every model color, applied as one smooth color curve to the whole texture.
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright')
const {jpegjs,PNG}=require('../node_modules/playwright-core/lib/utilsBundle.js'),{root}=require('./history.cjs')
const N=320,G=[9,13,13],LO=[0,-90,-90],STEP=[100/8,15,15]
const lin=Float32Array.from({length:256},(_,i)=>{const c=i/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4})
const f=t=>t>.008856?Math.cbrt(t):7.787*t+16/116
function lab(r,g,b){r=lin[r];g=lin[g];b=lin[b];const x=f((.4124*r+.3576*g+.1805*b)/.95047),y=f(.2126*r+.7152*g+.0722*b),z=f((.0193*r+.1192*g+.9505*b)/1.08883);return [116*y-16,500*(x-y),200*(y-z)]}
const g1=t=>{const c=t**3;return c>.008856?c:(t-16/116)/7.787},enc=v=>Math.max(0,Math.min(255,Math.round(255*(v<=.0031308?12.92*v:1.055*Math.max(0,v)**(1/2.4)-.055))))
function rgb(L,a,b){const y=(L+16)/116,X=.95047*g1(y+a/500),Y=g1(y),Z=1.08883*g1(y-b/200);return [enc(3.2406*X-1.5372*Y-.4986*Z),enc(-.9689*X+1.8758*Y+.0415*Z),enc(.0557*X-.204*Y+1.057*Z)]}
// Crop to the silhouette and scale to a common size, so model and concept line up.
function crop(d,W,H,fg){
 let l=W,r=0,t=H,b=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(fg(4*(y*W+x),x,y)){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}
 const out=new Float32Array(3*N*N).fill(NaN),sx=(r-l+1)/N,sy=(b-t+1)/N
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){let n=0,s=[0,0,0],m=0;for(let j=0;j<3;j++)for(let i=0;i<3;i++){const p=4*(Math.min(b,Math.floor(t+(y+(j+.5)/3)*sy))*W+Math.min(r,Math.floor(l+(x+(i+.5)/3)*sx)));m++;if(fg(p)){n++;for(let c=0;c<3;c++)s[c]+=d[p+c]}}if(n===m)out.set(lab(...s.map(v=>Math.round(v/n))),3*(y*N+x))}
 return out
}
const page=`<body><script type="importmap">{"imports":{"three":"/n/three/build/three.module.js","three/addons/":"/n/three/examples/jsm/"}}</script><script type="module">
import * as T from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
const N=640,r=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});r.setSize(N,N);r.setClearColor(0,0)
window.shots=async(u,views)=>{const g=(await new GLTFLoader().loadAsync(u)).scene,s=new T.Scene();s.add(g);g.traverse(o=>{if(o.isMesh)o.material=new T.MeshBasicMaterial({map:o.material.map,side:2})});const b=new T.Box3().setFromObject(g),c=b.getCenter(new T.Vector3()),z=b.getSize(new T.Vector3()),h=z.length()/2
 const D={front:[[0,0,1],[0,1,0]],back:[[0,0,-1],[0,1,0]],side:[[1,0,0],[0,1,0]],top:[[0,1,0],[1,0,0]],bottom:[[0,-1,0],[0,0,1]]}
 return views.map(v=>{const cam=new T.OrthographicCamera(-h,h,h,-h,.01,20);cam.up.set(...D[v][1]);cam.position.copy(c).addScaledVector(new T.Vector3(...D[v][0]),6);cam.lookAt(c);r.render(s,cam);return r.domElement.toDataURL()})};window.ready=1</script>`
async function views(slug,file,names,b){
 const p=await b.newPage();await p.route('http://x/**',async q=>{const u=new URL(q.request().url()).pathname
   if(u==='/')return q.fulfill({contentType:'text/html',body:page});await q.fulfill({path:u.startsWith('/n/')?path.join(root,'node_modules',u.slice(3)):file,contentType:u.endsWith('.js')?'text/javascript':'model/gltf-binary'})})
 await p.goto('http://x/');await p.waitForFunction('window.ready');const r=await p.evaluate(([u,v])=>shots(u,v),['http://x/m.glb',names]);await p.close()
 return r.map(u=>{const im=PNG.sync.read(Buffer.from(u.split(',')[1],'base64'));return crop(im.data,im.width,im.height,p=>im.data[p+3]>250)})
}
function concept(slug,v){
 const im=PNG.sync.read(fs.readFileSync(path.join(root,'assets/characters',slug,'views',v+'.png'))),d=im.data,bg=[d[0],d[1],d[2]]
 return crop(d,im.width,im.height,p=>Math.abs(d[p]-bg[0])+Math.abs(d[p+1]-bg[1])+Math.abs(d[p+2]-bg[2])>60)
}
// Views never line up perfectly. Ignore pairs from different markings, such as a stripe over dark skin.
function related(m,c){
 const a=Math.hypot(m[1],m[2]),b=Math.hypot(c[1],c[2])
 if(a<30)return Math.hypot(m[1]-c[1],m[2]-c[2])<16&&Math.abs(m[0]-c[0])<25
 const turn=Math.abs(Math.atan2(m[1]*c[2]-m[2]*c[1],m[1]*c[1]+m[2]*c[2]))
 return b>.75*a&&b<1.33*a+5&&turn<.75&&Math.abs(m[0]-c[0])<34
}
const median=a=>{a.sort((x,y)=>x-y);return a[a.length>>1]}
function curve(pairs){
 const size=G[0]*G[1]*G[2],bins=Array.from({length:size},()=>null),S=new Float32Array(3*size),w=new Float32Array(size)
 for(const [m,c] of pairs){const i=[0,1,2].map(k=>Math.max(0,Math.min(G[k]-1,Math.round((m[k]-LO[k])/STEP[k])))),q=(i[0]*G[1]+i[1])*G[2]+i[2];(bins[q]??=[]).push([c[0]-m[0],c[1]-m[1],c[2]-m[2]])}
 bins.forEach((b,q)=>{if(!b)return;w[q]=b.length;for(let k=0;k<3;k++)S[3*q+k]=median(b.map(v=>v[k]))*[.3,1,1][k]})
 // Smooth over neighboring colors and fade to "no change" where the views give no evidence.
 const out=new Float32Array(3*size)
 for(let i=0;i<G[0];i++)for(let j=0;j<G[1];j++)for(let k=0;k<G[2];k++){let t=60,s=[0,0,0];for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)for(let c=-2;c<=2;c++){const x=i+a,y=j+b,z=k+c;if(x<0||y<0||z<0||x>=G[0]||y>=G[1]||z>=G[2])continue;const q=(x*G[1]+y)*G[2]+z,v=w[q]*Math.exp(-(a*a+b*b+c*c)*1.1);t+=v;for(let n=0;n<3;n++)s[n]+=v*S[3*q+n]}
   for(let n=0;n<3;n++)out[3*((i*G[1]+j)*G[2]+k)+n]=s[n]/t}
 return (L,a,b)=>{const u=[(L-LO[0])/STEP[0],(a-LO[1])/STEP[1],(b-LO[2])/STEP[2]].map((v,k)=>Math.max(0,Math.min(G[k]-1.001,v))),i=u.map(Math.floor),t=u.map((v,k)=>v-i[k]),r=[L,a,b]
   for(let c=0;c<8;c++){const o=[c>>2,c>>1&1,c&1],q=((i[0]+o[0])*G[1]+i[1]+o[1])*G[2]+i[2]+o[2];let v=1;for(let k=0;k<3;k++)v*=o[k]?t[k]:1-t[k];for(let n=0;n<3;n++)r[n]+=v*out[3*q+n]}return r}
}
const distance=(A,B)=>{let s=0,n=0;A.forEach((m,v)=>{for(let i=0;i<m.length;i+=3)if(!isNaN(m[i])&&!isNaN(B[v][i])){s+=Math.hypot(m[i+1]-B[v][i+1],m[i+2]-B[v][i+2]);n++}});return +(s/n).toFixed(1)}
module.exports={lab,rgb,curve,views,concept,distance}
if(require.main===module)(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 for(const slug of process.argv.slice(2))try{
   const dir=require('./attempt.cjs')(slug),file=path.join(dir,'clean.glb'),names=['front','side','top','back','bottom'].filter(v=>!(slug==='peacock-flounder'&&v==='side')&&fs.existsSync(path.join(root,'assets/characters',slug,'views',v+'.png')))
   if(['staghorn-coral','feather-star','blood-star','long-spined-sea-urchin','table-coral','peacock-flounder'].includes(slug)&&names.includes('bottom')){const i=names.indexOf('back');if(i>=0)names.splice(i,1)}
   const target=names.map(v=>concept(slug,v)),before=await views(slug,file,names,b),pairs=[]
   before.forEach((m,v)=>{for(let i=0;i<m.length;i+=3)if(!isNaN(m[i])&&!isNaN(target[v][i])&&related(m.subarray(i,i+3),target[v].subarray(i,i+3)))pairs.push([m.subarray(i,i+3),target[v].subarray(i,i+3)])})
   const map=curve(pairs),src=fs.readFileSync(file),end=20+src.readUInt32LE(12),doc=JSON.parse(src.subarray(20,end)),bv=doc.bufferViews[doc.images[0].bufferView],at=end+8+bv.byteOffset
   const im=jpegjs.decode(src.subarray(at,at+bv.byteLength),{useTArray:true,maxMemoryUsageInMB:2048}),d=im.data,table=new Int32Array(1<<18).fill(-1)
   // 6 bits per channel pick the shift. The pixel keeps its own fine detail.
   for(let i=0;i<d.length;i+=4){const k=(d[i]>>2)<<12|(d[i+1]>>2)<<6|d[i+2]>>2;let v=table[k];if(v<0){const c=[d[i]>>2,d[i+1]>>2,d[i+2]>>2].map(x=>x*4+2),o=rgb(...map(...lab(...c)));v=table[k]=(o[0]-c[0]+256)<<20|(o[1]-c[1]+256)<<10|(o[2]-c[2]+256)}
     d[i]=Math.max(0,Math.min(255,d[i]+(v>>20)-256));d[i+1]=Math.max(0,Math.min(255,d[i+1]+(v>>10&1023)-256));d[i+2]=Math.max(0,Math.min(255,d[i+2]+(v&1023)-256))}
   const jpg=jpegjs.encode({data:Buffer.from(d.buffer,d.byteOffset,d.length),width:im.width,height:im.height},95).data,pad=n=>(4-n%4)%4
   const old=bv.byteLength+pad(bv.byteLength),fresh=Buffer.concat([jpg,Buffer.alloc(pad(jpg.length))]),delta=fresh.length-old
   for(const v of doc.bufferViews)if(v.byteOffset>bv.byteOffset)v.byteOffset+=delta;bv.byteLength=jpg.length;doc.buffers[0].byteLength+=delta
   let j=Buffer.from(JSON.stringify(doc));j=Buffer.concat([j,Buffer.alloc(pad(j.length),32)]);const head=Buffer.from(src.subarray(0,20)),bh=Buffer.from(src.subarray(end,end+8))
   const out=Buffer.concat([head,j,bh,src.subarray(end+8,at),fresh,src.subarray(at+old)]);out.writeUInt32LE(out.length,8);out.writeUInt32LE(j.length,12);out.writeUInt32LE(doc.buffers[0].byteLength,20+j.length)
   const dst=path.join(dir,'colored.glb');fs.writeFileSync(dst,out);const after=await views(slug,dst,names,b)
   const d0=distance(before,target),d1=distance(after,target),better=d1<=d0-.3
   // Keep the original colors unless the correction demonstrably helps.
   if(!better)fs.copyFileSync(file,dst)
   console.log(slug,'color distance',d0,'->',d1,better?'applied':'kept original')
 }catch(e){console.log(slug,'FAILED',e.message.slice(0,300));process.exitCode=1}
 await b.close()
})()
