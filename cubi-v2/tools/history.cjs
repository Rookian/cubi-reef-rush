const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const root=path.resolve(__dirname,'..')
const sha=b=>crypto.createHash('sha256').update(b).digest('hex')
const read=f=>fs.readFileSync(f)
function store(base=root){
 const dir=path.join(base,'.history')
 const folder=name=>{const p=path.join(dir,name);fs.mkdirSync(p,{recursive:true});return p}
 const blobs=folder('objects'),logs=folder('events'),locks=folder('locks')
 function archive(key,bytes,reason,stage,kind='snapshot'){
   const hash=sha(bytes),file=path.join(blobs,hash)
   if(!fs.existsSync(file)){
     const tmp=file+'.'+crypto.randomUUID()+'.tmp'
     fs.writeFileSync(tmp,bytes,{flag:'wx',flush:true})
     try{fs.linkSync(tmp,file)}catch(e){if(e.code!=='EEXIST')throw e}finally{fs.unlinkSync(tmp)}
   }
   if(sha(read(file))!==hash)throw Error('Archive verification failed for '+key)
   const record={key,hash,reason,stage,kind,size:bytes.length,at:new Date().toISOString()}
   fs.appendFileSync(path.join(logs,sha(key)+'.jsonl'),JSON.stringify(record)+'\n',{flush:true})
   return hash
 }
 function list(key){
   const f=path.join(logs,sha(key)+'.jsonl')
   if(!fs.existsSync(f))return []
   const versions=new Map()
   for(const row of read(f).toString().trim().split('\n').reverse()){
     const v=JSON.parse(row)
     if(v.key===key&&v.kind!=='pending'&&!versions.has(v.hash))versions.set(v.hash,v)
   }
   return [...versions.values()]
 }
 function target(key){
   if(!/^assets\/characters\/[a-z0-9-]+\/(studio|swim|game)\.glb$/.test(key))throw Error('Invalid character path')
   const dest=path.join(base,key)
   if(fs.realpathSync(path.dirname(dest))!==path.dirname(dest)||fs.existsSync(dest)&&fs.lstatSync(dest).isSymbolicLink())throw Error('Use regular files')
   return dest
 }
 function write(key,bytes,reason,expected){
   const dest=target(key),stage=path.basename(key,'.glb'),lock=path.join(locks,sha(key))
   if(!reason?.trim()||bytes.toString('ascii',0,4)!=='glTF'||bytes.readUInt32LE(8)!==bytes.length)throw Error('Valid GLB and change reason required')
   const fd=fs.openSync(lock,'wx')
   const tmp=dest+'.'+crypto.randomUUID()+'.tmp'
   try{
     const old=fs.existsSync(dest)?read(dest):null
     const current=old?sha(old):null
     if(current!==expected)throw Error('Version changed. Refresh first.')
     if(old)archive(key,old,reason,stage,'before')
     const hash=archive(key,bytes,reason,stage,'pending')
     if(hash!==current){
       fs.writeFileSync(tmp,bytes,{flag:'wx',flush:true})
       if(sha(read(tmp))!==hash||(fs.existsSync(dest)?sha(read(dest)):null)!==current)throw Error('Concurrent edit or invalid copy')
       fs.renameSync(tmp,dest)
     }
     if(sha(read(dest))!==hash)throw Error('Final verification failed')
     return archive(key,bytes,reason,stage,'installed')
   }finally{
     if(fs.existsSync(tmp))fs.unlinkSync(tmp)
     fs.closeSync(fd);fs.unlinkSync(lock)
   }
 }
 function restore(key,hash,expected){
   if(!/^[a-f0-9]{64}$/.test(hash)||!list(key).some(v=>v.hash===hash))throw Error('Unknown revision')
   const bytes=read(path.join(blobs,hash))
   if(sha(bytes)!==hash)throw Error('Damaged backup')
   return write(key,bytes,'Restore '+hash,expected)
 }
 return {archive,list,write,restore,target}
}
module.exports={store,sha,root}
