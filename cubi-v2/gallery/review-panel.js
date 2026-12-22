import {stages,progress,settled} from './workflow.mjs'
import {online} from './online.js'

const guest=!!online&&!online.admin

const artwork=[
 'M4 20l1-5L17 3a2 2 0 0 1 3 3L8 18zM14 6l4 4M5 15l3 3M12 20h8',
 'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
 'M10 4l12 8-12 8zM3 7h3M1 12h5M3 17h3',
 'M3 3l6 6M3 9h6V3M21 3l-6 6M15 3v6h6M3 21l6-6M3 15h6v6M21 21l-6-6M15 21v-6h6',
 'M8 5h8c3 0 4 2 5 6l1 6c0 3-3 4-5 1l-2-2H9l-2 2c-2 3-5 2-5-1l1-6c1-4 2-6 5-6zM6 11h5M8.5 8.5v5M15 12h.2M18 10h.2'
]
const words={'Ready for review':'To review',Edited:'To review',Outdated:'Needs rebuild',Missing:'Not started','Not needed':'Stays still'}
const toReview=state=>['Ready for review','Edited'].includes(state)
function ago(time){
 const minutes=Math.max(0,(Date.now()-time)/60000)
 return minutes<1?'just now':minutes<60?Math.floor(minutes)+' min ago':minutes<1440?Math.floor(minutes/60)+' h ago':
   minutes<2880?'yesterday':Math.floor(minutes/1440)+' days ago'
}
function decorate(el,i,state,working=false){
 el.dataset.state=state
 el.classList.toggle('working',working)
 const icon=document.createElement('span')
 icon.className='stage-icon'
 icon.setAttribute('aria-hidden','true')
 icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+artwork[i]+'"/></svg>'
 const badge=document.createElement('strong')
 if(working)badge.textContent='⚙'
 else if(state==='Commented')badge.innerHTML='<svg viewBox="0 0 12 12" fill="currentColor"><path d="M2 1h8a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H6L3 11V8H2a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1z"/></svg>'
 else badge.textContent=state==='Approved'?'✓':toReview(state)?'●':state==='Outdated'?'↻':state==='Not needed'?'–':String(i+1)
 icon.append(badge)
 el.prepend(icon)
 if(i<4){
   const arrow=document.createElement('span')
   arrow.className='stage-arrow';arrow.setAttribute('aria-hidden','true')
   el.append(arrow)
 }
}

function tracker(status,working){
 const line=document.createElement('span')
 line.className='track'
 stages.forEach((stage,i)=>{
   const step=document.createElement('span')
   const state=status[i]
   step.dataset.state=state
   step.title=stage+' · '+(working===stage?'AI working':words[state]||state)
   step.setAttribute('aria-label',step.title)
   step.append(['Concept','3D model','Animate','Optimize','Integrate'][i])
   decorate(step,i,state,working===stage)
   line.append(step)
 })
 return line
}

