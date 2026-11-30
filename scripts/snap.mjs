// Quality harness: renders every review item (each pose) and a few game scenes in a headless browser,
// runs automatic checks and writes pictures + a report.
//
//   npm run snap                        -> everything into snap-out/
//   npm run snap -- --only 12,64        -> just review items #12 and #64 (fast; use after changing a design)
//   npm run snap -- --no-game           -> skip the game run
//   npm run snap -- --game-only         -> only the game run (+ size check)
//   npm run snap -- --sizes-only        -> only the size check (species sizes vs. real life, src/species.js)
//   npm run snap -- --out dir           -> other output folder
//   node scripts/snap.mjs --compare base-dir head-dir --out diff-dir   -> before/after pictures of what changed
//
// Needs `npm run build` first (it renders public/). Exit code 1 when a check fails.
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const has = (k) => args.includes(k);
const ROOT = path.resolve(opt('--root', 'public'));
const OUT = path.resolve(opt('--out', 'snap-out'));
const W = 480, H = 360;

// limits for the checks (fail = run fails, warn = only reported)
const LIMIT = {
  itemTris: 400000,      // one design on its own
  gameTris: 5000000,     // a whole game frame (the game runs at ~3-4.3M today)
  gameCalls: 3000,       // draw calls per game frame
  itemSize: 40,          // largest bounding-box side of a review item (a few units normally; huge = broken geometry)
  specks: 12,            // isolated black pixels in a render (the old "black grain" bug)
  emptyFrac: 0.004,      // less of the picture than this differs from the empty background -> the model is invisible
  sizeChange: 0.25,
  sizeOff: 2.2,          // size check: in-game size more than this factor off the size curve of all species -> warning      // review item bounding box changed by more than this vs. before -> reported (compare mode)
  stuckSec: 3,           // an animal pressed against rock/ground this long counts as stuck
};

const LAUNCH = { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };

function serve(root) {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.glb': 'model/gltf-binary' };
  const srv = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0]); let f = path.join(root, u.endsWith('/') ? u + 'index.html' : u);
    if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r({ srv, url: `http://127.0.0.1:${srv.address().port}` })));
}

// same random numbers every run, so before/after pictures are comparable
const SEED = () => { let s = 12345; Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };

