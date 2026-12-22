const test=require('node:test'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),path=require('node:path')
const root=path.resolve(__dirname,'..'),fixed=['scorpionfish','crocodilefish','dolphin','schooling-bannerfish','cleaner-wrasse','banded-snake-eel','sea-snake','grazing-turtle']
const run=(...a)=>spawnSync(process.execPath,[path.join(root,'tools/check-eyes.cjs'),...a],{cwd:root,encoding:'utf8'})
test('repaired eyes have one pupil and one gaze',()=>{const r=run(...fixed);assert.equal(r.status,0,r.stdout+r.stderr)})
test('an animal without a recorded eye position is refused',()=>{const r=run('not-a-species');assert.notEqual(r.status,0);assert.match(r.stdout,/not located/)})
