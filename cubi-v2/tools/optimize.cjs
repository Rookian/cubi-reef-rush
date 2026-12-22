// Build the optimized game model from the animation that is active right now.
// Usage from cubi-v2: node tools/optimize.cjs <slug> [animation.glb]
// Species marked still in assets/roster.json have no animation and are built from the 3D model.
// Writes only work/trials/<slug>/game-optimized.glb. Install with tools/model.cjs.
// Shape, paint and motion all come from the animation, and its hash is stored in the file (see lineage.cjs).
const fs=require('node:fs'),path=require('node:path'),{jpegjs}=require('../node_modules/playwright-core/lib/utilsBundle.js')
const inspect=require('../.agents/skills/reef-character-3d/scripts/check-body.cjs')
const {root,sha}=require('./history.cjs'),{open,save,rejoin,reduce,verify}=require('./repair-fins.cjs'),{stamp}=require('./lineage.cjs'),{strip,carry}=require('./face.cjs')
// Its animation has fins that only touch the body. Join them before reducing.
const JOIN=['orange-lined-triggerfish']
// Small eyes on a large body lose their round shape. Their surroundings keep full detail: [y,z,radius].
const EYES={crab:[.094,.335,.088],'banded-coral-shrimp':[.0942,.1794,.021]}
// Their texture is cut into so many pieces that shrinking with it stops early. They carry their colors on the points instead,
// with more triangles to keep the paint sharp: [body, membranes].
const PAINT={'christmas-tree-worm':[46000,0],'fire-coral':[42000,6000],'pulsing-xenia':[46000,6000],jellyfish:[26000,40000]}
// Many small round parts need more triangles than the usual 20,000.
const MORE={'toadstool-leather-coral':[38000]}
const SIDES=[1024,512,512],QUALITY=[95,90,95]

