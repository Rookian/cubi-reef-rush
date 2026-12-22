// Find doubled, smeared or off-center eyes. Usage from cubi-v2:
//   node tools/check-eyes.cjs [--sheet out.jpg] <slug | slug=path/to/file.glb>...
// Each eye is photographed unlit along its gaze. A sound eye is a set of rings around one pupil, so all
// pixels at the same distance from the pupil look alike. A second pupil breaks that.
// "glints":true ignores up to two small white highlights painted into the texture, "shaded":true levels an iris painted
// dark to bright from top to bottom. Both leave the limits alone. After changes here, rerun the archived doubled eyes.
// Species missing from assets/eyes.json fail, so nobody can skip the look. "none" marks animals without eyes.
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright'),{root}=require('./history.cjs'),{EYES,gaze,open}=require('./repaint-eyes.cjs')
const LIMIT=.13,mods=path.resolve(__dirname,'../node_modules')
const page=`<body style="margin:0"><script type="importmap">{"imports":{"three":"/n/three/build/three.module.js","three/addons/":"/n/three/examples/jsm/"}}</script><script type="module">
import * as T from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
const N=240,r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(N,N);const c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d',{willReadFrequently:true})
window.eyes=async(u,G)=>{const g=(await new GLTFLoader().loadAsync(u)).scene,s=new T.Scene();s.background=new T.Color(0x888888);s.add(g);g.traverse(o=>{if(o.isMesh)o.material=new T.MeshBasicMaterial({map:o.material.map})})
 return G.map(e=>{const cam=new T.OrthographicCamera(-e.r,e.r,e.r,-e.r,.001,20);const m=new T.Vector3(...e.mid),d=new T.Vector3(...e.d);cam.position.copy(m).addScaledVector(d,3);cam.lookAt(m);r.render(s,cam);x.drawImage(r.domElement,0,0);const p=x.getImageData(0,0,N,N).data,L=new Float32Array(N*N);for(let i=0;i<L.length;i++)L[i]=.3*p[4*i]+.59*p[4*i+1]+.11*p[4*i+2]
  let inside=[];for(let y=0;y<N;y++)for(let q=0;q<N;q++)if(Math.hypot(q-N/2,y-N/2)<N*.33)inside.push(y*N+q)
  // Painted highlights: at most two small neutral bright spots, only for species marked "glints". A second pupil is dark, so it still counts.
  if(e.glints){const w=new Uint8Array(N*N),spots=[];for(const i of inside){const c=[p[4*i],p[4*i+1],p[4*i+2]];if(Math.min(...c)>120&&Math.max(...c)-Math.min(...c)<30)w[i]=1}
   for(const i of inside)if(w[i]===1){const q=[i];w[i]=2;for(let h=0;h<q.length;h++)for(const t of [q[h]-1,q[h]+1,q[h]-N,q[h]+N])if(w[t]===1){w[t]=2;q.push(t)}if(q.length>8)spots.push(q)}
   if(spots.length<=2&&spots.every(q=>q.length<.05*inside.length)){const cut=new Set();for(const q of spots)for(const i of q)for(let a=-6;a<=6;a++)for(let b=-6;b<=6;b++)if(a*a+b*b<=36)cut.add(i+a*N+b);inside=inside.filter(i=>!cut.has(i))}}
  // Largest dark blob is the pupil. Everything else is judged around its center.
  // Judge contrast relative to this eye, or two dark pupils on a dark iris slip through.
  const sorted=inside.map(i=>L[i]).sort((a,b)=>a-b),lo=sorted[Math.floor(sorted.length*.03)],range=Math.max(30,sorted[Math.floor(sorted.length*.95)]-lo),tol=Math.max(7,.2*range)
  const dark=new Uint8Array(N*N);for(const i of inside)if(L[i]<lo+.22*range)dark[i]=1;const blobs=[];for(const i of inside)if(dark[i]===1){const q=[i];dark[i]=2;for(let h=0;h<q.length;h++)for(const t of [q[h]-1,q[h]+1,q[h]-N,q[h]+N])if(dark[t]===1){dark[t]=2;q.push(t)}blobs.push(q)}blobs.sort((a,b)=>b.length-a.length)
  if(!blobs.length)return {score:1,blobs:0,offset:1,img:c.toDataURL('image/jpeg',.9)}
  const B=blobs[0],cx=B.reduce((a,i)=>a+i%N,0)/B.length,cy=B.reduce((a,i)=>a+Math.floor(i/N),0)/B.length,rings=[];for(const i of inside){const k=Math.floor(Math.hypot(i%N-cx,Math.floor(i/N)-cy)/3);(rings[k]??=[]).push(i)}
  // Irises painted darker at the top than at the bottom: level that one straight slope, only for species marked "shaded".
  // The slope is capped and dark pixels stay as they are, so a second or smeared pupil still breaks its ring.
  if(e.shaded){const lit=inside.filter(i=>L[i]>lo+.3*range),n=lit.length;let a=0,b=0,c=0,d=0;for(const i of lit){const y=Math.floor(i/N)-cy;a+=y;b+=L[i];c+=y*y;d+=y*L[i]}
   const mean=b/n,top=.0044*mean,k=Math.max(-top,Math.min(top,(n*d-a*b)/(n*c-a*a)));for(const i of lit)L[i]*=mean/(mean+k*(Math.floor(i/N)-cy-a/n))}
  let odd=0,all=0;for(const R of rings)if(R){const v=R.map(i=>L[i]).sort((a,b)=>a-b),m=v[v.length>>1];for(const i of R){all++;if(Math.abs(L[i]-m)>tol)odd++}}
  return {score:odd/all,blobs:blobs.filter(b=>b.length>.02*inside.length).length,offset:Math.hypot(cx-N/2,cy-N/2)/(N/2),img:c.toDataURL('image/jpeg',.9)}})};window.ready=1</script>`