export function createReview(refresh,context,restored,reload,advanceAfterApproval,switchAsset,opened){
 const $=s=>document.querySelector(s)
 const panel=document.createElement('div')
 panel.id='workflow'
 $('#motion').after(panel)
 if(location.protocol==='file:'){
   panel.innerHTML='<div id="steps"></div><small>Snapshot · <a href="http://127.0.0.1:4180/gallery/">Open the live gallery</a> for approvals, comments and automatic updates.</small>'
   const snapshot=k=>window.reviewSnapshot?.[k]||progress(null,[])
   return {select(k){
     $('#steps').replaceChildren(...snapshot(k).map((state,i)=>{
       const el=document.createElement('button'),caption=document.createElement('span')
       el.disabled=true;caption.textContent=words[state]||state
       el.className=state==='Approved'?'done':''
       el.append(stages[i],caption)
       decorate(el,i,state)
       return el
     }))
     $('#workflow a').hash=k
   },loaded(){},paintTabs(){},matches:()=>true,needsReview:()=>false,changed:()=>0,tab:()=>'all',nextTab(){},emptyText:()=>'No species.',badge(b,k){b.append(tracker(snapshot(k)))}}
 }
 panel.innerHTML=`
 <div id="worker"><span id="worker-status" role="status">Connecting to local Codex…</span>
 <span id="worker-detail"></span>
 <button id="start-worker" disabled>Start Codex</button></div>
 <div id="pool">
   <b id="pool-summary"></b>
   <label>Parallel workers <select id="worker-limit"><option>1</option><option>2</option><option>3</option><option>4</option></select></label>
   <button id="pause-queue">Pause queue</button>
 </div>
 <div id="jobs"></div>
 <details id="worker-result" hidden><summary></summary><div></div></details>
 <div id="guide"><div><strong id="guide-title"></strong><span id="brief"></span><span id="feedback"></span></div><button id="pending-review" disabled>Next review</button></div>
 <div id="steps"></div>
 <div id="decision">
   <textarea id="note" rows="2" maxlength="3000" aria-label="Review comment"></textarea>
   <div id="actions"><button id="comment">Save comment</button><button id="approve">Approve</button><button id="reopen">Reopen</button></div>
 </div>
 <div id="reviewline"><span id="hint"></span><span id="saved" role="status">Reading review file…</span></div>
 <details><summary></summary><div id="events"></div></details>`
 $('#reviewline').after($('#steps'))
 const tools=document.createElement('div')
 tools.id='tools'
 tools.append($('#worker'),$('#pool'),$('#jobs'),$('#worker-result'))
 const utility=document.createElement('div')
 utility.id='utility'
 utility.innerHTML='<details id="tasks"><summary>Codex tasks</summary></details>'
 panel.after(utility)
 utility.prepend($('#events').parentElement)
 $('#tasks').append(tools)
 for(const item of utility.children)item.name='gallery-tools'
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape')utility.querySelector('details[open]')?.removeAttribute('open')
 })
 document.addEventListener('pointerdown',e=>{
   if(!utility.contains(e.target)&&!e.target.closest('#pick'))utility.querySelector('details[open]')?.removeAttribute('open')
 })
 const tabs=document.createElement('div')
 tabs.id='tabs'
 tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Show species')
 const tabNames=[['review','To review','New or changed versions without your reaction, newest first'],
   ['comments','Commented','Waiting for a new version, after your comment or a change to an earlier stage'],['all','All','Every species']]
 let tab=restored?.tab||(guest?'all':'review')
 for(const [key,name,title] of tabNames){
   const button=document.createElement('button')
   button.dataset.tab=key;button.title=title
   button.append(name+' ',document.createElement('b'))
   button.onclick=()=>showTab(key)
   tabs.append(button)
 }
 function paintTabs(){
   for(const button of tabs.children){
     const key=button.dataset.tab
     button.setAttribute('aria-pressed',String(key===tab))
     button.lastChild.textContent=data?Object.keys(data.versions).filter(k=>inTab(k,key)).length:''
   }
 }
 function showTab(key){tab=key;refresh();$('#list').scrollTop=0}
 $('#catalog header h2').after(tabs)
 if(online){online.addLogin();$('#tasks').hidden=true}
 if(!guest)$('.tips').append(' · C Comment · Ctrl Enter Save · Ctrl Shift Enter Approve')
 $('#shortcuts dl').insertAdjacentHTML('beforeend',`
 <dt>F</dt><dd>Switch between To review, Commented and All</dd><dt>1 – 5</dt><dd>Select review stage</dd>
 <dt>C</dt><dd>Write a comment</dd><dt>Ctrl Enter</dt><dd>Save comment</dd>
 <dt>Ctrl Shift Enter</dt><dd>Approve with any draft and open the next species in the list</dd>
 <dt>H</dt><dd>Toggle review history</dd>`)
 $('#shortcuts form').insertAdjacentHTML('beforebegin','<p>New and changed versions stay in To review until you comment or approve. Esc keeps your draft in this tab. On Mac use ⌘ for Ctrl.</p>')
 let data,id,index=0,busy=false,loaded=false,message='',worker=null,token,offline=false
 let pool={limit:2,history:[]},historyKey='',taskKey=''
 const latest=k=>pool.history.findLast(j=>j.id===k)
 const pending=j=>['queued','running'].includes(j?.status)
 const stamp=p=>JSON.stringify([p.limit,p.paused,p.history.map(j=>[j.key,j.status])])
 function jobLabel(j){
   if(j.status==='running')return 'Worker '+j.slot
   if(j.status==='queued')return 'Queue #'+(1+pool.history.filter(q=>q.status==='queued').indexOf(j))
   return 'Codex '+j.status
 }
 function duration(j){
   const s=Math.floor(Math.max(0,(j.ended||Date.now())-(j.started||j.queued))/1000)
   return Math.floor(s/60)+'m '+s%60+'s'
 }
 function showPool(){
   const runs=pool.history.filter(j=>j.status==='running'),queue=pool.history.filter(j=>j.status==='queued')
   const all=[...runs,...queue]
   $('#tasks summary').textContent='Codex tasks'+(all.length?' · '+all.length:'')
   $('#pool-summary').textContent=runs.length+' running · '+queue.length+' queued'+(pool.paused?' · Queue paused':'')
   $('#worker-limit').value=String(pool.limit)
   $('#pause-queue').textContent=pool.paused?'Resume queue':'Pause queue'
   $('#worker-limit').disabled=$('#pause-queue').disabled=busy||offline||!token
   const key=stamp(pool)
   if(taskKey!==key){
     taskKey=key
     $('#jobs').replaceChildren()
     for(const j of all){
       const row=document.createElement('div'),jump=document.createElement('button')
       row.className=j.status
       jump.onclick=()=>{location.hash=j.id;window.scrollTo(0,0)}
       jump.append(document.createElement('b'),document.createElement('span'))
       jump.firstChild.textContent=jobLabel(j)+' · '+j.name+' · '+j.stage
       row.append(jump)
       if(j.status==='queued'){
         const cancel=document.createElement('button')
         cancel.textContent='Remove'
         cancel.onclick=()=>configure('cancel',j.key)
         row.append(cancel)
       }
       $('#jobs').append(row)
     }
   }
   all.forEach((j,i)=>{
     $('#jobs').children[i].querySelector('span').textContent=j.activity+' · '+duration(j)+(j.started?' · '+j.steps+' operations':'')
   })
   if(historyKey!==id+key){
     historyKey=id+key
     const history=pool.history.filter(j=>j.id===id&&!pending(j)).reverse()
     $('#worker-result').hidden=!history.length
     $('#worker-result summary').textContent='Codex history · '+data.species[id].name+' ('+history.length+')'
     const box=$('#worker-result div')
     box.replaceChildren()
     for(const j of history){
       const label=document.createElement('b')
       label.textContent=[j.stage,j.status,new Date(j.started||j.queued).toLocaleString('en-GB'),duration(j)].join(' · ')
       box.append(label,document.createTextNode('\n'+(j.result||j.activity)+'\n\n'))
     }
   }
   return pool.paused||runs.length>=pool.limit
 }
 async function configure(action,value){
   if(busy||offline||!token)return
   busy=true;render()
   try{
     const res=await fetch('/worker',{method:'POST',headers:{'Content-Type':'application/json','X-Gallery-Token':token},
       body:JSON.stringify({action,value})})
     const result=await res.json()
     if(!res.ok)throw Error(result)
     pool=result;message=''
   }catch(e){message=e.message}
   finally{busy=false;render();refresh()}
 }
 $('#pause-queue').onclick=()=>configure(pool.paused?'resume':'pause')
 $('#worker-limit').onchange=e=>configure('limit',Number(e.target.value))
 function showWorker(){
   if(!data)return
   worker=latest(id)
   const active=pending(worker),willQueue=showPool()
   $('#worker').dataset.status=offline?'offline':worker?.status||'idle'
   $('#worker-status').textContent=offline?'Status unavailable':!worker?'Codex idle':
     'Codex '+worker.status+' · '+worker.name+' · '+worker.stage
   $('#worker-detail').textContent=offline?'Restart the gallery server to reconnect worker controls.':worker?
     worker.activity+' · '+duration(worker)+' · '+worker.steps+' operations':
     'Start a separate local task using saved feedback.'
   const button=$('#start-worker')
   button.disabled=!data||busy||offline||active||!loaded||index===4||['Locked','Approved','Not needed'].includes(states(id)[index])
   button.textContent=active?jobLabel(worker):willQueue?'Queue task':'Start Codex'
   button.title='Run a local Codex task for the selected stage. Save feedback first.'
 }
 $('#start-worker').onclick=async()=>{
   if($('#start-worker').disabled)return
   if($('#note').value.trim()){
     $('#saved').textContent='Save your comment before starting Codex.'
     $('#note').focus();return
   }
   const stage=stages[index],rec=data.species[id]
   if(!confirm('Run a Codex task for '+rec.name+' · '+stage+' when a worker is free?\n\nIt can edit project files using your saved feedback and uses Codex quota. Workers share this project. No approval or Meshy job is requested.'))return
   busy=true;message='Starting worker…';render()
   try{
     const res=await fetch('/worker',{method:'POST',headers:{'Content-Type':'application/json','X-Gallery-Token':token},
       body:JSON.stringify({action:'start',id,stage,build:window.galleryBuild,version:data.versions[id][index],revision:rec.history.length})})
     const result=await res.json()
     if(!res.ok)throw Error(result)
     pool=result;message='';$('#worker-result').open=false
   }catch(e){message=e.message}
   finally{busy=false;render();refresh()}
 }
 const drafts=new Map(restored?.drafts||[])
 const key=()=>id+'/'+index
 const states=k=>progress(data.species[k],data.versions[k],data.outdated?.[k],window.roster[k]?.still)
 const current=k=>{const open=states(k).findIndex(s=>!settled(s));return open<0?stages.length-1:open}
 const lastEvent=(k,i)=>data.species[k].history.findLast(e=>e.stage===stages[i])
 // A brief for a stage without a file also waits for the next version.
 function shown(k,i=current(k)){
   const state=states(k)[i]
   return state==='Missing'&&['comment','changes'].includes(lastEvent(k,i)?.action)?'Commented':state
 }
 const working=k=>latest(k)?.status==='running'?latest(k).stage:null
 const needsReview=k=>!!data&&toReview(shown(k))&&!pending(latest(k))
 const inTab=(k,key)=>key==='all'||(key==='review'?needsReview(k):['Commented','Outdated'].includes(shown(k)))
 // One line for a stage: its status, and when it last moved.
 function describe(k,i){
   const state=shown(k,i),time=data.changed?.[k]?.[i],at=lastEvent(k,i)?.at
   if(toReview(state))return 'To review · '+(state==='Edited'?'changed':'new')+(time?' '+ago(time):'')
   return (words[state]||state)+(state==='Commented'&&at?' '+ago(new Date(at)):'')
 }
 let showingGame=false
 const useGame=()=>data&&index===1&&window.catalog[id]?.studio?'studio':
   window.catalog[id]?.game&&(data?index>=3:restored?.id!==id||restored.index>=3)?'game':'master'
 function render(){
   if(!data||!id)return
   if(showingGame!==useGame()){
     loaded=false
     queueMicrotask(()=>{if(showingGame!==useGame())switchAsset()})
   }
   const rec=data.species[id],status=states(id),stage=stages[index],value=status[index]
   const last=rec.history.findLast(e=>e.stage===stage&&e.comment)
   $('#guide-title').textContent=stage+' · '+describe(id,index)
   $('#feedback').textContent=last?'Last feedback · '+last.comment:''
   $('#brief').textContent=value==='Approved'?'This version is approved. Select another stage or continue to the next review.':
     value==='Not needed'?'This species stays still, so it needs no animation. Continue with optimization.':
     value==='Locked'?'Complete the '+stages[current(id)].toLowerCase()+' stage first.':
     shown(id,index)==='Commented'?'Waiting for a new version. You can still add comments'+(value==='Missing'?'.':' or approve this one.'):
     value==='Outdated'?'The '+stages[index-1].toLowerCase()+' changed after this was made. It must be rebuilt before you can approve it.':
     value==='Missing'?'No asset yet. Leave a brief or continue to the next review.':
     ['Compare the views for consistent markings, proportions and expression.',
      'Compare the model with the concept. Rotate to check eyes, markings and fins.',
      'Play the loop and scrub in slow motion. Check fin movement and transitions.',
      'Check the optimized model at game scale in the playable build.',
      'Check the integration report and in-game behavior before final approval.'][index]
   $('#steps').replaceChildren()
   stages.forEach((s,i)=>{
     const btn=document.createElement('button')
     btn.setAttribute('aria-pressed',String(i===index))
     btn.className=status[i]==='Approved'?'done':''
     const caption=document.createElement('span')
     caption.textContent=status[i]==='Locked'&&data.versions[id][i]?'Available · locked':working(id)===s?'AI working':words[shown(id,i)]||shown(id,i)
     btn.append(s,caption)
     decorate(btn,i,shown(id,i),working(id)===s)
     btn.onclick=()=>{index=i;message='';render();$('#steps').children[i].focus()}
     $('#steps').append(btn)
   })
   const note=$('#note')
   const draft=drafts.get(key())||''
   if(note.value!==draft)note.value=draft
   note.placeholder='Review '+rec.name+' · '+stage.toLowerCase()+'…'
   note.disabled=busy
   const approved=value==='Approved'
   const allowed=!busy&&loaded&&(!online||online.shows(index))&&!['Missing','Locked','Outdated','Not needed'].includes(value)
   $('#approve').textContent='Approve '+stage.toLowerCase()
   $('#approve').hidden=approved||value==='Not needed'
   $('#approve').disabled=!allowed
   $('#reopen').hidden=!approved
   $('#reopen').disabled=busy
   $('#comment').disabled=busy
   $('#hint').textContent=approved?'Reopening clears this and later approvals. History stays available.':
     value==='Not needed'?'Nothing to approve here. Comments are still welcome.':
     value==='Locked'?'Waiting for '+stages[current(id)].toLowerCase()+' approval. Comments are still welcome.':
     value==='Outdated'?'Waiting for a rebuild. Comments are still welcome.':
     value==='Missing'?'No '+stage.toLowerCase()+' asset yet. You can leave a brief.':
     online&&!online.shows(index)?'This working model is only on your computer. Approve it in the local gallery. Comments are welcome.':
     index===3?'Check the optimized version in the game before approving.':'Approval applies to this asset version only.'
   $('#saved').textContent=message||(guest?'Read-only view':online?'Logged in as '+online.name+' · saved on GitHub':'Auto-refresh on · reviews/decisions.json')
   $('#events').previousElementSibling.textContent='Review history ('+rec.history.length+')'
   showWorker()
   if(pending(worker)){
     for(const name of ['approve','reopen'])$('#'+name).disabled=true
   }
   $('#events').replaceChildren()
   if(!online&&index>=1&&index<=3&&data.versions[id][index]){
     const box=document.createElement('div'),button=document.createElement('button')
     const payload={id,stage,build:window.galleryBuild,version:data.versions[id][index],revision:rec.history.length}
     const request=async(action,hash)=>{
       const res=await fetch('/versions',{method:'POST',headers:{'Content-Type':'application/json','X-Gallery-Token':token},
         body:JSON.stringify({...payload,action,hash})})
       const result=await res.json()
       if(!res.ok)throw Error(result)
       return result
     }
     button.textContent='Version history · '+stage
     button.disabled=busy||offline||!loaded
     box.append(button);$('#events').append(box)
     button.onclick=async()=>{
       button.disabled=true
       try{
         const versions=await request('list')
         const note=document.createElement('p')
         note.textContent='Current · '+payload.version.slice(0,12)+' · '+(versions.filter(v=>v.hash!==payload.version).length)+' previous versions'
         box.replaceChildren(note)
         for(const v of versions.filter(v=>v.hash!==payload.version)){
           const row=document.createElement('div'),restore=document.createElement('button')
           row.textContent=new Date(v.at).toLocaleString()+' · '+v.hash.slice(0,12)+' · '+v.reason+' '
           restore.textContent='Restore'
           restore.disabled=value==='Locked'||pending(worker)
           restore.onclick=async()=>{
             if(!confirm('Restore '+rec.name+' · '+stage+' to '+v.hash.slice(0,12)+'? The current file will be backed up. Review decisions remain tied to their file versions.'))return
             restore.disabled=true
             try{note.textContent=await request('restore',v.hash)}catch(e){note.textContent=e.message;restore.disabled=false}
           }
           row.append(restore);box.append(row)
         }
       }catch(e){button.disabled=false;button.textContent=e.message}
     }
   }
   for(const event of [...rec.history].reverse()){
     const row=document.createElement('div'),label=document.createElement('b')
     const action={approve:'Approved',changes:'Changes requested',reopen:'Reopened',comment:'Comment'}[event.action]
     const view=event.view
     label.textContent=[event.stage,action,event.at&&new Date(event.at).toLocaleString('en-GB'),view?.angle,view?.time!=null?view.time.toFixed(2)+' s':'',event.version?.slice(0,8)].filter(Boolean).join(' · ')
     row.append(label,document.createTextNode(event.comment||event.source||''))
     $('#events').append(row)
   }
 }
 $('#note').oninput=e=>{
   const had=!!drafts.get(key())?.trim()
   drafts.set(key(),e.target.value)
   // The list only shows whether there is a draft, not its text.
   if(had!==!!e.target.value.trim())refresh()
 }
 async function save(action){
   if(busy||!data||guest)return
   const comment=$('#note').value
   if(!comment.trim()&&action==='comment'){
     $('#saved').textContent='Write a comment first.';$('#note').focus();return
   }
   if(action==='reopen'&&!confirm('Reopen '+stages[index]+' and clear any later approvals?'))return
   const target=id,slot=index,draft=key()
   let approved=false
   const payload={id,stage:stages[index],comment,action,build:window.galleryBuild,version:data.versions[id][index],revision:data.species[id].history.length,...context()}
   busy=true;message='Saving…';render()
   try{
     const res=online?null:await fetch('/reviews',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
     const record=online?await online.save(payload):await res.json()
     if(res&&!res.ok){
       if(res.status===409){
         const latest=await fetch('/reviews').then(r=>r.json())
         if(latest.species)data.species=latest.species
       }
       throw Error(record)
     }
     data.species[target]=record;drafts.delete(draft)
     message='Saved · '+record.name+' · '+stages[slot]+(action==='comment'&&shown(target,slot)==='Commented'?' · Moved to Commented':'')
     approved=id===target&&slot===index&&action==='approve'
     if(approved)index=current(id)
   }catch(e){message='Not saved · '+e.message}
   finally{busy=false;render();refresh()}
   if(approved){
     const confirmation=message
     const moved=advanceAfterApproval(target)
     message=confirmation+(moved?' · Next match opened':' · End of filtered list')
     $('#saved').textContent=message
   }
 }
 for(const action of ['approve','comment','reopen'])$('#'+action).onclick=()=>save(action)
 function select(next){
   if(id!==next){
     message=''
     index=data?current(next):0
   }
   id=next;loaded=false;showingGame=useGame();render()
   return showingGame
 }
 async function get(url){
   const res=await fetch(url,{cache:'no-store'})
   if(!res.ok)throw Error('Gallery unavailable')
   return res.json()
 }
 let retrying=false,reloading=false
 async function sync(){
   try{
     if(busy||document.hidden)return
     const change=online?await online.read():data?await get('/changes'):await get('/reviews')
     if(busy)return
     const compatible=Array.isArray(change.pool?.history)
     const nextPool=compatible?change.pool:{limit:1,history:change.worker?[change.worker]:[]}
     const transition=stamp(pool)!==stamp(nextPool)
     pool=nextPool;token=change.token;offline=!compatible
     if(data){
       if(transition){render();refresh()}else showWorker()
     }
     if(change.build!==window.galleryBuild){
       reload({drafts:[...drafts],index,tab,history:$('#events').parentElement.open})
       reloading=true
       return
     }
     if(!data||change.reviews!==data.reviews){
       const latest=data&&!online?await get('/reviews'):change
       if(busy||latest.build!==window.galleryBuild)return
       const initial=!data
       const changed=!initial&&JSON.stringify(data.species[id])!==JSON.stringify(latest.species[id])
       const following=!initial&&index===current(id)&&!drafts.get(key())
       data=latest
       if(initial){
         index=restored?.id===id?restored.index:current(id)
         $('#events').parentElement.open=!!restored?.history
       }else if(changed){
         if(following)index=current(id)
         message='Review updated · '+data.species[id].name
       }
       if(initial||changed)render()
       refresh()
       if(initial)opened()
     }
     if(retrying){retrying=false;render()}
   }catch(e){
     // An expired key must not lock the owner out of the read-only view.
     if(online?.admin&&e.status===401){reloading=true;online.forget();location.reload();return}
     offline=true;showWorker()
     retrying=true
     $('#saved').textContent='Refresh unavailable · retrying automatically'
   }finally{
     if(!reloading)setTimeout(sync,online?data?300000:20000:1500)
   }
 }
 sync()
 return {select,needsReview,tab:()=>tab,
   nextTab(){showTab(tabNames[(tabNames.findIndex(t=>t[0]===tab)+1)%tabNames.length][0])},
   changed:k=>data?.changed?.[k]?.[current(k)]||0,
   emptyText:()=>tab==='review'?'All reviewed. New versions show up here.':tab==='comments'?'No open comments.':'No species.',
   loaded(k){if(k===id){loaded=true;render()}},
   paintTabs,matches:k=>!data||inTab(k,tab),
   badge(button,k){
     if(!data)return
     const label=document.createElement('span'),i=current(k)
     label.className='stage-badge'
     label.dataset.state=shown(k,i)
     label.textContent=stages[i]+' · '+describe(k,i)
     const job=latest(k)
     if(pending(job)){
       label.textContent=job.stage+' · '+(job.status==='running'?'AI working':'Queued for AI')
       label.classList.toggle('running',job.status==='running')
     }
     const draft=stages.find((_,i)=>drafts.get(k+'/'+i)?.trim())
     if(draft)label.append(' · Unsent comment ('+draft+')')
     button.append(tracker(stages.map((_,i)=>shown(k,i)),working(k)),label)
   }}
}
