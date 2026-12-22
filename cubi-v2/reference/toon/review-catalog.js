import * as THREE from 'three';
import { FISH3D, makeFish3D, animateFish3D } from './fish3d.js';
import { CRITTERS3D } from './critters3d.js';
import { CORALS3D } from './corals3d.js';
import { SOFT3D } from './softcorals3d.js';
const fishItem = d => ({ en: d.en, de: d.de, flat: d.flat, make: () => makeFish3D(d, 1), anim: animateFish3D });
const LATE = ['Mola mola (ocean sunfish)', 'Schooling bannerfish', 'Cleaner wrasse'];   // added after the review numbers were set: appended so earlier numbers stay the same
// models the game still uses that were never on this page: shown scaled to a common size (this page judges design, not size)
function fitted(make) { const inner = make(), g = new THREE.Group(); g.add(inner); const b = new THREE.Box3().setFromObject(inner), sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
  const k = 1.7 / Math.max(sz.x, sz.y, sz.z, 0.01); inner.scale.multiplyScalar(k); inner.position.sub(c.multiplyScalar(k)); g.userData.inner = inner; return g; }
const leg = (en, de, make, anim) => ({ en, de, legacy: true, make: () => fitted(make), anim: anim ? (m, dt) => anim(m.userData.inner, dt) : null });
const LEGACY = [
  leg('Seahorse', 'Seepferdchen', () => { const g = new THREE.Group(); ['kuda', 'dusky', 'thorny'].forEach((k, i) => { const h = KO.makeSeahorse3D(k); h.position.x = (i - 1) * 0.75; h.rotation.y = -0.5; g.add(h); }); return g; }, (g, dt) => g.children.forEach(h => KO.animateSeahorse3D(h, dt))),
  leg('Crab', 'Krabbe', () => { const g = new THREE.Group(); const a = KO.makeKomodoCrab('orangutan'), b = KO.makeKomodoCrab('guard'); a.position.x = -0.75; b.position.x = 0.75; g.add(a, b); return g; }, (g, dt) => g.children.forEach(c => KO.animateKomodoCrab(c, dt))),
  leg('Nudibranchs (6 kinds)', 'Nacktschnecken (6 Arten)', () => { const g = new THREE.Group(); for (let i = 0; i < 6; i++) { const n = KO.makeNudi3D(i); n.position.set((i % 3 - 1) * 0.55, 0, Math.floor(i / 3) * 0.75 - 0.375); g.add(n); } return g; },
    (g, dt) => g.children.forEach(n => KO.animateNudi3D(n, dt))),
  leg('Baby sea turtle', 'Baby-Meeresschildkröte', () => KO.makeBabyTurtle3D(), KO.animateBabyTurtle3D),
  leg('Jellyfish', 'Qualle', () => KO.makeMoonJelly(0), KO.animateMoonJelly),
  leg('Starfish', 'Seestern', () => M.makeStarfish(), null),
  leg('Giant clam', 'Riesenmuschel', () => M.makeClam(), M.animateClam),
  leg('Moray eel in its rock (game)', 'Muräne im Fels (Spiel)', () => RF.makeMoray('rock'), (m, dt) => { m.userData.rt = (m.userData.rt || 0) + dt; const k = Math.max(0, Math.sin(m.userData.rt * 0.7)); RF.setMoray(m, 0.15 + 0.85 * k, k > 0.6 ? 1 : 0.1); }),
  leg('Moray eel in its tube (game)', 'Muräne in der Röhre (Spiel)', () => RF.makeMoray('tube'), (m, dt) => { m.userData.rt = (m.userData.rt || 0) + dt; const k = Math.max(0, Math.sin(m.userData.rt * 0.7)); RF.setMoray(m, 0.15 + 0.85 * k, k > 0.6 ? 1 : 0.1); }),
  leg('Eel in a rock hole', 'Aal im Felsloch', () => RF.makeEelRock(), RF.animateEel),
  leg('Sea snake', 'Seeschlange', () => CR.makeSeaSnake(), CR.animateSeaSnake),
  leg('Grazing turtle', 'Grasende Schildkröte', () => CR.makeGrazer(0), (g, dt) => CR.animateGrazer(g, dt, false)),
  leg('Whale shark', 'Walhai', () => KO.makeWhaleShark3D(), KO.animateWhaleShark3D),
  leg('Kraken', 'Krake', () => RF.makeKraken(), RF.animateKraken)];
const ITEMS = FISH3D.filter(d => !LATE.includes(d.en)).map(fishItem).concat(CRITTERS3D, CORALS3D, SOFT3D, FISH3D.filter(d => LATE.includes(d.en)).map(fishItem), LEGACY);
// groups for the list and the gallery (review numbers stay as they were, so earlier feedback still matches)
const GROUPS = [
  ['reef', 'Reef fish', 'Rifffische'], ['open', 'Open water & schools', 'Freiwasser & Schwärme'], ['sharks', 'Sharks & rays', 'Haie & Rochen'],
  ['bottom', 'Bottom dwellers & eels', 'Bodenbewohner & Aale'], ['critters', 'Turtles & invertebrates', 'Schildkröten & Wirbellose'],
  ['hard', 'Hard corals', 'Steinkorallen'], ['soft', 'Soft corals & anemones', 'Weichkorallen & Anemonen'], ['legacy', 'Not reviewed yet (older game models)', 'Noch nicht geprüft (ältere Spielmodelle)']];
