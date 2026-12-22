const test=require('node:test'),assert=require('node:assert')
test('online and local reviews are joined without losing any',async()=>{
 const {merge}=await import('../gallery/merge-reviews.mjs'),e=n=>({comment:n}),r=(...h)=>({name:'x',decisions:{},history:h.map(e)})
 const {data,taken,conflicts}=merge({schema:1,species:{a:r('1'),b:r('1','2'),c:r('1','2')}},{schema:1,species:{a:r('1','9'),b:r('1'),c:r('1','3')}})
 assert.deepEqual(taken,['a']);assert.deepEqual(conflicts,['c'])
 assert.equal(data.species.a.history.length,2);assert.equal(data.species.b.history.length,2);assert.equal(data.species.c.history[1].comment,'2')
})
