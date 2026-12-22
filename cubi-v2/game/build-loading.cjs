// Makes game/cubi.webp for the loading screen: one swim beat of the approved Cubi model as a sheet of 6 by 4 pictures.
// The page moves the sheet with plain CSS, so Cubi keeps swimming while the game is busy. Usage: node game/build-loading.cjs
const fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright'),root=path.resolve(__dirname,'..')
const page=`import * as T from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
window.make=async data=>{const N=320,W=6,H=4,r=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});r.setSize(2*N,2*N);r.setPixelRatio(1);r.toneMapping=T.NeutralToneMapping;r.toneMappingExposure=1.05
 const {scene:m,animations:[clip]}=await new GLTFLoader().parseAsync(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer,''),s=new T.Scene(),c=new T.PerspectiveCamera(24,1,.1,50),mix=new T.AnimationMixer(m)
 s.environment=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture;s.environmentIntensity=.55;const sun=new T.DirectionalLight(0xfff0d8,2.1);sun.position.set(-1,3,3);s.add(m,sun,new T.HemisphereLight(0xc6eefa,0x5aa0b8,.8));mix.clipAction(clip).play()
 const bones=[];m.traverse(o=>o.isBone&&bones.push(o));const pose=t=>{mix.setTime(t);m.updateMatrixWorld(true);return bones.flatMap(b=>b.matrixWorld.elements.slice())}
 // The piece of the swim clip, about a second long, whose end fits its start best.
 let best=[1e9];for(let a=0;a<clip.duration-1.7;a+=.25){const p=pose(a);for(let d=.8;d<1.7;d+=1/60){const q=pose(a+d);let e=0;for(let i=0;i<p.length;i++)e+=(p[i]-q[i])**2;if(e<best[0])best=[e,a,d]}}
 pose(best[1]);const box=new T.Box3().setFromObject(m,true),mid=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3()).length();m.position.sub(mid);const f=new T.Group();s.add(f);f.add(m);f.rotation.y=.62;f.rotation.x=.05
 c.position.set(0,.1*size,size*2.3);c.lookAt(0,0,0);const out=Object.assign(document.createElement('canvas'),{width:N*W,height:N*H}),x=out.getContext('2d')
 const frame=i=>{mix.setTime(best[1]+best[2]*i/(W*H));r.render(s,c)}
 // One square around everything Cubi does in this beat, with a little air.
 const probe=Object.assign(document.createElement('canvas'),{width:2*N,height:2*N}).getContext('2d',{willReadFrequently:true});for(let i=0;i<W*H;i++){frame(i);probe.drawImage(r.domElement,0,0)}
 const px=probe.getImageData(0,0,2*N,2*N).data;let x0=2*N,x1=0,y0=2*N,y1=0;for(let i=0;i<4*N*N;i++)if(px[4*i+3]>12){const u=i%(2*N),v=(i-u)/(2*N);x0=Math.min(x0,u);x1=Math.max(x1,u);y0=Math.min(y0,v);y1=Math.max(y1,v)}
 const side=1.06*Math.max(x1-x0,y1-y0),left=(x0+x1-side)/2,top=(y0+y1-side)/2;c.setViewOffset(2*N,2*N,left,top,side,side)
 for(let i=0;i<W*H;i++){frame(i);x.drawImage(r.domElement,N*(i%W),N*Math.floor(i/W),N,N)}
 return {best,url:out.toDataURL('image/webp',.86)}}`
;(async()=>{
 const code=require('esbuild').buildSync({stdin:{contents:page,resolveDir:root},bundle:true,write:false,format:'iife'}).outputFiles[0].text,b=await chromium.launch({channel:'chrome'}),p=await b.newPage()
 await p.addScriptTag({content:code});const {best,url}=await p.evaluate(d=>window.make(d),fs.readFileSync(path.join(root,'assets/characters/cubi/game.glb')).toString('base64'));await b.close()
 const bytes=Buffer.from(url.split(',')[1],'base64');fs.writeFileSync(path.join(__dirname,'cubi.webp'),bytes);console.log('beat from',best[1],'s, length',best[2].toFixed(2),'s, difference',best[0].toExponential(1),'·',(bytes.length/1000).toFixed(0),'kB')
})()
