export const concepts={
 'Cubi (yellow boxfish)':'cubi','Clown triggerfish':'clown-trigger-fish',
 'Clownfish':'clownfish','Palette surgeonfish':'surgeonfish','Green sea turtle':'turtle',
 'Octopus':'octopus','Manta ray':'manta','Blacktip reef shark':'blacktip'
}
export const stages=['Concept','3D model','Animation','Optimization','Integration']
// Split the legacy pose selector only in the production gallery.
export function galleryItems(items){
 return items.flatMap(item=>item.en==='Nudibranchs (6 kinds)'?
   item.poses.map((pose,i)=>({...item,...pose,en:pose.label,poses:null,no:item.no+'-'+i})):item)
}

export const settled=state=>['Approved','Not needed'].includes(state)
export function idOf(item){return concepts[item.en]||'original-'+item.no}
// still: this species does not move (assets/roster.json), so Animation is skipped and the 3D model leads to Optimization.
// outdated[i]: the file of stage i was made from an older version of the stage before. It must be rebuilt first.
export function progress(record,versions,outdated,still=false){
 const result=[]
 for(const [index,stage] of stages.entries()){
   const decision=record?.decisions[stage]
   const blocked=index>0&&!settled(result[index-1])
   const version=versions?.[index]
   const last=record?.history?.findLast(e=>e.stage===stage&&e.version)
   const reviewed=last?.version||decision?.version
   // A comment hands the version back. Older records may hold a "changes" decision, which means the same.
   const commented=last?.version===version?['comment','changes'].includes(last.action):decision?.version===version
   result.push(blocked?'Locked':still&&stage==='Animation'?'Not needed':!version?'Missing':outdated?.[index]?'Outdated':
     decision?.version===version&&decision.action==='approve'?'Approved':
     commented?'Commented':
     reviewed&&reviewed!==version?'Edited':'Ready for review')
 }
 return result
}
