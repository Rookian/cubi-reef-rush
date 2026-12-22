const fs=require('node:fs'),path=require('node:path')
const {root,store,sha}=require('./history.cjs')
const roster=require('../assets/roster.json')
const [action,slug,stage,value,...words]=process.argv.slice(2)
if(!Object.values(roster).some(r=>r.slug===slug)||!['studio','swim','game'].includes(stage))throw Error('Use a roster slug and studio, swim or game')
const db=store(),key='assets/characters/'+slug+'/'+stage+'.glb',dest=db.target(key)
const current=fs.existsSync(dest)?sha(fs.readFileSync(dest)):null
if(action==='list')console.log({current,versions:db.list(key)})
else if(action==='restore')console.log(db.restore(key,value,current))
else if(action==='install'){
 const file=fs.realpathSync(value)
 if(!file.startsWith(path.join(root,'work')+path.sep))throw Error('Stage inside work/ first')
 const bytes=fs.readFileSync(file)
 const check=require('../.agents/skills/reef-character-3d/scripts/check-body.cjs')(bytes,0)
 if(check.open||check.nonManifold||check.winding||check.collapsed||check.seamWeights)throw Error('Body validation failed')
 // Doubled pupils reached the owner's review once. A studio model needs located, sound eyes.
 if(stage==='studio'&&require('node:child_process').spawnSync(process.execPath,[path.join(__dirname,'check-eyes.cjs'),slug+'='+file],{stdio:'inherit'}).status!==0)throw Error('Eye check failed. Repair with tools/repaint-eyes.cjs')
 // An optimized model may only come from the animation in use, an animation only from the 3D model in use.
 // Species that stay still have no animation, so the 3D model itself is the source.
 const {staleGame,staleAnimation}=require('./lineage.cjs'),from=n=>{const f=db.target('assets/characters/'+slug+'/'+n+'.glb');return fs.existsSync(f)?fs.readFileSync(f):null}
 const still=Object.values(roster).find(r=>r.slug===slug).still,base=still?'studio':'swim'
 if(still&&stage==='swim')throw Error('This species stays still, see assets/roster.json')
 if(stage==='game'&&(!from(base)||staleGame(bytes,from(base))))throw Error('Made from another version. Rebuild with tools/optimize.cjs')
 if(stage==='swim'&&from('studio')&&staleAnimation(bytes,from('studio')))throw Error('Does not match the current 3D model. Install the 3D model first, then an animation built from it')
 console.log(db.write(key,bytes,words.join(' '),current))
}else throw Error('Use list, install or restore')
