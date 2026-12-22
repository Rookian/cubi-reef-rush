const test=require('node:test'),assert=require('node:assert/strict'),{createHash}=require('node:crypto')
const {stamp,staleGame,staleAnimation}=require('../tools/lineage.cjs')
const sha=b=>createHash('sha256').update(b).digest('hex')
function glb(surface,paint,extra={}){
 const bin=Buffer.from([surface,0,0,0,7,0,0,0,paint,0,0,0]);let json=Buffer.from(JSON.stringify({asset:{version:'2.0'},...extra,
   accessors:[{bufferView:0},{bufferView:1}],meshes:[{primitives:[{attributes:{POSITION:0,TEXCOORD_0:1}}]}],images:[{bufferView:2}],
   bufferViews:[0,4,8].map(byteOffset=>({buffer:0,byteOffset,byteLength:4}))}))
 json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)])
 const head=Buffer.alloc(20),mid=Buffer.alloc(8);head.write('glTF');head.writeUInt32LE(2,4);head.writeUInt32LE(28+json.length+bin.length,8);head.writeUInt32LE(json.length,12);head.write('JSON',16)
 mid.writeUInt32LE(bin.length);mid.write('BIN\0',4);return Buffer.concat([head,json,mid,bin])
}
test('an optimized model is outdated as soon as its animation changes',()=>{
 const swim=glb(1,1),newer=glb(1,2),game=stamp(glb(3,3),sha(swim))
 assert.equal(game.readUInt32LE(8),game.length)
 assert.equal(staleGame(game,swim,{}),false);assert.equal(staleGame(game,newer,{}),true)
 const old=glb(3,3);assert.equal(staleGame(old,swim,{}),true)
 const list={[sha(old)]:{source:sha(swim)}};assert.equal(staleGame(old,swim,list),false);assert.equal(staleGame(old,newer,list),true)
})
test('an animation is outdated when the shape or paint of the 3D model changes, not when only the rig differs',()=>{
 const studio=glb(1,1);assert.equal(staleAnimation(glb(1,1,{animations:[{}]}),studio,{}),false)
 assert.equal(staleAnimation(glb(2,1),studio,{}),true);assert.equal(staleAnimation(glb(1,2),studio,{}),true)
})
test('an outdated stage cannot count as ready or approved, and locks what follows',async()=>{
 const {progress}=await import('../gallery/workflow.mjs'),ok=version=>({action:'approve',version})
 const record={decisions:{Concept:ok('a'),'3D model':ok('b'),Animation:ok('c'),Optimization:ok('d')},history:[]},v=['a','b','c','d',null]
 assert.deepEqual(progress(record,v),['Approved','Approved','Approved','Approved','Missing'])
 assert.deepEqual(progress(record,v,[false,false,false,true,false]),['Approved','Approved','Approved','Outdated','Locked'])
 assert.deepEqual(progress(record,v,[false,false,true,true,false]).slice(2),['Outdated','Locked','Locked'])
})
test('a species that stays still skips the animation, but still needs an approved 3D model',async()=>{
 const {progress}=await import('../gallery/workflow.mjs'),ok=version=>({action:'approve',version}),v=['a','b',null,'d',null]
 const record={decisions:{Concept:ok('a'),'3D model':ok('b')},history:[]}
 assert.deepEqual(progress(record,v,null,true),['Approved','Approved','Not needed','Ready for review','Locked'])
 assert.deepEqual(progress(record,v,[false,false,false,true,false],true).slice(2),['Not needed','Outdated','Locked'])
 assert.deepEqual(progress(record,['a','new',null,'d',null],null,true).slice(1),['Edited','Locked','Locked','Locked'])
 assert.deepEqual(progress(record,v).slice(2),['Missing','Locked','Locked'])
})
