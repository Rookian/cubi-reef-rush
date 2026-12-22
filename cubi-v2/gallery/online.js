// The published gallery (tools/site.cjs) has no server. Everybody can read. The owner logs in with a personal GitHub key;
// GitHub itself checks it on every save, so nothing in this page has to be secret. Reviews go to the branch "reviews",
// which does not publish the site. tools/reviews.cjs brings them back into the local ledger.
import {stages,progress} from './workflow.mjs'
import {merge} from './merge-reviews.mjs'

const site=globalThis.window?.galleryOnline,FILE='cubi-v2/reviews/decisions.json',BRANCH='reviews',SLOT='cubi-gallery-login'
const stored=()=>{try{return JSON.parse(sessionStorage.getItem(SLOT)||localStorage.getItem(SLOT))}catch{return null}}
const login=site?stored():null
function forget(){sessionStorage.removeItem(SLOT);localStorage.removeItem(SLOT)}
async function api(route,key=login?.key,options={}){
 const res=await fetch('https://api.github.com'+route,{cache:'no-store',...options,headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+key}})
 if(res.ok)return res.json()
 throw Object.assign(Error(res.status===401?'GitHub does not accept this key. Please log in again.':res.status===403||res.status===404?'This key may not write to the project.':
   res.status===409||res.status===422?'Somebody saved at the same time. Please try again.':'GitHub did not answer ('+res.status+').'),{status:res.status})
}
const decode=text=>new TextDecoder().decode(Uint8Array.from(atob(text.replace(/\s/g,'')),c=>c.charCodeAt(0)))
function encode(text){let s='';for(const b of new TextEncoder().encode(text))s+=String.fromCharCode(b);return btoa(s)}
async function fetchLedger(){
 const published=await fetch('decisions.json',{cache:'no-cache'}).then(r=>r.json())
 let sha=null,saved=null
 if(login){
   const file=await api('/repos/'+site.repo+'/contents/'+FILE+'?ref='+BRANCH)
   sha=file.sha
   saved=JSON.parse(decode(file.content||(await api('/repos/'+site.repo+'/git/blobs/'+sha)).content))
 }else{
   const res=await fetch('https://raw.githubusercontent.com/'+site.repo+'/'+BRANCH+'/'+FILE).catch(()=>null)
   if(res?.ok)saved=await res.json()
 }
 const {data}=saved?merge(saved,published):{data:published}
 for(const [id,name] of Object.entries(site.names))data.species[id]??={name,decisions:{},history:[]}
 return {data,sha}
}
async function read(){
 const {data}=await fetchLedger()
 return {...data,versions:site.versions,outdated:site.outdated,changed:site.changed,build:window.galleryBuild,reviews:JSON.stringify(data).length,pool:{limit:1,history:[]},token:null}
}
// The same rules as the local server (gallery/server.cjs).
async function save({id,stage,action,comment,revision,version,angle,time,comparing}){
 const {data,sha}=await fetchLedger(),rec=data.species[id],index=stages.indexOf(stage)
 const status=progress(rec,site.versions[id],site.outdated[id],window.roster[id].still)[index]
 if(revision!==rec.history.length)throw Error('Review changed. Reload the page and retry.')
 if(action==='comment'&&!comment.trim())throw Error('Write a comment first.')
 if(action==='approve'&&(!shows(index)||['Locked','Missing','Not needed','Outdated','Approved'].includes(status)))throw Error('This step cannot be approved here.')
 if(action==='reopen'&&status!=='Approved')throw Error('This step is unavailable.')
 const event={stage,action,comment:comment.trim().slice(0,3000),version,at:new Date().toISOString(),view:{angle:angle||null,time:Number.isFinite(time)?time:null,comparing:!!comparing}}
 rec.history.push(event)
 if(action!=='comment'){
   for(const key of stages.slice(index))delete rec.decisions[key]
   if(action!=='reopen')rec.decisions[stage]=event
 }
 await api('/repos/'+site.repo+'/contents/'+FILE,login.key,{method:'PUT',body:JSON.stringify({branch:BRANCH,sha,message:'Review: '+rec.name+' · '+stage+' · '+action,content:encode(JSON.stringify(data,null,2)+'\n')})})
 return rec
}
// Online only the concept and the game model are shown. The large working models stay on the owner's computer.
const shows=index=>index===0||index===3

function addLogin(){
 const button=document.createElement('button')
 button.id='login';button.textContent=login?'Log out '+login.name:'Admin login'
 document.querySelector('#menu').after(button)
 document.body.classList.toggle('guest',!login)
 if(login){button.onclick=()=>{forget();location.reload()};return}
 const box=document.createElement('dialog')
 box.id='login-box';box.setAttribute('aria-labelledby','login-title')
 box.innerHTML=`<h2 id="login-title">Admin login</h2><p>Guests can look at everything. To comment and approve, log in with your GitHub key.</p>
 <form><label for="login-key">GitHub key</label><input id="login-key" type="password" autocomplete="current-password" required>
 <label class="stay"><input id="login-stay" type="checkbox"> Stay logged in on this computer</label><p id="login-error" role="alert"></p>
 <div><button>Log in</button><button type="button" id="login-cancel">Cancel</button></div></form>
 <details><summary>How do I get a key?</summary><ol><li>Open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">GitHub, new key</a>.</li><li>Repository access: only this project (${site.repo.split('/')[1]}).</li><li>Permissions: Contents, "Read and write".</li><li>Create it, copy it and paste it here. Never share it.</li></ol></details>`
 document.body.append(box)
 button.onclick=()=>box.showModal()
 box.querySelector('#login-cancel').onclick=()=>box.close()
 box.addEventListener('keydown',e=>e.stopPropagation())
 box.querySelector('form').onsubmit=async e=>{
   e.preventDefault()
   const key=box.querySelector('#login-key').value.trim(),error=box.querySelector('#login-error')
   error.textContent='Checking…'
   try{
     const [repo,user]=await Promise.all([api('/repos/'+site.repo,key),api('/user',key)])
     if(!repo.permissions?.push)throw Error('This account may not change the project.')
     const place=box.querySelector('#login-stay').checked?localStorage:sessionStorage
     place.setItem(SLOT,JSON.stringify({key,name:user.login}));location.reload()
   }catch(e){error.textContent=e.message}
 }
}
export const online=site?{admin:!!login,name:login?.name,read,save,shows,addLogin,forget}:null
