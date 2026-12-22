// Which file was a model made from? Used by the gallery and the installer.
// An animation must carry the surface and paint of the current 3D model.
// An optimized model must name the current animation: tools/optimize.cjs stores its hash in the file.
// Older files without that note are listed in assets/sources.json by hash, with the reason.
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto')
const root=path.resolve(__dirname,'..'),sha=b=>createHash('sha256').update(b).digest('hex')
function parts(bytes){const end=20+bytes.readUInt32LE(12);return {doc:JSON.parse(bytes.toString('utf8',20,end)),bin:bytes.subarray(end+8),rest:bytes.subarray(end)}}
function stamp(bytes,source){
 const {doc,rest}=parts(bytes);doc.asset.extras={...doc.asset.extras,source}
 let json=Buffer.from(JSON.stringify(doc));json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)])
 const head=Buffer.from(bytes.subarray(0,20));head.writeUInt32LE(20+json.length+rest.length,8);head.writeUInt32LE(json.length,12)
 return Buffer.concat([head,json,rest])
}
// Surface, texture layout and every texture. Rigging leaves these unchanged.
function look(bytes){
 const {doc,bin}=parts(bytes),h=createHash('sha256'),view=i=>{const v=doc.bufferViews[i],o=v.byteOffset||0;h.update(bin.subarray(o,o+v.byteLength))}
 view(doc.accessors[0].bufferView);view(doc.accessors[doc.meshes[0].primitives[0].attributes.TEXCOORD_0].bufferView)
 for(const image of doc.images)view(image.bufferView)
 return h.digest('hex')
}
const listed=()=>{const f=path.join(root,'assets/sources.json');return fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8')):{}}
const known=(hash,source,list)=>list[hash]?.source===source
// Each returns true when the file was made from an older version.
function staleAnimation(swim,studio,list=listed()){return !known(sha(swim),sha(studio),list)&&look(swim)!==look(studio)}
function staleGame(game,swim,list=listed()){const from=sha(swim);return parts(game).doc.asset.extras?.source!==from&&!known(sha(game),from,list)}
module.exports={stamp,staleAnimation,staleGame,listed}
