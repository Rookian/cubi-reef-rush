import {showLife} from './life-panel.js'
import {attachInflation} from './puffer-inflate.js'
import {createWater} from './gallery-water.js'
import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {checkOpacity} from './check-opacity.js'
import {ITEMS,GROUPS} from '../reference/toon/review-catalog.js'
import {makeCubi,animateFish} from '../reference/toon/models.js'
const {PI}=Math, $=s=>document.querySelector(s)
import {galleryItems,idOf} from './workflow.mjs'
import {createReview} from './review-panel.js'
import {createThumbs} from './species-thumbs.js'
// Pixel bounds on the approved 1536 by 1024 sheets: front, side, back, top.
const crops={
 'original-23':[[986,4,421,497],[98,1,817,506],[999,480,391,525],[94,513,819,455]],
 'original-24':[[988,10,477,485],[94,15,833,479],[1004,481,445,485],[92,485,841,472]],
 'original-25':[[968,18,471,458],[88,33,840,445],[979,494,446,457],[80,511,848,453]],
 'original-26':[[1043,56,475,344],[27,98,983,325],[1047,481,467,461],[28,487,982,427]],
 'original-27':[[1112,37,321,423],[45,101,1054,349],[1135,487,275,455],[52,567,1047,287]],

 'original-11':[[896,75,522,363],[126,35,698,402],[906,507,503,421],[123,465,701,513]],
 'original-13':[[1031,0,491,528],[36,0,995,545],[1049,494,410,502],[33,509,939,486]],
 'original-15':[[981,38,518,404],[32,56,939,395],[992,494,490,456],[34,491,939,470]],
 'original-16':[[975,7,459,495],[99,13,818,476],[984,492,435,496],[98,492,819,466]],
 'original-17':[[962,4,409,504],[144,6,664,492],[975,496,386,500],[129,526,697,440]],
 'original-18':[[978,6,431,503],[124,17,721,506],[983,497,416,495],[111,519,766,465]],
 'original-19':[[902,1,502,490],[70,2,711,494],[939,480,430,492],[70,527,717,441]],
 'original-20':[[1001,10,456,452],[74,38,884,432],[1024,502,407,446],[74,502,881,453]],
 'original-21':[[1024,16,424,440],[64,64,909,379],[1043,498,383,483],[65,523,909,411]],
 'original-22':[[910,16,551,520],[82,32,770,504],[927,488,517,453],[82,488,778,506]],
 'original-7':[[942,11,456,460],[162,38,712,441],[960,512,420,452],[148,513,728,441]],
 'original-8':[[951,21,450,445],[139,37,690,430],[958,512,441,397],[137,512,704,432]],
 'original-9':[[938,18,455,457],[121,18,719,450],[955,512,423,457],[116,512,724,443]],
 'original-2':[[973,9,361,503],[173,5,783,507],[979,512,353,456],[133,540,777,424]],
 'original-3':[[949,5,442,480],[138,18,691,470],[966,512,407,452],[133,512,699,453]],
 'original-4':[[945,0,454,512],[114,0,733,512],[971,512,405,497],[112,512,740,480]],
 'original-5':[[1117,61,368,392],[19,146,1082,268],[1132,512,336,414],[18,552,1086,316]],
 'original-6':[[1144,38,332,421],[21,156,1100,245],[1148,512,324,403],[21,553,1100,326]]
}
const rows=[{en:'Cubi (yellow boxfish)',make:makeCubi,anim:animateFish,group:'reef'},...galleryItems(ITEMS)].map(item=>{
 const id=idOf(item),sheet=window.availableSheets?.includes(id)?'assets/characters/'+window.roster[id].slug+'/concept.png':null
 return {item,sheet,id,asset:window.catalog[id],batch:!!crops[id]||['blacktip','turtle','manta','octopus','clown-trigger-fish'].includes(id)}
}).sort((a,b)=>Number(!!b.asset)-Number(!!a.asset)||Number(!!b.sheet)-Number(!!a.sheet)||a.item.en.localeCompare(b.item.en))
const pick=$('#pick'),pose=$('#pose'),filter=$('#filter'),group=$('#group')
const filters=[
 ['All entries',()=>true],['Needs 2D concept',d=>!d.sheet],['Needs new 3D',d=>!d.asset],
 ['Concept only',d=>d.sheet&&!d.asset],['New 3D available',d=>d.asset],
 ['Needs animation',d=>d.asset&&!d.asset.animated&&!window.roster[d.id].still],['Needs optimization',d=>d.asset&&!d.asset.game],
 ['Game asset available',d=>d.asset?.game]]
