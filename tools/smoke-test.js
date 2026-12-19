// Headless smoke test: stubs the DOM + Three.js API surface used by the game
// and runs the model/room/game logic for a few simulated seconds.
// Usage: node tools/smoke-test.js
// It cannot verify visuals, only that the scene builds, animates without NaN,
// and that buttons / pointer taps / sleeping / landscape resize all keep running.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
var t = 0;

// ---------- minimal THREE stub ----------
let idCounter = 0;
class Vector3 {
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  clone() { return new Vector3(this.x, this.y, this.z); }
  add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
  lerp(v, t) { this.x += (v.x - this.x) * t; this.y += (v.y - this.y) * t; this.z += (v.z - this.z) * t; return this; }
  project() {
    // fake NDC: roughly centered, slightly above
    this.x = 0.05;
    this.y = 0.1;
    return this;
  }
  setScalar(s) { this.x = this.y = this.z = s; return this; }
  normalize() { const l = Math.hypot(this.x, this.y, this.z) || 1; this.x /= l; this.y /= l; this.z /= l; return this; }
  crossVectors(a, b) { this.x = a.y * b.z - a.z * b.y; this.y = a.z * b.x - a.x * b.z; this.z = a.x * b.y - a.y * b.x; return this; }
  applyQuaternion() { return this; }
}
class Vector2 {
  constructor(x = 0, y = 0) { this.x = x; this.y = y; }
}
class Euler {
  constructor() { this.x = 0; this.y = 0; this.z = 0; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
}
class Color {
  constructor(c) { this.c = c; }
  copy() { return this; }
  lerp() { return this; }
  setHex(c) { this.c = c; return this; }
  set(c) { this.c = c; return this; }
}
class Obj3D {
  constructor() {
    this.id = idCounter++;
    this.children = [];
    this.position = new Vector3();
    this.rotation = new Euler();
    this.scale = new Vector3(1, 1, 1);
    this.userData = {};
    this.visible = true;
  }
  add(o) { this.children.push(o); return this; }
  remove(o) { const i = this.children.indexOf(o); if (i >= 0) this.children.splice(i, 1); return this; }
  updateMatrixWorld() {}
  getWorldPosition(v) { return v.copy(this.position); }
  lookAt() {}
}
class Mesh extends Obj3D {
  constructor(geo, mat) { super(); this.geometry = geo; this.material = mat; this.isMesh = true; }
}
class Group extends Obj3D {}
class Sprite extends Obj3D {
  constructor(mat) { super(); this.material = mat; this.isSprite = true; }
}
class Scene extends Obj3D {
  constructor() { super(); this.background = new Color(0); this.fog = null; }
}
class Camera extends Obj3D {
  constructor(fov, aspect, near, far) { super(); this.fov = fov; this.aspect = aspect; }
  updateProjectionMatrix() {}
}
class Raycaster {
  constructor() { this.ray = { origin: new Vector3(), direction: new Vector3(0, 0, 1) }; }
  setFromCamera(ndcN, cam) {
    // map screen NDC to a floor point
    const ray = new Ray();
    ray.dirX = ndcN.x * 3;
    ray.dirZ = -ndcN.y * 2;
    this.ray = ray;
  }
  intersectObjects() { return []; }
  intersectObject(obj, recursive) {
    // a test can install a hit; __hitOnlyPart restricts it to the matching object
    // store so a tap on the wolf doesn't make every prop clickable too
    if (globalThis.__hitOverride) {
      if (globalThis.__hitOnlyPart && obj !== globalThis.__hitOnlyPart) return [];
      return [globalThis.__hitOverride];
    }
    return [];
  }
}
class Plane {
  constructor(n, c) { this.normal = n || new Vector3(0, 1, 0); this.constant = c || 0; }
}
class Ray {
  intersectPlane(plane, target) {
    // simulate a ray hitting the ground at the origin offset
    target.set(this.dirX || 0, 0, this.dirZ || 0);
    return target;
  }
}
function dummyGeo() {
  return {
    dispose() {},
    scale() { return this; }, translate() { return this; }, rotateX() { return this; },
    rotateY() { return this; }, rotateZ() { return this; }, applyMatrix4() { return this; },
    setAttribute() { return this; }, setIndex() { return this; }, computeVertexNormals() { return this; }
  };
}
class Mat {
  constructor(opts) {
    const o = Object.assign({}, opts || {});
    if (typeof o.color !== 'object' || o.color === null) o.color = new Color(o.color || 0);
    if (typeof o.emissive !== 'object' || o.emissive === null) o.emissive = new Color(o.emissive || 0);
    Object.assign(this, { color: new Color(0), opacity: 1, emissive: new Color(0) }, o);
  }
  dispose() {}
}
const dummyMat = (opts) => new Mat(opts);

globalThis.__sceneObjects = 0;
const NaNReport = [];
const THREE = {
  Scene, PerspectiveCamera: Camera, Vector2, Vector3, Color, Group, Mesh,
  Sprite: Sprite, SpriteMaterial: function (o) { return dummyMat(o); },
  MeshBasicMaterial: function (o) { return dummyMat(o); },
  MeshStandardMaterial: function (o) { return dummyMat(o); },
  CanvasTexture: function () { return { dispose() {}, wrapS: 0, wrapT: 0, repeat: { set() {} }, anisotropy: 1 }; },
  HemisphereLight: class extends Obj3D { constructor() { super(); this.intensity = 1; } },
  DirectionalLight: class extends Obj3D {
    constructor() {
      super();
      this.intensity = 1;
      this.shadow = { mapSize: {}, camera: {}, bias: 0 };
    }
  },
  PointLight: class extends Obj3D { constructor() { super(); this.intensity = 1; } },
  FogExp2: class { constructor() {} },
  PCFSoftShadowMap: 2,
  sRGBEncoding: 3001,
  DoubleSide: 2,
  BackSide: 1,
  RepeatWrapping: 1000,
  BoxGeometry: dummyGeo, SphereGeometry: dummyGeo, CapsuleGeometry: dummyGeo,
  CylinderGeometry: dummyGeo, ConeGeometry: dummyGeo, TorusGeometry: dummyGeo,
  CircleGeometry: dummyGeo, PlaneGeometry: dummyGeo, OctahedronGeometry: dummyGeo,
  TubeGeometry: dummyGeo, RingGeometry: dummyGeo, LatheGeometry: dummyGeo,
  BufferGeometry: function () { return dummyGeo(); },
  Float32BufferAttribute: function (a, n) { return { array: a, itemSize: n }; },
  CatmullRomCurve3: class { constructor(p = []) { this.points = p; } getPointAt(t) { const q = this.points; const p = q[Math.min(q.length - 1, Math.max(0, Math.round(t * (q.length - 1))))] || new Vector3(); return new Vector3(p.x, p.y, p.z); } getTangentAt(t) { const a = this.getPointAt(Math.max(0, t - 0.01)); const b = this.getPointAt(Math.min(1, t + 0.01)); return new Vector3(b.x - a.x, b.y - a.y, b.z - a.z).normalize(); } },
  Matrix4: class { makeRotationFromEuler() { return this; } makeScale() { return this; } multiplyMatrices() { return this; } multiply() { return this; } },
  Euler: class { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } },
  Raycaster, Plane, Ray
};

