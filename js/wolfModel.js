// Chibi 3D Wolf Officer — correctly proportioned (big head / small round body).
// All sizes below are in real world units: feet at y=0, front = +Z.
// Head radius ~0.33, body radius ~0.30, cap radius ~0.35, total height ~1.3.
window.createWolfModel = function () {
  const root = new THREE.Group();
  const rig = new THREE.Group();        // feet pivot: bobs / squashes / lies down
  root.add(rig);

  // ---------------- MATERIALS ----------------
  const mat = (color, roughness = 0.85, metalness = 0.04, extra) =>
    new THREE.MeshStandardMaterial(Object.assign({ color, roughness, metalness }, extra || {}));
  const M = {
    furDark: mat(0x6d7688),
    furMid: mat(0x939cad),
    cream: mat(0xf5efe6),
    scar: mat(0xd9736a, 0.7),
    navy: mat(0x26335e, 0.6, 0.1),
    navyDark: mat(0x181f39, 0.6, 0.1),
    visor: mat(0x111319, 0.25, 0.4),
    gold: mat(0xe9c05e, 0.35, 0.75),
    leather: mat(0x23262e, 0.5, 0.18),
    metal: mat(0xaab3c2, 0.35, 0.75),
    jeans: mat(0x2d3f63),
    boot: mat(0x1c1e24, 0.55, 0.15),
    sole: mat(0x111216, 0.8),
    amber: mat(0xf6b23c, 0.25, 0.1, { emissive: 0x8a4c00, emissiveIntensity: 0.4 }),
    black: mat(0x121318, 0.3, 0.25),
    nose: mat(0x1b1b20, 0.18, 0.2),
    tongue: mat(0xe66b7d, 0.6),
    fang: mat(0xfffaf2, 0.35),
    blush: mat(0xef8a96, 0.7, 0, { transparent: true, opacity: 0 })
  };

  function part(geo, material, name, parent) {
    const m = new THREE.Mesh(geo, material);
    m.castShadow = true;
    m.receiveShadow = true;
    if (name) m.userData.part = name;
    if (parent) parent.add(m);
    return m;
  }
  const sphere = (r, seg = 18) => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75));
  const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, 6, 10);
  const cone = (r, h) => new THREE.ConeGeometry(r, h, 10);

  // ---------------- BODY (hip pivot at world y=0.335) ----------------
  const body = new THREE.Group();
  body.position.y = 0.335;
  rig.add(body);

  part(sphere(0.3, 22), M.furDark, 'torso', body).position.set(0, 0.1, 0);
  const chest = part(sphere(0.21), M.cream, 'chest', body);
  chest.position.set(0, 0.12, 0.16);
  chest.scale.set(1, 0.95, 0.75);

  // little chest floofs
  for (let i = 0; i < 3; i++) {
    const tuft = part(cone(0.045, 0.1), M.cream, 'chest', body);
    tuft.position.set((i - 1) * 0.075, 0.26 - Math.abs(i - 1) * 0.02, 0.26);
    tuft.rotation.x = Math.PI * 0.9;
    tuft.rotation.z = (i - 1) * 0.22;
  }

  // hips/trousers
  const hipsMesh = part(sphere(0.27), M.jeans, 'torso', body);
  hipsMesh.position.y = -0.06;
  hipsMesh.scale.set(1, 0.6, 1);

  const belt = part(new THREE.CylinderGeometry(0.275, 0.275, 0.065, 22), M.leather, 'torso', body);
  belt.position.y = 0.01;
  belt.scale.set(1, 1, 0.92);
  part(new THREE.BoxGeometry(0.075, 0.055, 0.035), M.metal, 'torso', body).position.set(0, 0.01, 0.25);
  [-1, 1].forEach((s) => {
    const pouch = part(new THREE.BoxGeometry(0.075, 0.1, 0.08), M.leather, 'torso', body);
    pouch.position.set(s * 0.245, -0.005, 0.08);
  });

  // harness straps across the chest
  [-1, 1].forEach((s) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.16, 0.36, 0.12),
      new THREE.Vector3(s * 0.14, 0.25, 0.235),
      new THREE.Vector3(s * 0.1, 0.1, 0.24),
      new THREE.Vector3(s * 0.07, -0.02, 0.215)
    ]);
    part(new THREE.TubeGeometry(curve, 14, 0.014, 5, false), M.leather, 'chest', body);
    const clip = part(new THREE.BoxGeometry(0.045, 0.04, 0.025), M.metal, 'chest', body);
    clip.position.set(s * 0.095, 0.16, 0.23);
  });

  // ---------------- BACK / BUTT (what you see when he faces away) ----------------
  // Gives the back a tappable region so petting him from behind doesn't only hit the head.
  const backPatch = part(sphere(0.2, 16), M.furDark, 'butt', body);
  backPatch.position.set(0, -0.04, -0.17);
  backPatch.scale.set(1.25, 0.72, 0.5);

  // ---------------- LEGS & BOOTS (feet at y≈0) ----------------
  function buildLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.14, -0.05, 0); // world hip y = 0.27
    body.add(hip);
    const thigh = part(capsule(0.088, 0.04), M.jeans, 'legs', hip);
    thigh.position.y = -0.07;
    // cargo pocket on the outer side of the trousers (reference art detail)
    const pocket = part(new THREE.BoxGeometry(0.075, 0.11, 0.1), M.navy, 'legs', hip);
    pocket.position.set(side * 0.085, -0.075, 0.01);
    const knee = new THREE.Group();
    knee.position.y = -0.105; // world knee y = 0.165
    hip.add(knee);
    const shin = part(capsule(0.07, 0.03), M.boot, 'legs', knee);
    shin.position.y = -0.045;
    const boot = part(sphere(0.095), M.boot, 'legs', knee);
    boot.position.set(0, -0.085, 0.045);
    boot.scale.set(1, 0.8, 1.32);
    const sole = part(new THREE.BoxGeometry(0.195, 0.03, 0.27), M.sole, 'legs', knee);
    sole.position.set(0, -0.155, 0.045); // bottom stays at floor level (y≈0)
    return { hip, knee };
  }
  const legL = buildLeg(1), legR = buildLeg(-1);

  // ---------------- ARMS (short & chunky) ----------------
  function buildArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.285, 0.23, 0); // world y 0.55
    body.add(shoulder);
    const upper = part(capsule(0.07, 0.05), M.furDark, 'arms', shoulder);
    upper.position.y = -0.08;
    if (side === -1) {
      const sc = part(new THREE.BoxGeometry(0.022, 0.06, 0.022), M.scar, 'arms', shoulder);
      sc.position.set(-0.045, -0.065, 0.045);
      sc.rotation.z = 0.35;
    }
    const elbow = new THREE.Group();
    elbow.position.y = -0.16;
    shoulder.add(elbow);
    const fore = part(capsule(0.06, 0.04), M.furDark, 'arms', elbow);
    fore.position.y = -0.06;
    part(new THREE.CylinderGeometry(0.062, 0.058, 0.07, 12), M.leather, 'arms', elbow).position.y = -0.095;
    const paw = part(sphere(0.075), M.leather, 'arms', elbow); // black glove
    paw.position.y = -0.155; // world y ≈ 0.235, rests by the hip
    const pads = part(sphere(0.042), M.furMid, 'arms', elbow);
    pads.position.set(0, -0.18, 0.042);
    pads.scale.set(1.1, 0.5, 0.9);
    pads.castShadow = false;
    return { shoulder, elbow };
  }
  const armL = buildArm(1), armR = buildArm(-1);

  // ---------------- HEAD (world center y ≈ 0.87) ----------------
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.43, 0.02); // world y 0.75
  body.add(headPivot);

  const neckFur = part(sphere(0.19), M.cream, 'head', headPivot);
  neckFur.position.y = 0.02;
  neckFur.scale.set(1, 0.55, 0.9);

  const skull = part(sphere(0.34, 24), M.furMid, 'head', headPivot);
  skull.position.y = 0.12;
  skull.scale.set(1, 0.98, 1.02);

  // cheek floofs
  [-1, 1].forEach((s) => {
    const cheek = part(cone(0.105, 0.2), M.cream, 'head', headPivot);
    cheek.position.set(s * 0.27, 0.06, 0.18);
    cheek.rotation.z = s * -1.2;
    cheek.rotation.x = 0.3;
  });

  // snout
  const snoutPivot = new THREE.Group();
  snoutPivot.position.set(0, 0.06, 0.28);
  headPivot.add(snoutPivot);
  const muzzle = part(sphere(0.16), M.cream, 'head', snoutPivot);
  muzzle.scale.set(1.05, 0.72, 0.85);
  const bridge = part(sphere(0.145), M.furMid, 'head', snoutPivot);
  bridge.position.set(0, 0.055, -0.03);
  bridge.scale.set(1, 0.5, 0.8);
  const scar = part(new THREE.BoxGeometry(0.065, 0.012, 0.012), M.scar, 'head', snoutPivot);
  scar.position.set(0.04, 0.085, 0.07);
   scar.rotation.set(0.1, 0.2, -0.25);
  const nose = part(sphere(0.052), M.nose, 'head', snoutPivot);
  nose.position.set(0, 0.025, 0.14);
  nose.scale.set(1.25, 0.8, 0.9);

  // m-shaped mouth
  const mouthMat = new THREE.MeshBasicMaterial({ color: 0x3a2f35 });
  [-1, 1].forEach((s) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.006, 4, 10, Math.PI), mouthMat);
    m.position.set(s * 0.038, -0.035, 0.125);
    m.rotation.z = Math.PI;
    snoutPivot.add(m);
  });
  const tongue = part(capsule(0.03, 0.03), M.tongue, 'head', snoutPivot);
  tongue.rotation.x = Math.PI / 2;
  tongue.position.set(0, -0.08, 0.11);
  tongue.scale.set(1, 1, 0.4);
  tongue.castShadow = false;
  [-1, 1].forEach((s) => {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.03, 6), M.fang);
    f.position.set(s * 0.055, -0.06, 0.115);
    f.rotation.x = Math.PI;
    snoutPivot.add(f);
  });

  // chomp group (eating)
   const chomp = new THREE.Group();
  chomp.position.set(0, -0.07, 0.11);
  chomp.visible = false;
  snoutPivot.add(chomp);
  const inside = part(sphere(0.075, 12), mat(0x5a2530, 0.6), 'head', chomp);
  inside.scale.set(1, 0.7, 0.7);
  const chompTongue = part(sphere(0.05, 10), M.tongue, 'head', chomp);
  chompTongue.position.set(0, -0.025, 0.015);
  chompTongue.scale.set(1, 0.5, 0.7);

  // eyes
  const lids = [], brows = [];
  [-1, 1].forEach((s) => {
    const eyeG = new THREE.Group();
    eyeG.position.set(s * 0.15, 0.16, 0.27);
    eyeG.rotation.y = s * 0.32;
    headPivot.add(eyeG);
    const iris = part(sphere(0.085, 14), M.amber, 'head', eyeG);
    iris.scale.set(1, 1.15, 0.6);
    const pupil = part(sphere(0.042, 10), M.black, 'head', eyeG);
    pupil.position.z = 0.045;
    pupil.scale.set(0.9, 1.2, 0.6);
    const shine = new THREE.Mesh(sphere(0.024, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    shine.position.set(s * -0.025, 0.035, 0.062);
    eyeG.add(shine);
    const shine2 = new THREE.Mesh(sphere(0.012, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    shine2.position.set(s * 0.028, -0.03, 0.058);
    eyeG.add(shine2);

    const lid = part(sphere(0.088, 12), M.furMid, 'head', eyeG);
    lid.position.y = 0.05;
    lid.scale.set(1.08, 0.3, 0.62);
    lid.castShadow = false;
    lids.push(lid);

    const browG = new THREE.Group();
    browG.position.set(s * 0.15, 0.28, 0.28);
    browG.rotation.y = s * 0.32;
    headPivot.add(browG);
    const brow = part(new THREE.CapsuleGeometry(0.014, 0.075, 4, 8), M.furDark, 'head', browG);
    brow.rotation.z = Math.PI / 2 - s * 0.3;
    brow.castShadow = false;
    brows.push(browG);

    const blush = part(sphere(0.06, 12), M.blush, 'head', headPivot);
    blush.position.set(s * 0.245, 0.045, 0.245);
    blush.scale.set(1.1, 0.55, 0.35);
    blush.rotation.y = s * 0.4;
    blush.castShadow = false;
  });

  // ---------------- EARS ----------------
  const ears = [];
  [-1, 1].forEach((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.22, 0.36, -0.03);
    headPivot.add(pivot);
    part(cone(0.09, 0.27), M.furMid, 'head', pivot).position.y = 0.13;
    const inner = part(cone(0.055, 0.2), M.cream, 'head', pivot);
    inner.position.set(0, 0.12, 0.02);
    inner.castShadow = false;
    pivot.rotation.z = s * -0.28;
    ears.push({ pivot, side: s });
  });

  // ---------------- CAP (sized to fit the head) ----------------
  const capPivot = new THREE.Group();
  capPivot.position.set(0.01, 0.35, -0.01);
  capPivot.rotation.z = 0.1;
  capPivot.rotation.x = -0.12;
  headPivot.add(capPivot);

  // dome: half sphere, radius 0.35 (head radius 0.34)
  const dome = part(new THREE.SphereGeometry(0.35, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.navy, 'cap', capPivot);
  dome.scale.set(1, 0.55, 1);
  const band = part(new THREE.CylinderGeometry(0.35, 0.35, 0.075, 24), M.navyDark, 'cap', capPivot);
  band.position.y = -0.005;
  const trim = part(new THREE.TorusGeometry(0.35, 0.009, 6, 30), M.gold, 'cap', capPivot);
  trim.rotation.x = Math.PI / 2;
  trim.position.y = 0.04;
  // flat brim in front
  const brim = part(sphere(0.39, 18), M.visor, 'cap', capPivot);
  brim.scale.set(1.0, 0.055, 0.6);
  brim.position.set(0, -0.035, 0.16);
  const brimTrim = part(new THREE.TorusGeometry(0.3, 0.012, 6, 22, Math.PI), M.gold, 'cap', capPivot);
  brimTrim.rotation.x = Math.PI / 2;
  brimTrim.position.set(0, -0.01, 0.28);
  // front badge
  const badge = part(new THREE.OctahedronGeometry(0.055, 0), M.gold, 'cap', capPivot);
  badge.position.set(0, 0.1, 0.33);
  badge.scale.set(0.9, 1.1, 0.5);

  // ---------------- FLUFFY TAIL ----------------
  const tailSegments = [];
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, -0.03, -0.22);
  body.add(tailPivot);
  let parent = tailPivot;
  [
    { r: 0.075, len: 0.14, m: M.furDark },
    { r: 0.09, len: 0.14, m: M.furMid },
    { r: 0.105, len: 0.0, m: M.cream }
  ].forEach((spec, i) => {
    const seg = new THREE.Group();
    seg.position.y = i === 0 ? 0 : -0.15;
    parent.add(seg);
    const m = spec.len ? part(capsule(spec.r, spec.len), spec.m, 'tail', seg) : part(sphere(spec.r, 12), spec.m, 'tail', seg);
    m.position.y = spec.len ? -0.11 : -0.06;
    tailSegments.push(seg);
    parent = seg;
  });
  const tailHandle = new THREE.Mesh(sphere(0.13, 8), new THREE.MeshBasicMaterial({ visible: false }));
  tailHandle.userData.part = 'tail';
  tailHandle.position.y = -0.2;
  tailSegments[1].add(tailHandle);

  // ---------------- BURDEN BOX ----------------
  const box = new THREE.Group();
  box.position.set(0, 0.12, 0.3);
  box.visible = false;
  body.add(box);
  part(new THREE.BoxGeometry(0.32, 0.2, 0.26), mat(0xb98b5e, 0.85), 'box', box).position.y = 0.1;
  const f1 = part(new THREE.BoxGeometry(0.25, 0.04, 0.2), mat(0x5aa9ff, 0.6), 'box', box);
  f1.position.set(-0.01, 0.22, 0);
  f1.rotation.y = 0.15;
  const f2 = part(new THREE.BoxGeometry(0.23, 0.035, 0.19), mat(0xff7f6b, 0.6), 'box', box);
  f2.position.set(0.02, 0.255, 0.01);
  f2.rotation.y = -0.12;

  // ---------------- HEART SPRITE ----------------
  const hc = document.createElement('canvas');
  hc.width = hc.height = 64;
  {
    const c = hc.getContext('2d');
    c.fillStyle = '#ff5c8a';
    c.font = 'bold 50px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('♥', 32, 34);
  }
  const heart = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(hc), transparent: true, depthWrite: false
  }));
  heart.scale.set(0.14, 0.14, 1);
  heart.position.set(0, 1.12, 0.12);
  heart.visible = false;
  headPivot.add(heart);

  // ---------------- STATE + ANIMATION ----------------
  let state = 'idle';
  let stateTimer = 0;
  let blinkT = 2 + Math.random() * 2;
  let earTwitch = 0;
  let blushLevel = 0;
  let squash = 0;
  let hopVel = 0, hopY = 0;
  let walkPhase = 0;
  let sitT = 0;
  const T = {
    bodyY: 0, bodyRX: 0, bodyRZ: 0,
    headRX: 0, headRY: 0, headRZ: 0,
    lShX: 0, lShZ: -0.25, lElX: -0.15,
    rShX: 0, rShZ: 0.25, rElX: -0.15,
    lHipX: 0, rHipX: 0, lKneeX: 0, rKneeX: 0,
    earDroop: 0.05, lidY: 0.12, browTilt: 0.3
  };

  function setState(s, duration) {
    state = s;
    stateTimer = duration || 0;
    box.visible = s === 'helping' || s === 'walkHelping';
  }
  function setCarrying(v) { box.visible = !!v; }
  function jump(strength) { hopVel = 1.5 * (strength || 1); }
  function reactHit() { squash = 0.35; hopVel = 0.9; } // squash flat, then spring back

  function update(dt, elapsed, stats) {
    if (stateTimer > 0) {
      stateTimer -= dt;
      if (stateTimer <= 0 && state !== 'sleep' && state !== 'idle') state = 'idle';
    }
    // the carried chore box belongs to the helping pose only
    box.visible = state === 'helping' || state === 'walkHelping';
    const wantLow = state === 'sleep' || state === 'sit';
    sitT += ((wantLow ? 1 : 0) - sitT) * Math.min(1, dt * 5);

    blinkT -= dt;
    const blinking = blinkT <= 0.09;
    if (blinkT <= -0.13) blinkT = 2 + Math.random() * 3;
    if (Math.random() < dt * 0.4) earTwitch = (Math.random() - 0.5) * 0.28;
    earTwitch *= Math.pow(0.02, dt);

    const t = T;
    const breath = Math.sin(elapsed * 2.3);
    t.bodyY = breath * 0.007;
    t.bodyRX = 0.04 + breath * 0.012;
    t.bodyRZ = Math.sin(elapsed * 0.9) * 0.02;
    t.headRX = Math.sin(elapsed * 1.5) * 0.025;
    t.headRY = Math.sin(elapsed * 0.75) * 0.06;
    t.headRZ = 0.04;
    t.lShX = 0.05; t.lShZ = -0.28; t.lElX = -0.18;
    t.rShX = 0.05; t.rShZ = 0.28; t.rElX = -0.18;
    t.lHipX = 0; t.rHipX = 0; t.lKneeX = 0; t.rKneeX = 0;
    t.earDroop = 0.06;
    t.lidY = blinking ? 1.25 : 0.3;
    t.browTilt = 0.3;
    let chompOpen = 0, blushTarget = 0;
    let wagAmp = 0.16, wagSpeed = 2, tailCurl = 0.35, tailDroop = 0;
    chomp.visible = false;
    heart.visible = false;

    if (state === 'sleep') {
      const slow = Math.sin(elapsed * 1.4);
      t.headRX = 0.28 + slow * 0.02; t.headRZ = 0.18; t.headRY = 0.08;
      t.bodyRX = 0.02; t.bodyY = slow * 0.01;
      t.lidY = 1.3; t.earDroop = 0.45;
      t.lShX = -0.55; t.rShX = -0.45; t.lShZ = -0.18; t.rShZ = 0.18;
      t.lHipX = -0.65; t.rHipX = -0.5; t.lKneeX = 0.5; t.rKneeX = 0.4;
      wagAmp = 0.03; tailDroop = 0.4;
    } else if (state === 'love') {
      t.headRX = -0.1; t.headRZ = 0.18 + Math.sin(elapsed * 3.5) * 0.03;
      t.lidY = 0.85; t.browTilt = 0.1; t.earDroop = -0.14;
      t.lShX = -0.75; t.lShZ = -0.45; t.lElX = -1.15;
      t.rShX = -0.3; t.rShZ = 0.3; t.rElX = -0.85;
      t.bodyRZ = Math.sin(elapsed * 2.2) * 0.05;
      blushTarget = 0.85;
      wagAmp = 0.5; wagSpeed = 12; tailCurl = -0.3;
      heart.visible = true;
    } else if (state === 'hit') {
      const tremble = Math.sin(elapsed * 42) * 0.03;
      t.bodyRX = 0.32; t.bodyRZ = tremble;
      t.headRX = 0.28; t.headRZ = -0.08 + tremble * 2;
      t.lidY = 1.3; t.browTilt = 0.6; t.earDroop = 0.8;
      t.lShX = -1.35; t.lShZ = -0.55; t.lElX = -1.4;
      t.rShX = -1.35; t.rShZ = 0.55; t.rElX = -1.4;
      t.lHipX = -0.25; t.rHipX = -0.25; t.lKneeX = 0.4; t.rKneeX = 0.4;
      blushTarget = 0.2;
      wagAmp = 0.02; tailDroop = 0.75; tailCurl = 0.6;
    } else if (state === 'eat') {
      const chew = Math.abs(Math.sin(elapsed * 9));
      t.headRX = 0.12 + chew * 0.1;
      t.lidY = 0.75; t.browTilt = 0.08;
      t.lShX = -0.85; t.lShZ = -0.25; t.lElX = -1.1;
      t.rShX = -0.85; t.rShZ = 0.25; t.rElX = -1.1;
      chompOpen = chew;
      chomp.visible = chew > 0.15;
      chomp.scale.setScalar(0.6 + chew * 0.7);
      blushTarget = 0.45;
      wagAmp = 0.35; wagSpeed = 9;
    } else if (state === 'helping' || state === 'walkHelping') {
      t.bodyRX = 0.2 + Math.sin(elapsed * 4) * 0.02;
      t.headRX = 0.1; t.browTilt = 0.4; t.earDroop = 0.16;
      t.lShX = -0.95; t.lShZ = -0.18; t.lElX = -0.85;
      t.rShX = -0.95; t.rShZ = 0.18; t.rElX = -0.85;
      t.lidY = 0.72;
      if (state === 'walkHelping') {
        const p = walkPhase * Math.PI * 2;
        t.lHipX = Math.sin(p) * 0.5; t.rHipX = -Math.sin(p) * 0.5;
        t.lKneeX = Math.max(0, -Math.cos(p)) * 0.45;
        t.rKneeX = Math.max(0, Math.cos(p)) * 0.45;
      }
      blushTarget = 0.3;
      wagAmp = 0.2; wagSpeed = 4;
    } else if (state === 'chase') {
      const p = walkPhase * Math.PI * 2;
      t.bodyRX = 0.2; t.headRX = -0.08; t.browTilt = 0.05;
      t.earDroop = -0.16;
      t.lShX = -0.85; t.lShZ = -0.38; t.lElX = -0.75;
      t.rShX = -0.85; t.rShZ = 0.38; t.rElX = -0.75;
      t.lHipX = Math.sin(p) * 0.8; t.rHipX = -Math.sin(p) * 0.8;
      t.lKneeX = Math.max(0, -Math.cos(p)) * 0.7;
      t.rKneeX = Math.max(0, Math.cos(p)) * 0.7;
      t.lidY = 0.85;
      wagAmp = 0.32; wagSpeed = 10;
    } else if (state === 'walk') {
      const p = walkPhase * Math.PI * 2;
      t.lHipX = Math.sin(p) * 0.6; t.rHipX = -Math.sin(p) * 0.6;
      t.lKneeX = Math.max(0, -Math.cos(p)) * 0.55;
      t.rKneeX = Math.max(0, Math.cos(p)) * 0.55;
      t.lShX = -Math.sin(p) * 0.42; t.rShX = Math.sin(p) * 0.42;
      t.bodyRX = 0.1;
      t.bodyY = Math.abs(Math.sin(p)) * 0.03;
      wagAmp = 0.2; wagSpeed = 3;
    } else if (state === 'carry') {
      t.bodyRX = -0.06;
      t.lShX = 0.85; t.rShX = 0.85; t.lShZ = -0.1; t.rShZ = 0.1;
      t.lHipX = 0.35; t.rHipX = -0.3; t.lKneeX = 0.3; t.rKneeX = 0.25;
      t.earDroop = 0.5; t.lidY = 0.95; t.headRX = 0.15;
      blushTarget = 0.35;
      wagAmp = 0.06; tailDroop = 0.3;
    } else if (state === 'shy') {
      t.headRX = 0.25; t.lidY = 0.8; t.earDroop = 0.4;
      t.lShX = 0.2; t.rShX = 0.2; t.lElX = -0.55; t.rElX = -0.55;
      blushTarget = 0.6;
    } else if (state === 'scratch') {
      // raises a hind leg to scratch an ear, head tilting happily
      const s = Math.sin(elapsed * 12);
      t.bodyRZ = s * 0.05;
      t.headRZ = -0.16; t.headRX = -0.12;
      t.rHipX = -0.9; t.rKneeX = 1.1; t.rShX = -1.5; t.rShZ = 0.35;
      t.lShX = -0.2; t.lShZ = -0.3;
      t.earDroop = -0.1; t.lidY = 0.75;
      wagAmp = 0.3; wagSpeed = 8;
    } else if (state === 'yawn') {
      t.headRX = -0.25;
      chompOpen = Math.min(1, Math.sin(elapsed * 3) * 2);
      chomp.visible = chompOpen > 0.2;
      chomp.scale.setScalar(0.6 + chompOpen * 0.9);
      t.lidY = 1.15; t.earDroop = 0.3;
      t.lShX = -0.4; t.rShX = -0.4; t.lElX = -0.6; t.rElX = -0.6;
      wagAmp = 0.08;
    } else if (state === 'sit') {
      // bottom on the floor, forelegs straight, front feet forward
      t.lHipX = -1.15; t.rHipX = -1.15;
      t.lKneeX = 1.35; t.rKneeX = 1.35;
      t.lShX = -0.2; t.rShX = -0.2;
      t.lidY = 0.9; t.browTilt = 0.42;
      t.headRX = 0.04;
      wagAmp = 0.22; wagSpeed = 2.6;
    } else if (state === 'bow') {
      // modest bow: bends forward, ears down, paws tucked — "thank you thank you"
      t.bodyRX = 0.45;
      t.headRX = 0.5; t.headRZ = 0.05;
      t.lidY = 0.95; t.browTilt = 0.5; t.earDroop = 0.35;
      t.lShX = -0.35; t.rShX = -0.35; t.lShZ = -0.5; t.rShZ = 0.5;
      t.lElX = -1.3; t.rElX = -1.3;
      t.lHipX = -0.3; t.rHipX = -0.3; t.lKneeX = 0.3; t.rKneeX = 0.3;
      blushTarget = 0.5;
      wagAmp = 0.12; wagSpeed = 3; tailDroop = 0.3;
    } else if (state === 'drive') {
      // sitting in the car, paws on the wheel, nervous little eyes forward
      t.lHipX = -1.0; t.rHipX = -1.0;
      t.lKneeX = 1.2; t.rKneeX = 1.2;
      t.lShX = -1.25; t.rShX = -1.25; t.lShZ = -0.34; t.rShZ = 0.34;
      t.lElX = -1.15; t.rElX = -1.15;
      t.lidY = 0.75; t.browTilt = 0.45; t.earDroop = 0.2;
      t.headRX = 0.12;
      blushTarget = 0.35;
      wagAmp = 0.06; wagSpeed = 2; tailDroop = 0.25;
    }

    if (stats && state !== 'sleep') {
      if (stats.burden > 65) { t.bodyRX += 0.07; t.earDroop = Math.max(t.earDroop, 0.3); }
      if (stats.trust < 30) {
        t.earDroop = Math.max(t.earDroop, 0.38);
        wagAmp = 0.04; tailDroop = Math.max(tailDroop, 0.35);
      }
    }

    const k = Math.min(1, dt * 9);
    body.position.y = 0.335 + t.bodyY + hopY - sitT * 0.13;
    body.rotation.x = t.bodyRX;
    body.rotation.z = t.bodyRZ;
    squash += (0 - squash) * Math.min(1, dt * 7);
    if (hopVel !== 0 || hopY > 0) {
      hopVel -= dt * 4.5;
      hopY = Math.max(0, hopY + hopVel * dt);
      if (hopY === 0) hopVel = 0;
    }
    rig.scale.set(1 + squash * 0.4, 1 - squash, 1 + squash * 0.4);

    headPivot.rotation.x += (t.headRX - headPivot.rotation.x) * k;
    headPivot.rotation.y += (t.headRY - headPivot.rotation.y) * k;
    headPivot.rotation.z += (t.headRZ - headPivot.rotation.z) * k;
    snoutPivot.rotation.x += ((state === 'eat' ? chompOpen * 0.12 : 0) - snoutPivot.rotation.x) * k;

    const kk = Math.min(1, dt * 11);
    const ease = (o, p, v) => { o[p] += (v - o[p]) * kk; };
    ease(armL.shoulder.rotation, 'x', t.lShX); ease(armL.shoulder.rotation, 'z', t.lShZ); ease(armL.elbow.rotation, 'x', t.lElX);
    ease(armR.shoulder.rotation, 'x', t.rShX); ease(armR.shoulder.rotation, 'z', t.rShZ); ease(armR.elbow.rotation, 'x', t.rElX);
    ease(legL.hip.rotation, 'x', t.lHipX); ease(legR.hip.rotation, 'x', t.rHipX);
    ease(legL.knee.rotation, 'x', t.lKneeX); ease(legR.knee.rotation, 'x', t.rKneeX);

    ears.forEach((e) => {
      e.pivot.rotation.z += ((e.side * -0.28 + t.earDroop * e.side + earTwitch * e.side * 0.5) - e.pivot.rotation.z) * k;
      e.pivot.rotation.x += (t.earDroop * 0.5 - e.pivot.rotation.x) * k;
    });
    lids.forEach((lid) => { lid.scale.y += (t.lidY - lid.scale.y) * Math.min(1, dt * 22); });
    brows.forEach((b) => {
      const s = b.position.x > 0 ? 1 : -1;
      b.children[0].rotation.z += ((Math.PI / 2 + s * t.browTilt) - b.children[0].rotation.z) * k;
    });
    blushLevel += (blushTarget - blushLevel) * Math.min(1, dt * 5);
    M.blush.opacity = blushLevel;

    tongue.scale.y += (0.6 - tongue.scale.y) * k;
    const wag = Math.sin(elapsed * wagSpeed) * wagAmp;
    tailSegments.forEach((seg, i) => {
      seg.rotation.x += (1.95 + tailCurl * (i === 0 ? 0.3 : 0.15) - seg.rotation.x) * k;
      seg.rotation.z += (wag * (i === 0 ? 0.5 : 0.3) - seg.rotation.z) * k;
    });
    tailPivot.rotation.x += (-tailDroop - tailPivot.rotation.x) * k;

    if (heart.visible) {
      heart.position.y = 1.1 + Math.sin(elapsed * 3) * 0.05;
      heart.material.opacity = 0.65 + Math.sin(elapsed * 3) * 0.35;
    }
    return { sitT };
  }

  return {
    root, rig, body, headPivot, tailEdge: tailHandle,
    setState, getState: () => state, setCarrying, reactHit, jump, update,
    get walkPhase() { return walkPhase; },
    set walkPhase(v) { walkPhase = v; }
  };
};