;(async()=>{
 const args=process.argv.slice(2),k=args.indexOf('--sheet'),sheet=k<0?null:args.splice(k,2)[1],b=await chromium.launch({channel:'chrome'}),p=await b.newPage(),tiles=[];let file
 await p.route('http://x/**',q=>{const u=new URL(q.request().url()).pathname;return u==='/'?q.fulfill({contentType:'text/html',body:page}):q.fulfill({path:u.startsWith('/n/')?path.join(mods,u.slice(3)):file,contentType:u.endsWith('.js')?'text/javascript':'model/gltf-binary'})})
 await p.goto('http://x/');await p.waitForFunction('window.ready')
 for(const a of args){const [slug,given]=a.split('='),e=EYES[slug];file=path.resolve(given||path.join(root,'assets/characters',slug,'studio.glb'))
   if(e==='none'){console.log('none',slug);continue}
   // Eyes that do not sit on the flanks cannot be measured from the side. The note says who looked, when and at what.
   if(e?.manual){console.log('look',slug,e.manual);continue}
   if(!e){console.log('FAIL',slug,'eyes not located yet, add them to assets/eyes.json');process.exitCode=1;continue}
   const m=open(file),G=[1,-1].map(s=>{const g=gaze(m.P,m.N,e,s);return {mid:g.mid,d:g.d,r:g.r,glints:!!e.glints,shaded:!!e.shaded}}),R=await p.evaluate(([u,g])=>eyes(u,g),['http://x/m?'+Math.random(),G])
   const bad=R.some(r=>r.score>LIMIT||r.blobs!==1||r.offset>.25);if(bad)process.exitCode=1
   console.log(bad?'FAIL':'ok  ',slug,R.map((r,i)=>(i?'right':'left')+' uneven '+(100*r.score).toFixed(0)+'% pupils '+r.blobs+' offset '+r.offset.toFixed(2)).join(' | '));tiles.push('<div>'+(bad?'FAIL ':'ok ')+slug+'<br>'+R.map(r=>'<img src="'+r.img+'">').join('')+'</div>')}
 if(sheet){const q=await b.newPage({viewport:{width:1960,height:300}});await q.setContent('<body style="margin:4px;font:15px sans-serif;display:grid;grid-template-columns:repeat(4,1fr)">'+tiles.join(''));await q.screenshot({path:sheet,type:'jpeg',quality:90,fullPage:true})}
 await b.close()
})()