// ---------- DOM stub ----------
function makeEl(id) {
  const listeners = {};
  const el = {
    id,
    classList: {
      _s: new Set(),
      add(...c) { c.forEach((x) => this._s.add(x)); },
      remove(...c) { c.forEach((x) => this._s.delete(x)); },
      toggle(c, force) { if (force === undefined) { this._s.has(c) ? this._s.delete(c) : this._s.add(c); } else if (force) this._s.add(c); else this._s.delete(c); },
      contains(c) { return this._s.has(c); }
    },
    style: {},
    dataset: {},
    children: [],
    textContent: '',
    addEventListener(t, f) { (listeners[t] = listeners[t] || []).push(f); },
    removeEventListener() {},
    dispatch(t, ev) { (listeners[t] || []).forEach((f) => f(Object.assign({ preventDefault() {}, target: el }, ev))); },
    appendChild(c) { this.children.push(c); },
    setPointerCapture() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: sandbox.innerWidth || 360, height: sandbox.innerHeight || 720 }; },
    querySelector() { return makeEl(id + '-q'); },
    getAttribute(k) { const m = /^data-(\w+)$/.exec(k || ''); return m ? (this.dataset[m[1]] || null) : null; },
    _innerHTML: '',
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
function getEl(id) {
  if (!elements[id]) elements[id] = makeEl(id);
  return elements[id];
}
const docListeners = {};
const body = getEl('body');
body.classList.add('playing-game1');
const document = {
  body,
  getElementById: getEl,
  querySelector: (sel) => getEl('sel:' + sel),
  querySelectorAll: (sel) => {
    if (sel === '.food-chip') {
      return ['meat', 'pudding', 'milk', 'bone'].map((f) => { const e = getEl('chip:' + f); e.dataset.food = f; return e; });
    }
    return [];
  },
  createElement: (tag) => {
    if (tag === 'canvas') {
      return {
        width: 0, height: 0,
        getContext: () => new Proxy({}, {
          get(t, p) {
            if (p === 'createRadialGradient') return () => ({ addColorStop() {} });
            if (p === 'canvas') return { width: 128, height: 128 };
            return () => {};
          },
          set() { return true; }
        })
      };
    }
    return makeEl(tag);
  }
};

