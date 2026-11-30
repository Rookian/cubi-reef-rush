// Design review: one animal at a time, animated in 3D. Accept it or leave a note, then copy the summary into the chat.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { makeRenderer, setupScene } from './env.js';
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
import { makeComposer } from './post.js';
import * as M from './models.js';
import * as RF from './reef.js';
import * as CR from './critters.js';
import * as KO from './komodo.js';

const $ = (id) => document.getElementById(id);
const renderer = makeRenderer($('c'), 2);
const { scene } = setupScene(renderer, { fogNear: 30, fogFar: 120 });
const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 100); cam.position.set(-1.6, 0.35, -2.6);
const ctl = new OrbitControls(cam, renderer.domElement); ctl.enablePan = false; ctl.minDistance = 1.4; ctl.maxDistance = 6; ctl.autoRotate = true; ctl.autoRotateSpeed = 2.2; ctl.enableDamping = true;
renderer.domElement.addEventListener('pointerdown', () => { ctl.autoRotate = false; });
// soft bubbles in the background
const bub = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...Array(240)].map(() => (Math.random() - 0.5) * 10), 3)), new THREE.PointsMaterial({ color: '#DFF8FF', size: 0.05, transparent: true, opacity: 0.6 }));
scene.add(bub);

const { composer } = makeComposer(renderer, scene, cam, { strength: 0.45, radius: 0.5, threshold: 0.95 });
window.__post = { composer, renderer };
const KEY = 'cubi_review_v1';
let notes = {}; try { notes = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(notes)); } catch (e) {} };
let idx = Math.max(0, Math.min(ITEMS.length - 1, (+new URLSearchParams(location.search).get('i') || 1) - 1)), cur = null;
// free the GPU memory of a model we no longer show (phones run out of memory otherwise and the page freezes);
// shared geometries/textures are simply uploaded again if another model still uses them
function dispose(m) { if (!m) return; m.traverse(o => { if (o.geometry) o.geometry.dispose(); [].concat(o.material || []).forEach(mt => { for (const k in mt) if (mt[k] && mt[k].isTexture) mt[k].dispose(); mt.dispose(); }); }); }
function show(i) {
  idx = (i + ITEMS.length) % ITEMS.length;
  if (cur) { scene.remove(cur); dispose(cur); }
  const d = ITEMS[idx]; cur = d.make(); scene.add(cur);
  ctl.target.set(...(d.target || [0, 0, 0]));
  if (d.cam) cam.position.set(...d.cam); else if (d.flat) cam.position.set(-1.7, 2.4, -1.7); else cam.position.set(-1.6, 0.35, -2.6);
  $('name').textContent = d.en; $('de').textContent = d.de;
  $('poses').innerHTML = d.poses ? d.poses.map((p, k) => `<button class="pose${k === d.pose ? ' on' : ''}" data-p="${k}">${p.label}</button>`).join('') : ''; $('count').textContent = `${idx + 1} / ${ITEMS.length}`;
  const n = notes[d.en] || {};
  $('note').value = n.note || ''; $('ok').setAttribute('aria-pressed', String(n.ok === true)); $('no').setAttribute('aria-pressed', String(n.ok === false));
  renderList();
}
const badge = (d) => { const n = notes[d.en] || {}; return n.ok === true ? '✅' : n.ok === false ? '✏️' : '▫️'; };
const tally = (g) => { const its = ITEMS.filter(d => d.group === g); return `${its.filter(d => (notes[d.en] || {}).ok === true).length}/${its.length}`; };
function renderList() {
  $('list').innerHTML = `<button class="gal" id="galBtn">▦ Gallery · Galerie</button>` + GROUPS.map(([g, en, de]) => `<h2>${en}<small>${de} · ${tally(g)}</small></h2>` +
    ITEMS.filter(d => d.group === g).map(d => `<button data-i="${d.no - 1}" class="${d.no - 1 === idx ? 'on' : ''}">${badge(d)} ${d.no}. ${d.en}</button>`).join('')).join('');
  const on = $('list').querySelector('button.on'); if (on && !galOpen) on.scrollIntoView({ block: 'nearest' });
}
// ---- gallery: every design as a still picture, grouped; click one to open it in 3D
let galOpen = false;
const thumbs = {};
const tkey = (d) => d.no + ':' + (d.pose || 0);
function renderGallery() {
  $('gallery').innerHTML = `<div class="ghead"><h1>Cubi's Reef Rush · Designs</h1><span><a class="b" href="index.html?sandbox" style="text-decoration:none;display:inline-block;margin-right:6px">🧪 Sandbox</a><button class="b" id="galClose">✕ Close</button></span></div>` +
    `<nav class="chips">${GROUPS.map(([g, en]) => `<a href="#g-${g}">${en} <b>${tally(g)}</b></a>`).join('')}</nav>` +
    GROUPS.map(([g, en, de]) => `<section id="g-${g}"><h2>${en} <small>${de}</small></h2><div class="grid">` +
      ITEMS.filter(d => d.group === g).map(d => `<button class="card" data-i="${d.no - 1}"><span class="pic"><canvas class="live2d" width="320" height="240"></canvas><i class="wait"></i>${d.poses ? `<span class="pchips">${d.poses.map((p, k) => `<b data-p="${k}" class="${k === d.pose ? 'on' : ''}" title="${p.label}">${p.label}</b>`).join('')}</span>` : ''}</span><span class="st">${badge(d) === '▫️' ? '' : badge(d)}</span><span class="no">${d.no}</span><b>${d.en}</b><small>${d.de}</small></button>`).join('') + '</div></section>').join('');
}
function openGallery(on) {
  galOpen = on; document.body.classList.toggle('galOn', on);
  if (on) { renderGallery(); startLiveWall(); } else stopLiveWall();
  try { history.replaceState(null, '', on ? '?gallery' : '?i=' + (idx + 1)); } catch (e) {}
}
$('gallery').onclick = (e) => { if (e.target.closest('#galClose')) return openGallery(false);
  const chip = e.target.closest('.pchips [data-p]');
  if (chip) { const card = chip.closest('.card'), d = ITEMS[+card.dataset.i]; d.pose = (+chip.dataset.p + 1) % d.poses.length;   // the label shown is the current pose: clicking steps to the next
    card.querySelectorAll('.pchips b').forEach(b => b.classList.toggle('on', +b.dataset.p === d.pose));
    const e2 = wall && wall.live.get(card); if (e2) e2.swap = performance.now() + 7000; return; } const c = e.target.closest('.card'); if (c) { openGallery(false); show(+c.dataset.i); } };
