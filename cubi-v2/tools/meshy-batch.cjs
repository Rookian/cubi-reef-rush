// Generate raw studio candidates with Meshy 7.5 multi-image. PAID. Requires the owner's explicit
// approval of the animals and the budget. Usage from cubi-v2:
//   node tools/meshy-batch.cjs --max-credits <total> --floor <balance to keep> [--dry-run] <slug>...
// --attempt <n> for an authorized new attempt, --owner-sheet <sha256> for the exact sheet the owner handed over with the request.
// One attempt per slug and number under work/meshy/<slug>/<n>. Rerunning resumes the same task and never pays twice.
const fs=require('node:fs'),path=require('node:path'),{execFile}=require('node:child_process')
const {root,sha}=require('./history.cjs'),roster=require('../assets/roster.json')
const ledger=require('../reviews/decisions.json').species
const args=process.argv.slice(2),flag=n=>{const i=args.indexOf(n);return i<0?null:args.splice(i,2)[1]}
const max=+flag('--max-credits'),floor=+flag('--floor'),attempt=flag('--attempt')||'1',owner=flag('--owner-sheet'),dry=args.includes('--dry-run'),slugs=args.filter(a=>a!=='--dry-run')
const PRICE=35,base=path.join(root,'work/meshy')
if(!(max>0)||!(floor>=0)||!slugs.length)throw Error('Set --max-credits, --floor and at least one slug')
const cli=path.join(process.env.APPDATA,'npm/node_modules/meshy-cli')
const bin=path.join(cli,Object.values([].concat(require(path.join(cli,'package.json')).bin).map(b=>typeof b==='string'?b:b.meshy))[0])
const meshy=(...a)=>new Promise(done=>execFile(process.execPath,[bin,...a,'--format','json','--no-update-check'],{maxBuffer:1<<28},(err,out)=>{
 let j;try{j=JSON.parse(out)}catch{j={ok:false,error:{code:'unreadable',message:String(err?.message||out).slice(0,300)}}}done(j)}))
// Front first. The flounder's "side" file repeats its top view, so its true profile ("back") is used.
// The feather star's straight top view was taken for its front, so it gets upright views only. rear and left are front and side mirrored.
// The worm's sheet shows its front twice and one angled view. Its top view stays out for the same reason.
// The clam's end views hide its length: with them it came out far too short. Its angled side view and top view show it.
const order=(slug,has)=>slug==='giant-clam'?['side','top']:slug==='christmas-tree-worm'?['front','hero']:slug==='feather-star'?['front','side','rear','left']:slug==='peacock-flounder'?['front','top','back','bottom']:['front','side',has('bottom')?'bottom':'back','top']
let stop=null,gate=Promise.resolve()
const jobFile=s=>path.join(base,s,attempt,'job.json'),load=s=>fs.existsSync(jobFile(s))?JSON.parse(fs.readFileSync(jobFile(s))):null
const store=(s,j)=>{const f=jobFile(s);fs.writeFileSync(f+'.tmp',JSON.stringify(j,null,2),{flush:true});fs.renameSync(f+'.tmp',f)}
const reserved=()=>!fs.existsSync(base)?0:fs.readdirSync(base).flatMap(s=>fs.readdirSync(path.join(base,s)).map(n=>path.join(base,s,n,'job.json'))).filter(f=>fs.existsSync(f)).reduce((s,f)=>s+(JSON.parse(fs.readFileSync(f)).credits??PRICE),0)
async function submit(slug){
 const old=load(slug);if(old?.task)return old
 if(old)throw Error('Earlier submission has an unknown outcome. Check "meshy operations show '+old.operation+'" first')
 if(stop)throw Error('Stopped: '+stop)
 const id=Object.keys(roster).find(k=>roster[k].slug===slug),dir=path.join(root,'assets/characters',slug)
 if(!id||attempt==='1'&&fs.existsSync(path.join(dir,'studio.glb')))throw Error('Unknown slug or model already exists')
 const concept=sha(fs.readFileSync(path.join(dir,'concept.png'))),ok=ledger[id]?.decisions?.Concept
 if(concept!==owner&&(ok?.action!=='approve'||ok.version!==concept))throw Error('Concept approval missing or stale')
 const views=order(slug,n=>fs.existsSync(path.join(dir,'views',n+'.png'))).map(n=>path.join(dir,'views',n+'.png'))
 const operation='cubi-v2-'+slug+'-'+attempt
 const cmd=['multi-image-to-3d','create',...views.flatMap(v=>['--image-urls',v]),'--ai-model','meshy-7.5','--geometry-resolution','2k','--should-texture',
   '--texture-model','meshy-7','--texture-resolution','4k','--enable-pbr','--remove-lighting','--target-formats','glb']
 if(dry){const r=await meshy(...cmd,'--dry-run');console.log(slug,r.ok?'dry run ok':JSON.stringify(r.error),views.map(v=>path.basename(v,'.png')).join(' '));return null}
 const b=await meshy('balance','get');if(!b.ok)throw Error('Balance unavailable')
 if(reserved()+PRICE>max)throw Error(stop='credit limit '+max+' reached')
 if(b.result.balance-PRICE<floor)throw Error(stop='balance floor '+floor+' reached')
 fs.mkdirSync(path.dirname(jobFile(slug)),{recursive:true})
 const job={slug,id,operation,concept,inputs:views.map(v=>({view:path.basename(v),sha256:sha(fs.readFileSync(v))})),settings:cmd.slice(2+2*views.length),submitted:new Date().toISOString()}
 store(slug,job)
 const r=await meshy(...cmd,'--operation-id',operation)
 job.task=r.result?.submission?.task_id
 if(!job.task){job.error=r.error;job.submission=r.result?.submission?.state;store(slug,job);throw Error(stop='submission failed for '+slug+': '+JSON.stringify(r.error).slice(0,300))}
 store(slug,job);console.log(slug,'submitted');return job
}
async function run(slug){
 const job=await(gate=gate.catch(()=>{}).then(()=>submit(slug)));if(!job||job.raw)return
 const dir=path.dirname(jobFile(slug)),out=path.join(dir,'raw.glb')
 const r=await meshy('tasks','wait',job.task,'--timeout','3600','--output',out,'--workspace',dir),t=r.result?.task
 job.status=t?.status;job.credits=t?.consumed_credits
 if(fs.existsSync(out)&&t?.status==='SUCCEEDED')job.raw=sha(fs.readFileSync(out));else job.error=r.error
 store(slug,job)
 if(job.credits>PRICE)stop='unexpected price '+job.credits+' for '+slug
 console.log(slug,job.status,job.credits+' credits',job.raw?(fs.statSync(out).size/1e6).toFixed(1)+' MB':JSON.stringify(r.error).slice(0,300))
}
(async()=>{
 const q=[...slugs];let failed=0
 await Promise.all(Array.from({length:dry?4:5},async()=>{while(q.length){const s=q.shift();try{await run(s)}catch(e){failed++;console.log(s,'NOT DONE:',e.message)}}}))
 const b=await meshy('balance','get');console.log('reserved or spent',reserved(),'balance',b.result?.balance);if(failed)process.exitCode=1
})()
