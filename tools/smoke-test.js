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
    // pretend taps hit the floor unless a test installs a hit
    if (globalThis.__hitOverride) return [globalThis.__hitOverride];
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
function dummyGeo() { return { dispose() {} }; }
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
  CatmullRomCurve3: function () { return {}; },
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
    closest() { return makeEl(id + '-item'); },
    offsetWidth: 100
  };
  return el;
}

const elements = {};
function getEl(id) {
  if (!elements[id]) elements[id] = makeEl(id);
  return elements[id];
}
const docListeners = {};
const document = {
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

for (const f of ['js/audio.js', 'js/wolfModel.js', 'js/room.js', 'js/game.js']) {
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
console.log('SMOKE TEST PASSED');