// ---- live gallery: every card on screen plays its animation. One shared renderer draws the visible cards in turns
// (a few per frame, the card under the pointer every frame) into each card's own little canvas.
function camFor(d, tc) {
  if (d.cam) tc.position.set(...d.cam); else if (d.flat) tc.position.set(-1.7, 2.4, -1.7); else tc.position.set(-1.6, 0.35, -2.6);
  const tg = new THREE.Vector3(...(d.target || [0, 0, 0])); tc.position.sub(tg).multiplyScalar(d.make.length === 0 && FISH3D.some(f => f.en === d.en) ? 0.68 : 0.95).add(tg); tc.lookAt(tg);
}
let wall = null;
function startLiveWall() {
  if (!wall) { const cv = document.createElement('canvas'), r = makeRenderer(cv, 1); r.setSize(320, 240, false);
    wall = { r, cam: new THREE.PerspectiveCamera(32, 4 / 3, 0.1, 100), scene: setupScene(r, { fogNear: 30, fogFar: 120 }).scene, vis: new Set(), live: new Map(), rr: 0, hover: null };
    wall.io = new IntersectionObserver((es) => es.forEach(en => { if (en.isIntersecting) wall.vis.add(en.target); else { wall.vis.delete(en.target); drop(en.target); } }), { root: $('gallery'), rootMargin: '150px' }); }
  wall.io.disconnect(); wall.vis.clear(); wall.live.forEach(e => dispose(e.m)); wall.live.clear();
  $('gallery').querySelectorAll('.card').forEach(c => wall.io.observe(c));
  wall.on = true; wall.last = performance.now(); cancelAnimationFrame(wall.raf); wall.raf = requestAnimationFrame(wallLoop);
}
function stopLiveWall() { if (!wall) return; wall.on = false; cancelAnimationFrame(wall.raf); wall.live.forEach(e => dispose(e.m)); wall.live.clear(); }
function drop(card) { const e = wall.live.get(card); if (e) dispose(e.m); wall.live.delete(card); }
function drawCard(card, e, now) {
  const dt = Math.min(0.1, (now - e.last) / 1000); e.last = now;
  try { if (e.d.anim) e.d.anim(e.m, dt); } catch (err) { if (!e.err) console.error(e.d.en, err); e.err = true; }
  wall.scene.add(e.m); camFor(e.d, wall.cam); wall.r.render(wall.scene, wall.cam); wall.scene.remove(e.m);
  e.ctx.drawImage(wall.r.domElement, 0, 0); if (!e.shown) { e.shown = true; const w = card.querySelector('.wait'); if (w) w.remove(); }
}
function wallLoop(now) {
  if (!wall.on) return; wall.raf = requestAnimationFrame(wallLoop);
  const t0 = performance.now();
  // build the model of at most one newly visible (or re-posed) card per frame, so scrolling stays smooth
  for (const card of wall.vis) { const d = ITEMS[+card.dataset.i], e = wall.live.get(card);
    if (!e || e.key !== tkey(d)) { let m; try { m = d.make(); if (d.anim) d.anim(m, 0.3); } catch (err) { console.error(d.en, err); wall.vis.delete(card); break; }
      if (e) dispose(e.m); const cv = card.querySelector('canvas.live2d');
      wall.live.set(card, { d, m, key: tkey(d), ctx: cv.getContext('2d'), last: now, shown: false, swap: e ? e.swap : undefined }); if (e && e.shown) wall.live.get(card).shown = true; break; } }
  // animals with several poses shuffle through them on their card, endlessly (about every 4 s)
  for (const [card, e] of wall.live) { const d = e.d; if (!d.poses || !wall.vis.has(card)) continue;
    e.swap ??= now + 2500 + Math.random() * 2000;
    if (now > e.swap) { d.pose = (d.pose + 1) % d.poses.length; e.swap = now + 4000; card.querySelectorAll('.pchips b').forEach(b => b.classList.toggle('on', +b.dataset.p === d.pose)); } }
  const cards = [...wall.live.keys()].filter(c => wall.vis.has(c)); if (!cards.length) return;
  if (wall.hover && wall.live.has(wall.hover)) drawCard(wall.hover, wall.live.get(wall.hover), now);
  // round-robin the rest within a small time budget (~6 ms)
  for (let k = 0; k < cards.length && performance.now() - t0 < 6; k++) { wall.rr = (wall.rr + 1) % cards.length; const c = cards[wall.rr]; if (c !== wall.hover) drawCard(c, wall.live.get(c), now); }
}
$('gallery').addEventListener('pointerover', (e) => { const c = e.target.closest('.card'); if (wall) wall.hover = c || null; });
$('gallery').addEventListener('pointerleave', () => { if (wall) wall.hover = null; });
$('list').onclick = (e) => { if (e.target.closest('#galBtn')) return openGallery(true); const b = e.target.closest('button[data-i]'); if (b) show(+b.dataset.i); };
$('galTop').onclick = () => openGallery(true);
$('poses').onclick = (e) => { const b = e.target.closest('[data-p]'); if (!b) return; ITEMS[idx].pose = +b.dataset.p; show(idx); };
$('prev').onclick = () => show(idx - 1); $('next').onclick = () => show(idx + 1);
const mark = (ok) => { const d = ITEMS[idx]; notes[d.en] = { ...(notes[d.en] || {}), ok, note: $('note').value.trim() }; save(); if (ok) show(idx + 1); else { show(idx); $('note').focus(); } };
$('ok').onclick = () => mark(true); $('no').onclick = () => mark(false);
$('note').oninput = () => { const d = ITEMS[idx]; notes[d.en] = { ...(notes[d.en] || {}), note: $('note').value.trim() }; if (notes[d.en].note && notes[d.en].ok !== true) notes[d.en].ok = false; save(); };
$('copy').onclick = async () => {
  const txt = ITEMS.map((d, i) => { const n = notes[d.en]; return n && (n.ok !== undefined || n.note) ? `${i + 1}. ${d.en}: ${n.ok === true ? 'OK' : 'change'}${n.note ? ' - ' + n.note : ''}` : null; }).filter(Boolean).join('\n') || 'No feedback yet';
  try { await navigator.clipboard.writeText(txt); $('copy').textContent = 'Copied! Paste it into the chat'; } catch (e) { prompt('Copy this into the chat:', txt); }
  setTimeout(() => { $('copy').textContent = 'Copy my feedback'; }, 2500);
};
// ---- send feedback to Claude: opens a pre-filled GitHub issue (you only press "Submit"); the Claude GitHub Action picks it up
const REPO = 'https://github.com/Rookian/cubi-reef-rush';
function issueUrl(title, lines) {
  const body = ['@claude please rework these review items (see CLAUDE.md).', '', ...lines, '', `Review page: ${location.origin}${location.pathname}`].join('\n');
  return `${REPO}/issues/new?labels=review&title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}
const itemLine = (d, n) => `- **#${d.no} ${d.en}**${d.poses ? ` (pose: ${d.poses[d.pose || 0].label})` : ''}: ${n.note || '(no note — please improve)'}  \n  ${location.origin}${location.pathname}?i=${d.no}`;
$('send').onclick = () => { const d = ITEMS[idx], n = notes[d.en] || {}; if (!n.note) { $('note').focus(); $('note').placeholder = 'Write what should change, then send'; return; }
  window.open(issueUrl(`Review: #${d.no} ${d.en}`, [itemLine(d, n)]), '_blank'); notes[d.en] = { ...n, sent: Date.now() }; save(); };
$('sendAll').onclick = () => { const todo = ITEMS.filter(d => { const n = notes[d.en]; return n && n.ok === false && n.note && !n.sent; });
  if (!todo.length) { $('sendAll').textContent = 'Nothing new to send'; setTimeout(() => { $('sendAll').innerHTML = 'Send all<span class="full"> notes</span> to Claude'; }, 2000); return; }
  window.open(issueUrl(`Review: ${todo.length} item${todo.length > 1 ? 's' : ''} to change`, todo.map(d => itemLine(d, notes[d.en]))), '_blank');
  todo.forEach(d => { notes[d.en].sent = Date.now(); }); save(); };
addEventListener('keydown', (e) => { if (e.target.tagName === 'TEXTAREA') return; if (e.key === 'Escape') openGallery(!galOpen); if (galOpen) return; if (e.key === 'ArrowRight') show(idx + 1); if (e.key === 'ArrowLeft') show(idx - 1); });
function resize() { const w = $('c').clientWidth, h = $('c').clientHeight; renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
show(idx);
if (!new URLSearchParams(location.search).has('i') && !/[?&]still/.test(location.search)) openGallery(true);
let last = performance.now();
// the loop asks for the next frame FIRST, so an error in one model's animation can never freeze the page
function frame(now) { requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000); last = now; if (galOpen || document.hidden) return;
  try { const a = ITEMS[idx].anim; if (cur && a) a(cur, dt); } catch (e) { if (!frame.err) console.error(ITEMS[idx].en, e); frame.err = true; }
  bub.rotation.y += dt * 0.02; ctl.update(); composer.render(); }
window.__review = { items: ITEMS, renderer, composer, scene, get cur() { return cur; }, show, tick: (n = 1) => { for (let i = 0; i < n; i++) if (cur && ITEMS[idx].anim) ITEMS[idx].anim(cur, 1 / 30); ctl.update(); composer.render(); }, cam, ctl, count: ITEMS.length };
if (!/[?&]still/.test(location.search)) requestAnimationFrame(frame);