for(const [title,test] of filters)filter.add(new Option(title+' ('+rows.filter(test).length+')'))
for(const [id,title] of GROUPS)group.add(new Option(id==='legacy'?'Other game models':title,id))
for(const row of rows)pick.add(new Option(row.item.en,row.id))
const thumb=createThumbs($('#list'))
let current,selected,original,viewIndex=0,visible=rows
// Orders that last contained the current species, so Next still works once a review removes it.
let trail=rows,waitingTrail=[]
const following=(list,order,row)=>order.slice(order.indexOf(row)+1).find(d=>list.includes(d))
const resumeKey='reef-gallery-refresh'
const restored=window.galleryBuild?JSON.parse(sessionStorage.getItem(resumeKey)||'null'):null
function reload(panel){
 const filters=['query','filter','group','rate'].map(id=>[id,$('#'+id).value])
 sessionStorage.setItem(resumeKey,JSON.stringify({...panel,id:current,viewIndex,yaw,pitch,
   queueOpen:$('#catalog').open,queueScroll:$('#list').scrollTop,filters,playing,time:$('#time').valueAsNumber,pose:pose.selectedIndex,scroll:scrollY,
   focus:document.activeElement?.id,caret:[$('#note').selectionStart,$('#note').selectionEnd]}))
 location.reload()
}
const review=createReview(browse,()=>({angle:$('nav .active')?.textContent||'Custom',time:$('#time').hidden?null:$('#time').valueAsNumber}),restored,reload,advanceAfterApproval,()=>select(current),()=>{
 // Without a link to one species, start with the newest version to review.
 if(!restored&&!location.hash&&visible.length&&!visible.includes(selected))go(visible[0].id)
})
function advanceAfterApproval(id){
 // A successful decision can remove the current card from the filtered list.
 const next=following(visible,trail,rows.find(row=>row.id===id))
 if(!next)return false
 openMatch(next)
 return true
}
const catalog=$('#catalog'),compact=matchMedia('(max-width:1150px)')
function revealCurrent(){
 const list=$('#list'),card=list.querySelector('[aria-current=true]')
 if(!card||!catalog.open)return
 const bounds=list.getBoundingClientRect(),rect=card.getBoundingClientRect()
 if(rect.top<bounds.top||rect.bottom>bounds.bottom)
   list.scrollTop+=rect.top-bounds.top-(bounds.height-rect.height)/2
}
function displayQueue(open,focus=false){
 if(catalog.open)catalog.close()
 if(open){
   if(compact.matches)catalog.showModal()
   else catalog.show()
   revealCurrent()
   if(focus)$('#query').focus({preventScroll:true})
   else if(!compact.matches&&catalog.contains(document.activeElement))document.activeElement.blur()
 }
 $('#browse').setAttribute('aria-expanded',String(open))
}
compact.onchange=()=>displayQueue(!compact.matches)
$('#close-catalog').onclick=()=>{displayQueue(false);$('#browse').focus()}
catalog.oncancel=()=>$('#browse').setAttribute('aria-expanded','false')
displayQueue(restored?.queueOpen??!compact.matches)
function browse(){
 const scroll=$('#list').scrollTop
 const previous=$('#list [aria-current=true]')
 const q=$('#query').value.toLowerCase().trim()
 visible=rows.filter(d=>review.matches(d.id)&&d.item.en.toLowerCase().includes(q)&&(!group.value||d.item.group===group.value)&&filters[filter.selectedIndex][1](d))
 review.paintTabs()
 const newest=(a,b)=>review.changed(b.id)-review.changed(a.id)
 if(review.tab()==='review')visible.sort(newest)
 if(visible.includes(selected))trail=visible
 const position=visible.indexOf(selected)
 const waiting=rows.filter(d=>review.needsReview(d.id)).sort(newest)
 if(waiting.includes(selected))waitingTrail=waiting
 $('#more-filters').textContent='More filters'+(group.value||filter.selectedIndex?' · on':'')
 $('#counts').textContent=visible.length+' of '+rows.length+' species'
 const next=$('#pending-review')
 if(next){
   const target=following(waiting,waitingTrail,selected)||waiting.find(d=>d!==selected)
   next.disabled=!target
   next.textContent=target?(waiting.includes(selected)?'Next review · N':'Start review · N'):waiting.length?'Last review':'All reviewed'
   next.title=target?target.item.en:'No other version is waiting for your review'
   next.onclick=()=>{if(target)go(target.id)}
 }

 $('#position').textContent=position<0?visible.length+' matches':(position+1)+' / '+visible.length
 $('#reset-filters').hidden=!q&&!group.value&&!filter.selectedIndex
 $('#prev').disabled=$('#next').disabled=!visible.length
 $('#list').replaceChildren()
 for(const d of visible){
   const b=document.createElement('button')
   b.dataset.id=d.id;b.setAttribute('aria-current',d.id===current)
   b.innerHTML='<b></b><em></em><span></span><span></span>'
   b.children[0].textContent=d.item.en
   b.children[1].textContent=d.item.no?'#'+d.item.no:'Player'
   if(d.id===current)b.children[1].insertAdjacentHTML('afterbegin','<span class="active-label">Active</span>')
   b.children[2].textContent=d.sheet?'2D concept':'Needs 2D'
   b.children[3].textContent=d.asset?(d.asset.game?'Game GLB available':d.asset.animated||window.roster[d.id].still?'Needs optimization':'New 3D · static'):'Needs new 3D'
   if(!d.sheet)b.children[2].className='pending'
   if(!d.asset)b.children[3].className='pending'
   b.append(thumb(d.id,d.sheet))
   review.badge(b,d.id)
   b.onclick=()=>openMatch(d)
   $('#list').append(b)
 }
 $('#list').scrollTop=scroll
 if(previous?.dataset.id!==current||!previous?.querySelector('.track'))revealCurrent()
 if(!visible.length)$('#list').textContent=q||group.value||filter.selectedIndex?'No matches. Try another name or filter.':review.emptyText()
}
for(const input of [filter,group,$('#query')])input.oninput=browse
function go(id){
 if(compact.matches&&catalog.open)displayQueue(false)
 history.replaceState(null,'','#'+id)
 select(id)
 window.scrollTo(0,0)

}
pick.onchange=()=>go(pick.value)
for(const [selector,step] of [['#prev',-1],['#next',1]])$(selector).onclick=()=>{
 const items=visible,i=items.indexOf(selected)
 if(!items.length)return
 if(i<0){
   const next=following(items,step>0?trail:[...trail].reverse(),selected)
   go((next||items[step>0?0:items.length-1]).id)
 }else go(items[(i+step+items.length)%items.length].id)
}
$('#browse').onclick=()=>{
 if(!catalog.open)displayQueue(true,true)
 else $('#query').focus({preventScroll:true})
}
$('#reset-filters').onclick=()=>{
 for(const el of [group,filter])el.selectedIndex=0
 $('#query').value=''
 browse()
}
const help=$('#shortcuts')
$('#keys').onclick=()=>help.showModal()
function openMatch(item){
 if(!item)return
 go(item.id)
 $('#next').focus({preventScroll:true})
}
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.isComposing||help.open)return
 const field=e.target,key=e.key.toLowerCase(),mod=e.ctrlKey||e.metaKey
 const editing=field.matches('textarea,input,select')||field.isContentEditable
 if(key==='escape'&&editing){
   e.preventDefault()
   field.blur()
   if(catalog.matches(':modal'))displayQueue(false)
   return
 }
 if(key==='enter'&&field.id==='query'&&!mod&&!e.altKey){
   e.preventDefault()
   if(!e.repeat)openMatch(visible[0])
   return
 }
 if(key==='enter'&&mod&&!e.altKey&&(!editing||field.id==='note')){
   const action=$(e.shiftKey?'#approve':'#comment')
   if(!action||field.closest('#catalog'))return
   e.preventDefault()
   if(!e.repeat&&!action.hidden&&!action.disabled)action.click()
   return
 }
 if(editing||mod||e.altKey||e.repeat||catalog.matches(':modal'))return
 if(['+','=','-','0'].includes(key)){
   e.preventDefault()
   const pane=activePane()
   if(pane)magnify(pane,key==='0'?1:key==='-'?pane.scale/1.25:pane.scale*1.25)
   return
 }
 if(key==='n'){$('#pending-review')?.click();return}
 const shortcut={
   arrowleft:'#prev',arrowright:'#next',j:'#prev',k:'#next','?':'#keys',
   '/':'#browse',h:'#events'
 }[key]
 if(shortcut){
   e.preventDefault()
   if(key==='h')$('#events')?.previousElementSibling.click()
   else $(shortcut).click()
 }else if(key==='c'){
   e.preventDefault()
   $('#note')?.focus()
 }else if(key==='f'){
   e.preventDefault()
   review.nextTab()
 }else if(/^[1-5]$/.test(key)){
   e.preventDefault()
   $('#steps')?.children[Number(key)-1]?.click()
 }
})
$('#compare-old').onclick=()=>{
 const active=$('main').classList.toggle('show-old')
 $('#compare-old').setAttribute('aria-pressed',String(active))
 $('#compare-old').textContent=active?'Compare 2D concept':'Compare original 3D'
}
const views=[]
for(const name of ['original','models']){
 const model=new T.Group()
 const canvas=document.createElement('canvas'),r=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
 $('#'+name).append(canvas)
 canvas.id=name+'-canvas'
 r.setSize(960,960,false)
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1.32,1.32,1.32,-1.32,.1,20)
 camera.position.z=5
 const light=new T.DirectionalLight(0xfff6ed,2.22);light.position.set(-3,6,5)
 const edge=new T.DirectionalLight(0xe4f8ff,2.2);edge.position.set(3,4,-3)
 const env=new RoomEnvironment(),pm=new T.PMREMGenerator(r)
 scene.environment=pm.fromScene(env).texture
 scene.environmentIntensity=.18
 pm.dispose();env.dispose()
 light.intensity=1.35;edge.intensity=.7
 scene.add(light,edge,new T.HemisphereLight(0xffffff,0xffe6dc,1.08),model)
 views.push({r,scene,camera,model,light,edge,fill:scene.children.find(o=>o.isHemisphereLight)})

}
let yaw,pitch
// Every picture has its own zoom. Rotation stays shared, so both models show the same side.
const panes=[['.crop','2D concept'],['#original','original 3D',views[0]],['#models','new 3D',views[1]]].map(([selector,label,view])=>
 ({el:$(selector),label,view,scale:1,left:0,top:0,rotate:false}))
