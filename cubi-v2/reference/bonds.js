// Which species are often together, and why. One line per pair: [a, kind, b, sure, note]. Both species show it, each from its own side.
// Who eats whom is in life.js (hunts), so is where an animal lives (home) and which corals grow together (grow.with): bondsOf() adds
// those two by itself.
//
//   clean    a picks parasites, dead skin or algae off b        live    a lives in or on b and both gain from it
//   shelter  a finds cover or a good place at b                 hunt    they hunt as a team
//   school   they swim or graze in mixed groups                 follow  a takes what b stirs up
//   shadow   a hides behind b to get near its prey              near    they share places or food, without needing each other
//   game     only in this game
//
//   sure     3 a study shows this very pair. 2 commonly reported by divers and books. 1 likely: seen in close relatives, or they
//            simply share the same place.
//
// Studies behind 3 and several notes:
//   sunfish and its cleaners, Nusa Lembongan  https://link.springer.com/doi/10.1007/s00338-006-0086-9 (Konow 2006)
//   manta cleaning station, Raja Ampat        https://journal.ipb.ac.id/jurnalikt/article/view/56787
//   grouper and giant moray, Red Sea          https://pmc.ncbi.nlm.nih.gov/articles/PMC1750927 (a larger grouper species)
//   octopus and fish hunting groups           https://www.ab.mpg.de/629981/unlocking-the-secrets-of-multispecies-hunting
//   trumpetfish behind parrotfish             https://www.cam.ac.uk/research/news/stealth-swimmers-the-fish-that-hide-behind-others-to-hunt (Atlantic species)
//   sea kraits hunting near Lombok            https://www.nature.com/articles/s41598-023-48684-3 (this species was seen alone)
//   surgeonfish cleaning turtles, Hawaii      https://www.pew.org/en/research-and-analysis/articles/2016/02/09/msa-40-whats-love-got-to-do-with-green-sea-turtles-and-fish
//   spinner dolphins and reef fish, Brazil    https://repositorio.unesp.br/handle/11449/20995
//   coral guard crabs                         https://peerj.com/articles/574 (related species)
import {LIFE} from './life.js'
export const KINDS={
 clean:['Cleans','Gets cleaned by'],live:['Lives together with','Lives together with'],shelter:['Finds shelter at','Gives shelter to'],hunt:['Hunts together with','Hunts together with'],
 school:['Swims in mixed groups with','Swims in mixed groups with'],follow:['Picks up leftovers from','Leaves food for'],shadow:['Hides behind','Is used as cover by'],near:['Often close to','Often close to'],
 beside:['Grows beside','Grows beside'],game:['Friend in the game','Friend in the game']}
