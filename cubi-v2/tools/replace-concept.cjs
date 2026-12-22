// Take over a new concept sheet from the owner. The old sheet and its cut views go to the archive and to
// work/trials/<slug>/<folder>, then the new sheet becomes active. Records no approval.
// Usage from cubi-v2: node tools/replace-concept.cjs <slug> <sheet.png> <folder-for-the-old-sheet>
// Afterwards: node tools/crop-views.cjs --owner-sheet <printed sha256> <slug>
const fs=require('node:fs'),path=require('node:path'),{root,store,sha}=require('./history.cjs'),{PNG}=require('../node_modules/playwright-core/lib/utilsBundle.js')
const [slug,sheet,folder]=process.argv.slice(2),roster=require('../assets/roster.json')
if(!folder||!/^[\w-]+$/.test(folder)||!Object.values(roster).some(r=>r.slug===slug))throw Error('Usage: replace-concept.cjs <slug> <sheet.png> <folder>')
const key='assets/characters/'+slug+'/',dir=path.join(root,key),old=path.join(root,'work/trials',slug,folder),fresh=fs.readFileSync(sheet),size=PNG.sync.read(fresh),db=store()
for(const s of ['studio','swim','game']){const f=path.join(dir,s+'.glb');if(fs.existsSync(f)&&!db.list(key+s+'.glb').some(v=>v.hash===sha(fs.readFileSync(f))))throw Error(s+' model is not archived')}
if(sha(fs.readFileSync(path.join(dir,'concept.png')))===sha(fresh))throw Error('This sheet is already active')
const views=path.join(dir,'views'),files=['concept.png',...(fs.existsSync(views)?fs.readdirSync(views).map(v=>'views/'+v):[])]
fs.mkdirSync(path.join(old,'views'),{recursive:true})
for(const f of files){const b=fs.readFileSync(path.join(dir,f)),h=db.archive(key+f,b,'Before the owner replaced the concept sheet','concept','before');fs.writeFileSync(path.join(old,f),b,{flag:'wx'});if(sha(fs.readFileSync(path.join(root,'.history/objects',h)))!==h||sha(fs.readFileSync(path.join(old,f)))!==h)throw Error('Backup failed: '+f)}
db.archive(key+'concept.png',fresh,'New sheet supplied by the owner','concept','installed')
const tmp=path.join(dir,'concept.png.tmp');fs.writeFileSync(tmp,fresh,{flag:'wx',flush:true});fs.renameSync(tmp,path.join(dir,'concept.png'))
for(const f of files.slice(1))fs.unlinkSync(path.join(dir,f));if(files.length>1)fs.rmdirSync(views)
console.log(slug,size.width+'x'+size.height,files.length+' old files saved in',path.relative(root,old),'\n'+sha(fresh))
