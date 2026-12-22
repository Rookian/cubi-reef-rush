const fs=require('node:fs'),path=require('node:path'),http=require('node:http')
const {createHash,randomUUID}=require('node:crypto')
const {createWorker}=require('./gallery-worker.cjs')
const root=path.resolve(__dirname,'..')
const statePath=path.join(root,'reviews/decisions.json')
const roster=require('../assets/roster.json')
const history=require('../tools/history.cjs').store()
const {staleAnimation,staleGame,listed}=require('../tools/lineage.cjs')
const assetDir=id=>'assets/characters/'+roster[id].slug+'/'
const keyOf=f=>path.relative(root,f).split(path.sep).join('/')
function digest(bytes){return createHash('sha256').update(bytes).digest('hex')}
function measure(bytes){
 const doc=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)))
 const triangles=doc.meshes.flatMap(m=>m.primitives).reduce((sum,p)=>sum+doc.accessors[p.indices??p.attributes.POSITION].count/3,0)
 return {triangles,mb:(bytes.length/1e6).toFixed(2),animated:!!doc.animations?.length}
}
function signature(extra){
 const result=[]
 for(const [dir,pattern] of [
   ['gallery',/\.(?:html|m?js)$/],['assets',/^sources\.json$/],['reference/toon',/\.js$/],['reference',/\.js(?:on)?$/],['reviews/integration',/\.json$/],
   ...Object.keys(roster).map(id=>[assetDir(id),/\.(?:png|glb)$/])
 ]){
   const folder=path.join(root,dir)
   if(!fs.existsSync(folder))continue
   for(const name of fs.readdirSync(folder).filter(n=>pattern.test(n)).sort()){
     const s=fs.statSync(path.join(folder,name))
     result.push([dir,name,s.size,s.mtimeMs,s.ctimeMs])
   }
 }
 if(extra)result.push(fs.readFileSync(extra,'utf8'))
 return digest(JSON.stringify(result))
}
async function snapshot(file,build){
 const {ITEMS}=await import('../reference/toon/review-catalog.js?build='+build)
 const {stages,idOf,progress,galleryItems}=await import('./workflow.mjs?build='+build)
 const entries=[{en:'Cubi (yellow boxfish)'},...galleryItems(ITEMS)]
 const paths=new Map(),catalog={},versions={},outdated={},origins=listed(),changed={},sources={},hashes=new Map()
 function register(relative){
   const full=path.join(root,relative)
   if(!fs.existsSync(full))return null
   paths.set('/'+relative,full)
   return full
 }
 function hash(full){
   if(!hashes.has(full))hashes.set(full,digest(fs.readFileSync(full)))
   return hashes.get(full)
 }
 for(const item of entries){
   const id=idOf(item)
   const dir=assetDir(id)
   const concept=register(dir+'concept.png')
   const master=register(dir+'studio.glb')
   const swim=register(dir+'swim.glb')
   const model=swim||master
   const game=register(dir+'game.glb')
   for(const source of new Set([master,swim,game]))if(source){
     const key=keyOf(source)
     if(!history.list(key).some(v=>v.hash===hash(source)))history.archive(key,fs.readFileSync(source),'Detected on gallery refresh',path.basename(source,'.glb'))
   }
   if(model){
     catalog[id]={studio:id!=='cubi'&&master?{url:'/'+keyOf(master),...measure(fs.readFileSync(master))}:null,url:'/'+keyOf(model),...measure(fs.readFileSync(model)),
       game:game?{url:'/'+keyOf(game),...measure(fs.readFileSync(game))}:null}
   }
   // Production sign-off requires a recorded in-game regression report for this GLB.
   const report=path.join(root,'reviews','integration',id+'.json')
   const tested=game&&fs.existsSync(report)&&JSON.parse(fs.readFileSync(report,'utf8')).gameVersion===hash(game)
   sources[id]=[concept,id==='cubi'?model:master,swim,game,tested?report:null]
   versions[id]=sources[id].map(f=>f?hash(f):null)
   const bytes=[master,swim,game].map(f=>f&&fs.readFileSync(f))
   outdated[id]=[false,false,!!(swim&&master)&&staleAnimation(bytes[1],bytes[0],origins),!!(game&&(roster[id].still?master:swim))&&staleGame(bytes[2],bytes[roster[id].still?0:1],origins),false]
   changed[id]=sources[id].map(f=>f?fs.statSync(f).mtimeMs:null)
 }
 for(const v of ['hero','side','front','back','top'])register(assetDir('cubi')+'views/'+v+'.png')
 const bundle=require('esbuild').buildSync({entryPoints:[path.join(__dirname,'viewer.js')],bundle:true,write:false,minify:true}).outputFiles[0].text
 const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').replace('/*bundle*/',()=> 'window.roster='+JSON.stringify(roster)+';window.galleryBuild='+JSON.stringify(build)+';window.availableSheets='+JSON.stringify(Object.keys(versions).filter(id=>versions[id][0]))+';window.catalog='+JSON.stringify(catalog)+';'+bundle)
 function read(){
   const data=JSON.parse(fs.readFileSync(file,'utf8'))
   if(data.schema!==1||!data.species)throw Error('Invalid review file')
   for(const item of entries){
     const id=idOf(item)
     const rec=data.species[id]??={name:item.en,decisions:{},history:[]}
     if(rec.name!==item.en)throw Error('Review ID mismatch: '+id)
   }
   return data
 }
 function save(data){
   if(file===statePath)history.archive('reviews/decisions.json',fs.readFileSync(file),'Before review save','reviews')
   const temp=file+'.'+process.pid+'.tmp'
   fs.writeFileSync(temp,JSON.stringify(data,null,2)+'\n',{encoding:'utf8',flush:true})
   fs.renameSync(temp,file)
 }
 read()
 return {measure,build,read,save,paths,html,versions,outdated,changed,sources,hash,stages,progress}
}
async function createServer(file=statePath,extra,workerFactory){
 const token=randomUUID()
 let live=await snapshot(file,signature(extra)),candidate,started,updating=false
 const worker=createWorker(path.join(path.dirname(file),'gallery-runs.local.json'),workerFactory,job=>{
   const rec=live.read().species[job.id]
   if(rec.name!==job.name||rec.history.length!==job.revision)return false
   const index=live.stages.indexOf(job.stage)
   if(live.progress(rec,live.versions[job.id],live.outdated[job.id],roster[job.id].still)[index]!==job.reviewStatus)return false
   return live.sources[job.id].every((source,i)=>job.versions[i]===(source?digest(fs.readFileSync(source)):null))
 })
 async function check(){
   if(updating)return
   const next=signature(extra)
   if(next===live.build){candidate=null;return}
   if(candidate!==next){candidate=next;started=Date.now();return}
   if(Date.now()-started<650)return
   updating=true
   try{
     const fresh=await snapshot(file,next)
     if(signature(extra)===next){live=fresh;candidate=null}
   }finally{updating=false}
 }
 const server=http.createServer(async(req,res)=>{
   const host='127.0.0.1:'+server.address().port
   const send=(code,value)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(value))}
   res.setHeader('Cache-Control','no-store')
   res.setHeader('X-Frame-Options','DENY')
   res.setHeader('X-Content-Type-Options','nosniff')
   try{
     if(req.headers.host!==host)return send(403,'Local access only')
     const route=req.url.split('?')[0]
     if(req.method==='GET'&&route==='/changes'){
       await check()
       return send(200,{build:live.build,reviews:digest(fs.readFileSync(file)),pool:worker.snapshot(),token})
     }
     const {build,read,save,paths,html,versions,outdated,changed,sources,hash,stages,progress}=live
     if(req.method==='GET'){
       if(route==='/'){res.writeHead(302,{Location:'/gallery/'});return res.end()}
       // The story page and its pictures are read fresh, they need no build.
       if(route==='/gallery/story'||route==='/gallery/story.html'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(fs.readFileSync(path.join(__dirname,'story.html')))}
       if(/^\/gallery\/story\/[\w-]+\.jpg$/.test(route)&&fs.existsSync(path.join(root,route))){res.writeHead(200,{'Content-Type':'image/jpeg'});return res.end(fs.readFileSync(path.join(root,route)))}
       if(route==='/gallery/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(html)}
       if(route==='/reviews')return send(200,{...read(),versions,outdated,changed,build,reviews:digest(fs.readFileSync(file)),pool:worker.snapshot(),token})
       const full=paths.get(route)
       if(!full)return send(404,'Unknown asset')
       const type={'.html':'text/html; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.glb':'model/gltf-binary'}[path.extname(full)]
       res.writeHead(200,{'Content-Type':type,'Content-Length':fs.statSync(full).size})
       const stream=fs.createReadStream(full).on('error',()=>res.destroy())
       // A page closed while loading must not keep the model open, or Windows refuses to replace it.
       res.on('close',()=>stream.destroy());return stream.pipe(res)
     }
     if(req.method!=='POST'||!['/reviews','/worker','/versions'].includes(route)||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return send(403,'Local gallery only')
     let body=''
     req.setEncoding('utf8')
     for await(const chunk of req){body+=chunk;if(body.length>24000)return send(413,'Review too long')}
     let input
     try{input=JSON.parse(body)}catch{return send(400,'Invalid review')}
     const {id,stage,action,comment,revision,version,angle,time,comparing}=input
     if(route==='/worker'){
       if(req.headers['x-gallery-token']!==token)return send(403,'Refresh the gallery before starting a task.')
       if(action!=='start'){
         if(!worker.configure(action,input.value))return send(409,'Invalid setting or task already started.')
         return send(200,worker.snapshot())
       }
     }
     if(live.build!==build||input.build!==build||signature(extra)!==build)return send(409,'Gallery updating. Please retry after refresh.')
     const index=stages.indexOf(stage)
     if(!Object.hasOwn(versions,id)||index<0)return send(400,'Unknown species or stage')
     const data=read(),rec=data.species[id]
     if(revision!==rec.history.length||version!==versions[id][index])return send(409,'Review changed. Refresh and retry.')
     const status=progress(rec,versions[id],outdated[id],roster[id].still)[index]
     if(route==='/versions'){
       if(req.headers['x-gallery-token']!==token)return send(403,'Refresh the gallery.')
       const source=sources[id][index]
       if(index<1||index>3||!source)return send(400,'Choose an existing model stage.')
       const key=keyOf(source)
       if(action==='list')return send(200,history.list(key))
       if(action!=='restore'||worker.active(id)||status==='Locked')return send(409,'Restore unavailable.')
       if(!history.list(key).some(v=>v.hash===input.hash))return send(400,'Unknown revision.')
       history.restore(key,input.hash,version)
       return send(200,'Restored. Refreshing gallery…')
     }
     if(route==='/worker'){
       if(worker.active(id))return send(409,'This species already has a task.')
       if(['Locked','Approved','Not needed'].includes(status)||stage==='Integration')return send(409,'Choose an open production stage.')
       worker.start(id,rec,stage,status,versions[id])
       return send(202,worker.snapshot())
     }
     if(!['approve','comment','reopen'].includes(action)||typeof comment!=='string'||comment.length>3000||
        (!comment.trim()&&action==='comment'))return send(400,'Invalid decision or missing comment')
     if(worker.active(id)&&action!=='comment')return send(409,'Finish or remove the task before changing decisions.')
     if(action==='approve'&&status==='Outdated')return send(409,'Made from an older version. It must be rebuilt before approval.')
     if(action!=='comment'){
       if(['Locked','Missing','Not needed'].includes(status)||(action==='reopen')!==(status==='Approved'))return send(409,'This step is unavailable.')
       for(const f of new Set(sources[id].slice(0,index+1)))if(f&&digest(fs.readFileSync(f))!==hash(f))return send(409,'Asset changed. Wait for automatic refresh.')
     }
     if(action==='approve'&&index>0&&index<4){
       const src=sources[id][index],bytes=fs.readFileSync(src)
       if(history.archive(keyOf(src),bytes,'Manual approval',stage,'approval')!==version)return send(409,'Version changed.')
     }
     const event={stage,action,comment:comment.trim(),version,at:new Date().toISOString(),
       view:{angle:typeof angle==='string'?angle.slice(0,40):null,time:Number.isFinite(time)?time:null,comparing:!!comparing}}
     rec.history.push(event)
     if(action!=='comment'){
       for(const key of stages.slice(index))delete rec.decisions[key]
       if(action!=='reopen')rec.decisions[stage]=event
     }
     save(data)
     send(200,rec)
   }catch(err){console.error(err);send(500,'Could not access the review file. No save confirmed.')}
 })
 return server
}
async function reviewSnapshot(){
 const {read,versions,outdated,progress}=await snapshot(statePath,signature())
 const {species}=read()
 return Object.fromEntries(Object.keys(versions).map(k=>[k,progress(species[k],versions[k],outdated[k],roster[k].still)]))
}
module.exports={createServer,snapshot,reviewSnapshot}
if(require.main===module)createServer().then(server=>{
 if(process.argv.includes('--initialize'))return
 server.listen(4180,'127.0.0.1',()=>console.log('Character reviews at http://127.0.0.1:4180/gallery/'))
})