async function snapReview(browser, url, only) {
  const page = await browser.newPage({ viewport: { width: 1100, height: 760 } });
  await page.addInitScript(SEED);
  const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(url + '/review.html?still&i=1', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.__review, null, { timeout: 120000 });
  await page.evaluate(([w, h]) => { // fixed-size canvas, no auto-rotation, no UI on top
    const c = document.getElementById('c'); c.style.cssText = `position:fixed;left:0;top:0;width:${w}px;height:${h}px;z-index:99`;
    dispatchEvent(new Event('resize')); window.__review.ctl.autoRotate = false; window.__review.ctl.enableDamping = false;
  }, [W, H]);
  const n = await page.evaluate(() => window.__review.items.length);
  const want = only ? only.map(x => x - 1).filter(i => i >= 0 && i < n) : [...Array(n).keys()];
  // background-only picture, to tell "invisible model" apart
  const bg = await page.evaluate(() => { const R = window.__review; R.scene.remove(R.cur); R.composer.render(); const c = document.createElement('canvas'); c.width = R.renderer.domElement.width; c.height = R.renderer.domElement.height; const x = c.getContext('2d'); x.drawImage(R.renderer.domElement, 0, 0); window.__bg = x.getImageData(0, 0, c.width, c.height).data; R.scene.add(R.cur); return true; });
  const items = [];
  fs.mkdirSync(path.join(OUT, 'items'), { recursive: true });
  for (const i of want) {
    const poses = await page.evaluate((i) => { const d = window.__review.items[i]; return d.poses ? d.poses.map(p => p.label) : [null]; }, i);
    for (let p = 0; p < poses.length; p++) {
      const e0 = errs.length;
      const r = await page.evaluate(async ([i, p]) => {
        const R = window.__review, d = R.items[i]; if (d.poses) d.pose = p;
        let err = null;
        try {
          R.show(i); R.composer.render();
          // wait until the design's textures (drawn from SVG, loaded async) are in
          const imgs = () => { const a = []; R.cur.traverse(m => [].concat(m.material || []).forEach(mt => ['map', 'alphaMap', 'emissiveMap', 'bumpMap'].forEach(k => mt[k] && mt[k].image && a.push(mt[k].image)))); return a; };
          for (let t = 0; t < 40; t++) { await new Promise(r => setTimeout(r, 50)); if (imgs().every(im => !(im instanceof HTMLImageElement) || (im.complete && im.naturalWidth))) break; }
          await new Promise(r => setTimeout(r, 60)); R.composer.render();
          if (d.anim) for (let k = 0; k < 45; k++) d.anim(R.cur, 1 / 30);
        } catch (e) { err = String(e && e.stack || e); }
        R.ctl.update(); R.renderer.info.reset(); R.composer.render();
        const c = document.createElement('canvas'); c.width = R.renderer.domElement.width; c.height = R.renderer.domElement.height;
        const x = c.getContext('2d'); x.drawImage(R.renderer.domElement, 0, 0); const px = x.getImageData(0, 0, c.width, c.height).data, bg = window.__bg;
        const L = (o) => 0.3 * px[o] + 0.59 * px[o + 1] + 0.11 * px[o + 2];
        let specks = 0, diff = 0; const w = c.width, h = c.height;
        for (let y = 1; y < h - 1; y++) for (let xx = 1; xx < w - 1; xx++) {
          const o = (y * w + xx) * 4;
          if (Math.abs(px[o] - bg[o]) + Math.abs(px[o + 1] - bg[o + 1]) + Math.abs(px[o + 2] - bg[o + 2]) > 24) diff++;
          if (L(o) < 14 && L(o - 4) > 70 && L(o + 4) > 70 && L(o - w * 4) > 70 && L(o + w * 4) > 70) specks++;
        }
        // geometry sanity: finite, sane size, triangles
        const T = window.__review.cur; let tris = 0, nan = false; T.updateMatrixWorld(true);
        T.traverse(m => { const g = m.geometry; if (!g || !m.visible) return; const pos = g.attributes.position; if (!pos) return;
          tris += (g.index ? g.index.count : pos.count) / 3 * (m.isInstancedMesh ? m.count : 1);
          for (let k = 0; k < Math.min(pos.array.length, 3000); k++) if (!Number.isFinite(pos.array[k])) { nan = true; break; } });
        const THREE_Box = new (Object.getPrototypeOf(R.cam.position).constructor)(); // Vector3
        let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
        T.traverse(m => { const g = m.geometry; if (!g || !m.visible || !g.attributes.position) return; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox; if (!b) return;
          for (const cx of [b.min.x, b.max.x]) for (const cy of [b.min.y, b.max.y]) for (const cz of [b.min.z, b.max.z]) { THREE_Box.set(cx, cy, cz).applyMatrix4(m.matrixWorld); [THREE_Box.x, THREE_Box.y, THREE_Box.z].forEach((v, a) => { if (v < mn[a]) mn[a] = v; if (v > mx[a]) mx[a] = v; }); } });
        const size = mx.map((v, a) => +(v - mn[a]).toFixed(3));
        return { en: d.en, no: i + 1, err, specks, visible: diff / (w * h), tris: Math.round(tris), calls: R.renderer.info.render.calls, nan, size, png: c.toDataURL('image/png') };
      }, [i, p]);
      const file = `items/${String(i + 1).padStart(3, '0')}${poses.length > 1 ? '-' + p : ''}.png`;
      fs.writeFileSync(path.join(OUT, file), Buffer.from(r.png.split(',')[1], 'base64')); delete r.png;
      r.pose = poses[p]; r.file = file; r.errors = errs.slice(e0); if (r.err) r.errors.unshift(r.err); delete r.err;
      r.fail = []; r.warn = [];
      if (r.errors.length) r.fail.push('error: ' + r.errors[0].split('\n')[0].slice(0, 160));
      if (r.nan) r.fail.push('broken geometry (NaN/Infinity positions)');
      if (Math.max(...r.size) > LIMIT.itemSize) r.fail.push(`huge geometry (${Math.max(...r.size).toFixed(0)} units across)`);
      if (r.specks > LIMIT.specks) r.fail.push(`${r.specks} black specks in the render`);
      if (r.visible < LIMIT.emptyFrac) r.warn.push('model hardly visible in the picture');
      if (r.tris > LIMIT.itemTris) r.warn.push(`${r.tris} triangles (budget ${LIMIT.itemTris})`);
      items.push(r);
    }
  }
  await page.close();
  return items;
}

