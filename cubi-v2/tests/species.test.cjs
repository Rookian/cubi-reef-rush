const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto')
const root=path.resolve(__dirname,'..'),slugs=Object.values(require('../assets/roster.json')).map(r=>r.slug)
// Species that only have a sheet or a 3D model so far have no measured colors and no place in the game yet.
const ready=slugs.filter(s=>fs.existsSync(path.join(root,'assets/characters',s,'game.glb')))
const ONE={layer:['bottom','low','mid','high','surface'],active:['day','night','dusk','always'],social:['alone','pair','group','school','colony'],react:['ignore','leave','dive','hide','freeze','close','follow','guard','hunt']}
test('every species has complete life data and appearance',async()=>{
 const {LIFE}=await import('../reference/life.js'),{LOOKS,FINISH}=await import('../reference/looks.js'),{MOVES}=await import('../reference/species.js')
 assert.deepEqual(Object.keys(LIFE).sort(),[...slugs].sort());assert.deepEqual(Object.keys(LOOKS).sort(),[...slugs].sort())
 for(const [slug,x] of Object.entries(LIFE)){for(const k in ONE)assert.ok(ONE[k].includes(x[k]),slug+' '+k);assert.ok(MOVES[x.moves],slug+' moves')
   for(const k of ['sci','temper','eats','does','fact'])assert.ok(x[k]?.length>2,slug+' '+k);assert.ok(x.cm>0&&x.size>0&&x.where.length===4&&x.where.some(v=>v>0)&&x.group[0]<=x.group[1]&&x.depth[0]<x.depth[1],slug+' numbers');assert.ok(x.danger===0||x.why,slug+' says why it is dangerous')
   for(const o of [...x.home||[],...(x.hunts||[]).filter(h=>h[0]!=='#'),...Object.keys(x.grow?.with||{})])assert.ok(LIFE[o],slug+' names unknown '+o)
   const l=LOOKS[slug];assert.ok(l.shape&&l.pattern&&l.colors.length&&l.surface&&FINISH[l.finish],slug+' looks')}
})
test('every species has partners or a note about living alone, and all of them exist',async()=>{
 const {BONDS,KINDS,LONERS,SURE,bondsOf}=await import('../reference/bonds.js'),seen=new Set()
 for(const [a,kind,b,sure,note] of BONDS){assert.ok(slugs.includes(a)&&slugs.includes(b)&&a!==b,a+' '+b);assert.ok(KINDS[kind]&&SURE[sure]&&note,a+' '+kind+' '+b);const k=[a,b].sort().join()+kind;assert.ok(!seen.has(k),k+' is listed twice');seen.add(k)}
 for(const s of Object.keys(LONERS))assert.ok(slugs.includes(s),s)
 for(const s of slugs){assert.ok(bondsOf(s).length||s==='kraken',s+' has no partner');for(const b of bondsOf(s))assert.ok(bondsOf(b.slug).some(o=>o.slug===s),s+' and '+b.slug+' must both show it')}
})
test('sizes in the game follow the real sizes',async()=>{
 const {LIFE}=await import('../reference/life.js'),l=Object.entries(LIFE).filter(([k,x])=>!x.grow&&k!=='kraken')
 for(const [a,x] of l)for(const [b,y] of l)if(x.cm>=4*y.cm)assert.ok(x.size>y.size,a+' must be larger than '+b)
})
test('the measured colors belong to the installed models',()=>{
 const p=JSON.parse(fs.readFileSync(path.join(root,'reference/palette.json'),'utf8'))
 for(const s of ready){assert.ok(p[s]?.colors.length,s+' has no colors');assert.equal(p[s].version,createHash('sha256').update(fs.readFileSync(path.join(root,'assets/characters',s,'game.glb'))).digest('hex').slice(0,12),s+' changed: run node tools/palette.cjs')}
})
test('every species is in the game',()=>{
 const dir=path.join(root,'game/src'),src=fs.readdirSync(dir).map(f=>fs.readFileSync(path.join(dir,f),'utf8')).join('\n');for(const s of ready)assert.ok(src.includes("'"+s+"'"),s+' is missing in the game')
})
