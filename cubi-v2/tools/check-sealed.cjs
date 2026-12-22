// Look at a model from 26 directions and count pixels where the inside of the opaque body shows.
// Works for any shape, unlike the fish-trunk probe in gallery/check-opacity.js. A control with one
// removed patch must be detected. Usage from cubi-v2: node tools/check-sealed.cjs <glb>...
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright'),N=path.resolve(__dirname,'../node_modules')
const page=`<body><script type="importmap">{"imports":{"three":"/n/three/build/three.module.js","three/addons/":"/n/three/examples/jsm/"}}</script><script type="module">
import * as T from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
const Z=700,r=new T.WebGLRenderer({antialias:false});r.outputColorSpace=T.LinearSRGBColorSpace;const rt=new T.WebGLRenderTarget(Z,Z),px=new Uint8Array(4*Z*Z)
window.test=async u=>{const g=(await new GLTFLoader().loadAsync(u)).scene;let body;g.traverse(o=>{if(o.isMesh&&!body)body=o});const s=new T.Scene(),geo=body.geometry;s.background=new T.Color(0,0,0)
 for(const [side,c] of [[T.FrontSide,0x00ff00],[T.BackSide,0xff0000]])s.add(new T.Mesh(geo,new T.MeshBasicMaterial({color:c,side})))
 geo.computeBoundingSphere();const {center:c,radius:R}=geo.boundingSphere
 const look=()=>{let worst=0,total=0,front=0,spot=0;for(let x=-1;x<2;x++)for(let y=-1;y<2;y++)for(let z=-1;z<2;z++){if(!x&&!y&&!z)continue;const cam=new T.OrthographicCamera(-R,R,R,-R,.01,10*R);cam.position.copy(c).addScaledVector(new T.Vector3(x,y,z).normalize(),4*R);cam.up.set(0,y&&!x&&!z?0:1,y&&!x&&!z?1:0);cam.lookAt(c);r.setRenderTarget(rt);r.render(s,cam);r.readRenderTargetPixels(rt,0,0,Z,Z,px)
   let n=0;for(let i=0;i<px.length;i+=4){if(px[i]>128)n++;else if(px[i+1]>128)front++}
   // Count only inside pixels with inside neighbors. Lone pixels lie on silhouettes.
   for(let i=4*(Z+1);i<px.length-4*(Z+1);i+=4)if(px[i]>128&&px[i-4]>128&&px[i+4]>128&&px[i-4*Z]>128&&px[i+4*Z]>128)spot++
   worst=Math.max(worst,n);total+=n}return {worst,total,spot,front}}
 const result=look(),ix=geo.index,at=new T.Vector3(),keep=[];geo.computeBoundingBox();const top=geo.boundingBox.max.y,p=geo.attributes.position
 for(let i=0;i<ix.count;i+=3)if(p.getY(ix.getX(i))<top-.12*R)keep.push(ix.getX(i),ix.getX(i+1),ix.getX(i+2));geo.setIndex(keep);const control=look();return {...result,control:control.spot}};window.ready=1</script>`
;(async()=>{const b=await chromium.launch({channel:'chrome'}),jobs=process.argv.slice(2);await Promise.all([1,2,3].map(async()=>{const p=await b.newPage();let file;await p.route('http://x/**',q=>{const u=new URL(q.request().url()).pathname;return u==='/'?q.fulfill({contentType:'text/html',body:page}):q.fulfill({path:u.startsWith('/n/')?path.join(N,u.slice(3)):file,contentType:u.endsWith('.js')?'text/javascript':'model/gltf-binary'})})
 await p.goto('http://x/');await p.waitForFunction('window.ready');while(jobs.length){file=jobs.shift();const name=file.split(/[\\/]/).slice(-3).join('/');try{const r=await p.evaluate(()=>test('http://x/m.glb?'+Math.random())),ok=r.spot===0&&r.control>50;if(!ok)process.exitCode=1;console.log(ok?'ok  ':'LOOK',name,JSON.stringify(r))}catch(e){process.exitCode=1;console.log('LOOK',name,e.message.slice(0,200))}}}));await b.close()})()