// ---------- size check: every species' in-game size vs. its real size (src/species.js).
// Game sizes are compressed (a whale shark can't be 100x Cubi on screen), so we fit  game = a * real^k  over all species
// and flag the ones far off that curve: those look too big or too small next to the others.
async function sizeCheck(browser, url) {
  const { SPECIES } = await import(path.resolve('src/species.js'));
  const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
  await page.addInitScript(SEED);
  await page.goto(url + '/index.html?test', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.__game, null, { timeout: 120000 });
  const list = SPECIES.filter(s => !s.no && s.game && s.cm > 0).map(s => ({ en: s.en, cm: s.cm, game: s.game }));
  const got = await page.evaluate((list) => {
    const G = window.__game, T = G.THREE, box = new T.Box3(), v = new T.Vector3();
    const ext = (m) => { m.updateMatrixWorld(true); box.setFromObject(m); box.getSize(v); return Math.max(v.x, v.y, v.z); };
    return list.map(s => { try {
      const g = s.game; let m, k = 1;
      if (g.cubi) m = G.cubi;
      else if (g.kind) { if (!G.KINDS[g.kind]) return { ...s, err: 'no game kind ' + g.kind }; m = G.KINDS[g.kind].make(); k = G.KIND_SCALE[g.kind] || 1; }
      else if (g.school) { const sp = G.F3.SCHOOLS[g.school]; m = G.F3.makeFish3D(G.F3.design(g.school), (sp[3] + sp[4]) / 2); }
      else if (g.fish) m = G.F3.makeFish3D(G.F3.design(g.fish), g.size);
      const sc = m.scale.x; if (!g.cubi) m.scale.setScalar(sc * k * (g.scale || 1));
      const u = ext(m); return { ...s, units: +u.toFixed(3) };
    } catch (e) { return { ...s, err: String(e).slice(0, 120) }; } });
  }, list);
  await page.close();
  const ok = got.filter(r => r.units > 0), X = ok.map(r => Math.log(r.cm)), Y = ok.map(r => Math.log(r.units));
  const mx = X.reduce((a, b) => a + b, 0) / X.length, my = Y.reduce((a, b) => a + b, 0) / Y.length;
  const k = X.reduce((a, x, i) => a + (x - mx) * (Y[i] - my), 0) / X.reduce((a, x) => a + (x - mx) ** 2, 0), a = my - k * mx;
  got.forEach(r => { r.fail = []; r.warn = []; if (r.err) { r.warn.push(r.err); return; }
    if (r.game.cubi) { r.note = 'the hero is drawn bigger on purpose'; }
    r.expect = +Math.exp(a + k * Math.log(r.cm)).toFixed(3); r.ratio = +(r.units / r.expect).toFixed(2);
    if (!r.game.cubi && (r.ratio > LIMIT.sizeOff || r.ratio < 1 / LIMIT.sizeOff)) r.warn.push(`looks ${r.ratio > 1 ? 'too big' : 'too small'} next to the others: ${r.ratio}x the expected size (real ${r.cm} cm)`); });
  // ordering: a really bigger animal must never be smaller on screen
  for (const q of ok) { if (q.game.cubi) continue;
    const big = ok.filter(p => !p.game.cubi && p.cm >= q.cm * 3 && p.units < q.units * 0.8).sort((x, y) => y.cm - x.cm);
    if (big.length) q.warn.push(`bigger on screen than ${big.slice(0, 3).map(p => `${p.en} (${p.cm} cm)`).join(', ')}${big.length > 3 ? ` and ${big.length - 3} more` : ''} although only ${q.cm} cm in reality`); }
  return { k: +k.toFixed(2), species: got };
}

