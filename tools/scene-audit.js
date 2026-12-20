// Scene audit with the REAL three.js (no WebGL needed): builds the whole game in
// Node, simulates frames, then projects/raycasts every interactive part per zone
// to verify parts are reachable from the camera and transforms contain no NaN.
// Usage: node tools/scene-audit.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');

// ---------- DOM stub (minimal) ----------
function makeEl(id) {
  const listeners = {};
  const el = {
    id, style: {}, dataset: {}, children: [], textContent: '', _innerHTML: '',
    classList: {
      _s: new Set(),
      add(...c) { c.forEach((x) => this._s.add(x)); },
      remove(...c) { c.forEach((x) => this._s.delete(x)); },
      toggle(c, force) { if (force === undefined) { this._s.has(c) ? this._s.delete(c) : this._s.add(c); } else if (force) this._s.add(c); else this._s.delete(c); },
      contains(c) { return this._s.has(c); }
    },
    addEventListener(t, f) { (listeners[t] = listeners[t] || []).push(f); },
    dispatch(t, ev) { (listeners[t] || []).forEach((f) => f(Object.assign({ preventDefault() {}, target: el }, ev))); },
    appendChild(c) { el.children.push(c); },
    setPointerCapture() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: sandbox.innerWidth || 360, height: sandbox.innerHeight || 720 }; },
    querySelector() { return makeEl(id + '-q'); },
    querySelectorAll() { return []; },
    getAttribute(k) { const m = /^data-(\w+)$/.exec(k || ''); return m ? (el.dataset[m[1]] || null) : null; },
    closest() { return makeEl(id + '-item'); },
    offsetWidth: 100
  };
  Object.defineProperty(el, 'innerHTML', {
    get() { return el._innerHTML; },
    set(v) { el._innerHTML = v; if (v === '') el.children.length = 0; }
  });
  return el;
}
const elements = {};
const getEl = (id) => (elements[id] || (elements[id] = makeEl(id)));
const docListeners = {};
const document = {
  getElementById: getEl,
  querySelector: (sel) => getEl('sel:' + sel),
  querySelectorAll: (sel) => {
    if (sel === '.food-chip') return ['meat', 'pudding', 'milk', 'bone'].map((f) => { const e = getEl('chip:' + f); e.dataset.food = f; return e; });
    return [];
  },
  createElement: (tag) => {
    if (tag === 'canvas') {
      return {
        width: 0, height: 0,
        getContext: () => new Proxy({}, {
          get(t, p) {
            if (p === 'createRadialGradient') return () => ({ addColorStop() {} });
            return () => {};
          },
          set() { return true; }
        })
      };
    }
    return makeEl(tag);
  }
};

const sandbox = {
  console, Math, Date, JSON, Object, Array, Number, String, Set, Map, Proxy,
  document, performance: { now: () => Date.now() },
  localStorage: { getItem: () => null, setItem() {} },
  AudioContext: function () {
    return {
      state: 'running', currentTime: 0, destination: {}, sampleRate: 44100,
      createOscillator() { return { type: '', frequency: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, value: 0 }, connect() {}, start() {}, stop() {} }; },
      createGain() { return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, value: 0 }, connect() {}, disconnect() {} }; },
      createBuffer() { return { getChannelData: () => new Float32Array(8) }; },
      createBufferSource() { return { buffer: null, connect() {}, start() {} }; },
      createBiquadFilter() { return { type: '', frequency: { value: 0 }, connect() {} }; },
      resume() { return { catch() {} }; }
    };
  },
  innerWidth: 360, innerHeight: 720, devicePixelRatio: 2,
  addEventListener(t, f) { (docListeners[t] = docListeners[t] || []).push(f); },
  requestAnimationFrame(f) { sandbox.__raf = f; return 1; },
  setTimeout() { return 1; }
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
sandbox.self = sandbox;
let ctx = vm.createContext(sandbox);

// real three.js
vm.runInContext(fs.readFileSync(path.join(ROOT, 'vendor/three.min.js'), 'utf8'), ctx, { filename: 'three.min.js' });

// stub only the WebGL renderer; all math/geometry/raycasting is real
vm.runInContext(`
  THREE.WebGLRenderer = function () {
    this.domElement = document.getElementById('canvas');
    this.shadowMap = {};
    this.setPixelRatio = function () {};
    this.setSize = function () {};
    this.render = function () {};
  };
`, ctx);