const win = {
  innerWidth: 360,
  innerHeight: 720,
  devicePixelRatio: 2,
  addEventListener(t, f) { (docListeners[t] = docListeners[t] || []).push(f); },
  requestAnimationFrame: () => 0,
  setTimeout: (f) => 0,
  performance: { now: () => Date.now() },
  localStorage: { getItem: () => null, setItem: () => {} },
  AudioContext: function () {
    return {
      state: 'running', currentTime: 0, destination: {},
      createOscillator() { return { type: '', frequency: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, value: 0 }, connect() {}, start() {}, stop() {} }; },
      createGain() { return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, value: 0 }, connect() {} }; },
      resume() { return { catch() {} }; }
    };
  }
};

// Stub renderer: the real three.min.js needs WebGL, so we intercept it.
const THREEwithRenderer = Object.assign({}, THREE, {
  WebGLRenderer: class {
    constructor() {
      this.domElement = getEl('canvas');
      this.shadowMap = {};
    }
    setPixelRatio() {}
    setSize(w, h) { this.w = w; this.h = h; }
    render(scene, camera) {
      // walk the graph: catches NaNs and missing pieces
      let count = 0;
      (function walk(o) {
        count++;
        for (const k of ['x', 'y', 'z']) {
          if (!Number.isFinite(o.position[k])) {
            NaNReport.push('pos.' + k + ' ' + (o.userData.part || o.type || 'obj'));
          }
        }
        o.children.forEach(walk);
      })(scene);
      if (count < 50) throw new Error('scene looks empty: ' + count);
      if (NaNReport.length) {
        const msg = NaNReport.join(' | ');
        NaNReport.length = 0;
        throw new Error('NaN detected: ' + msg);
      }
      this.objects = count;
      globalThis.__sceneObjects = count;
    }
  }
});

const sandbox = {
  THREE: THREEwithRenderer,
  document,
  window: undefined,
  console,
  performance: { now: () => Date.now() },
  Math, Date, JSON, Object, Array, Number, String, Set, Map, Proxy
};
sandbox.window = sandbox;
sandbox.innerWidth = 360;
sandbox.innerHeight = 720;
sandbox.devicePixelRatio = 2;
sandbox.addEventListener = win.addEventListener;
sandbox.globalThis = sandbox;
sandbox.self = sandbox;
sandbox.requestAnimationFrame = (f) => { sandbox.__raf = f; return 1; };
sandbox.setTimeout = () => 1;
sandbox.localStorage = win.localStorage;
const ctx = vm.createContext(sandbox);

// elements that ship with class="hidden" in index.html start hidden in the stub too
['event-modal', 'choice-modal', 'shop-modal', 'map-modal', 'help-modal', 'drive-bar', 'toast',
 'burden-pill', 'food-drawer', 'weapon-drawer', 'world-bubble'].forEach((id) => getEl(id).classList.add('hidden'));
