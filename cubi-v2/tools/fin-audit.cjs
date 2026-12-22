// Diagnostic masks for actual GLBs. Findings require inspection in the textured renderer.
const fs=require('node:fs'),crypto=require('node:crypto'),{chromium}=require('playwright')
async function audit(T,Loader,{size:N,step,replay}){
 const g=await new Loader().loadAsync('/model.glb'),scene=new T.Scene(),meshes=[]
 scene.add(g.scene)
 g.scene.traverse(o=>{if(o.isMesh&&o.material.name!=='Eyelids'){meshes.push(o);o.frustumCulled=false}})
 const mixer=new T.AnimationMixer(g.scene),clip=g.animations[0]
 if(!meshes.length||meshes.length>2||meshes[0].material.name!=='Closed body')throw Error('Check mesh layout')
 const [body,web]=meshes
 const r=new T.WebGLRenderer({antialias:false})
 r.setSize(N*3,N*2)
 r.setClearColor(0x000000)
 const gl=r.getContext(),buffer=new Uint8Array(N*N*24)
 const dirs=[[1,0,0],[-1,0,0],[1,.55,.72],[-1,-.55,-.72],[0,1,.04],[0,-1,-.04]]
 const views=dirs.map(d=>{
   const cam=new T.OrthographicCamera(-1.22,1.22,1.22,-1.22,.01,10)
   cam.position.set(...d).normalize().multiplyScalar(4);cam.lookAt(0,0,0);return cam
 })
 if(replay){
   const [view,frame]=replay
   if(clip&&frame>=0){mixer.clipAction(clip).play();mixer.setTime(frame/30)}
   const c=document.createElement('canvas');c.width=N;c.height=N
   r.setSize(N,N);scene.background=new T.Color(0xff00cc)
   scene.add(new T.HemisphereLight(0xffffff,0xddddff,2))
   const sun=new T.DirectionalLight(0xffffff,2);sun.position.set(1,2,3);scene.add(sun)
   r.render(scene,views[view])
   c.getContext('2d').drawImage(r.domElement,0,0)
   return c.toDataURL('image/png')
 }
 const result=[],mask=new Uint8Array(N*N),queue=new Int32Array(N*N)
 const stats={}
 function scan(v,kind,f){
   const key=kind+'-'+v,stat=stats[key]??={frames:0,worst:0,detached:0,clipped:0}
   const offset=(v%3)*N+Math.floor(v/3)*N*N*3
   let clipped=false,occupied=0
   for(let y=0,k=0;y<N;y++)for(let x=0;x<N;x++,k++){
     const i=4*(offset+y*N*3+x)
     mask[k]=(kind==='overlay'?buffer[i+1]:buffer[i])?1:0
     occupied+=mask[k]
     if(mask[k]&&(!x||!y||x===N-1||y===N-1))clipped=true
   }
   if(!occupied)throw Error("Empty "+key+" at "+f)
   if(clipped)stat.clipped++
   let holes=0,detached=0,largest=0,loc
   for(let k=0;k<N*N;k++){
     const color=mask[k]
     if(color===2)continue
     let head=0,end=1,border=false
     queue[0]=k;mask[k]=2
     while(head<end){
       const i=queue[head++],x=i%N
       if(!x||x===N-1||i<N||i>=N*N-N)border=true
       for(let row=i-N;row<=i+N;row+=N){
         if(row<0||row>=N*N)continue
         for(let j=x?row-1:row;j<=(x===N-1?row:row+1);j++){
           if(mask[j]===color){queue[end++]=j;mask[j]=2}
         }
       }
     }
     if(!color&&!border){holes+=end;loc=[k%N,Math.floor(k/N)]}
     if(color&&kind==='combined'){detached+=Math.min(largest,end);largest=Math.max(end,largest)}
   }
   if(holes||detached||clipped){
     stat.frames++
     if(holes>stat.worst){stat.worst=holes;stat.frame=f}
     stat.detached=Math.max(stat.detached,detached)
     result.push([kind,v,f,holes,detached,loc,clipped])
   }
 }
 body.material=new T.MeshBasicMaterial({color:0xff0000,side:body.material.side})
 if(web)web.material=new T.MeshBasicMaterial({color:0xffffff,side:web.material.side})
 const frames=clip?Math.round(clip.duration*30):0
 r.autoClear=false
 for(let f=-1;f<=frames;f=f<0?0:f+step){
   if(f===0&&clip)mixer.clipAction(clip).play()
   if(f>=0&&clip)mixer.setTime(f/30)
   for(const isolated of web?[false,true]:[false]){
     body.visible=!isolated;r.clear()
     views.forEach((cam,v)=>{r.setViewport((v%3)*N,Math.floor(v/3)*N,N,N);r.render(scene,cam)})
     gl.readPixels(0,0,N*3,N*2,gl.RGBA,gl.UNSIGNED_BYTE,buffer)
     if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('WebGL readback failed')
     for(let v=0;v<6;v++){
       scan(v,isolated?'isolated':'combined',f)
       if(web&&!isolated)scan(v,'overlay',f)
     }
   }
   if(!clip)break
 }
 return {dirs,frames,step,size:N,stats,result}
}