async function snapGame(browser, url) {
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  await page.addInitScript(SEED);
  const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|supabase|net::/i.test(m.text())) errs.push(m.text()); });
  await page.goto(url + '/index.html?test', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.__game, null, { timeout: 120000 });
  const levels = await page.evaluate(() => (window.__game.levels || 4));
  const out = []; fs.mkdirSync(path.join(OUT, 'game'), { recursive: true });
  for (let L = 0; L < Math.min(levels, 4); L++) {
    const e0 = errs.length;
    const r = await page.evaluate(async ([L, stuckSec]) => {
      const G = window.__game; let err = null; G.start(L);
      const stuck = new Map(), bad = new Set(), worst = {}; let maxTris = 0, maxCalls = 0, shots = [];
      try {
        for (let sec = 0; sec < 30; sec++) {          // 30 simulated seconds, Cubi flies straight on autopilot
          G.sim(60);
          const inf = G.info(); maxTris = Math.max(maxTris, inf.tris); maxCalls = Math.max(maxCalls, inf.calls);
          for (const o of G.objs) {
            const p = o.mesh && o.mesh.position; if (p && !(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z))) bad.add(o.kind + ': NaN position');
            // stuck = pressed against rock/ground AND hardly moving sideways/up-down for a whole second (sliding over a rock is fine)
            const moved = o.lx === undefined ? 9 : Math.abs(o.x - o.lx) + Math.abs(o.y - o.ly); o.lx = o.x; o.ly = o.y;
            if ((o.stuckT || 0) > 1 && moved < 0.35) { const t = (stuck.get(o) || 0) + 1; stuck.set(o, t); if (t >= stuckSec) worst[o.kind] = Math.max(worst[o.kind] || 0, t); } else stuck.delete(o);
          }
          if (sec === 8 || sec === 20) { const c = document.getElementById('c'); shots.push(c.toDataURL('image/jpeg', 0.8)); }
          if (G.mode !== 'play') break;
        }
      } catch (e) { err = String(e && e.stack || e); }
      Object.entries(worst).forEach(([k, t]) => bad.add(`${k} stuck against rock/ground for ${t}s`));
      return { level: L + 1, err, bad: [...bad], maxTris, maxCalls, mode: G.mode, shots };
    }, [L, LIMIT.stuckSec]);
    r.files = r.shots.map((s, k) => { const f = `game/level${L + 1}-${k}.jpg`; fs.writeFileSync(path.join(OUT, f), Buffer.from(s.split(',')[1], 'base64')); return f; }); delete r.shots;
    r.errors = errs.slice(e0); if (r.err) r.errors.unshift(r.err); delete r.err;
    r.fail = []; r.warn = [];
    if (r.errors.length) r.fail.push('error: ' + r.errors[0].split('\n')[0].slice(0, 160));
    r.bad.forEach(b => (/NaN/.test(b) ? r.fail : r.warn).push(b));
    if (r.maxTris > LIMIT.gameTris) r.warn.push(`${r.maxTris} triangles in a frame (budget ${LIMIT.gameTris})`);
    if (r.maxCalls > LIMIT.gameCalls) r.warn.push(`${r.maxCalls} draw calls in a frame (budget ${LIMIT.gameCalls})`);
    out.push(r);
  }
  await page.close();
  return out;
}