export const SURE=['','likely','well known','studied']
export const BONDS=[
 // ---- Cleaning
 ['schooling-bannerfish','clean','mola-mola-ocean-sunfish',3,'Works around the head.'],
 ['emperor-angelfish','clean','mola-mola-ocean-sunfish',3,'Large adults led about four in ten cleanings watched off Nusa Lembongan.'],
 ['cleaner-wrasse','clean','mola-mola-ocean-sunfish',3,'Works along the flanks.'],
 ['cleaner-wrasse','clean','manta-ray',3,'One of the main cleaners at a manta station in Raja Ampat.'],
 ...['coral-grouper','moray-eel','parrotfish','emperor-angelfish','palette-surgeonfish','clown-surgeonfish','brown-sailfin-tang','foxface-rabbitfish','lunar-fusilier','giant-puffer','titan-triggerfish','orange-lined-triggerfish','clown-triggerfish','threadfin-butterflyfish','moorish-idol','schooling-bannerfish'].map(s=>['cleaner-wrasse','clean',s,2,'A regular customer at the cleaning station.']),
 ...['whitetip-reef-shark','blacktip-reef-shark'].map(s=>['cleaner-wrasse','clean',s,1,'Studied with another reef shark, the grey reef shark.']),
 ...['blackspotted-puffer-yellow','trumpetfish','cubi','anthias'].map(s=>['cleaner-wrasse','clean',s,1,'Serves almost every fish that stops at its station.']),
 ['banded-coral-shrimp','clean','moray-eel',2,'Divers see it climb over the eel and pick it clean.'],
 ['banded-coral-shrimp','clean','moray-eel-in-its-rock-game',2,'Shares caves and ledges with morays.'],
 ['banded-coral-shrimp','clean','eel-in-a-rock-hole',2,'Shares caves and ledges with morays.'],
 ['banded-coral-shrimp','clean','coral-grouper',1,'Offers its service to fish that rest under its ledge.'],
 ...['green-sea-turtle','grazing-turtle','hawksbill-turtle'].map(s=>['brown-sailfin-tang','clean',s,1,'Close relatives graze algae off the shells of green turtles in Hawaii.']),

 // ---- Living together
 ['clownfish','live','bubble-tip-anemone',1,'Protection for the fish, food and defense for the anemone. In the wild this clownfish prefers other anemones.'],
 ['pink-skunk-clownfish','live','bubble-tip-anemone',1,'Protection for the fish, food and defense for the anemone. In the wild this clownfish prefers other anemones.'],
 ['crab','live','cauliflower-coral',2,'Eats the slime of the coral and drives attackers away.'],
 ['christmas-tree-worm','live','purple-pore-coral',3,'Builds its tube into the living coral.'],
 ['christmas-tree-worm','live','brain-coral',2,'Builds its tube into the living coral.'],

 // ---- Shelter
 ['blue-green-chromis','shelter','staghorn-coral',3,'The whole cloud dives between the branches.'],
 ['feather-star','shelter','sea-whips',2,'Climbs up to reach the current.'],
 ['feather-star','shelter','carnation-tree-coral',1,'Climbs up to reach the current.'],
 ['banded-coral-shrimp','shelter','long-spined-sea-urchin',1,'Found among sea urchins in a survey in Honduras.'],
 ['whitetip-reef-shark','shelter','table-coral',2,'Rests in its shade by day.'],
 ['lionfish','shelter','sea-whips',1,'Hangs between the branches by day.'],
 ['octopus','shelter','brain-coral',1,'Digs its den under large coral heads.'],
 ['silversides','shelter','table-coral',1,'Young schools gather in the shade of large corals.'],

 // ---- Hunting as a team, following, hiding behind others
 ['coral-grouper','hunt','moray-eel',1,'A larger grouper shakes its head to invite the moray. One hunts in the gaps, the other above.'],
 ['coral-grouper','hunt','octopus',1,'This octopus hunts with groupers. The fish find the prey, the octopus drives it out.'],
 ['trumpetfish','shadow','parrotfish',2,'Prey does not fear the parrotfish and notices the hunter too late.'],
 ['trumpetfish','shadow','clown-surgeonfish',1,'Any large plant eater will do as cover.'],
 ['trumpetfish','shadow','emperor-angelfish',1,'Any large, harmless fish will do as cover.'],
 ['threadfin-butterflyfish','follow','titan-triggerfish',2,'Snaps up small animals when the triggerfish turns stones.'],
 ['moorish-idol','follow','titan-triggerfish',1,'Snaps up small animals when the triggerfish turns stones.'],
 ['orange-lined-triggerfish','follow','titan-triggerfish',1,'Waits for scraps from its larger relative.'],

 // ---- Mixed groups
 ['blue-green-chromis','school','yellowtail-damselfish',2,'They pick plankton over the same coral.'],
 ['blue-green-chromis','school','palette-surgeonfish',1,'They pick plankton at the same height above the corals.'],
 ['anthias','school','blue-green-chromis',2,'Many eyes see a hunter sooner.'],
 ['anthias','school','lunar-fusilier',1,'They meet where the current brings plankton.'],
 ['parrotfish','school','brown-sailfin-tang',2,'Mixed bands graze the reef and swamp the gardens of territorial fish.'],
 ['parrotfish','school','foxface-rabbitfish',1,'They graze the same ground.'],
 ['schooling-bannerfish','school','lunar-fusilier',2,'Both pick plankton off the reef edge.'],
 ['schooling-bannerfish','school','moorish-idol',1,'They look alike and are often mistaken for each other.'],

 // ---- Same place, same food
 ['whale-shark','near','manta-ray',2,'Both come where the plankton is dense.'],
 ['whale-shark','near','silversides',1,'Clouds of small fish gather around it.'],
 ['whale-shark','near','jellyfish',1,'The same current brings the plankton for both.'],
 ['dolphin','near','manta-ray',1,'They pass each other in the open water by the reef.'],
 ['needlefish','near','bigfin-reef-squid',1,'Both hunt small fish near the surface.'],
 ['baby-sea-turtle','near','silversides',1,'They share the shallow water by the beach.'],
 ['baby-sea-turtle','near','green-sea-turtle',2,'The same species, decades apart. Turtle mothers do not look after their young.'],
 ['grazing-turtle','near','starfish',2,'Both live in the seagrass.'],['grazing-turtle','near','seahorse',2,'Both live in the seagrass.'],['seahorse','near','starfish',2,'Both live in the seagrass.'],
 ['green-sea-turtle','near','hawksbill-turtle',2,'They rest on the same reefs and do not compete: one eats plants, the other sponges.'],
 ['bluespotted-stingray','near','peacock-flounder',1,'Both rest on the same sand.'],['bluespotted-stingray','near','crocodilefish',1,'Both rest on sand beside corals.'],
 ['banded-snake-eel','near','bluespotted-stingray',1,'Both search the sand for crabs.'],['banded-snake-eel','near','starfish',1,'Both live on shallow sand.'],
 ['banded-snake-eel','near','sea-snake',2,'The eel copies the look of the venomous snake.'],
 ['scorpionfish','near','lionfish',2,'Relatives that lie in wait in the same places.'],
 ['whitetip-reef-shark','near','blacktip-reef-shark',2,'They share the reef: one hunts by day at the edge, the other at night in the gaps.'],
 ['coral-catshark','near','whitetip-reef-shark',1,'Both search the gaps between corals at night.'],
 ['cleaner-wrasse','clean','barracuda',1,'Seen in Hawaii with a close relative of this wrasse.'],['barracuda','near','lunar-fusilier',1,'It patrols the reef edge where they stream past, and hunts them.'],
 ['blackspotted-puffer-yellow','near','giant-puffer',1,'Relatives on the same reef.'],['cubi','near','blackspotted-puffer-yellow',1,'Slow swimmers that both rely on poison.'],
 ['long-spined-sea-urchin','near','parrotfish',2,'Together they keep the algae short, so that young corals find room.'],
 ['blood-star','near','feather-star',1,'Relatives on the same walls.'],
 ['chromodoris-annae','near','hypselodoris-bullocki',2,'Both creep over sponges in search of food.'],['chromodoris-annae','near','phyllidia-varicosa',2,'Both creep over sponges in search of food.'],
 ['coryphellina-exoptata','near','thecacera-pacifica',2,'Both graze tufts of small animals in the current.'],['coryphellina-exoptata','near','sea-whips',1,'Its hydroids like the same current.'],
 ['nembrotha-kubaryana','near','orange-cup-coral',1,'Sea squirts, its food, grow on the same shaded walls.'],['nembrotha-kubaryana','near','chromodoris-annae',1,'They share walls but not food.'],
 ['giant-clam','near','staghorn-coral',2,'Both need bright, shallow water.'],
 ['clownfish','game','cubi',3,'Comes along on the way through the reef.'],['green-sea-turtle','game','cubi',3,'Lets Cubi ride in its slipstream.'],
]
// Those who mostly keep to themselves, and what is known about that.
export const LONERS={
 'sea-snake':'Usually hunts alone. Elsewhere it was filmed with jacks and goatfish, but near Lombok it was only seen alone.',
 'dolphin':'Stays with its own pod. Off Brazil, reef fish gather below the pod to eat its leftovers.',
 'jellyfish':'Drifts with its own kind.','needlefish':'Hunts with its own kind.','baby-sea-turtle':'Swims off with its brothers and sisters, then lives alone for years.',
 'scorpionfish':'Lives alone. Company would give it away.','clown-triggerfish':'Cruises alone and drives others off.','octopus':'Lives alone, but accepts fish as hunting partners.',
 'mola-mola-ocean-sunfish':'Travels alone and comes to the reef to meet its cleaners.','kraken':'Has no friends. Nobody ever asked.'}
// Everything a species has to do with others: {kind, label, slug, sure, note}, strongest ties first.
export function bondsOf(slug){
 const out=[],seen=new Set(),add=(kind,side,other,sure,note)=>{const k=(kind==='live'?'shelter':kind)+other;if(other===slug||seen.has(k))return;seen.add(k);out.push({kind,label:KINDS[kind][side],slug:other,sure,note})}
 for(const [a,kind,b,sure,note] of BONDS){if(a===slug)add(kind,0,b,sure,note);else if(b===slug)add(kind,1,a,sure,note)}
 for(const [k,x] of Object.entries(LIFE)){for(const h of x.home||[]){if(k===slug)add('shelter',0,h,2,'');else if(h===slug)add('shelter',1,k,2,'')}
   for(const o of Object.keys(x.grow?.with||{})){if(k===slug)add('beside',0,o,1,'');else if(o===slug)add('beside',1,k,1,'')}}
 const order=Object.keys(KINDS);return out.sort((a,b)=>order.indexOf(a.kind)-order.indexOf(b.kind)||a.label.localeCompare(b.label)||b.sure-a.sure)
}
