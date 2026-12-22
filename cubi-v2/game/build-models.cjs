// Lighter copies of the optimized models, for distant corals and for schools of fish.
// Usage from cubi-v2: node game/build-models.cjs [slug]...   Reads assets/characters, writes game/models only.
// mid: textured, a quarter of the triangles. far: painted per point, no textures. tiny: the same for the background.
// Fish keep their joints in both copies, the movement is read from mid. Each file names its source by hash.
const fs=require('node:fs'),path=require('node:path')
const {open}=require('../tools/repair-fins.cjs'),{writer,picture,shrink,attributes,painted,widths}=require('../tools/paint.cjs'),{strip}=require('../tools/face.cjs'),{stamp}=require('../tools/lineage.cjs'),{root,sha}=require('../tools/history.cjs')
const CORALS=['staghorn-coral','table-coral','cauliflower-coral','brain-coral','scroll-coral','purple-pore-coral','finger-coral','bubble-coral','mushroom-coral','carnation-tree-coral','sea-whips','orange-cup-coral','bubble-tip-anemone']
// Colors on points or no optimized model yet: painted copies are made from the animated model.
const EARLY=['fire-coral','toadstool-leather-coral','pulsing-xenia','giant-clam']
const SCHOOLS=['anthias','lunar-fusilier','palette-surgeonfish','blue-green-chromis','moorish-idol','foxface-rabbitfish','emperor-angelfish','needlefish','trumpetfish','yellowtail-damselfish','pink-skunk-clownfish','clownfish','blackspotted-puffer-yellow','clown-triggerfish','titan-triggerfish','clown-surgeonfish','brown-sailfin-tang','threadfin-butterflyfish','orange-lined-triggerfish','silversides','parrotfish','coral-grouper','schooling-bannerfish','cleaner-wrasse','bigfin-reef-squid']
function mid(m,S,budget,side){
 const doc=structuredClone(m.doc),W=writer(doc),counts=[]
 m.doc.meshes.forEach((mesh,k)=>{
   const part=mesh.primitives[0],{P,A}=attributes(m,part),I=Uint32Array.from(m.read(part.indices))
   const [ids]=S.simplifyWithAttributes(I,P,3,A,5,[.01,.01,.01,.3,.3],null,3*budget[k],1,[]);counts.push(ids.length/3)
   const used=[...new Set(ids)],at=new Map(used.map((v,i)=>[v,i])),attr={}
   for(const [name,id] of Object.entries(part.attributes)){const a=m.doc.accessors[id],w=widths[a.type],s=m.read(id),d=new s.constructor(used.length*w);used.forEach((v,i)=>d.set(s.subarray(v*w,v*w+w),i*w));attr[name]=W.add(d,a.type,{target:34962,range:name==='POSITION',normalized:a.normalized})}
   doc.meshes[k].primitives=[{...part,attributes:attr,indices:W.add(Uint16Array.from(ids,i=>at.get(i)),'SCALAR',{target:34963})}]
 })
 const seen=new Map(),copy=i=>{if(!seen.has(i)){const a=m.doc.accessors[i];seen.set(i,W.add(m.read(i),a.type,{range:!!a.min,normalized:a.normalized}))}return seen.get(i)}
 for(const s of doc.skins||[])s.inverseBindMatrices=copy(s.inverseBindMatrices)
 for(const c of doc.animations||[])for(const s of c.samplers){s.input=copy(s.input);s.output=copy(s.output)}
 doc.images=m.doc.images.map((im,i)=>({mimeType:'image/jpeg',bufferView:W.view(shrink(picture(m,i),i?side/2:side).bytes)}))
 return [W.done(),counts]
}
function far(m,S,budget,side=256,fins=0){
 const doc={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],materials:[{name:'Far',doubleSided:!!fins,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.75}}]},W=writer(doc)
 const parts=[painted(m,S,W,m.doc.meshes[0],budget,side,!!fins,.35)];if(fins&&m.doc.meshes[1])parts.push(painted(m,S,W,m.doc.meshes[1],fins,side,true,.35))
 const counts=parts.map(p=>{const n=p.count;delete p.count;return n});doc.meshes=[{primitives:parts}];return [W.done(),counts]
}
// Some textures are cut into so many pieces that the textured copy stays heavy. Those are painted per point.
const light=(m,S)=>{const r=mid(m,S,[6000,2400],1024);return r[1][0]>9000?far(m,S,9000,1024):r}
import('meshoptimizer').then(async({MeshoptSimplifier:S})=>{await S.ready
 const want=process.argv.slice(2)
 for(const slug of [...CORALS,...EARLY,...SCHOOLS].filter(s=>!want.length||want.includes(s))){
   const bytes=fs.readFileSync(path.join(root,'assets/characters',slug,EARLY.includes(slug)?'swim.glb':'game.glb')),m=open(strip(bytes)),put=(name,[out,counts])=>{fs.writeFileSync(path.join(__dirname,'models',slug+'-'+name+'.glb'),stamp(out,sha(bytes)));return name+' '+counts.join('+')+' '+(out.length/1e3).toFixed(0)+' kB'}
   if(SCHOOLS.includes(slug))console.log(slug,put('mid',mid(m,S,[7000,2400],1024)),put('far',far(m,S,1500,1024,500)))
   else console.log(slug,...(EARLY.includes(slug)?[put('near',far(m,S,24000,2048))]:[]),put('mid',EARLY.includes(slug)?far(m,S,8000,2048):light(m,S)),put('far',far(m,S,2600,1024)),put('tiny',far(m,S,500,512)))
 }
}).catch(e=>{console.error(e);process.exitCode=1})