function reportMd(rep) {
  const L = [];
  const all = [...rep.items, ...rep.game, ...(rep.sizes ? rep.sizes.species : [])];
  const fails = all.filter(r => r.fail.length), warns = all.filter(r => r.warn.length);
  L.push(fails.length ? `**❌ ${fails.length} check${fails.length > 1 ? 's' : ''} failed**` : '**✅ All checks passed**');
  L.push('', `${rep.items.length} review pictures, ${rep.game.length} game levels simulated (30 s each)${rep.sizes ? `, ${rep.sizes.species.length} species sizes compared with real life` : ''}.`);
  const name = r => r.level ? `Game level ${r.level}` : r.cm ? `Size: ${r.en}` : `#${r.no} ${r.en}${r.pose ? ` (${r.pose})` : ''}`;
  if (fails.length) { L.push('', '| ❌ | Problem |', '|---|---|'); fails.forEach(r => L.push(`| ${name(r)} | ${r.fail.join('; ')} |`)); }
  if (warns.length) { L.push('', '<details><summary>⚠️ ' + warns.length + ' warning(s)</summary>', '', '| | Note |', '|---|---|'); warns.forEach(r => L.push(`| ${name(r)} | ${r.warn.join('; ')} |`)); L.push('', '</details>'); }
  return L.join('\n');
}

// ---------- compare: before/after pictures of every item that changed
async function compare(baseDir, headDir) {
  const B = JSON.parse(fs.readFileSync(path.join(baseDir, 'report.json'))), Hd = JSON.parse(fs.readFileSync(path.join(headDir, 'report.json')));
  const key = r => r.en + '|' + (r.pose || ''); const bmap = new Map(B.items.map(r => [key(r), r]));
  const browser = await chromium.launch(LAUNCH); const page = await browser.newPage();
  fs.mkdirSync(path.join(OUT, 'pairs'), { recursive: true });
  const changed = [];
  for (const h of Hd.items) {
    const b = bmap.get(key(h)); const hp = fs.readFileSync(path.join(headDir, h.file)).toString('base64');
    const bp = b ? fs.readFileSync(path.join(baseDir, b.file)).toString('base64') : null;
    const r = await page.evaluate(async ([bp, hp]) => {
      const load = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + s; });
      const hi = await load(hp), bi = bp ? await load(bp) : null, w = hi.width, h = hi.height;
      const px = (img) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, w, h).data; };
      let d = 1; if (bi) { const a = px(bi), b2 = px(hi); let n = 0; for (let k = 0; k < a.length; k += 4) if (Math.abs(a[k] - b2[k]) + Math.abs(a[k + 1] - b2[k + 1]) + Math.abs(a[k + 2] - b2[k + 2]) > 40) n++; d = n / (w * h); }
      const c = document.createElement('canvas'); c.width = w * 2 + 12; c.height = h + 30; const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.font = 'bold 18px sans-serif'; x.fillStyle = '#123';
      x.fillText('Before', 10, 21); x.fillText('After', w + 22, 21);
      if (bi) x.drawImage(bi, 0, 30); else { x.fillStyle = '#eee'; x.fillRect(0, 30, w, h); x.fillStyle = '#888'; x.fillText('(new)', w / 2 - 25, h / 2 + 30); }
      x.drawImage(hi, w + 12, 30);
      return { d, png: c.toDataURL('image/png') };
    }, [bp, hp]);
    const sizeCh = b ? Math.max(...h.size.map((v, a) => Math.abs(v - b.size[a]) / Math.max(b.size[a], 0.05))) : 0;
    if (r.d > 0.01 || !b) {
      const f = `pairs/${path.basename(h.file)}`; fs.writeFileSync(path.join(OUT, f), Buffer.from(r.png.split(',')[1], 'base64'));
      changed.push({ no: h.no, en: h.en, pose: h.pose, file: f, diff: +r.d.toFixed(3), isNew: !b, sizeCh: +sizeCh.toFixed(2), trisB: b ? b.tris : null, trisH: h.tris });
    }
  }
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'changed.json'), JSON.stringify(changed, null, 1));
  return changed;
}