for (const f of ['js/audio.js', 'js/wolfModel.js', 'js/room.js', 'js/zones.js', 'js/game.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
}


sandbox.performance.now = () => t;

const frame = () => {
  t += 16.7;
  const rf = sandbox.__raf;
  sandbox.__raf = null;
  if (rf) rf(t);
};
let bubbleWrites = 0;

const getEl2 = getEl;
// spy on textContent writes to the speech bubble text node
{
  const target = getEl2('wb-text');
  let v = '';
  Object.defineProperty(target, 'textContent', {
    get() { return v; },
    set(x) { v = x; if (x) bubbleWrites++; }
  });
}
const btn = (act) => getEl2('sel:[data-act="' + act + '"]');
const click = (el) => el.dispatch('click');

let frames = 0;
while (frames < 400 && sandbox.__raf) { frame(); frames++; }
console.log('frames simulated:', frames);
console.log('scene objects:', globalThis.__sceneObjects, '| bubble writes:', bubbleWrites);
console.log('intro bubble:', JSON.stringify(getEl2('wb-text').textContent).slice(0, 40) + '…');
if (getEl2('wb-text').textContent.length === 0) throw new Error('intro bubble never displayed text');

// actions
click(btn('love'));
click(btn('hit'));
for (let i = 0; i < 30; i++) frame();
click(btn('eat'));
click(getEl2('chip:meat'));
for (let i = 0; i < 60; i++) frame();
console.log('stats:', ['hunger', 'energy', 'trust', 'burden'].map((k) => getEl2('stat-' + k + '-val').textContent).join(' / '));
console.log('mood:', getEl2('mood-tag').textContent);

// sleep: walk to bed and lie down
click(btn('sleep'));
for (let i = 0; i < 600 && sandbox.__raf; i++) frame();
console.log('mood while sleeping:', getEl2('mood-tag').textContent);
if (getEl2('mood-tag').textContent !== '熟睡中') throw new Error('sleep state not shown');

// landscape
sandbox.innerWidth = 800;
sandbox.innerHeight = 360;
(docListeners.resize || []).forEach((f) => f());
for (let i = 0; i < 120 && sandbox.__raf; i++) frame();

// wake + burden event modal flow
click(btn('sleep'));
for (let i = 0; i < 30; i++) frame();
getEl2('burden-pill').dispatch('click');
getEl2('modal-btn-share').dispatch('click');
for (let i = 0; i < 30; i++) frame();
console.log('trust after share:', getEl2('stat-trust-val').textContent);

// simulate canvas pointer events. Raycaster stub returns no hits, so a "tap" is a floor tap.

sandbox.performance.now = () => t;
// renderer.domElement is the only element created via document.createElement('canvas')
// (the rest are created inside the vm sandbox), so grab it from the element store.
const canvas = getEl('canvas');
canvas.setPointerCapture = () => {};
canvas.dispatch('pointerdown', { pointerId: 1, clientX: 100, clientY: 300 });
canvas.dispatch('pointermove', { pointerId: 1, clientX: 102, clientY: 301 });
canvas.dispatch('pointerup', { pointerId: 1, clientX: 102, clientY: 301 });
for (let i = 0; i < 30; i++) frame();
console.log('after floor tap tip:', getEl2('touch-tip').textContent);
for (let i = 0; i < 300 && sandbox.__raf; i++) frame();
console.log('bubble after walking:', getEl2('wb-text').textContent.slice(0, 10), '| mood:', getEl2('mood-tag').textContent, '| burden pill hidden:', getEl2('burden-pill').classList.contains('hidden'));

// orbit drag with two fingers (pinch)
canvas.dispatch('pointerdown', { pointerId: 2, clientX: 100, clientY: 400 });
canvas.dispatch('pointerdown', { pointerId: 3, clientX: 260, clientY: 400 });
canvas.dispatch('pointermove', { pointerId: 3, clientX: 300, clientY: 400 });
canvas.dispatch('pointerup', { pointerId: 3, clientX: 300, clientY: 400 });
canvas.dispatch('pointerup', { pointerId: 2, clientX: 100, clientY: 400 });
for (let i = 0; i < 10; i++) frame();
const done = frames;
if (!sandbox.__raf) throw new Error('animation loop stopped');

// ---------------- expanded world tests ----------------
const dbg = sandbox.__wolfCare;
if (!dbg) throw new Error('debug handle missing');
const st = dbg.stats();

// kitchen: travel + wash dishes earns coins & raises burden
dbg.travel('kitchen');
for (let i = 0; i < 40 && sandbox.__raf; i++) frame();
if (dbg.zone() !== 'kitchen') throw new Error('did not travel to kitchen');
st.coins = 100; st.burden = 40; st.energy = 80; st.hunger = 60; st.trust = 60;
const coinBefore = st.coins;
dbg.part('kitchen:dishes');
for (let i = 0; i < 40 && sandbox.__raf; i++) frame();
if (!(st.coins > coinBefore)) throw new Error('washing dishes did not earn coins');
if (!(st.burden > 40)) throw new Error('washing dishes did not raise burden');
console.log('kitchen zone:', dbg.zone(), '| coins', coinBefore, '->', Math.round(st.coins), '| burden', Math.round(st.burden));
// fridge + pantry + stove
dbg.part('kitchen:fridge'); dbg.part('kitchen:stove'); dbg.part('kitchen:pantry');
for (let i = 0; i < 40 && sandbox.__raf; i++) frame();
if (!(st.bag.bone >= 1)) throw new Error('pantry did not add a biscuit to the bag');

// study: travel + phone call choice modal
dbg.travel('study');
for (let i = 0; i < 40 && sandbox.__raf; i++) frame();
if (dbg.zone() !== 'study') throw new Error('did not travel to study');
dbg.part('study:phone');
if (getEl('choice-modal').classList.contains('hidden')) throw new Error('phone choice modal did not open');
const choiceActions = getEl('choice-actions');
if (!choiceActions.children.length) throw new Error('choice options were not built');
choiceActions.children[0].dispatch('click');
for (let i = 0; i < 40 && sandbox.__raf; i++) frame();
if (!getEl('choice-modal').classList.contains('hidden')) throw new Error('choice modal did not close');
console.log('study zone:', dbg.zone(), '| after phone coins', Math.round(st.coins), 'burden', Math.round(st.burden));
// desk, files, books, jar, cushion
dbg.part('study:desk'); dbg.part('study:files'); dbg.part('study:books'); dbg.part('study:jar'); dbg.part('study:cushion');
for (let i = 0; i < 60 && sandbox.__raf; i++) frame();

// street: shops, NPCs, gacha, car
dbg.travel('street');
for (let i = 0; i < 60 && sandbox.__raf; i++) frame();
if (dbg.zone() !== 'street') throw new Error('did not travel to street');
st.coins = 500; st.bag.meat = 0; st.burden = 40; st.trust = 60; st.energy = 80;
dbg.buy('conv', 'bento');
if (!(st.bag.meat >= 1)) throw new Error('convenience store purchase did not add food to bag');
dbg.buy('flower', 'daisy');
dbg.part('street:gacha'); dbg.part('street:mail'); dbg.part('street:bench'); dbg.part('street:bird');
for (let i = 0; i < 40 && sandbox.__raf; i++) frame();
console.log('street zone:', dbg.zone(), '| coins', Math.round(st.coins), '| bag.meat', st.bag.meat);
// NPC choice: help the cat clerk with boxes
dbg.talkNpc('clerk');
if (getEl('choice-modal').classList.contains('hidden')) throw new Error('clerk dialog did not open');
getEl('choice-actions').children[0].dispatch('click');
for (let i = 0; i < 30 && sandbox.__raf; i++) frame();
if (dbg.wolfState() !== 'helping') throw new Error('clerk favor did not trigger helping animation');
console.log('after clerk favor: coins', Math.round(st.coins), 'burden', Math.round(st.burden), '| wolf state', dbg.wolfState());

// car shop + driving
dbg.buy('car', 'sedan');
if (st.activeCar !== 'sedan') throw new Error('car purchase failed');
if (st.ownedCars.indexOf('sedan') < 0) throw new Error('owned car list missing sedan');
dbg.enterCar();
for (let i = 0; i < 20 && sandbox.__raf; i++) frame();
if (!dbg.driving()) throw new Error('did not enter car');
if (dbg.wolfState() !== 'drive') throw new Error('wolf drive state not active while driving');
(docListeners.keydown || []).forEach((f) => f({ code: 'KeyD', key: 'd', preventDefault() {} }));
for (let i = 0; i < 40 && sandbox.__raf; i++) frame();
(docListeners.keyup || []).forEach((f) => f({ code: 'KeyD', key: 'd', preventDefault() {} }));
for (let i = 0; i < 10 && sandbox.__raf; i++) frame();
console.log('driving: state', dbg.wolfState(), '| car', st.activeCar, '| coins', Math.round(st.coins));
dbg.exitCar();
for (let i = 0; i < 20 && sandbox.__raf; i++) frame();
if (dbg.driving()) throw new Error('did not exit car');
if (dbg.wolfState() === 'drive') throw new Error('wolf still in drive pose after exiting');

// buy food from bag & eat it (bonus path)
st.bag.milk = 1;
dbg.performEat('milk');
for (let i = 0; i < 30 && sandbox.__raf; i++) frame();
if (st.bag.milk !== 0) throw new Error('bag item was not consumed by feeding');

// back home + sleep flow from another zone
dbg.travel('living');
for (let i = 0; i < 50 && sandbox.__raf; i++) frame();
if (dbg.zone() !== 'living') throw new Error('did not return to living');
dbg.toggleSleep();
for (let i = 0; i < 300 && sandbox.__raf; i++) frame();
if (getEl('mood-tag').textContent !== '熟睡中') throw new Error('sleep-from-elsewhere did not end up asleep in the living room');

// portrait resize still works
sandbox.innerWidth = 360; sandbox.innerHeight = 720;
(docListeners.resize || []).forEach((f) => f());
for (let i = 0; i < 30 && sandbox.__raf; i++) frame();
console.log('portrait zone:', dbg.zone(), '| mood:', getEl('mood-tag').textContent, '| scene objects:', globalThis.__sceneObjects);

// ---- regression: he must never walk on his own ----
dbg.toggleSleep();           // wake up (was asleep in the living room)
for (let i = 0; i < 40 && sandbox.__raf; i++) frame();
if (dbg.wolfState() !== 'idle') throw new Error('expected idle after waking up, got ' + dbg.wolfState());
const posA = dbg.wolfPos();
for (let i = 0; i < 900 && sandbox.__raf; i++) frame();   // 15 seconds of doing nothing
const posB = dbg.wolfPos();
const drift = Math.hypot(posB.x - posA.x, posB.z - posA.z);
if (drift > 0.02) throw new Error('wolf moved by himself: drift ' + drift.toFixed(3));
if (dbg.wolfState() !== 'idle') throw new Error('wolf changed state on his own: ' + dbg.wolfState());
console.log('idle 15s: no self-walking, drift', drift.toFixed(4), '| state', dbg.wolfState());

// ---- regression: tap-to-walk destination inside furniture gets resolved & reached ----
const resolved = dbg.goTo(2.9, 0.3);   // centre of the snack table (solid)
const dTable = Math.hypot(resolved.x - 2.9, resolved.z - 0.3);
if (dTable < 0.9) throw new Error('blocked target was not pushed out of the table solid');
{
  const z = dbg.zones.living;
  const free = z.solids.every((sd) => Math.hypot(resolved.x - sd.x, resolved.z - sd.z) >= sd.r + 0.29);
  if (!free) throw new Error('resolved target still overlaps a solid: ' + JSON.stringify(resolved));
  if (resolved.x < z.bounds.minX || resolved.x > z.bounds.maxX || resolved.z < z.bounds.minZ || resolved.z > z.bounds.maxZ) throw new Error('resolved target out of bounds');
}
for (let i = 0; i < 300 && sandbox.__raf; i++) frame();
if (dbg.walkInfo().active) throw new Error('walk to resolved target never finished');
if (dbg.wolfState() !== 'idle') throw new Error('not idle after arriving: ' + dbg.wolfState());
const reached = Math.hypot(dbg.wolfPos().x - resolved.x, dbg.wolfPos().z - resolved.z);
if (reached > 0.15) throw new Error('did not reach resolved target, off by ' + reached.toFixed(2));
console.log('walk to blocked point: resolved off solid by', dTable.toFixed(2), '| reached within', reached.toFixed(2), '| state', dbg.wolfState());

// ---- regression: an action button cancels a pending tap-to-walk ----
dbg.goTo(-2.2, 2.2);
for (let i = 0; i < 4 && sandbox.__raf; i++) frame();
dbg.performLove();
if (dbg.walkInfo().active) throw new Error('love did not cancel the pending walk');
if (dbg.wolfState() !== 'love') throw new Error('love pose not active: ' + dbg.wolfState());
const posC = dbg.wolfPos();
for (let i = 0; i < 50 && sandbox.__raf; i++) frame();
const posD = dbg.wolfPos();
if (Math.hypot(posD.x - posC.x, posD.z - posC.z) > 0.03) throw new Error('he walked away during the love action');
if (dbg.wolfState() !== 'love') throw new Error('love action was overridden by walking: ' + dbg.wolfState());
console.log('action overrides pending walk: OK (state', dbg.wolfState() + ')');

// walking with keyboard still works
(docListeners.keydown || []).forEach((f) => f({ code: 'KeyA', key: 'a', preventDefault() {} }));
for (let i = 0; i < 30 && sandbox.__raf; i++) frame();
(docListeners.keyup || []).forEach((f) => f({ code: 'KeyA', key: 'a', preventDefault() {} }));
for (let i = 0; i < 10 && sandbox.__raf; i++) frame();
if (Math.hypot(dbg.wolfPos().x - posD.x, dbg.wolfPos().z - posD.z) < 0.2) throw new Error('keyboard movement stopped working');
console.log('keyboard movement OK, state after release:', dbg.wolfState());

// ---- regression: quick tap on the wolf pets him (used to start carry then drop = nothing) ----
{
  const trustBefore = Number(getEl('stat-trust-val').textContent);
  // only the pointerdown resolves the raycast (the stub answers every intersectObject call)
  globalThis.__hitOverride = { object: { userData: { part: 'head' } }, point: { x: 0, y: 1.2, z: 0.6 }, distance: 1 };
  globalThis.__hitOnlyPart = dbg.wolf.root;
  canvas.dispatch('pointerdown', { pointerId: 9, clientX: 180, clientY: 300 });
  globalThis.__hitOverride = null; globalThis.__hitOnlyPart = null;
  canvas.dispatch('pointerup', { pointerId: 9, clientX: 181, clientY: 300 });
  globalThis.__hitOverride = null;
  for (let i = 0; i < 20 && sandbox.__raf; i++) frame();
  if (dbg.wolfState() !== 'love') throw new Error('tap on wolf did not pet him: ' + dbg.wolfState());
  console.log('tap on wolf -> state', dbg.wolfState(), '| trust', trustBefore, '->', getEl('stat-trust-val').textContent);
  dbg.goTo(-1.8, 2.0);
  for (let i = 0; i < 400 && sandbox.__raf; i++) frame();
}

// ---- regression: dragging from the wolf picks him up and follows the pointer ----
{
  globalThis.__hitOverride = { object: { userData: { part: 'torso' } }, point: { x: 0, y: 0.8, z: 0.6 }, distance: 1 };
  globalThis.__hitOnlyPart = dbg.wolf.root;
  canvas.dispatch('pointerdown', { pointerId: 10, clientX: 180, clientY: 300 });
  globalThis.__hitOverride = null; globalThis.__hitOnlyPart = null;
  canvas.dispatch('pointermove', { pointerId: 10, clientX: 240, clientY: 300 });
  if (dbg.wolfState() !== 'carry') throw new Error('drag from wolf did not start carry: ' + dbg.wolfState());
  const p0 = dbg.wolfPos();
  canvas.dispatch('pointermove', { pointerId: 10, clientX: 300, clientY: 300 });
  for (let i = 0; i < 30 && sandbox.__raf; i++) frame();
  const p1 = dbg.wolfPos();
  canvas.dispatch('pointerup', { pointerId: 10, clientX: 300, clientY: 300 });
  for (let i = 0; i < 10 && sandbox.__raf; i++) frame();
  const moved = Math.hypot(p1.x - p0.x, p1.z - p0.z);
  if (moved < 0.2) throw new Error('carried wolf did not follow the pointer, moved ' + moved.toFixed(2));
  if (dbg.wolfState() === 'carry') throw new Error('still in carry state after release');
  console.log('drag-carry follows pointer: moved', moved.toFixed(2), '| state after drop', dbg.wolfState());
}

// ---- regression: he must not rotate on his own while standing ----
{
  dbg.goTo(0.5, 1.6);
  for (let i = 0; i < 500 && sandbox.__raf; i++) frame();
  if (dbg.walkInfo().active) throw new Error('walk to standing spot did not finish');
  const yaw0 = dbg.wolfYaw();
  let maxYawDelta = 0;
  for (let i = 0; i < 600 && sandbox.__raf; i++) {
    frame();
    maxYawDelta = Math.max(maxYawDelta, Math.abs(dbg.wolfYaw() - yaw0));
  }
  if (maxYawDelta > 0.001) throw new Error('wolf rotated while standing still: ' + maxYawDelta.toFixed(4));
  console.log('standing 10s: yaw delta', maxYawDelta.toFixed(4), '| state', dbg.wolfState());
}

console.log('SMOKE TEST PASSED');
