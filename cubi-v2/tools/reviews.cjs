// Brings comments and approvals made in the online gallery into the local ledger. Usage: node tools/reviews.cjs
const fs=require('node:fs'),path=require('node:path'),file=path.resolve(__dirname,'../reviews/decisions.json')
;(async()=>{
 const res=await fetch('https://raw.githubusercontent.com/Rookian/cubi-reef-rush/reviews/cubi-v2/reviews/decisions.json')
 if(!res.ok)throw Error('Online reviews unavailable ('+res.status+')')
 const {merge}=await import('../gallery/merge-reviews.mjs'),before=fs.readFileSync(file,'utf8'),{data,taken,conflicts}=merge(JSON.parse(before),await res.json())
 if(taken.length){
   require('./history.cjs').store().archive('reviews/decisions.json',Buffer.from(before),'Before online reviews','reviews')
   if(fs.readFileSync(file,'utf8')!==before)throw Error('A review was saved meanwhile. Run again.')
   fs.writeFileSync(file+'.online.tmp',JSON.stringify(data,null,2)+'\n',{flush:true});fs.renameSync(file+'.online.tmp',file)
 }
 console.log('Taken: '+(taken.map(id=>data.species[id].name).join(', ')||'nothing new'))
 if(conflicts.length){console.log('Changed in both places, not touched: '+conflicts.map(id=>data.species[id].name).join(', '));process.exitCode=1}
})().catch(e=>{console.error(e.message);process.exitCode=1})