function shrink(bytes,side,quality){
 const {width:W,height:H,data}=jpegjs.decode(bytes,{useTArray:true,maxMemoryUsageInMB:2048}),k=W/side
 if(W===H&&W<=side)return bytes
 if(W!==H||!Number.isInteger(k))throw Error('Unexpected texture size '+W+' x '+H)
 const out=Buffer.alloc(side*side*4,255)
 for(let y=0;y<side;y++)for(let x=0;x<side;x++)for(let c=0;c<3;c++){
   let sum=0
   for(let v=0;v<k;v++)for(let u=0,i=4*((y*k+v)*W+x*k)+c;u<k;u++,i+=4)sum+=data[i]
   out[4*(y*side+x)+c]=Math.round(sum/(k*k))
 }
 return jpegjs.encode({width:side,height:side,data:out},quality).data
}
// A file holding only the reduced textures, in the layout reduce() copies from.
function textures(model){
 const chunks=[],images=[],bufferViews=[];let size=0
 model.doc.images.forEach((image,i)=>{
   const v=model.doc.bufferViews[image.bufferView],o=v.byteOffset||0
   const data=shrink(model.bin.subarray(o,o+v.byteLength),SIDES[i],QUALITY[i]),pad=(4-data.length%4)%4
   images.push({mimeType:'image/jpeg',bufferView:i});bufferViews.push({buffer:0,byteOffset:size,byteLength:data.length})
   chunks.push(data,Buffer.alloc(pad));size+=data.length+pad
 })
 return save({asset:{version:'2.0'},images,bufferViews},chunks,size)
}
// The points where a membrane meets the body stay fixed on both, so reducing cannot open the joint.
function joint(model,S){
 const rim=new Set();if(model.doc.meshes.length<2)return rim
 const [body,web]=model.doc.meshes.map(m=>m.primitives[0]),P=model.read(body.attributes.POSITION),Q=model.read(web.attributes.POSITION)
 if(P.length!==Q.length)throw Error('Expected a shared vertex layout')
 const weld=S.generatePositionRemap(model.read(0),3),faces=model.read(web.indices),edges=new Map(),edge=new Uint8Array(weld.length)
 for(let i=0;i<faces.length;i++){const a=weld[faces[i]],b=weld[faces[i%3===2?i-2:i+1]],k=Math.min(a,b)*weld.length+Math.max(a,b);edges.set(k,(edges.get(k)||0)+1)}
 for(const [k,n] of edges)if(n===1)edge[Math.floor(k/weld.length)]=edge[k%weld.length]=1
 for(let i=0;i<weld.length;i++)if(edge[weld[i]])rim.add(i)
 return rim
}
async function optimize(full,budget,join=false,keep=null,still=false){
 // Eyelids are small already. Set them aside and put them back unchanged.
 const bytes=strip(full)
 const {MeshoptSimplifier:S}=await import('meshoptimizer');await S.ready
 const model=open(join?rejoin(bytes,S).out:bytes)
 if(!still&&!model.doc.animations?.length)throw Error('Requires an animated model')
 const fixed=joint(model,S);if(keep){const P=model.read(model.doc.meshes[0].primitives[0].attributes.POSITION);for(let i=0;i<P.length/3;i++)if(keep(P[3*i],P[3*i+1],P[3*i+2]))fixed.add(i);
   // These points come on top, so the rest of the body keeps its share.
   budget=[budget[0]+2*new Set([...fixed].map(i=>P[3*i]+','+P[3*i+1]+','+P[3*i+2])).size,...budget.slice(1)]}
 const out=stamp(carry(full,reduce({...model,rim:fixed},textures(model),S,budget)),sha(full))
 verify(out,false)
 return out
}
async function onPoints(slug,full,budget){
 const {MeshoptSimplifier:S}=await import('meshoptimizer');await S.ready
 const {writer,painted}=require('./paint.cjs'),m=open(full),doc=structuredClone(m.doc),W=writer(doc),seen=new Map()
 const copy=i=>{if(!seen.has(i)){const a=m.doc.accessors[i];seen.set(i,W.add(m.read(i),a.type,{range:!!a.min,normalized:a.normalized}))}return seen.get(i)}
 m.doc.meshes.forEach((mesh,k)=>{const p=painted(m,S,W,mesh,budget[k],2048,true,.5);delete p.count;doc.meshes[k].primitives=[{...p,material:mesh.primitives[0].material}]})
 for(const s of doc.skins||[])s.inverseBindMatrices=copy(s.inverseBindMatrices)
 for(const c of doc.animations||[])for(const s of c.samplers){s.input=copy(s.input);s.output=copy(s.output)}
 doc.materials=doc.materials.map(({name,alphaMode,doubleSided})=>({name,alphaMode,doubleSided,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.6}}));delete doc.images;delete doc.textures;delete doc.samplers
 const out=stamp(W.done(),sha(full)),r=inspect(out,0);if(r.open||r.nonManifold||r.winding||r.collapsed||r.seamWeights)throw Error('Invalid body '+JSON.stringify(r))
 return out
}
async function main(slug,given){
 if(slug==='cubi')throw Error('Cubi has its own smoothing steps, see archive/early-v2/scripts/cubi-game.cjs')
 const entry=Object.values(require('../assets/roster.json')).find(r=>r.slug===slug);if(!entry)throw Error('Use a roster slug')
 const dir=path.join(root,'assets/characters',slug),game=path.join(dir,'game.glb')
 const eye=EYES[slug]
 // Keep the detail of the version in use.
 let budget=[20000,8500]
 if(fs.existsSync(game)){const {doc}=open(strip(fs.readFileSync(game)));budget=doc.meshes.map(m=>doc.accessors[m.primitives[0].indices].count/3)}
 if(require('./revise.cjs').lidEdge(slug))budget=[20000]
 const source=fs.readFileSync(given||path.join(dir,entry.still?'studio.glb':'swim.glb'));budget=PAINT[slug]||MORE[slug]||budget
 const out=PAINT[slug]?await onPoints(slug,source,budget):await optimize(source,budget,JOIN.includes(slug),require('./revise.cjs').lidEdge(slug)||eye&&((x,y,z)=>Math.hypot(y-eye[0],z-eye[1])<eye[2]),entry.still),folder=path.join(root,'work/trials',slug)
 fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(path.join(folder,'game-optimized.glb'),out)
 const {doc}=open(out);console.log(slug,doc.meshes.map(m=>doc.accessors[m.primitives[0].indices].count/3).join('+'),'triangles',(out.length/1e6).toFixed(1)+' MB, was',budget.join('+'))
}
module.exports={optimize}
if(require.main===module)main(...process.argv.slice(2)).catch(e=>{console.error(process.argv[2],e.message);process.exitCode=1})
