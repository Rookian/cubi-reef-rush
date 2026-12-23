const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),{spawn}=require('node:child_process'),path=require('node:path'),fs=require('node:fs')
const root=path.resolve(__dirname,'..')
test('every pearl floats free of the seabed, boulders and gate',async()=>{
 const T=await import('three'),{createWorld,ground,middle,base,LENGTH}=await import('../game/src/world.js'),{pearls}=await import('../game/src/pearls.js'),w=await createWorld(new T.Scene())
 assert.equal(pearls.length,125);const v=new T.Vector3(),inv=w.boulders.map(m=>m.clone().invert())
 for(const p of pearls){assert.ok(p.s>0&&p.s<LENGTH);const y=base(p.s)+p.h,name='pearl at '+p.s+', '+p.u.toFixed(1);assert.ok(y>ground(p.u,p.s)[0]+.3,name+' is in the ground')
   for(const m of inv)assert.ok(v.set(middle(p.s)+p.u,y,-p.s).applyMatrix4(m).length()>1,name+' is in a boulder')}
})
test('swimmers are led out of rocks, the ground and the ship, and left alone in open water',async()=>{
 const T=await import('three'),{createWorld,middle,base,ground}=await import('../game/src/world.js'),{createSpace}=await import('../game/src/space.js'),w=await createWorld(new T.Scene()),s=createSpace(w),v=new T.Vector3(),o=new T.Vector3()
 for(const m of w.boulders.filter((_,i)=>i%9===0)){v.setFromMatrixPosition(m).add({x:.05,y:.1,z:.02});if(new T.Vector3().setFromMatrixScale(m).x<.5)continue;o.set(0,0,0);assert.ok(s.push(v,.2,o)>0);for(let i=0;i<40;i++){o.set(0,0,0);if(!s.push(v,.2,o))break;v.add(o)}o.set(0,0,0);assert.ok(s.push(v,0,o)<.25,'stuck in a boulder at '+v.z)}
 for(const u of [-4.7,4.7]){v.set(middle(258)+u,base(258)+3,-258);o.set(0,0,0);assert.ok(s.push(v,.2,o)>0,'the ship has walls')}
 for(const at of [20,60,258]){v.set(middle(at),base(at)+2.6,-at);o.set(0,0,0);assert.equal(s.push(v,.3,o),0)}
 v.set(middle(60),ground(0,60)[0]-.5,-60);o.set(0,0,0);assert.ok(s.push(v,.1,o)>0&&o.y>0)
})
test('the light models were made from the installed optimized models',()=>{
 const dir=path.join(root,'game/models');if(!fs.existsSync(dir))return
 const sha=f=>require('node:crypto').createHash('sha256').update(fs.readFileSync(f)).digest('hex')
 for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.glb'))){const b=fs.readFileSync(path.join(dir,f)),json=b.subarray(20,20+b.readUInt32LE(12)).toString();const home=path.join(root,'assets/characters',f.replace(/-(near|mid|far|tiny)\.glb$/,''));assert.ok(['game.glb','swim.glb'].some(n=>fs.existsSync(path.join(home,n))&&json.includes(sha(path.join(home,n)))),f+' is outdated: run node game/build-models.cjs')}
})
test('the game server hands out only the game',async()=>{
 const port=4189,child=spawn(process.execPath,[path.join(root,'game/server.cjs'),String(port)]);await new Promise((ok,no)=>{child.stdout.once('data',ok);child.once('exit',no)})
 const get=(url,host='127.0.0.1:'+port)=>new Promise((ok,no)=>http.get({port,host:'127.0.0.1',path:url,headers:{host}},r=>{r.resume();r.on('end',()=>ok(r.statusCode))}).on('error',no))
 try{assert.equal(await get('/'),200);assert.equal(await get('/game.js'),200);for(const u of ['/animals/../../package.glb','/package.json','/animals/none.glb','/models/%2e%2e%2fx.glb'])assert.equal(await get(u),404,u);assert.equal(await get('/','example.com'),403)}finally{child.kill()}
})