// ---------- PR comment: checks + before/after pictures (images are served from the ci-shots branch)
function comment(headDir, diffDir, imgBase, baseOk) {
  const rep = JSON.parse(fs.readFileSync(path.join(headDir, 'report.json')));
  const ch = baseOk && fs.existsSync(path.join(diffDir, 'changed.json')) ? JSON.parse(fs.readFileSync(path.join(diffDir, 'changed.json'))) : null;
  const L = ['<!-- snap-report -->', '## 🐠 Quality check', '', reportMd(rep).replace(/^\*\*(.*)\*\*/, '**$1**')];
  if (ch === null) L.push('', '_Before/after pictures not available for this PR (the main branch could not be rendered)._');
  else if (!ch.length) L.push('', '### Pictures', '', 'No visible change in any review item.');
  else {
    L.push('', `### What changed (${ch.length} picture${ch.length > 1 ? 's' : ''})`);
    ch.slice(0, 24).forEach(c => {
      const notes = [c.isNew ? 'new' : null, c.sizeCh > LIMIT.sizeChange ? `⚠️ size changed by ${Math.round(c.sizeCh * 100)}%` : null,
        c.trisB && c.trisH > c.trisB * 1.3 ? `triangles ${c.trisB} → ${c.trisH}` : null].filter(Boolean).join(' · ');
      L.push('', `**#${c.no} ${c.en}${c.pose ? ` — ${c.pose}` : ''}**${notes ? ' · ' + notes : ''}`, '', `<img src="${imgBase}/${c.file}" width="760">`);
    });
    if (ch.length > 24) L.push('', `…and ${ch.length - 24} more (see the workflow artifacts).`);
  }
  if (rep.game.length) {
    L.push('', '<details><summary>🎮 Game scenes after the change</summary>', '');
    rep.game.forEach(g => L.push(`Level ${g.level} · ${(g.maxTris / 1e6).toFixed(1)}M triangles, ${g.maxCalls} draw calls`, '', g.files.map(f => `<img src="${imgBase}/head/${f}" width="380">`).join(' '), ''));
    L.push('</details>');
  }
  return L.join('\n');
}

async function main() {
  if (has('--comment')) { const i = args.indexOf('--comment'); console.log(comment(path.resolve(args[i + 1]), path.resolve(args[i + 2]), args[i + 3], args[i + 4] !== 'nobase')); return 0; }
  if (has('--compare')) {
    const i = args.indexOf('--compare'); const ch = await compare(path.resolve(args[i + 1]), path.resolve(args[i + 2]));
    console.log(`${ch.length} changed item picture(s)`); ch.forEach(c => console.log(` #${c.no} ${c.en}${c.pose ? ' (' + c.pose + ')' : ''}  diff ${c.diff}${c.sizeCh > LIMIT.sizeChange ? `  size changed ${Math.round(c.sizeCh * 100)}%` : ''}`));
    return 0;
  }
  if (!fs.existsSync(path.join(ROOT, 'review.js'))) { console.error('Run `npm run build` first.'); return 2; }
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const only = opt('--only') ? opt('--only').split(',').map(Number) : null;
  const { srv, url } = await serve(ROOT);
  const browser = await chromium.launch(LAUNCH);
  const t0 = Date.now();
  const items = has('--game-only') || has('--sizes-only') ? [] : await snapReview(browser, url, only);
  const game = (has('--no-game') || has('--sizes-only') || only) ? [] : await snapGame(browser, url);
  const sizes = (has('--no-game') || only) ? null : await sizeCheck(browser, url);
  await browser.close(); srv.close();
  const rep = { when: new Date().toISOString(), secs: Math.round((Date.now() - t0) / 1000), limits: LIMIT, items, game, sizes };
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(rep, null, 1));
  const md = reportMd(rep); fs.writeFileSync(path.join(OUT, 'report.md'), md);
  console.log(md.replace(/<\/?details>|<\/?summary>/g, '')); console.log(`\nPictures in ${path.relative(process.cwd(), OUT)}/ (${rep.secs}s)`);
  return [...items, ...game].some(r => r.fail.length) ? 1 : 0;
}
main().then(c => process.exit(c), e => { console.error(e); process.exit(2); });