// elements that ship with class="hidden" in index.html start hidden in the stub too
['event-modal', 'choice-modal', 'shop-modal', 'map-modal', 'help-modal', 'drive-bar', 'toast',
 'burden-pill', 'food-drawer', 'weapon-drawer', 'world-bubble'].forEach((id) => getEl(id).classList.add('hidden'));
for (const f of ['js/audio.js', 'js/wolfModel.js', 'js/room.js', 'js/zones.js', 'js/game.js', 'js/episodeScenes3d.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
}

let t = 0;
const frame = () => {
  t += 16.7;
  const rf = sandbox.__raf;
  sandbox.__raf = null;
  if (rf) rf(t);
};
const run = (n) => { for (let i = 0; i < n && sandbox.__raf; i++) frame(); };

const THREE = vm.runInContext('THREE', ctx);
const dbg = sandbox.__wolfCare;
const cam = dbg.camera;
const raycaster = new THREE.Raycaster();
let problems = 0;

run(90);

// ---- wolf model grounding check (real geometry bounding box) ----
{
  dbg.scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(dbg.wolf.root);
  const size = box.getSize(new THREE.Vector3());
  console.log('  rig y', dbg.wolf.rig.position.y, '| body y', dbg.wolf.body.position.y, '| root scale', dbg.wolf.root.scale.x, '| root y', dbg.wolf.root.position.y);
  {
    let hip = null, sole = null;
    dbg.wolf.body.traverse((o) => {
      if (o.isMesh && o.scale && o.scale.z > 1.2 && o.scale.x > 1.5 && o.userData.part === 'legs') sole = o;
    });
    // find first leg hip group: child of body with position.x!=0 and y<0
    dbg.wolf.body.children.forEach((c) => { if (c.isGroup && Math.abs(c.position.x) > 0.1 && c.position.y < 0) hip = c; });
    if (hip) { const w = hip.getWorldPosition(new THREE.Vector3()); console.log('  hip world y', w.y.toFixed(3)); }
  }
  console.log('wolf bbox: minY=' + box.min.y.toFixed(3) + ' maxY=' + box.max.y.toFixed(3) +
    ' height=' + size.y.toFixed(3) + ' width=' + size.x.toFixed(3));
  if (box.min.y < -0.02) { problems++; console.log('  PROBLEM: wolf sinks below the floor'); }
  // find the lowest arm (glove) vertex height
  let armMinY = Infinity;
  dbg.wolf.root.traverse((o) => {
    if (o.isMesh && o.userData.part === 'arms' && o.visible !== false) {
      const b = new THREE.Box3().setFromObject(o);
      if (b.min.y < armMinY) armMinY = b.min.y;
    }
  });
  console.log('  lowest arm mesh y = ' + armMinY.toFixed(3) + ' (should be well above 0)');
  {
    // proportions without the tail: height vs width vs depth
    const parts = {};
    dbg.wolf.root.traverse((o) => { if (o.isMesh && o.userData.part) { (parts[o.userData.part] = parts[o.userData.part] || new THREE.Box3().makeEmpty()).expandByObject(o); } });
    const noTail = new THREE.Box3();
    Object.keys(parts).forEach((k) => { if (k !== 'tail' && k !== 'box' && parts[k].isEmpty() === false) noTail.union(parts[k]); });
    const sz = noTail.getSize(new THREE.Vector3());
    console.log('  wolf body (no tail) bbox: x ' + sz.x.toFixed(2) + ' y ' + sz.y.toFixed(2) + ' z ' + sz.z.toFixed(2));
    const tailBox = parts.tail || new THREE.Box3().makeEmpty();
    console.log('  tail bbox: y ' + tailBox.min.y.toFixed(2) + '..' + tailBox.max.y.toFixed(2) + ', z ' + tailBox.min.z.toFixed(2) + '..' + tailBox.max.z.toFixed(2));
  }
  {
    const tp = dbg.wolf.tailEdge;
    if (tp) {
      const w = tp.getWorldPosition(new THREE.Vector3());
      console.log('  tail handle world pos = (' + w.x.toFixed(2) + ', ' + w.y.toFixed(2) + ', ' + w.z.toFixed(2) + ') | wolf at (' + dbg.wolfPos().x.toFixed(2) + ', ' + dbg.wolfPos().z.toFixed(2) + ') yaw=' + dbg.wolf.root.rotation.y.toFixed(2));
      // tail should be behind the wolf (opposite the facing direction)
      const yaw = dbg.wolf.root.rotation.y;
      const behind = (w.x - dbg.wolfPos().x) * Math.sin(yaw) + (w.z - dbg.wolfPos().z) * Math.cos(yaw);
      console.log('  tail behind-ness (negative = behind):', behind.toFixed(2));
      if (behind > 0.05) { problems++; console.log('  PROBLEM: tail is in front of the wolf'); }
    }
  }
  dbg.wolf.root.traverse((o) => {
    if (o.isMesh) {
      const b = new THREE.Box3().setFromObject(o);
      if (b.min.y < -0.008) console.log('   low mesh part=' + o.userData.part + ' minY=' + b.min.y.toFixed(3) + ' objVisible=' + o.visible);
    }
  });
  if (armMinY < 0.12) { problems++; console.log('  PROBLEM: arms reach down to the floor'); }
}


// ---- wolf clickability: project the wolf's own meshes and raycast back ----
function auditWolf(label) {
  const wparts = {};
  dbg.wolf.root.updateMatrixWorld(true);
  dbg.wolf.root.traverse((o) => {
    if (!o.isMesh || !o.userData || !o.userData.part) return;
    if (!wparts[o.userData.part]) wparts[o.userData.part] = [];
    wparts[o.userData.part].push(o);
  });
  let hitN = 0, total = 0;
  const blocker = {};
  Object.keys(wparts).forEach((part) => {
    const meshes = wparts[part];
    const step = Math.max(1, Math.floor(meshes.length / 8));
    for (let i = 0; i < meshes.length; i += step) {
      const m = meshes[i];
      if (m.material && m.material.visible === false) continue;
      const wp = m.getWorldPosition(new THREE.Vector3());
      const p = wp.project(cam);
      if (Math.abs(p.x) > 1 || Math.abs(p.y) > 1) continue;
      raycaster.setFromCamera(new THREE.Vector2(p.x, p.y), cam);
      const hits = raycaster.intersectObjects([dbg.wolf.root, dbg.zones[dbg.zone()].group], true);
      const vis = (o) => { let c = o; while (c) { if (c.visible === false) return false; c = c.parent; } return true; };
      const first = hits.find((h) => h.object.userData && h.object.userData.part && vis(h.object));
      total++;
      if (first && first.object.userData.part === part) hitN++;
      else blocker[first ? first.object.userData.part : 'none'] = (blocker[first ? first.object.userData.part : 'none'] || 0) + 1;
    }
  });
  console.log('[' + label + '] wolf parts reachable by ray:', hitN + '/' + total, '| blocked by:', JSON.stringify(blocker));
  // Only the shell matters: buried meshes (inner chest, legs behind trousers, ...)
  // are legitimately unreachable; require the visible outer parts to be clickable.
  const ess = ['torso', 'head', 'cap', 'tail'];
  // recount essential parts
  let essTotal = 0, essReach = 0;
  Object.keys(wparts).forEach((part) => {
    if (ess.indexOf(part) < 0) return;
    const meshes = wparts[part];
    const step = Math.max(1, Math.floor(meshes.length / 8));
    for (let i = 0; i < meshes.length; i += step) {
      const m = meshes[i];
      if (m.material && m.material.visible === false) continue;
      const wp = m.getWorldPosition(new THREE.Vector3());
      const p = wp.project(cam);
      if (Math.abs(p.x) > 1 || Math.abs(p.y) > 1) continue;
      raycaster.setFromCamera(new THREE.Vector2(p.x, p.y), cam);
      const hits = raycaster.intersectObjects([dbg.wolf.root, dbg.zones[dbg.zone()].group], true);
      const vis = (o) => { let c = o; while (c) { if (c.visible === false) return false; c = c.parent; } return true; };
      const first = hits.find((h) => h.object.userData && h.object.userData.part && vis(h.object));
      essTotal++;
      if (first && first.object.userData.part === part) essReach++;
    }
  });
  console.log('   essential parts (torso/head/cap/tail):', essReach + '/' + essTotal);
  if (essReach < essTotal * 0.4) { problems++; console.log('  PROBLEM: wolf body hard to click in ' + label); }
}

const INTEREST = /^(exit:|shop:|npc:|car:|kitchen:|study:|street:|bed|chores|clock|table|weapon:|shelf|window|toy|box)/;
const v = new THREE.Vector3();
auditWolf('living');

function auditZone(id) {
  if (dbg.zone() !== id) { dbg.travel(id); run(40); }
  const zone = dbg.zones[id];
  cam.updateMatrixWorld(true);
  dbg.scene.updateMatrixWorld(true);
  const parts = new Map();
  const isVisible = (o) => {
    let cur = o;
    while (cur && cur !== zone.group.parent) {
      if (cur.visible === false) return false;
      cur = cur.parent;
    }
    return true;
  };
  zone.group.traverse((o) => {
    if (!o.isMesh || !o.userData || !o.userData.part) return;
    const p = o.userData.part;
    if (!INTEREST.test(p)) return;
    if (!isVisible(o)) return;
    if (!parts.has(p)) parts.set(p, []);
    parts.get(p).push(o);
  });
  const results = [];
  parts.forEach((meshes, part) => {
    let hitCount = 0, inFrame = 0, sampleHit = null, sampleNdc = null;
    // sample up to 14 meshes per part
    const step = Math.max(1, Math.floor(meshes.length / 14));
    for (let i = 0; i < meshes.length; i += step) {
      const m = meshes[i];
      m.getWorldPosition(v);
      const wp = v.clone ? v.clone() : v;
      if (!isFinite(v.x) || !isFinite(v.y) || !isFinite(v.z)) { problems++; console.log('  NaN world position for', part); continue; }
      const p = v.clone().project(cam);
      if (Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && p.z < 1) {
        inFrame++;
        raycaster.setFromCamera(new THREE.Vector2(p.x, p.y), cam);
        const hits = raycaster.intersectObject(zone.group, true);
        const first = hits.find((h) => isVisible(h.object) && h.object.userData && h.object.userData.part);
        if (first && first.object.userData.part === part) { hitCount++; if (!sampleHit) { sampleHit = first.object.userData.part; sampleNdc = [p.x.toFixed(2), p.y.toFixed(2)]; } }
        else if (first && process.env.AUDIT_DEBUG && part === 'clock') console.log('   clock occluded by', first.object.userData.part, 'at', first.distance.toFixed(2), 'mesh', meshes[i].position.toArray());
      }
    }
    results.push({ part, meshes: meshes.length, inFrame, hitCount, sampleNdc });
  });
  results.sort((a, b) => a.part.localeCompare(b.part));
  console.log('\n=== ZONE', id, '| camera', cam.position.toArray().map((n) => n.toFixed(2)).join(','), '===');
  results.forEach((r) => {
    const mark = r.inFrame === 0 ? ' (off-screen at default view)' : (r.hitCount === 0 ? ' (in frame but occluded!)' : '');
    // a single mesh peeking in at the frame corner behind a roof sign is fine
    if (r.inFrame > 1 && r.hitCount === 0) problems++;
    console.log(' ', r.part.padEnd(18), 'meshes=' + String(r.meshes).padStart(3), 'inFrame=' + r.inFrame, 'hit=' + r.hitCount, mark);
  });
  // wolf visibility
  const wp = new THREE.Vector3(dbg.wolfPos().x, 0.9, dbg.wolfPos().z).project(cam);
  console.log('  wolf screen ndc:', wp.x.toFixed(2), wp.y.toFixed(2), '| zone objects:', zone.group.children.length);
}

['living', 'kitchen', 'study', 'street'].forEach(auditZone);
auditWolf('street');

// ---- sleep pose sanity: he should end up lying on the bed, level, not floating ----
{
  if (dbg.zone() !== 'living') { dbg.travel('living'); run(60); }
  dbg.toggleSleep();
  run(420);
  dbg.scene.updateMatrixWorld(true);
  const sb = new THREE.Box3().setFromObject(dbg.wolf.root);
  const bed = dbg.room.bedWorld;
  console.log('  sleep rig rotX=' + dbg.wolf.rig.rotation.x.toFixed(2) + ' rigY=' + dbg.wolf.rig.position.y.toFixed(2) + ' yaw=' + dbg.wolf.root.rotation.y.toFixed(2) + ' headRX=' + dbg.wolf.headPivot.rotation.x.toFixed(2));
  console.log('sleep pose: bbox minY=' + sb.min.y.toFixed(2) + ' maxY=' + sb.max.y.toFixed(2) +
    ' | size ' + sb.getSize(new THREE.Vector3()).toArray().map((n) => n.toFixed(2)).join(' x ') +
    ' | wolf at (' + dbg.wolfPos().x.toFixed(2) + ', ' + dbg.wolfPos().z.toFixed(2) + ') bed at (' + bed.x.toFixed(2) + ', ' + bed.z.toFixed(2) + ')' +
    ' | state ' + dbg.wolfState());
  if (dbg.wolfState() !== 'sleep') { problems++; console.log('  PROBLEM: did not reach sleep state'); }
  // the lying body must not be taller than standing minus: width(x/z) should exceed height(y)
  const sz = sb.getSize(new THREE.Vector3());
  if (sz.y > sz.z - 0.3) { problems++; console.log('  PROBLEM: sleeping pose is not lying flat (y=' + sz.y.toFixed(2) + ' z=' + sz.z.toFixed(2) + ')'); }
  if (sb.min.y < 0.05) { problems++; console.log('  PROBLEM: sleeping wolf sinks through the bed (minY ' + sb.min.y.toFixed(2) + ')'); }
  dbg.toggleSleep(); run(60);
}

// ---- new trilogy episodes: build real Three.js scenes without WebGL ----
{
  const episodeScenes = sandbox.WolfEpisodeScenes;
  const exploreWorld = episodeScenes.createExplore();
  const darkWorld = episodeScenes.createDarkRoom();
  let meshes2 = 0, meshes3 = 0, sceneBad = 0;
  const finiteTree = (scene, label) => {
    scene.updateMatrixWorld(true);
    const p = new THREE.Vector3();
    scene.traverse((o) => {
      if (o.isMesh) { if (label === 'episode 2') meshes2++; else meshes3++; }
      o.getWorldPosition(p);
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) {
        sceneBad++; console.log('  PROBLEM: non-finite world position in', label, o.name || o.type);
      }
    });
  };
  exploreWorld.resize(390, 300);
  exploreWorld.setNight(true);
  exploreWorld.setMode('patrol');
  exploreWorld.setCamera(0, 5.8, 0, 0);
  exploreWorld.setMoveInput(0, 1);
  for (let i = 0; i < 420; i++) exploreWorld.update(1 / 60, i / 60, { trust: 45, burden: 0 });
  const patrolMetrics = exploreWorld.getMetrics();
  if (!patrolMetrics.atInterviewDoor) { problems++; console.log('  PROBLEM: episode 2 joystick cannot reach interview room'); }
  exploreWorld.setMoveInput(0, 0);
  exploreWorld.setMode('interrogation');
  const interviewMetrics = exploreWorld.getMetrics();
  if (interviewMetrics.mode !== 'interrogation') { problems++; console.log('  PROBLEM: episode 2 failed to switch to interrogation'); }
  exploreWorld.setMode('chase'); exploreWorld.setMoveInput(0.8, 1);
  for (let i = 300; i < 420; i++) exploreWorld.update(1 / 60, i / 60, { trust: 45, burden: 0 });
  const chaseMetrics = exploreWorld.getMetrics();
  if (chaseMetrics.mode !== 'chase' || chaseMetrics.suspectDistance < 0) { problems++; console.log('  PROBLEM: episode 2 pursuit metrics invalid'); }
  exploreWorld.setTension(.7);
  for (let i = 420; i < 450; i++) exploreWorld.update(1 / 60, i / 60, { trust: 20, burden: 40 });
  exploreWorld.setMode('patrol'); exploreWorld.setTension(0);
  finiteTree(exploreWorld.scene, 'episode 2');
  const wolfBounds2 = new THREE.Box3().setFromObject(exploreWorld.wolf.root);
  if (wolfBounds2.isEmpty() || !Number.isFinite(wolfBounds2.min.x)) { problems++; console.log('  PROBLEM: episode 2 wolf model bounds invalid'); }

  darkWorld.resize(390, 300);
  darkWorld.setCamera(0, 3.5, 0, 0);
  darkWorld.setMoveInput(0, 1);
  for (let i = 0; i < 170; i++) darkWorld.update(1 / 60, i / 60, { trust: 20, burden: 0 });
  darkWorld.setMoveInput(0, 0);
  darkWorld.setLook(-Math.PI / 2, 0);
  darkWorld.setMoveInput(0, 1);
  for (let i = 170; i < 269; i++) darkWorld.update(1 / 60, i / 60, { trust: 20, burden: 0 });
  darkWorld.setMoveInput(0, 0);
  darkWorld.setLook(Math.PI, 0);
  darkWorld.setMoveInput(0, 1);
  for (let i = 269; i < 357; i++) darkWorld.update(1 / 60, i / 60, { trust: 20, burden: 0 });
  darkWorld.setMoveInput(0, 0);
  darkWorld.setLook(-Math.PI / 2, 0);
  darkWorld.setMoveInput(0, 1);
  for (let i = 357; i < 597; i++) darkWorld.update(1 / 60, i / 60, { trust: 20, burden: 0 });
  darkWorld.setMoveInput(0, 0);
  darkWorld.setLook(0, 0);
  darkWorld.setMoveInput(0, 1);
  for (let i = 597; i < 632; i++) darkWorld.update(1 / 60, i / 60, { trust: 20, burden: 0 });
  darkWorld.setMoveInput(0, 0);
  const homeWalkMetrics = darkWorld.getMetrics();
  if (homeWalkMetrics.room !== 'kitchen' || !homeWalkMetrics.nearDrawer) {
    problems++; console.log('  PROBLEM: episode 3 first-person movement cannot reach the kitchen drawer |', JSON.stringify(homeWalkMetrics));
  }
  darkWorld.setCamera(0, 3.5, 0, 0);
  darkWorld.setMoveInput(1, 0);
  for (let i = 0; i < 240; i++) darkWorld.update(1 / 60, i / 60, { trust: 20, burden: 0 });
  darkWorld.setMoveInput(0, 0);
  if (darkWorld.getMetrics().player.x > 5.95) {
    problems++; console.log('  PROBLEM: episode 3 player crossed the living-room boundary without taking the hallway');
  }
  for (let day = 1; day <= 12; day++) {
    darkWorld.setDay(day, day - 1);
    darkWorld.setSelected(day < 12 ? '砖头' : '');
    darkWorld.update(1 / 60, day, { trust: 20, burden: day * 6 });
  }
  darkWorld.showKitchen(true);
  for (let i = 0; i < 12; i++) darkWorld.update(1 / 60, 12 + i / 60, { trust: 20, burden: 70 });
  darkWorld.showRoom(); darkWorld.setSpared();
  darkWorld.reactToPressure('大声责骂');
  darkWorld.update(1 / 60, 13, { trust: 10, burden: 90 });
  finiteTree(darkWorld.scene, 'episode 3');
  if (meshes2 < 65 || meshes3 < 95) {
    problems++; console.log('  PROBLEM: episode 3D world too sparse | meshes', meshes2, meshes3);
  }
  darkWorld.setFatal(); darkWorld.update(1 / 60, 14, { trust: 0, burden: 100 });
  if (darkWorld.wolf.root.visible) { problems++; console.log('  PROBLEM: fatal ending should hide 3D wolf silhouette'); }
  console.log('episode 2 3D meshes:', meshes2, '| wolf bounds:', wolfBounds2.getSize(new THREE.Vector3()).toArray().map(n => n.toFixed(2)).join(' x '));
  console.log('episode 3 3D meshes:', meshes3, '| day 12 kitchen/ending transitions simulated');
  if (sceneBad) problems += sceneBad;
}

// landscape check for the street
sandbox.innerWidth = 800; sandbox.innerHeight = 360;
(docListeners.resize || []).forEach((f) => f());
run(20);
auditZone('street');

console.log('\nAUDIT ' + (problems ? 'FOUND ' + problems + ' PROBLEMS' : 'OK'));