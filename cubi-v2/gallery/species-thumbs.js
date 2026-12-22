// Small pictures for the species list, cut from the 2D concept sheets.
// Sheets are large, so each is decoded once, only when its card is on screen.
const W=144,H=108,N=320
// Starfish are recognisable from above, not from the side.
const fromAbove=new Set(['original-42','original-68'])

// Bounds (0 to 1) of the animal to show: the leftmost one in the top row.
function findAnimal(img,above){
 const h=Math.round(N*img.naturalHeight/img.naturalWidth)
 const small=document.createElement('canvas')
 small.width=N;small.height=h
 const ctx=small.getContext('2d',{willReadFrequently:true})
 ctx.drawImage(img,0,0,N,h)
 const px=ctx.getImageData(0,0,N,h).data,back=[px[0],px[1],px[2]]
 const solid=i=>Math.abs(px[i*4]-back[0])+Math.abs(px[i*4+1]-back[1])+Math.abs(px[i*4+2]-back[2])>48
 const seen=new Uint8Array(N*h),found=[]
 for(let start=0;start<N*h;start++){
   if(seen[start]||!solid(start))continue
   const stack=[start]
   let area=0,x0=N,x1=0,y0=h,y1=0
   seen[start]=1
   while(stack.length){
     const i=stack.pop(),x=i%N,y=(i-x)/N
     area++
     x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)
     for(const [ok,j] of [[x>0,i-1],[x<N-1,i+1],[y>0,i-N],[y<h-1,i+N]])
       if(ok&&!seen[j]&&solid(j)){seen[j]=1;stack.push(j)}
   }
   found.push({area,x0,x1,y0,y1})
 }
 const largest=Math.max(...found.map(f=>f.area))
 const animal=found.filter(f=>f.area>largest*.2&&((f.y0+f.y1)/2>h*.5)===above).sort((a,b)=>a.x0-b.x0)[0]
 if(!animal)return null
 const x=Math.max(0,animal.x0-2),y=Math.max(0,animal.y0-2)
 return [x/N,y/h,(Math.min(N,animal.x1+3)-x)/N,(Math.min(h,animal.y1+3)-y)/h]
}

// Make the sheet color around the animal transparent. Only what connects to the
// border is removed, so white stripes and spots stay solid.
function cutOut(ctx){
 const image=ctx.getImageData(0,0,W,H),px=image.data,back=[px[0],px[1],px[2]]
 const near=18,far=45,distance=new Float32Array(W*H),outside=new Uint8Array(W*H),stack=[]
 for(let i=0;i<W*H;i++)distance[i]=Math.hypot(px[i*4]-back[0],px[i*4+1]-back[1],px[i*4+2]-back[2])
 const visit=i=>{if(!outside[i]&&distance[i]<far){outside[i]=1;stack.push(i)}}
 for(let x=0;x<W;x++){visit(x);visit((H-1)*W+x)}
 for(let y=0;y<H;y++){visit(y*W);visit(y*W+W-1)}
 while(stack.length){
   const i=stack.pop(),x=i%W
   if(x>0)visit(i-1)
   if(x<W-1)visit(i+1)
   if(i>=W)visit(i-W)
   if(i<W*(H-1))visit(i+W)
 }
 for(let i=0;i<W*H;i++){
   // Gaps between arms or branches are closed off but still plain sheet color.
   if(!outside[i]&&distance[i]>=near)continue
   const alpha=Math.max(0,Math.min(1,(distance[i]-near)/(far-near)))
   for(let c=0;c<3;c++)px[i*4+c]=alpha?(px[i*4+c]-(1-alpha)*back[c])/alpha:0
   px[i*4+3]=255*alpha
 }
 ctx.putImageData(image,0,0)
}

export function createThumbs(root){
 const cards=new Map(),waiting=new Set()
 let busy=false
 const observer=new IntersectionObserver(entries=>{
   for(const {target,isIntersecting} of entries)waiting[isIntersecting?'add':'delete'](target)
   work()
 },{root,rootMargin:'200px 0px'})
 async function work(){
   if(busy)return
   busy=true
   for(let canvas;canvas=waiting.values().next().value;){
     waiting.delete(canvas)
     observer.unobserve(canvas)
     try{await paint(canvas)}catch(error){console.warn('No thumbnail for '+canvas.dataset.sheet,error)}
   }
   busy=false
 }
 async function paint(canvas){
   const img=new Image()
   img.src=canvas.dataset.sheet
   await img.decode()
   const above=canvas.dataset.above==='true'
   let area
   // A gallery opened straight from disk may not read pixels: use the plain quarter of the sheet.
   try{area=findAnimal(img,above)}catch{}
   const [x,y,w,h]=area||[0,above?.5:0,.6,.5]
   const sw=w*img.naturalWidth,sh=h*img.naturalHeight,k=Math.min((W-8)/sw,(H-8)/sh)
   const ctx=canvas.getContext('2d')
   ctx.drawImage(img,0,0,2,2,0,0,W,H)
   ctx.imageSmoothingQuality='high'
   ctx.drawImage(img,x*img.naturalWidth,y*img.naturalHeight,sw,sh,(W-sw*k)/2,(H-sh*k)/2,sw*k,sh*k)
   if(area)cutOut(ctx)
   canvas.dataset.ready='true'
 }
 // The list is rebuilt often, so every species keeps its one canvas.
 return (id,sheet)=>{
   let canvas=cards.get(id)
   if(!canvas){
     canvas=document.createElement('canvas')
     canvas.width=W;canvas.height=H
     canvas.className='thumb'
     canvas.setAttribute('aria-hidden','true')
     cards.set(id,canvas)
     if(sheet){
       canvas.dataset.sheet='../'+sheet
       canvas.dataset.above=fromAbove.has(id)
       observer.observe(canvas)
     }
   }
   return canvas
 }
}