const FISH_GROUP = { open: ['Needlefish', 'Trumpetfish', 'Lunar fusilier', 'Silversides', 'Bigfin reef squid', 'Dolphin', 'Mola mola (ocean sunfish)'],
  sharks: ['Blacktip reef shark', 'Whitetip reef shark', 'Coral catshark', 'Blue-spotted stingray', 'Bluespotted stingray', 'Manta ray'],
  bottom: ['Moray eel', 'Banded snake eel', 'Scorpionfish', 'Lionfish', 'Crocodilefish', 'Peacock flounder'] };
// ---- one animal, several poses or forms: shown as ONE item with a pose switch (in the 3D view and on its gallery card)
function withPoses(d, poses) {   // poses: [{ label, make, anim }]
  d.poses = poses; d.pose = 0;
  d.make = () => { const p = d.poses[d.pose] || d.poses[0], m = p.make(); m.userData.poseAnim = p.anim; return m; };
  d.anim = (m, dt) => m.userData.poseAnim && m.userData.poseAnim(m, dt);
  return d;
}
const fishPose = (label, en) => { const f = FISH3D.find(x => x.en === en); return { label, make: () => makeFish3D(f, 1), anim: animateFish3D }; };
const legPose = (label, make, anim) => ({ label, make: () => fitted(make), anim: anim ? (m, dt) => anim(m.userData.inner, dt) : null });
function mergeInto(firstEn, otherEn, poses) {
  const a = ITEMS.find(d => d.en === firstEn), bi = ITEMS.findIndex(d => d.en === otherEn);
  if (!a) return; withPoses(a, poses); if (bi >= 0) ITEMS.splice(bi, 1);
}
mergeInto('Blackspotted puffer (yellow)', 'Blackspotted puffer, puffed up', [fishPose('Normal', 'Blackspotted puffer (yellow)'), fishPose('Puffed up', 'Blackspotted puffer, puffed up')]);
const moray = (home) => (m, dt) => { m.userData.rt = (m.userData.rt || 0) + dt; const k = Math.max(0, Math.sin(m.userData.rt * 0.7)); RF.setMoray(m, 0.15 + 0.85 * k, k > 0.6 ? 1 : 0.1); };
mergeInto('Moray eel in its rock (game)', 'Moray eel in its tube (game)', [legPose('In its rock', () => RF.makeMoray('rock'), moray()), legPose('In its tube', () => RF.makeMoray('tube'), moray())]);
{ const d = ITEMS.find(x => x.en === 'Seahorse'); if (d) withPoses(d, [['Common, yellow', 'kuda'], ['Common, dusky', 'dusky'], ['Thorny', 'thorny']].map(([l, k]) => legPose(l, () => KO.makeSeahorse3D(k), KO.animateSeahorse3D))); }
{ const d = ITEMS.find(x => x.en === 'Crab'); if (d) withPoses(d, [['Orangutan crab', 'orangutan'], ['Red-spotted guard crab', 'guard']].map(([l, k]) => legPose(l, () => KO.makeKomodoCrab(k), KO.animateKomodoCrab))); }
{ const d = ITEMS.find(x => x.en === 'Nudibranchs (6 kinds)'); if (d) withPoses(d, ['Nembrotha kubaryana', 'Chromodoris annae', 'Phyllidia varicosa', 'Hypselodoris bullocki', 'Coryphellina exoptata', 'Thecacera pacifica'].map((l, i) => legPose(l, () => KO.makeNudi3D(i), KO.animateNudi3D))); }
{ const d = ITEMS.find(x => x.en === 'Jellyfish'); if (d) withPoses(d, ['Violet', 'Pink-orange', 'Blue'].map((l, i) => legPose(l, () => KO.makeMoonJelly(i), KO.animateMoonJelly))); }
ITEMS.forEach((d, i) => { d.no = i + 1;
  d.group = d.legacy ? 'legacy' : CRITTERS3D.includes(d) ? 'critters' : CORALS3D.includes(d) ? 'hard' : SOFT3D.includes(d) ? 'soft' : Object.keys(FISH_GROUP).find(k => FISH_GROUP[k].includes(d.en)) || 'reef'; });
// Added by the owner on 22 December 2026, after the first 75. New species go to the end, so numbers never change.
ITEMS.push({ en: 'Christmas tree worm', no: ITEMS.length + 1, group: 'critters', make: () => RF.makeXmasWorm(), anim: null });
// The barracuda never had a Toon version: an invisible box holds its place.
ITEMS.push({ en: 'Barracuda', no: ITEMS.length + 1, group: 'open', make: () => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ visible: false })), anim: null });
import * as M from './models.js';
import * as RF from './reef.js';
import * as CR from './critters.js';
import * as KO from './komodo.js';


export { ITEMS, GROUPS };