let lastPane=null
const usable=pane=>pane&&!pane.el.classList.contains('empty')&&pane.el.offsetParent
// Keyboard zoom follows the picture used last, starting with the new model.
const activePane=()=>[lastPane,panes[2],panes[0],panes[1]].find(usable)
function magnify(pane,value,x=.5,y=.5,toX=x,toY=y){
 const old=pane.scale,scale=pane.scale=Math.max(1,Math.min(5,value))
 // Leave room past the edges so fins and tails can be dragged to the middle.
 const spare=Math.min(.5/scale,(scale-1)/4)
 const bound=v=>Math.max(-spare,Math.min(1-1/scale+spare,v))
 pane.left=bound(pane.left+x/old-toX/scale)
 pane.top=bound(pane.top+y/old-toY/scale)
 pane.el.classList.toggle('enlarged',scale>1)
 pane.home.textContent=Math.round(100*scale)+'%'
 pane.out.disabled=scale===1
 pane.in.disabled=scale===5
 if(!pane.view){
   $('#zoom-layer').style.transform='scale('+scale+') translate('+(-100*pane.left)+'%,'+(-100*pane.top)+'%)'
   return
 }
 const {camera,r,scene,model}=pane.view
 if(scale===1)camera.clearViewOffset()
 else camera.setViewOffset(1,1,pane.left,pane.top,1/scale,1/scale)
 if(model.children.length)r.render(scene,camera)
}
function resetZoom(){for(const pane of panes)if(pane.scale!==1)magnify(pane,1)}
for(const pane of panes){
 const {el,view,label}=pane,contacts=new Map()
 const tools=document.createElement('div')
 tools.className='zoom-tools'
 tools.setAttribute('role','group');tools.setAttribute('aria-label','Zoom '+label)
 function tool(text,title,action){
   const button=document.createElement('button')
   button.textContent=text;button.title=title
   button.setAttribute('aria-label',title+' · '+label)
   button.onclick=action
   tools.append(button)
   return button
 }
 if(view){
   const drag=tool('Drag: move','',()=>{pane.rotate=!pane.rotate;describeDrag()})
   drag.className='drag-mode'
   function describeDrag(){
     drag.textContent=pane.rotate?'Drag: rotate':'Drag: move'
     drag.title='Switch what dragging does. Right-drag always does the other.'
     drag.setAttribute('aria-label',drag.textContent+' · '+label)
     el.classList.toggle('rotating',pane.rotate)
   }
   describeDrag()
   el.oncontextmenu=e=>e.preventDefault()
 }
 pane.out=tool('−','Zoom out',()=>magnify(pane,pane.scale/1.25))
 pane.home=tool('100%','Reset zoom (0)',()=>magnify(pane,1))
 pane.home.className='zoom-home'
 pane.in=tool('+','Zoom in',()=>magnify(pane,pane.scale*1.25))
 pane.out.disabled=true
 for(const type of ['pointerdown','dblclick'])tools.addEventListener(type,e=>{lastPane=pane;e.stopPropagation()})
 el.append(tools)
 const point=e=>{
   const box=el.getBoundingClientRect()
   return [(e.clientX-box.left)/box.width,(e.clientY-box.top)/box.height]
 }
 el.onpointerenter=()=>{lastPane=pane}
 el.addEventListener('wheel',e=>{
   if(!usable(pane)||!e.deltaY)return
   e.preventDefault()
   const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?160:1)
   magnify(pane,pane.scale*Math.exp(-Math.max(-.45,Math.min(.45,delta*(e.ctrlKey?.009:.002)))),...point(e))
 },{passive:false})
 el.ondblclick=e=>{
   if(usable(pane))magnify(pane,pane.scale>1?1:2.5,...point(e))
 }
 function gesture(){
   const [a,b=a]=contacts.values()
   return [(a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(a[0]-b[0],a[1]-b[1])]
 }
 el.onpointerdown=e=>{
   if(e.button!==0&&!(view&&e.button===2)||!usable(pane)||contacts.size>=2)return
   contacts.set(e.pointerId,point(e))
   el.setPointerCapture(e.pointerId)
 }
 el.onlostpointercapture=el.onpointercancel=el.onpointerup=e=>{contacts.delete(e.pointerId);turning.clear()}
 el.onpointermove=e=>{
   if(!contacts.has(e.pointerId))return
   const [x,y,d]=gesture()
   contacts.set(e.pointerId,point(e))
   const [u,v,next]=gesture()
   const other=e.shiftKey||!!(e.buttons&2)
   if(contacts.size===2){
     if(d>.001)magnify(pane,pane.scale*next/d,x,y,u,v)
   }else if(view&&(pane.scale===1||pane.rotate!==other))
     turn(yaw+(u-x)*el.clientWidth*.012,pitch+(v-y)*el.clientHeight*.012)
   else if(pane.scale>1)magnify(pane,pane.scale,x,y,u,v)
 }
}
// Base color and distant light behind the moving surface.
function eveningWater(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=960
 const g=canvas.getContext('2d')
 let seed=73
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 const water=g.createLinearGradient(0,0,180,960)
 for(const [p,c] of [[0,'#5daaaa'],[.18,'#227e90'],[.55,'#105274'],[1,'#06233e']])water.addColorStop(p,c)
 g.fillStyle=water;g.fillRect(0,0,960,960)
 const glow=g.createRadialGradient(135,-70,0,135,-70,650)
 glow.addColorStop(0,'#fff5bf');glow.addColorStop(.35,'#ffd99166');glow.addColorStop(1,'#ffe7a900')
 g.fillStyle=glow;g.fillRect(0,0,960,960)
 g.save();g.transform(1,0,.62,1,0,0)
 g.filter='blur(12px)'
 for(let i=0;i<34;i++){
   const x=random()*1040-350,w=5+random()*54
   const ray=g.createLinearGradient(0,0,0,450+random()*550)
   ray.addColorStop(0,'rgba(255,244,181,'+(.03+random()*.13)+')');ray.addColorStop(1,'rgba(149,240,244,0)')
   g.fillStyle=ray;g.fillRect(x,-30,w,1040)
 }
 g.restore()
 for(let i=0;i<380;i++){
   const x=random()*960,y=random()**3*76
   g.fillStyle='rgba(255,248,199,'+random()*.22*(1-y/76)+')'
   g.beginPath();g.ellipse(x,y,random()*48,random()*2.2,random()*.14-.07,0,Math.PI*2);g.fill()
 }

 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace
 return texture
}
const lighting=document.querySelector('#lighting')
let water,waterLast=0
const waterPause=$('#waterPause')
let waterPaused=matchMedia('(prefers-reduced-motion: reduce)').matches
function waterLabel(){waterPause.textContent=waterPaused?'Play water':'Pause water'}
waterLabel()
waterPause.onclick=()=>{waterPaused=!waterPaused;waterLabel()}
function applyLighting(){
 const {scene,light,edge,fill}=views[1],warm=lighting.value==='evening'
 if(warm&&!water)water=createWater(scene,eveningWater())
 water?.set(views[1].model,warm)
 waterPause.hidden=!warm||lighting.hidden
 scene.background=null
 scene.environmentIntensity=warm?.12:.18
 light.position.set(...(warm?[-5,6,2]:[-3,6,5]))
 light.color.setHex(warm?0xffd49a:0xfff6ed);light.intensity=warm?2.45:1.35
 edge.color.setHex(warm?0x88eaff:0xe4f8ff);edge.intensity=warm?1.26:.7
 fill.color.setHex(warm?0xabeaff:0xffffff);fill.groundColor.setHex(warm?0x497ba1:0xffe6dc)
 fill.intensity=warm?1.24:1.08
}
if(new URLSearchParams(location.search).get('light')==='evening')lighting.value='evening'
applyLighting()
lighting.onchange=()=>{
 const url=new URL(location.href)
 if(lighting.value==='evening')url.searchParams.set('light','evening')
 else url.searchParams.delete('light')
 history.replaceState(null,'',url)
 applyLighting();draw(yaw,pitch)
}
// Framing a model reads every vertex, which is slow on detailed ones. While a
// drag rotates the models, measure them once and turn a sample of the points.
const turning=new Map()
function collect(model,points){
 model.updateMatrixWorld(true)
 const inverse=model.matrixWorld.clone().invert(),v=new T.Vector3()
 const meshes=[]
 let total=0
 model.traverse(o=>{
   if(!o.geometry?.attributes.position)return
   meshes.push(o)
   if(!o.isInstancedMesh)total+=o.geometry.attributes.position.count
 })
 const step=Math.max(1,Math.floor(total/20000))
 for(const o of meshes){
   const add=()=>{v.applyMatrix4(o.matrixWorld).applyMatrix4(inverse);points.push(v.x,v.y,v.z)}
   if(o.isInstancedMesh){
     o.computeBoundingBox()
     const {min,max}=o.boundingBox
     for(let i=0;i<8;i++){v.set(i&1?max.x:min.x,i&2?max.y:min.y,i&4?max.z:min.z);add()}
   }else for(let i=0;i<o.geometry.attributes.position.count;i+=step){
     if(o.isMesh)o.getVertexPosition(i,v)
     else v.fromBufferAttribute(o.geometry.attributes.position,i)
     add()
   }
 }
}
function turn(y,x){
 if(!turning.size)for(const {model} of views){
   const points=[],fish=model.children[0]
   if(!fish)continue
   if(fish.puffer&&fish.action?.getClip().name==='Inflate'){
     const time=fish.mixer.time
     for(const t of [0,2]){fish.mixer.setTime(t);collect(model,points)}
     fish.mixer.setTime(time)
   }else collect(model,points)
   turning.set(model,points)
 }
 draw(y,x)
}
function boundsOf(model){
 const points=turning.get(model)
 if(!points)return new T.Box3().setFromObject(model,true)
 model.updateMatrix()
 const box=new T.Box3(),v=new T.Vector3()
 for(let i=0;i<points.length;i+=3)box.expandByPoint(v.fromArray(points,i).applyMatrix4(model.matrix))
 return box
}
// Fish share one zoom so their sizes compare. Wider animals zoom out until arms, legs and flippers fit.
const outlines=new WeakMap()
function keepInside(model,camera){
 const root=model.children[0];if(!root||!camera.userData.base)return
 if(!outlines.has(root)){
   const list=[];root.traverse(o=>{const p=o.isMesh&&o.geometry.attributes.position;if(p)list.push([o,p,Math.max(1,Math.floor(p.count/4000))])});outlines.set(root,{list,zoom:new Map()})
 }
 const {list,zoom}=outlines.get(root),key=[yaw,pitch,model.position.x,model.position.y,camera.userData.base].join()
 if(!zoom.has(key)){
   if(zoom.size>200)zoom.clear()
   model.updateMatrixWorld(true);let far=0;const v=new T.Vector3()
   for(const [o,p,step] of list)for(let i=0;i<p.count;i+=step){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);far=Math.max(far,Math.abs(v.x),Math.abs(v.y))}
   zoom.set(key,Math.min(camera.userData.base,1.32/(far*(root.mixer?1.15:1.07))))
 }
 if(camera.zoom!==zoom.get(key)){camera.zoom=zoom.get(key);camera.updateProjectionMatrix()}
}
function draw(y,x){
 yaw=y;pitch=x
 for(const {r,scene,camera,model} of views){
 model.rotation.set(x,y===.88?.699:y,0);model.position.set(0,0,0)
 if(model===views[0].model&&model.children.length){
   const bounds=boundsOf(model)
   model.position.sub(bounds.getCenter(new T.Vector3()))
   const size=bounds.getSize(new T.Vector3())
   // The old shader moves tails beyond the CPU-side rest bounds.
   camera.zoom=Math.min(1.45,(selected.item.anim?1.95:2.29)/Math.max(size.x,size.y))
   camera.updateProjectionMatrix()
 }else{
   if(model.children[0]?.puffer&&model.children[0].action?.getClip().name==='Inflate'){
     // Frame the entire cycle without a zoom change as the belly swells.
     const fish=model.children[0],time=fish.mixer.time
     const bounds=turning.has(model)?boundsOf(model):new T.Box3()
     if(!turning.has(model)){
       for(const t of [0,2]){fish.mixer.setTime(t);bounds.union(new T.Box3().setFromObject(model,true))}
       fish.mixer.setTime(time)
     }
     model.position.sub(bounds.getCenter(new T.Vector3()))
     const size=bounds.getSize(new T.Vector3())
     camera.zoom=2.36/Math.max(size.x,size.y)
     camera.updateProjectionMatrix()
   }else if(selected?.batch&&model.children.length){
     // Use actual projected vertices for views with widely spread limbs.
     const box=boundsOf(model)
     model.position.sub(box.getCenter(new T.Vector3()))
     const size=box.getSize(new T.Vector3())
     camera.zoom=(selected.asset.animated?2.04:2.36)/Math.max(size.x,size.y)
     camera.updateProjectionMatrix()
   }else if(y===PI/2)model.position.y=-.065
   if(!selected?.batch&&y===.88&&!selected?.item.flat){model.position.x+=.09;model.position.y=.006}
   if(!selected?.batch&&!model.children[0]?.puffer)keepInside(model,camera)
 }
 if(model.children.length)r.render(scene,camera)
 }
}
for(const [title,y,x,col,row,zoom] of [['Three-quarter',.88,.036,0,0,1.08],['Front',PI/2,0,1,0,1.32],['Side',0,0,2,0,1],['Rear angle',-.78,.13,0,1,1.08],['Back',-PI/2,0,1,1,1.32],['Top',0,PI/2,2,1,1]]){
 const b=document.createElement('button');b.textContent=title
 b.onclick=()=>{
   $('nav .active')?.classList.remove('active');b.classList.add('active')
   fourViews.hidden=true;$('.crop img').hidden=!selected.sheet
   viewIndex=col+3*row
   const img=$('.crop img')
   // The original sheets are unevenly spaced. Frame each pose in sheet coordinates.
   const custom={
     blacktip:[[75,69,67,55],[193,68,49,56],[322,72,82,52],[74,189,69,57],[186,194,44,59],[319,190,84,56]],
     turtle:[[71,67,67,56],[199,66,61,55],[331,70,69,56],[71,191,63,60],[196,191,63,58],[326,192,66,63]],
     octopus:[[65,66,63,58],[202,67,64,59],[338,65,66,59],[68,194,65,61],[200,194,65,61],[338,192,66,61]],
     manta:[[66,68,66,55],[203,72,67,58],[339,67,64,57],[68,192,66,59],[200,195,66,60],[335,194,67,63]]
   }
   const centers=current==='clownfish'
     ? [[93,82,87,75],[262,77,79,75],[443,85,96,75],[88,246,83,77],[251,253,78,83],[438,253,98,78]]
     : [[92,84,86,74],[262,83,78,72],[438,85,96,73],[90,244,81,75],[254,246,78,76],[436,246,97,76]]
   const [cx,cy,w,h]=custom[current]?custom[current][viewIndex].map(n=>n*4/3):['clownfish','surgeonfish'].includes(current)?centers[viewIndex]:[90+180*col,90+180*row,90,90]
   const size=Math.max(180,2*w+5,2*h+5)
   img.style.cssText=''
   Object.assign(img.style,{
     width:54000/size+'%',height:36000/size+'%',
     left:50-100*cx/size+'%',top:50-100*cy/size+'%',
     clipPath:'inset('+[(cy-h)/3.6,(540-cx-w)/5.4,(360-cy-h)/3.6,(cx-w)/5.4].join('% ')+'%)'
   })
   img.alt=selected.item.en+' • '+title
   const rect=crops[current]?.[[1,2,4,5].indexOf(viewIndex)]
   if(selected.asset&&rect){
     const [left,top,width,height]=rect,side=Math.max(width,height)*1.05
     Object.assign(img.style,{
       width:153600/side+'%',height:102400/side+'%',
       left:50-100*(left+width/2)/side+'%',top:50-100*(top+height/2)/side+'%',
       clipPath:'inset('+[top/10.24,(1536-left-width)/15.36,(1024-top-height)/10.24,left/15.36].join('% ')+'%)'
     })
     if(current==='original-13'){
       const points={1:[[1032,0],[1536,0],[1536,508],[1032,508]],2:[[0,0],[1025,0],[1025,544],[520,544],[520,510],[0,510]],4:[[1032,516],[1536,516],[1536,1024],[1032,1024]],5:[[0,516],[520,516],[520,545],[1025,545],[1025,1024],[0,1024]]}
       img.style.clipPath='polygon('+points[viewIndex].map(([x,y])=>x/15.36+'% '+y/10.24+'%').join(',')+')'
     }
     img.src=$('#sheet').href
   }else if(current==='clown-trigger-fish'&&selected.asset){
     const cell=[null,[1,0],[0,0],null,[1,1],[0,1]][viewIndex]
     img.src=$('#sheet').href
     img.style.cssText='inset:0;width:100%;height:100%;object-fit:contain'
     if(cell){
       const [x,y]=cell
       img.style.cssText='width:200%;height:133.333%;left:'+(-100*x)+'%;top:'+(16.667-66.667*y)+'%;clip-path:inset('+(50*y)+'% '+(50-50*x)+'% '+(50-50*y)+'% '+(50*x)+'%)'
     }
   }else if(selected.sheet&&(!selected.asset||current.startsWith('original-'))){
     img.style.cssText='inset:0;width:100%;height:100%;object-fit:contain'
     img.alt=selected.item.en+' · Four-view concept'
     if(img.src!==$('#sheet').href)img.src=$('#sheet').href
   }else if(current==='cubi'&&viewIndex!==3){
     const key=['hero','front','side','','back','top'][viewIndex]
     img.src='../assets/characters/cubi/views/'+key+'.png'
     img.style.cssText='inset:0;width:100%;height:100%;object-fit:contain;'+(viewIndex===5?'transform:rotate(-90deg)':'')
   }else if(selected.sheet)img.src=$('#sheet').href
   else img.removeAttribute('src')
   for(const {camera} of views){
     camera.zoom=!selected.asset?1:title==='Three-quarter'?(current==='surgeonfish'?1.13:1.19):title==='Rear angle'?1.12:title==='Front'?1.25:zoom;camera.userData.base=camera.zoom;camera.updateProjectionMatrix()
   }
   draw(y,x+(selected.item.flat&&viewIndex===0?.45:0))
 }
 document.querySelector('nav').append(b)
}
const overview=document.createElement('button')
overview.textContent='Four views'
overview.onclick=()=>{
 $('nav .active')?.classList.remove('active')
 overview.classList.add('active')
 const img=$('.crop img')
 img.style.cssText='inset:0;width:100%;height:100%;object-fit:contain'
 img.alt=selected.item.en+' · Four-view concept'
 showFourViews(current)
}
$('nav').append(overview)
const stats=document.createElement('small')
$('main').after(stats)
function fit(object,rotation){
 const pivot=new T.Group()
 pivot.add(object);pivot.rotation.y=rotation
 // Joints must be in place first, otherwise animated models are measured wrong.
 pivot.updateMatrixWorld(true)
 const box=new T.Box3().setFromObject(pivot,true)
 const size=Math.max(...box.getSize(new T.Vector3()).toArray())
 if(!Number.isFinite(size)||size<=0)throw Error('Invalid bounds for '+current)
 pivot.scale.setScalar(2.4/size)
 pivot.position.copy(box.getCenter(new T.Vector3())).multiplyScalar(-2.4/size)
 return pivot
}
function showOriginal(){
 if(original){
   views[0].model.clear()
   original.traverse(o=>{
     o.geometry?.dispose()
     for(const m of [].concat(o.material||[])){
       for(const t of Object.values(m))if(t?.isTexture)t.dispose()
       m.dispose()
     }
   })
 }
 const d=selected.item
 if(d.poses)d.pose=pose.selectedIndex
 original=d.make()
 d.anim?.(original,0)
 views[0].model.add(fit(original,PI/2))
 $('nav').children[viewIndex].click()
 const pending=new Set()
 original.traverse(o=>{
   for(const material of [].concat(o.material||[]))
     if(material.map?.ready)pending.add(material.map.ready)
 })
 return Promise.all(pending).then(results=>{
   if(results.includes(false))throw Error('Missing original texture for '+d.en)
   if(selected.item===d)draw(yaw,pitch)
 })
}
pose.onchange=async()=>{
 const token=revision
 playback(false)
 await showOriginal()
 if(token===revision)startMotion()
}
// Use the original approved pixels. The first two columns contain oblique
// and front poses; omit the oblique poses for a four-view turnaround.
const fourViews=document.createElement('canvas')
fourViews.width=1536
fourViews.height=1024
fourViews.hidden=true
fourViews.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:contain'
$('#zoom-layer').append(fourViews)
function showFourViews(id){
 const img=$('.crop img')
 const cuts={
   blacktip:[142,235,136],manta:[134,267,130],
   turtle:[137,259,125],octopus:[132,270,126]
 }[id]
 if(!cuts)return
 const ctx=fourViews.getContext('2d')
 const [left,split,mid]=cuts
 for(let row=0;row<2;row++)for(let col=0;col<2;col++){
   const divide=id==='turtle'&&!row?262:id==='blacktip'&&!row?241:id==='manta'&&!row?273:split
   const x=col?left:divide,y=row?mid:0
   const w=(col?divide:405)-x,h=(row?270:mid)-y
   const scale=Math.min(768/w,512/h),dx=768*col,dy=512*row
   ctx.fillStyle='#d2fcfc'
   ctx.fillRect(dx,dy,768,512)
   ctx.drawImage(img,x*img.naturalWidth/405,y*img.naturalHeight/270,w*img.naturalWidth/405,h*img.naturalHeight/270,
     dx+(768-w*scale)/2,dy+(512-h*scale)/2,w*scale,h*scale)
 }
 fourViews.setAttribute('aria-label',img.alt)
 img.hidden=true
 fourViews.hidden=false
}
const cache=new Map()
async function load(id,source=window.catalog[id]){
 const key=source.url
 if(!cache.has(key))cache.set(key,(async()=>{
   const node=source===window.catalog[id]&&document.getElementById(id+'-data')
   const loader=new GLTFLoader()
   let gltf
   if(node){
     const bytes=Uint8Array.from(atob(node.textContent),c=>c.charCodeAt(0))
     node.remove()
     gltf=await loader.parseAsync(bytes.buffer,'')
   }else{
     gltf=await loader.loadAsync(source.url)
   }
   const fitted=fit(gltf.scene,-PI/2)
   fitted.clips=[...gltf.animations]
   if(['original-11','original-22'].includes(id)&&!fitted.clips.some(c=>c.name==='Inflate')){
     fitted.puffer=true
     fitted.clips.push(attachInflation(gltf.scene))
   }
   if(fitted.clips.length)fitted.mixer=new T.AnimationMixer(gltf.scene)
   return fitted
 })())
 return cache.get(key)
}
function describe(asset){
 return asset.mb+' MB · '+asset.triangles.toLocaleString('en-US')+' triangles'
}
let revision=0
let playing=false,last=0
const testing=location.search==='?review-test'
const clipPicker=$('#clipPicker')
function chooseClip(auto){
 const m=views[1].model.children[0]
 if(!m?.mixer)return
 m.mixer.stopAllAction()
 const clip=m.clips[Number(clipPicker.value)]
 m.action=clip?m.mixer.clipAction(clip).reset().play():null
 $('#time').hidden=$('#seconds').hidden=$('#timeline-label').hidden=!clip
 $('#play').disabled=!clip&&!selected.item.anim
 $('#new-state').textContent=clip?(clip.name==='Inflate'?'Inflation preview':'Animated'):'Static'
 if(clip){
   m.duration=clip.duration
   $('#time').max=m.duration
   seek(0)
 }
 if(m.puffer)draw(yaw,pitch)
 playback(auto&&(!!clip||!!selected.item.anim))
}
clipPicker.onchange=()=>chooseClip(true)
function startMotion(){
 const old=!!selected.item.anim
 const m=views[1].model.children[0]
 const clip=!!m?.mixer
 $('#old-state').textContent=old?'Animated':'Static'
 $('#new-state').textContent=m?(clip?'Animated':'Static'):''
 $('#motion').hidden=!old&&!clip
 $('#time').hidden=$('#seconds').hidden=$('#timeline-label').hidden=!clip
 $('#timeline-label').textContent='New 3D clip'
 $('#play').disabled=false
 clipPicker.hidden=!clip
 clipPicker.replaceChildren()
 if(clip){
   clipPicker.add(new Option('Rest pose','-1'))
   m.clips.forEach((c,i)=>clipPicker.add(new Option(c.name||'Clip '+(i+1),i)))
   clipPicker.value=m.puffer&&new URLSearchParams(location.search).get('clip')==='inflate'?String(m.clips.length-1):'0'
   chooseClip(!testing)
   return
 }
 playback((old||clip)&&!testing)
}
function playback(active){
 playing=active
 $('#play').textContent=active?'Pause':'Play animation'
 last=performance.now()
}
function seek(t){
 for(const {model,r,scene,camera} of views){
   const asset=model.children[0]
   if(!asset?.action)continue
   asset.mixer.setTime(t)
   r.render(scene,camera)
 }
 $('#time').value=t
 $('#seconds').value=t.toFixed(2)+' s'
}
$('#play').onclick=()=>playback(!playing)
$('#time').oninput=e=>{playback(false);seek(e.target.valueAsNumber)}
function tick(now){
 const wet=water&&!waterPaused&&!document.hidden&&!lighting.hidden&&lighting.value==='evening'
 const update=wet&&now-waterLast>=30
 if(update){
   water.advance(Math.min(.1,(now-waterLast)/1000))
   waterLast=now
   const {model,r,scene,camera}=views[1]
   if(model.children.length&&(!playing||$('#time').hidden))r.render(scene,camera)
 }
 if(playing&&!document.hidden){
   const slider=$('#time')
   const dt=Math.max(0,Math.min(.15,(now-last)/1000))*Number($('#rate').value)
   if(selected.item.anim){
     selected.item.anim(original,dt)
     const {r,scene,camera}=views[0]
     r.render(scene,camera)
   }
   if(!slider.hidden)seek((slider.valueAsNumber+dt)%Number(slider.max))
   last=now
 }
 requestAnimationFrame(tick)
}
requestAnimationFrame(tick)
function select(id){
 turning.clear()
 if(current!==id)resetZoom()
 playback(false)
 $('#motion').hidden=true
 $('#old-state').textContent=$('#new-state').textContent=''
 const token=++revision
 selected=rows.find(r=>r.id===id)||rows.find(r=>r.id==='surgeonfish')||rows[0]
 current=pick.value=selected.id
 showLife(window.roster[current]?.slug)
 const {item,sheet,asset}=selected
 const mode=review.select(current)
 const optimized=mode==='game'&&asset?.game
 const source=mode==='studio'?asset.studio:optimized||asset
 $('#right').textContent=optimized?'Game 3D':'New 3D'
 $('#compare-old').hidden=!asset
 $('main').classList.remove('show-old')
 $('#compare-old').textContent='Compare original 3D'
 $('#compare-old').setAttribute('aria-pressed','false')
 lighting.hidden=!asset
 waterPause.hidden=!asset||lighting.value!=='evening'
 overview.hidden=!selected.batch||!asset
 $('article h2').textContent=item.en
 $('#sheet').hidden=!sheet
 $('#sheet').href=sheet?'../'+sheet:''
 $('main').classList.toggle('concept-review',!!sheet&&!asset)
 $('.crop').classList.toggle('empty',!sheet)
 fourViews.hidden=true
 $('.crop img').hidden=!sheet
 $('.crop span').hidden=!!sheet
 pose.replaceChildren()
 for(const p of item.poses||[])pose.add(new Option(p.label))
 pose.hidden=!item.poses
 $('#study').hidden=true
 $('#save').hidden=!asset
 $('#save').href=source?.url||''
 $('#models span').textContent=asset?'Loading 3D model…':sheet?'New 3D model needed':'Awaiting 2D concept'
 $('#models span').hidden=false
 $('#models').classList.toggle('empty',!asset)
 $('#models-canvas').hidden=true
 views[1].model.clear()
 views[0].model.clear()
 stats.textContent=asset?'Review GLB · '+describe(asset)+(asset.game?'   /   Game GLB · '+describe(asset.game):'   /   '+(asset.animated?'Animated':'Static')+' · Optimization pending'):''
 const textures=showOriginal()
 browse()
 window.ready=Promise.all([sheet?$('.crop img').decode().catch(error=>{
   // Replacing the image source cancels a previous selection's decode.
   if(token===revision)throw error
 }):null,textures,asset?load(current,source).then(m=>{
   if(token!==revision)return
   views[1].model.add(m)
   water?.set(m,lighting.value==='evening')
   $('#models span').hidden=true
   $('#models-canvas').hidden=false
   draw(yaw,pitch)
 }):null]).then(()=>{
   if(token!==revision)return
   if(!asset)showFourViews(current)
   else if(selected.batch&&viewIndex===0)overview.click()
   review.loaded(current)
   startMotion()
 })
}
if(location.search==='?review-test'){
 window.materialReview=(mode)=>{
   const {r,scene,camera,model}=views[1]
   const bg=scene.background,env=scene.environment,lights=[],materials=[],stats=[]
   scene.background=new T.Color(mode==='light'?0xffffff:mode==='dark'?0x021127:0x555555)
   try{
     if(mode==='grazing'){
       scene.environment=null
       scene.children.filter(o=>o.isLight).forEach(o=>{lights.push([o,o.intensity]);o.intensity*=.2})
       const side=new T.DirectionalLight(0xfff9ec,3)
       side.position.set(-5,1,1);scene.add(side);lights.push([side,null])
     }
     model.traverse(o=>{
       if(!o.isMesh||mode!=='unlit')return
       const m=o.material,c=o.geometry.attributes.color
       let lo=1,hi=0
       if(c?.itemSize===4)for(let i=0;i<c.count;i++){lo=Math.min(lo,c.getW(i));hi=Math.max(hi,c.getW(i))}
       stats.push([m.name,m.metalness,m.roughness,m.transparent,m.depthTest,m.depthWrite,lo,hi])
       materials.push([o,m])
       o.material=new T.MeshBasicMaterial({map:m.map,vertexColors:m.vertexColors,transparent:m.transparent,side:m.side})
     })
     r.render(scene,camera)
     return stats
   }finally{
     scene.background=bg;scene.environment=env
     for(const [o,m] of materials){o.material.dispose();o.material=m}
     for(const [o,i] of lights)if(i===null)scene.remove(o);else o.intensity=i
   }
 }
 window.inspectAngle=(y,x)=>draw(y,x)
 window.verifyOpacity=()=>checkOpacity(views[1],{
   'original-8':{center:[-.19,-.025],radius:.17,span:.38},
   'original-7':{center:[-.15,-.034],radius:.17,span:.38},
   'original-17':{center:[-.24,-.05],radius:.17,span:.38},
   'original-23':{center:[-.28,-.08],radius:.12,span:.16},
   'original-26':{center:[-.37,-.10],radius:.075,span:.12},
   'original-27':{center:[-.25,-.04],radius:.105,span:.16},
   'original-15':{center:[-.28,-.075],radius:.11,span:.16},
   'original-20':{center:[-.2,0],radius:.12,span:.22},
   'original-21':{center:[-.23,0],radius:.1,span:.19},
   'original-2':{center:[-.51,0],radius:.12,span:.2},
   'original-3':{radius:.12,span:.22},
   'original-4':{radius:.12,span:.22},
   'original-5':{radius:.055,span:.24},
   'original-6':{radius:.05,span:.24},
   blacktip:{center:[-.28,-.075],radius:.12,span:.16},
   manta:{center:[-.4,0],radius:.125,span:.14},
   turtle:{center:[0,.09],radius:.15,span:.18},
   octopus:{center:[0,.25],radius:.17,span:.22},
   'clown-trigger-fish':{center:[-.2,0],radius:.15,span:.24}
 }[current])
 window.verifyLoop=()=>{
   const asset=views[1].model.children[0]
   const bones=[]
   asset.traverse(o=>{if(o.isBone)bones.push(o)})
   const sample=t=>{
     asset.mixer.setTime(t)
     // angleTo requires unit quaternions. GLB keys are stored as float32.
     return bones.map(b=>b.quaternion.clone().normalize())
   }
   const first=sample(0)
   let last=first,peak=0
   for(let i=1;i<=240;i++){
     const next=sample(i/30)
     next.forEach((q,j)=>{peak=Math.max(peak,q.angleTo(last[j]))})
     last=next
   }
   const seam=Math.max(...last.map((q,j)=>q.angleTo(first[j])))
   if(bones.length!==({"original-19":9,"clown-trigger-fish":14,manta:8,octopus:10}[current]||6)||!Number.isFinite(peak)||peak<.01||peak>.3||seam>1e-5)
     throw Error('Unexpected joint change or swim seam: '+peak+' / '+seam)
   return {bones:bones.length,peakStepRadians:peak,loopErrorRadians:seam}
 }
 window.audit=async()=>{
   let count=0
   for(const d of rows){
     go(d.id)
     await window.ready
     if(d.sheet)await $('.crop img').decode()
     for(let i=1;i<pose.options.length;i++){
       pose.selectedIndex=i
       await showOriginal()
       count++
     }
     count++
   }
   return {entries:rows.length,models:count,concepts:rows.filter(r=>r.sheet).map(r=>r.id)}
 }
}
window.addEventListener('hashchange',()=>select(location.hash.slice(1)))
if(restored){
 sessionStorage.removeItem(resumeKey)
 viewIndex=restored.viewIndex
 for(const [id,value] of restored.filters){
   const el=$('#'+id)
   if(el&&(el.tagName!=='SELECT'||[...el.options].some(o=>o.value===value)))el.value=value
 }
}
select(restored?.id||location.hash.slice(1))
if(restored){
 const token=revision
 window.ready=window.ready.then(async()=>{
   if(token!==revision)return
   if(restored.pose>0&&restored.pose<pose.options.length){
     pose.selectedIndex=restored.pose
     await showOriginal()
   }
   if(token!==revision)return
   if(Number.isFinite(restored.yaw))draw(restored.yaw,restored.pitch)
   if(!$('#time').hidden)seek(Math.min(restored.time,Number($('#time').max)))
   playback(restored.playing&&!$('#motion').hidden)
   if(restored.focus==='note'||restored.focus==='query'){
     $('#'+restored.focus).focus({preventScroll:true})
     if(restored.focus==='note')$('#note').setSelectionRange(...restored.caret)
   }
   $('#list').scrollTop=restored.queueScroll||0
   window.scrollTo(0,restored.scroll)
 })
}


