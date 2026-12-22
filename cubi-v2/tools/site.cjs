// The online version. "data": run here, where the large working models are; notes their versions in gallery/online.json.
// "build <folder>": makes the static site (game, gallery, story) from what is in the repository. GitHub runs it on every push.
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto'),root=path.resolve(__dirname,'..')
const at=(...p)=>path.join(root,...p),REPO='Rookian/cubi-reef-rush',noted=at('gallery/online.json')
const digest=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const roster=()=>JSON.parse(fs.readFileSync(at('assets/roster.json'),'utf8'))
async function data(){
 const {snapshot}=require('../gallery/server.cjs'),live=await snapshot(at('reviews/decisions.json'),'online'),list=roster(),catalog={},names={}
 const {species}=live.read()
 for(const id of Object.keys(live.versions)){
   names[id]=species[id].name
   const file=at('assets/characters',list[id].slug,'game.glb')
   if(fs.existsSync(file))catalog[id]=live.measure(fs.readFileSync(file))
 }
 fs.writeFileSync(noted,JSON.stringify({names,versions:live.versions,outdated:live.outdated,changed:live.changed,catalog},null,1)+'\n')
 console.log(Object.keys(catalog).length+' species noted')
}
function build(out){
 const {names,versions,outdated,changed,catalog:sizes}=JSON.parse(fs.readFileSync(noted,'utf8')),list=roster(),esbuild=require('esbuild'),catalog={}
 const put=(from,...to)=>{const target=path.join(out,...to);fs.mkdirSync(path.dirname(target),{recursive:true});fs.cpSync(from,target,{recursive:true})}
 const write=(name,text)=>{const f=path.join(out,name);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,text)}
 const swap=(text,a,b)=>{if(text.split(a).length!==2)throw Error('Expected once: '+a);return text.replace(a,()=>b)}
 for(const id of Object.keys(sizes)){
   const slug=list[id].slug,game=at('assets/characters',slug,'game.glb'),concept=at('assets/characters',slug,'concept.png')
   for(const [file,i] of [[game,3],[concept,0]])if(versions[id][i]&&digest(file)!==versions[id][i])throw Error(slug+' changed. Run: node tools/site.cjs data')
   put(game,'animals',slug+'.glb')
   const model={url:'../animals/'+slug+'.glb',...sizes[id]}
   catalog[id]={studio:null,...model,game:model}
 }
 for(const id of Object.keys(versions))if(versions[id][0])put(at('assets/characters',list[id].slug,'concept.png'),'assets/characters',list[id].slug,'concept.png')
 put(at('assets/characters/cubi/views'),'assets/characters/cubi/views')
 put(at('game/models'),'models');for(const n of ['wide.mp4','wide.jpg','tall.mp4','tall.jpg'])put(at('game/loading-'+n),'loading-'+n);put(at('gallery/story'),'gallery/story');put(at('reviews/decisions.json'),'gallery/decisions.json')
 const bundle=(entry,format)=>esbuild.buildSync({entryPoints:[at(entry)],bundle:true,write:false,minify:true,format,target:'es2022'}).outputFiles[0].text
 const code=bundle('game/src/main.js','esm'),mark=createHash('sha256').update(code).digest('hex').slice(0,10)
 write('game.js',code);write('index.html',swap(fs.readFileSync(at('game/index.html'),'utf8'),'src="game.js"','src="game.js?v='+mark+'"'))
 const menu=html=>swap(html,'aria-label="Pages">','aria-label="Pages"><a href="../">Play</a>')
 write('gallery/story.html',menu(fs.readFileSync(at('gallery/story.html'),'utf8')))
 const viewer=bundle('gallery/viewer.js','iife'),stamp=createHash('sha256').update(viewer+JSON.stringify(versions)).digest('hex')
 const values={roster:list,galleryBuild:stamp,availableSheets:Object.keys(versions).filter(id=>versions[id][0]),catalog,galleryOnline:{repo:REPO,names,versions,outdated,changed}}
 write('gallery/index.html',menu(fs.readFileSync(at('gallery/index.html'),'utf8')).replace('/*bundle*/',()=>(Object.entries(values).map(([k,v])=>'window.'+k+'='+JSON.stringify(v)+';').join('')+viewer).replaceAll('</script','<\\/script')))
 let size=0;for(const f of fs.readdirSync(out,{recursive:true,withFileTypes:true}))if(f.isFile())size+=fs.statSync(path.join(f.parentPath??f.path,f.name)).size
 console.log('Site ready, '+Math.round(size/1e6)+' MB');if(size>950e6)throw Error('Too large for GitHub Pages')
}
const [mode,out]=process.argv.slice(2)
if(mode==='data')data();else if(mode==='build'&&out)build(path.resolve(out));else{console.error('Usage: node tools/site.cjs data | build <folder>');process.exit(1)}
