// Two copies of the review ledger: the local file and the one the online gallery writes. Histories only grow, so for
// each species the longer one wins when it continues the other. Both changed: reported in conflicts, base is kept.
const starts=(long,short)=>short.every((e,i)=>JSON.stringify(e)===JSON.stringify(long[i]))
export function merge(base,other){
 const species={...base.species},taken=[],conflicts=[]
 for(const [id,theirs] of Object.entries(other.species)){
   const ours=species[id]
   if(ours&&starts(ours.history,theirs.history))continue
   if(ours&&!starts(theirs.history,ours.history)){conflicts.push(id);continue}
   species[id]=theirs;taken.push(id)
 }
 return {data:{...base,species},taken,conflicts}
}
