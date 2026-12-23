// Cubi at rest. The fin beats of the swim animation are quick and look nervous up close. Here every fin glides slowly
// between two real poses of that animation. Used on the start screen and in the loading film.
import * as T from 'three'
const {sin}=Math
// bone, strokes per round, part of the full swing, phase
const FINS=[['TailBase',18,.7,0],['TailFan',18,.7,-.9],['LeftPectoral',20,.7,.4],['RightPectoral',20,.7,.4],['Dorsal',7,.35,1],['LowerLip',9,.45,0],['UpperLip',9,.45,0]]
export function createRest(cubi){
 const clip=cubi.mixer._actions[0].getClip(),goal=new T.Quaternion()
 const fins=FINS.map(([name,n,k,phase])=>{
   let bone;cubi.root.traverse(o=>{if(o.isBone&&o.name===name)bone=o});const track=clip.tracks.find(o=>o.name.endsWith(name+'.quaternion'));if(!bone||!track)throw Error('Cubi has no '+name)
   const all=track.times.length,poses=Array.from({length:all},(_,j)=>new T.Quaternion().fromArray(track.values,4*j)),far=q=>poses.reduce((a,b)=>b.angleTo(q)>a.angleTo(q)?b:a),a=far(poses[0])
   return {bone,a,b:far(a),n,k,phase}})
 // turn: 0 to 2 pi is one round of 24 seconds. much: 0 leaves the swim animation, 1 is fully at rest.
 return (turn,much=1)=>{if(much>0)for(const o of fins)o.bone.quaternion.slerp(goal.slerpQuaternions(o.a,o.b,.5+.5*o.k*sin(turn*o.n+o.phase)),much)}
}