const ids=process.argv.slice(2)
if(!ids.length)throw Error('Provide character slugs')
const script=require('esbuild').buildSync({stdin:{contents:"import * as T from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';window.run=opts=>("+audit.toString()+")(T,GLTFLoader,opts)",resolveDir:process.cwd()},bundle:true,write:false}).outputFiles[0].text
async function worker(){
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{while(ids.length){
   const n=ids.shift(),stage=process.env.STAGE||'game'
   if(!Object.values(require('../assets/roster.json')).some(r=>r.slug===n)||!['studio','swim','game'].includes(stage))throw Error('Invalid stage or ID')
   const id=n+'-'+stage,file=(process.env.TRIAL?'work/trials/':'assets/characters/')+n+'/'+stage+'.glb',p=await b.newPage()
   fs.mkdirSync('work/audits',{recursive:true})
   const bytes=fs.readFileSync(file),sha256=crypto.createHash('sha256').update(bytes).digest('hex')
   const server=require('node:http').createServer((req,res)=>{
     if(req.url==='/model.glb'){res.setHeader('Content-Type','model/gltf-binary');res.end(bytes)}
     else res.end('<body></body>')
   })
   try{
     await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
     await p.goto('http://127.0.0.1:'+server.address().port+'/audit');await p.addScriptTag({content:script})
     const opts={size:Number(process.env.SIZE||192),step:Number(process.env.STEP||1)}
     if(!Number.isInteger(opts.step)||opts.step<1||!Number.isInteger(opts.size)||opts.size<64)throw Error('Invalid sampling')
     if(process.env.REPLAY){
       opts.replay=process.env.REPLAY.split(',').map(Number)
       const image=await p.evaluate(opts=>window.run(opts),opts)
       fs.writeFileSync('work/audits/'+(process.env.TRIAL?'trial-':'')+id+'-'+opts.replay.join('-')+'.png',Buffer.from(image.split(',')[1],'base64'))
       continue
     }
     const data=await p.evaluate(opts=>window.run(opts),opts)
     fs.writeFileSync('work/audits/'+(process.env.TRIAL?'trial-':'')+id+'-audit.json',JSON.stringify({file,sha256,...data}))
     const summary=Object.entries(data.stats).filter(([,v])=>v.frames).map(([k,v])=>[k,v.worst,v.detached,v.clipped])
     console.log(id,data.result.length,JSON.stringify(summary))
     if(data.result.length)process.exitCode=1
   }finally{server.close();await p.close()}
 }}finally{await b.close()}
}
Promise.all(Array.from({length:Math.min(ids.length,5)},worker))

