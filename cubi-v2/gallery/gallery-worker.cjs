const fs=require('node:fs')
const path=require('node:path')
const {spawn}=require('node:child_process')
const {randomUUID}=require('node:crypto')
const {createInterface}=require('node:readline')
const root=path.resolve(__dirname,'..')

// Fixed executable and arguments. Only the server builds a prompt, sent on stdin.
function launch(){
 const cli=process.platform==='win32'
   ? path.join(process.env.APPDATA,'npm/node_modules/@openai/codex/bin/codex.js')
   : null
 const args=['exec','--json','--ephemeral','--no-subagents','--ignore-user-config',
   '--approve-for-me','--output-schema',path.join(__dirname,'worker-result.json'),
   '-c','sandbox_workspace_write.network_access=false','-']
 return spawn(cli?process.execPath:'codex',cli?[cli,...args]:args,{
   cwd:root,windowsHide:true,shell:false,stdio:['pipe','pipe','pipe']
 })
}

function createWorker(file,startProcess=launch,validate=()=>true){
 const stored=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):[]
 const state=Array.isArray(stored)?{limit:2,history:stored}:stored
 const {history}=state
 const running=()=>history.filter(j=>j.status==='running')
 const waiting=()=>history.filter(j=>j.status==='queued')
 const active=id=>history.some(j=>j.id===id&&['running','queued'].includes(j.status))
 function snapshot(){
   return {limit:state.limit,paused:!!state.paused,history}
 }
 function store(){
   const temp=file+'.'+process.pid+'.tmp'
   fs.writeFileSync(temp,JSON.stringify(snapshot(),null,2)+'\n',{flush:true})
   fs.renameSync(temp,file)
 }
 // Never replay a task after a crash. Retain the queue for explicit resumption.
 for(const job of running()){
   Object.assign(job,{status:'interrupted',activity:'Server restarted. Check the workspace before retrying.',ended:Date.now()})
 }
 if(waiting().length)state.paused=true
 if(Array.isArray(stored))for(const job of history){
   if(job.status==='finished'&&job.result?.includes('Optimization QA blocked')){
     job.status='blocked';job.activity='QA blocked · check the result'
   }
 }
 if(history.length)store()
 function pump(){
   while(!state.paused&&running().length<state.limit&&waiting().length){
     const job=waiting()[0]
     let valid=false
     try{valid=validate(job)}catch{}
     if(!valid){
       Object.assign(job,{status:'blocked',ended:Date.now(),activity:'Review or asset changed. Check and start again.'})
       store();continue
     }
     const slots=new Set(running().map(j=>j.slot))
     let slot=1
     while(slots.has(slot))slot++
     Object.assign(job,{started:Date.now(),slot,status:'running',activity:'Starting Codex'})
     store()
     run(job)
   }
 }
 function start(id,record,stage,status,versions){
   if(active(id))throw Error('This species already has a task.')
   const job={key:randomUUID(),id,name:record.name,stage,reviewStatus:status,revision:record.history.length,
     versions,queued:Date.now(),status:'queued',activity:'Waiting for a free worker',steps:0}
   history.push(job)
   store()
   pump()
   return job
 }
 function configure(action,value){
   if(action==='limit'&&Number.isInteger(value)&&value>=1&&value<=4)state.limit=value
   else if(action==='resume')state.paused=false
   else if(action==='pause')state.paused=true
   else if(action==='cancel'){
     const job=waiting().find(j=>j.key===value)
     if(!job)return false
     Object.assign(job,{status:'cancelled',ended:Date.now(),activity:'Removed from queue'})
   }else return false
   store();pump();return true
 }
 function run(job){
   const {id,stage,reviewStatus:status}=job
   const prompt=[
     'Work on this one Reef Rush character in the current repository.',
     'Species: '+job.name+' ('+id+'). Stage: '+stage+'. Current status: '+status+'.',
     'Read AGENTS.md, the character skill, docs/CHARACTERS.md and the saved review for this species in reviews/decisions.json.',
     'Other species may be in progress. Edit only files specific to '+id+'. Use work/worker-output/'+job.key+' for scratch files. Do not edit shared files, the gallery, or another species. Do not run broad rebuilds such as a full asset import. Report any required shared changes as blocked.',
     'Use the saved feedback as design input. Work only on this stage. If the status is Commented, implement and test the revisions asked for in the latest comments. If the asset is missing, prepare it locally where possible. If the status is Outdated, rebuild it from the current previous stage (Optimization: tools/optimize.cjs), then check it. If ready for review, run QA and report issues.',
     'Do not change review records, start another worker, spend credits, upload, publish, or change the live game. Do not replace Meshy with procedural drafting. Stop and explain if external generation or a human decision is needed.',
     'Report status blocked for missing access, incomplete checks, required external work or other blockers. Otherwise report finished. Include a concise English summary of actions, checks, files and blockers. Never mark your own work approved.'
   ].join('\n')
   let completed=false,failed=false,summary=''
   const finish=ok=>{
     if(job.status!=='running')return
     let report
     try{report=JSON.parse(summary)}catch{}
     job.status=!ok?'failed':report?.status==='finished'?'finished':'blocked'
     job.ended=Date.now()
     job.activity=job.status==='blocked'?'Needs attention · check result':ok?'Run finished · check the result':'Run failed · check Codex sign-in and the local sandbox'
     job.result=String(report?.summary||summary||job.activity).slice(0,4000)
     store()
     queueMicrotask(pump)
   }
   try{
     const child=startProcess()
     child.on('error',()=>finish(false))
     child.stdin.on('error',()=>{failed=true})
     child.stderr.resume()
     createInterface({input:child.stdout}).on('line',line=>{
       if(job.status!=='running')return
       let event
       try{event=JSON.parse(line)}catch{return}
       const item=event.item||{}
       if(event.type==='turn.started')job.activity='Working on '+stage.toLowerCase()
       if(event.type==='item.started'){
         job.activity=({command_execution:'Running a project command',file_change:'Editing project files',
           mcp_tool_call:'Using a tool'})[item.type]||'Working on '+stage.toLowerCase()
       }
       if(event.type==='item.completed'){
         if(item.type==='agent_message')summary=item.text||''
         if(['command_execution','file_change','mcp_tool_call'].includes(item.type))job.steps++
         job.activity='Working on '+stage.toLowerCase()
       }
       if(event.type==='turn.failed')failed=true
       if(event.type==='turn.completed')completed=true
     })
     child.once('close',code=>finish(code===0&&completed&&!failed))
     child.stdin.end(prompt)
   }catch{finish(false)}
   return job
 }
 return {start,active,configure,snapshot}
}
module.exports={createWorker,launch}
