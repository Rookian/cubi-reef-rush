import * as T from 'three'

// Exercise the loaded GLB, including its real depth and alpha settings.
// Use a high-contrast marker only on the far half of the fins.
export function checkOpacity({r,scene,model},profile) {
 const body=model.getObjectByProperty('isMesh',true)
 const skin=body.material
 if(skin.name!=='Closed body'||skin.transparent||skin.opacity!==1||skin.alphaTest||
    skin.side!==T.DoubleSide||!skin.depthTest||!skin.depthWrite||skin.transmission)
   throw Error('Body does not seal and write depth on both sides')
 const pivot=model.children[0], saved=pivot.position.clone()
 const {center=[0,0],radius=.17,span=.38}=profile||{}
 const color=body.geometry.getAttribute('color')
 if(color?.itemSize===4)for(let i=0;i<color.count;i++)
   if(color.getW(i)!==1)throw Error('Partial alpha on body vertex '+i)
 const fins=[]
 model.traverse(o=>{if(o.isMesh&&o!==body&&o.material.name!=='Eyelids')fins.push([o,o.material])})
 // On a single opaque surface the fins share the skin material. Place test
 // targets outside both flanks, behind the skin, to probe the same depth path.
 const probes=[]
 if(!fins.length){
   for(const z of [-1.8,1.8]){
     const probe=new T.Mesh(new T.PlaneGeometry(.8,.8),new T.MeshBasicMaterial({side:T.DoubleSide}))
     probe.position.z=z
     model.add(probe);probes.push(probe);fins.push([probe,probe.material])
   }
 }
 // Keep the exported fin's culling and depth settings at the shared root.
 const marker=new T.MeshBasicMaterial({color:0xff00ff,side:fins[0][1].side,transparent:true})
 const target=new T.WebGLRenderTarget(192,192)
 const pixels=new Uint8Array(192*192*4)
 const prior=model.matrix.clone(),oldBackground=scene.background
 const test=(camera,label,control=false)=>{
   r.render(scene,camera)
   r.readRenderTargetPixels(target,0,0,192,192,pixels)
   let leaks=0,markers=0
   for(let i=0;i<pixels.length;i+=4){
     const red=pixels[i],green=pixels[i+1],blue=pixels[i+2]
     if(red>245&&blue>245&&green<10)markers++
     if((green>245&&red<10&&blue<10)||pixels[i+3]!==255)leaks++
   }
   if(control){
     if(!markers||!leaks)throw Error('Missing fin or background in opacity control')
     return
   }
   leaks+=markers
   if(leaks){
     const sample=[]
     for(let i=0;i<pixels.length&&sample.length<5;i+=4){
       if((pixels[i]>245&&pixels[i+2]>245&&pixels[i+1]<10)||(pixels[i+1]>245&&pixels[i]<10&&pixels[i+2]<10)||pixels[i+3]!==255)sample.push([i/4%192,Math.floor(i/768),...pixels.slice(i,i+4)])
     }
     throw Error(label+' leaked '+leaks+' pixels '+JSON.stringify(sample))
   }
 }
 try{
   pivot.position.x-=center[0];pivot.position.y-=center[1]
   scene.background=new T.Color(0x00ff00)
   r.setRenderTarget(target)
   for(const [o] of fins)o.material=marker
   model.position.set(0,0,0)
   model.rotation.set(0,0,0)
   const inside=new T.PerspectiveCamera(91,1,.01,5)
   // The membranes are a child of the body. Hide only the skin material.
   skin.visible=false
   try{test(inside,'unsealed control',true)}finally{skin.visible=true}
   for(const x of [-span,0,span]){
     inside.position.x=x
     for(const axis of ['x','y','z'])for(const sign of [-1,1]){
       inside.up.set(0,axis==='y'?0:1,axis==='y'?1:0)
       const aim=inside.position.clone()
       aim[axis]+=sign
       inside.lookAt(aim)
       test(inside,'inside '+x+' '+axis+sign)
     }
   }
   // The center patch is inside the silhouette from all directions.
   // Discard the near fin so only a depth leak could reveal magenta.
   r.localClippingEnabled=true
   marker.clippingPlanes=[new T.Plane(new T.Vector3(0,0,-1),0)]
   marker.needsUpdate=true
   const outside=new T.OrthographicCamera(-radius,radius,radius,-radius,.1,10)
   outside.position.z=5
   for(const pitch of [-60,-25,0,25,60])for(let yaw=0;yaw<360;yaw+=10){
     model.rotation.set(pitch*Math.PI/180,yaw*Math.PI/180,0)
     test(outside,'pitch '+pitch+' yaw '+yaw)
   }
   return 'Passed 18 interior views and 180 exterior depth checks'
 }finally{
   r.localClippingEnabled=false
   r.setRenderTarget(null)
   pivot.position.copy(saved)
   scene.background=oldBackground
   prior.decompose(model.position,model.quaternion,model.scale)
   for(const [o,m] of fins)o.material=m
   for(const probe of probes){model.remove(probe);probe.geometry.dispose();probe.material.dispose()}
   marker.dispose();target.dispose()
 }
}
