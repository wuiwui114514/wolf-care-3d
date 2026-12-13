// Chibi 3D Wolf Officer Model & Animation Controller (Three.js r147)
// Proportions: big head / big ears / small paws, knotted at his design base (wolf officer).
window.createWolfModel = function () {
  const root = new THREE.Group();
  const rig = new THREE.Group();  // feet pivot; bobs / squashes / turns with walking
  root.add(rig);

  // ---------------- MATERIALS ----------------
  const M = (color, roughness = 0.8, metalness = 0.04, extra) =>
    new THREE.MeshStandardMaterial(Object.assign({ color, roughness, metalness }, extra || {}));

  const matFurDark = M(0x6a7284, 0.82);          // steel grey-blue fur
  const matFurMid = M(0x8a93a6, 0.82);
  const matCream = M(0xf5efe6, 0.86);           // white chest / snout fluff
  const matScar = M(0xd9736a, 0.68);           // scar pink
  const matNavy = M(0x24325c, 0.55, 0.12);         // police cap
  const matNavyDark = M(0x171f38, 0.5, 0.1);
  const matVisor = M(0x0f1118, 0.25, 0.45);
  const matGold = M(0xe9c05e, 0.3, 0.8);           // gold trim
  const matLeather = M(0x23262e, 0.45, 0.2);           // harness, gloves
  const matMetal = M(0x9ea8b8, 0.3, 0.8);
  const matJeans = M(0x2c3e63, 0.82);           // officer trousers
  const matBoot = M(0x1c1e24, 0.5, 0.15);
  const matBootSole = M(0x0f1013, 0.7);
  const matAmber = M(0xf6b23c, 0.25, 0.1, { emissive: 0x8a4c00, emissiveIntensity: 0.4 });
  const matBlack = M(0x121318, 0.3, 0.25);
  const matShine = new THREE.MeshBasicMaterial({ color: 0xffffff });      // eye highlights
  const matBlush = M(0xef8a96, 0.7, 0, { transparent: true, opacity: 0 });
  const matTongue = M(0xe66b7d, 0.6);
  const matFang = M(0xfffaf2, 0.35);
  const matNose = M(0x1b1b20, 0.18, 0.2);

  function mesh(geo, mat, part, parent) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    if (part) m.userData.part = part;
    if (parent) parent.add(m);
    return m;
  }

  // Shared low-poly geometries (reused by many parts to keep the model light on phones)
  const G = {
    body: new THREE.SphereGeometry(0.5, 22, 18),
    head: new THREE.SphereGeometry(0.5, 24, 18),
    eye: new THREE.SphereGeometry(0.072, 14, 12),
    highlight: new THREE.SphereGeometry(0.024, 8, 8),
    snout: new THREE.SphereGeometry(0.5, 16, 12),
    earCone: new THREE.ConeGeometry(0.5, 1, 10),
    limb: new THREE.CapsuleGeometry(0.5, 0.5, 6, 12),
    paw: new THREE.SphereGeometry(0.5, 12, 10),
    tuft: new THREE.ConeGeometry(0.5, 1, 8),
    blush: new THREE.SphereGeometry(0.5, 12, 10)
  };

  // ---------------- BODY (small & round) ----------------
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.26; // hip height
  rig.add(bodyPivot);

  // Small round torso
  const torso = mesh(G.body, matFurDark, 'torso', bodyPivot);
  torso.scale.set(0.27, 0.29, 0.23);
  torso.position.y = 0.26;

  // Cream chest fluff (chest under the harness)
  const chest = mesh(G.body, matCream, 'chest', bodyPivot);
  chest.scale.set(0.19, 0.2, 0.16);
  chest.position.set(0, 0.29, 0.1);

  // chest mane tufts (3 small floofs)
  for (let i = 0; i < 3; i++) {
    const t = mesh(G.tuft, matCream, 'chest', bodyPivot);
    t.scale.set(0.05 - i * 0.006, 0.1, 0.05 - i * 0.006);
    t.position.set((i - 1) * 0.06, 0.4 - Math.abs(i - 1) * 0.025, 0.215);
    t.rotation.x = Math.PI * 0.9;
    t.rotation.z = (i - 1) * 0.25;
  }

  // Trousers / hips
  const trousers = mesh(G.body, matJeans, 'torso', bodyPivot);
  trousers.scale.set(0.25, 0.13, 0.22);
  trousers.position.y = 0.015;

  // Belt
  const belt = mesh(new THREE.CylinderGeometry(0.255, 0.255, 0.06, 22), matLeather, 'torso', bodyPivot);
  belt.position.y = 0.06;
  belt.scale.set(1, 1, 0.9);
  const buckle = mesh(new THREE.BoxGeometry(0.07, 0.05, 0.03), matMetal, 'torso', bodyPivot);
  buckle.position.set(0, 0.06, 0.222);
  [-1, 1].forEach((s) => {
    const pouch = mesh(new THREE.BoxGeometry(0.07, 0.09, 0.07), matLeather, 'torso', bodyPivot);
    pouch.position.set(s * 0.23, 0.03, 0.06);
  });

  // Police harness: front straps as thin vertical bands dragging across the chest
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  [-1, 1].forEach((s) => {
    const strapCurve = new THREE.CatmullRomCurve3([
      V(s * 0.14, 0.53, 0.08),
      V(s * 0.13, 0.45, 0.185),
      V(s * 0.1, 0.34, 0.205),
      V(s * 0.08, 0.2, 0.19)
    ]);
    const strap = mesh(new THREE.TubeGeometry(strapCurve, 16, 0.014, 5, false), matLeather, 'chest', bodyPivot);
    // collar loop behind the neck
    const backLoop = mesh(new THREE.TorusGeometry(0.2, 0.012, 5, 20, Math.PI), matLeather, 'chest', bodyPivot);
    backLoop.position.set(0, 0.5, 0.01);
    backLoop.rotation.set(Math.PI / 2, 0, Math.PI / 2);
    backLoop.scale.set(1, 0.9, 1);
    const clip = mesh(new THREE.BoxGeometry(0.042, 0.036, 0.022), matMetal, 'chest', bodyPivot);
    clip.position.set(s * 0.095, 0.395, 0.195);
    clip.rotation.z = s * 0.25;
  });

  // ---------------- LEGS & BOOTS ----------------
  function limbSegment(radius, length, mat, part, parent) {
    const g = mesh(G.limb, mat, part, parent);
    g.scale.set(radius * 2, 1, radius * 2);
    g.position.y = -length / 2;
    return g;
  }

  function buildLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.095, 0.0, 0);
    bodyPivot.add(hip);
    limbSegment(0.05, 0.16, matJeans, 'legs', hip).scale.set(0.1, 1.32, 0.1);
    const knee = new THREE.Group();
    knee.position.y = -0.15;
    hip.add(knee);
    // calf (boot upper)
    const bootTop = mesh(G.limb, matBoot, 'legs', knee);
    bootTop.scale.set(0.105, 1.1, 0.09);
    bootTop.position.y = -0.04;
    // foot pointing forward
    const foot = mesh(G.paw, matBoot, 'legs', knee);
    foot.scale.set(0.115, 0.075, 0.17);
    foot.position.set(0, -0.09, 0.05);
    const sole = mesh(new THREE.BoxGeometry(0.2, 0.025, 0.32), matBootSole, 'legs', knee);
    sole.position.set(0, -0.105, 0.05);
    return { hip, knee };
  }
  const legL = buildLeg(1);
  const legR = buildLeg(-1);

  // ---------------- ARMS (chunky paws, fingerless gloves) ----------------
  function buildArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.24, 0.47, 0);
    bodyPivot.add(shoulder);

    const upper = mesh(G.limb, matFurDark, 'arms', shoulder);
    upper.scale.set(0.09, 0.9, 0.09);
    upper.position.y = -0.075;

    // scar on his right bicep (character right = -x)
    if (side === -1) {
      const sc = mesh(new THREE.BoxGeometry(0.022, 0.07, 0.02), matScar, 'arms', shoulder);
      sc.position.set(-0.045, -0.06, 0.055);
      sc.rotation.z = 0.35;
    }

    const elbow = new THREE.Group();
    elbow.position.y = -0.15;
    shoulder.add(elbow);

    const fore = mesh(G.limb, matFurDark, 'arms', elbow);
    fore.scale.set(0.08, 0.85, 0.08);
    fore.position.y = -0.06;

    const glove = mesh(new THREE.CylinderGeometry(0.072, 0.066, 0.08, 12), matLeather, 'arms', elbow);
    glove.position.y = -0.115;

    const paw = mesh(G.paw, matFurDark, 'arms', elbow);
    paw.scale.set(0.088, 0.085, 0.088);
    paw.position.y = -0.165;

    // cream fingertip pads
    const fingers = mesh(G.paw, matCream, 'arms', elbow);
    fingers.scale.set(0.06, 0.03, 0.05);
    fingers.position.set(0, -0.2, 0.03);
    fingers.castShadow = false;

    return { shoulder, elbow, upper };
  }
  const armL = buildArm(1);
  const armR = buildArm(-1);

  // ---------------- HEAD (big, Q) ----------------
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.62, 0.01);
  bodyPivot.add(headPivot);
  const head = new THREE.Group(); // inner group for head-only nods/bobs
  headPivot.add(head);

  const neckFur = mesh(G.body, matCream, 'head', head);
  neckFur.scale.set(0.17, 0.1, 0.14);
  neckFur.position.set(0, 0.02, 0.02);

  const cranium = mesh(G.head, matFurMid, 'head', head);
  cranium.scale.set(0.4, 0.385, 0.37);
  cranium.position.y = 0.35;

  // Cheek fluff (big side floofs)
  [-1, 1].forEach((s) => {
    const fluff = mesh(G.tuft, matCream, 'head', head);
    fluff.scale.set(0.13, 0.16, 0.1);
    fluff.position.set(s * 0.31, 0.27, 0.13);
    fluff.rotation.z = s * -1.25;
    fluff.rotation.x = 0.35;
  });

  // SNOUT (cream) with dark top stripe
  const snoutPivot = new THREE.Group();
  snoutPivot.position.set(0, 0.28, 0.3);
  head.add(snoutPivot);

  const snout = mesh(G.snout, matCream, 'head', snoutPivot);
  snout.scale.set(0.17, 0.125, 0.15);
  snout.position.set(0, 0, 0.0);

  const snoutTop = mesh(G.snout, matFurMid, 'head', snoutPivot);
  snoutTop.scale.set(0.145, 0.075, 0.12);
  snoutTop.position.set(0, 0.06, -0.012);

  const snoutScar = mesh(new THREE.BoxGeometry(0.06, 0.01, 0.01), matScar, 'head', snoutPivot);
  snoutScar.position.set(0.035, 0.07, 0.065);
  snoutScar.rotation.set(0.1, 0.2, -0.25);

  const nose = mesh(G.paw, matNose, 'head', snoutPivot);
  nose.scale.set(0.05, 0.036, 0.04);
  nose.position.set(0, 0.035, 0.135);

  // Mouth (m-shaped line)
  const mouthMat = new THREE.MeshBasicMaterial({ color: 0x3a2f35 });
  const mouthL = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.006, 4, 10, Math.PI), mouthMat);
  mouthL.position.set(-0.035, -0.01, 0.128);
  mouthL.rotation.z = Math.PI;
  snoutPivot.add(mouthL);
  const mouthR = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.006, 4, 10, Math.PI), mouthMat);
  mouthR.position.set(0.035, -0.01, 0.128);
  mouthR.rotation.z = Math.PI;
  snoutPivot.add(mouthR);

  // Tongue (peeks out, breathes when happy)
  const tongue = mesh(new THREE.CapsuleGeometry(0.028, 0.04, 6, 10), matTongue, 'head', snoutPivot);
  tongue.rotation.x = Math.PI / 2;
  tongue.position.set(0, -0.055, 0.1);
  tongue.scale.set(1, 1, 0.4);
  tongue.castShadow = false;

  const fangL = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.028, 6), matFang);
  fangL.position.set(-0.052, -0.045, 0.118);
  fangL.rotation.x = Math.PI;
  snoutPivot.add(fangL);
  const fangR = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.028, 6), matFang);
  fangR.position.set(0.052, -0.045, 0.118);
  fangR.rotation.x = Math.PI;
  snoutPivot.add(fangR);

  // OPEN MOUTH for eating (hidden normally)
  const chompGroup = new THREE.Group();
  chompGroup.position.set(0, -0.05, 0.1);
  chompGroup.visible = false;
  snoutPivot.add(chompGroup);
  const mouthInside = mesh(G.paw, M(0x5a2530, 0.6), 'head', chompGroup);
  mouthInside.scale.set(0.07, 0.05, 0.05);
  const chompTongue = mesh(G.paw, matTongue, 'head', chompGroup);
  chompTongue.scale.set(0.05, 0.02, 0.035);
  chompTongue.position.set(0, -0.025, 0.015);

  // EYES (big amber)
  const eyelids = [];
  const brows = [];

  [-1, 1].forEach((s) => {
    const eyeG = new THREE.Group();
    eyeG.position.set(s * 0.155, 0.42, 0.285);
    eyeG.rotation.y = s * 0.38;
    head.add(eyeG);

    const iris = mesh(G.eye, matAmber, 'head', eyeG);
    iris.scale.set(1, 1.18, 0.6);

    const pupil = mesh(new THREE.SphereGeometry(0.036, 10, 10), matBlack, 'head', eyeG);
    pupil.scale.set(0.9, 1.25, 0.6);
    pupil.position.set(0, 0, 0.038);

    const hi = new THREE.Mesh(G.highlight, matShine);
    hi.position.set(s * -0.022, 0.035, 0.06);
    eyeG.add(hi);
    const hi2 = new THREE.Mesh(G.highlight, matShine);
    hi2.scale.setScalar(0.5);
    hi2.position.set(s * 0.025, -0.03, 0.055);
    eyeG.add(hi2);

    // Eyelid (lid of fur)
    const lid = mesh(G.eye, matFurMid, 'head', eyeG);
    lid.scale.set(1.08, 0.12, 0.62);
    lid.position.set(0, 0.13, -0.005);
    lid.castShadow = false;
    eyelids.push(lid);

    // worried brow (short capsule)
    const browGroup = new THREE.Group();
    browGroup.position.set(s * 0.155, 0.535, 0.3);
    browGroup.rotation.y = s * 0.38;
    head.add(browGroup);
    const brow = mesh(new THREE.CapsuleGeometry(0.011, 0.075, 4, 8), matFurDark, 'head', browGroup);
    brow.rotation.z = Math.PI / 2 - s * 0.32;
    brow.castShadow = false;
    brows.push(browGroup);

    // blush
    const blush = mesh(G.blush, matBlush, 'head', head);
    blush.scale.set(0.065, 0.034, 0.02);
    blush.position.set(s * 0.27, 0.29, 0.27);
    blush.rotation.y = s * 0.5;
  });

  // ---------------- EARS ----------------
  const ears = [];
  [-1, 1].forEach((s) => {
    const earPivot = new THREE.Group();
    earPivot.position.set(s * 0.24, 0.66, -0.03);
    head.add(earPivot);

    const outer = mesh(G.earCone, matFurMid, 'head', earPivot);
    outer.scale.set(0.11, 0.3, 0.07);
    outer.position.y = 0.14;

    const inner = mesh(G.earCone, matCream, 'head', earPivot);
    inner.scale.set(0.065, 0.22, 0.04);
    inner.position.set(0, 0.13, 0.025);
    inner.castShadow = false;

    earPivot.rotation.z = s * -0.32;
    ears.push({ pivot: earPivot, side: s });
  });

  // ---------------- POLICE PEAKED CAP ----------------
  // Cap geometry notes: SphereGeometry(1, …, phiStart=-PI/2) revolves toward +Z so
  // "front" of any revolution shape for visor + crest is +Z.
  const capPivot = new THREE.Group();
  capPivot.position.set(0.01, 0.56, -0.01);
  capPivot.rotation.x = -0.12;
  capPivot.rotation.z = 0.1; // worn slightly tilted, like the reference
  head.add(capPivot);

  function revolve(cx, cz, rx, rz, y, h) {
    const c = 2.6; // curvature
    const pts = [];
    for (let i = 0; i <= 18; i++) {
      const a = -Math.PI / 2 + (i / 18) * (Math.PI / 2);
      pts.push(new THREE.Vector2(Math.cos(a), Math.sin(a) * c));
    }
    pts.push(new THREE.Vector2(0, h));
    return new THREE.LatheGeometry(pts, 30);
  }

  const capCrown = mesh(revolve(0, 0, 1, 1, 0, 1), matNavy, 'cap', capPivot);
  capCrown.scale.set(0.415, 0.2, 0.395);
  capCrown.position.y = 0.035;

  const capBand = mesh(new THREE.CylinderGeometry(0.414, 0.414, 0.075, 28), matNavyDark, 'cap', capPivot);
  capBand.position.y = 0.02;
  capBand.scale.set(1, 1, 0.955);

  const capTrim = mesh(new THREE.TorusGeometry(0.414, 0.009, 6, 34), matGold, 'cap', capPivot);
  capTrim.rotation.x = Math.PI / 2;
  capTrim.position.y = 0.058;
  capTrim.scale.set(1, 0.955, 1);

  const visor = mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.024, 24, 1, false, 0, Math.PI * 0.9), matVisor, 'cap', capPivot);
  visor.position.set(0, -0.02, 0.06);
  visor.rotation.x = 0.16;
  visor.scale.set(1, 1, 0.9);
  // rotate so the half-disc sits at the front (+Z)
  visor.rotation.y = -Math.PI * 0.05;

  const crest = mesh(new THREE.OctahedronGeometry(0.06, 0), matGold, 'cap', capPivot);
  crest.position.set(0, 0.075, 0.4);
  crest.scale.set(0.85, 1.1, 0.4);

  const capBadge = mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.012, 16), matGold, 'cap', capPivot);
  capBadge.position.set(0, 0.045, 0.412);
  capBadge.rotation.x = Math.PI / 2;
  capBadge.scale.set(1.3, 1, 0.7);

  // ---------------- FLUFFY TAIL (4 segments, curlable) ----------------
  const tailSegments = [];
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.06, -0.12);
  bodyPivot.add(tailPivot);
  const tailRoot = new THREE.Group();
  tailPivot.add(tailRoot);
  let parent = tailRoot;
  const tailSpecs = [
    { r: 0.012, mat: matFurDark },
    { r: 0.02, mat: matFurDark },
    { r: 0.048, mat: matCream }
  ];
  tailSpecs.forEach((spec, i) => {
    const seg = new THREE.Group();
    seg.position.y = i === 0 ? 0 : -0.16;
    parent.add(seg);
    if (i < 2) {
      const part = mesh(G.limb, spec.mat, 'tail', seg);
      const r = i === 0 ? 0.085 : 0.1;
      part.scale.set(r * 2, 1, r * 2);
      part.position.y = -0.16;
    } else {
      const tip = mesh(G.snout, matCream, 'tail', seg);
      tip.scale.set(0.11, 0.14, 0.1);
      tip.position.y = -0.02;
    }
    tailSegments.push(seg);
    parent = seg;
  });

  // grab point along the tail used for the "pet tail" raycast target
  const tailHandle = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
  tailHandle.userData.part = 'tail';
  tailHandle.position.set(0, -0.2, 0);
  tailSegments[1].add(tailHandle);

  // ---------------- BURDEN BOX (其他人推来的活) ----------------
  const burdenBox = new THREE.Group();
  burdenBox.position.set(0, 0.42, 0.3);
  burdenBox.visible = false;
  bodyPivot.add(burdenBox);
  mesh(new THREE.BoxGeometry(0.33, 0.2, 0.27), M(0xb98b5e, 0.85), 'box', burdenBox).position.y = 0.1;
  const folder1 = mesh(new THREE.BoxGeometry(0.25, 0.04, 0.2), M(0x5aa9ff, 0.6), 'box', burdenBox);
  folder1.position.set(-0.01, 0.22, 0);
  folder1.rotation.y = 0.15;
  const folder2 = mesh(new THREE.BoxGeometry(0.23, 0.035, 0.19), M(0xff7f6b, 0.6), 'box', burdenBox);
  folder2.position.set(0.02, 0.255, 0.01);
  folder2.rotation.y = -0.12;

  // ---------------- HEART SPRITE (love) ----------------
  const heartTexCanvas = document.createElement('canvas');
  heartTexCanvas.width = heartTexCanvas.height = 64;
  {
    const c = heartTexCanvas.getContext('2d');
    c.fillStyle = '#ff5c8a';
    c.font = 'bold 52px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('♥', 32, 34);
  }
  const heartSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(heartTexCanvas), transparent: true, depthWrite: false
  }));
  heartSprite.scale.set(0.12, 0.12, 1);
  heartSprite.position.set(0, 1.0, 0.1);
  heartSprite.visible = false;
  headPivot.add(heartSprite);

  // ---------------- ANIMATION STATE ----------------
  let state = 'idle';      // idle | love | hit | eat | sleep | helping | chase | walk | sit | shy
  let stateTimer = 0;
  let blinkT = 2 + Math.random() * 2.5;
  let earTwitch = 0;
  let blush = 0;
  let squash = 0;          // impact squash (negative = squashed)
  let walkPhase = 0;
  let hopVel = 0, hopY = 0;
  let sleepT = 0;          // 0..1 lying at bed
  let sitT = 0;
  let tailWagAmp = 0, tailWagSpeed = 2, tailCurl = 0.15, tailDroop = 0;
  const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

  const targets = {
    bodyY: 0, bodyRX: 0, bodyRZ: 0, headRX: 0, headRY: 0, headRZ: 0,
    lShX: 0, lShZ: -0.25, lElX: -0.15, rShX: 0, rShZ: 0.25, rElX: -0.15,
    lHipX: 0, lKneeX: 0, rHipX: 0, rKneeX: 0,
    earDroop: 0.05, lidY: 0.13, browTilt: 0.3
  };

  function setState(s, duration) {
    state = s;
    stateTimer = duration || 0;
    if (s === 'helping' || s === 'walkHelping') burdenBox.visible = s === 'helping' || s === 'walkHelping';
    else if (s !== 'walk') burdenBox.visible = false;
  }

  function setCarrying(box) {
    burdenBox.visible = !!box;
  }

  function jump(strength) {
    hopVel = 1.6 * (strength || 1);
  }

  function reactHit() {
    squash = -0.35;
    hopVel = 1.1;
  }

  let bodyY = 0, bodyRX = 0, bodyRZ = 0;

  function update(dt, elapsed, stats, motion) {
    motion = motion || { walkPhase: 0, moving: false, speed: 0 };
    const isSleep = state === 'sleep';

    if (stateTimer > 0) {
      stateTimer -= dt;
      if (stateTimer <= 0 && state !== 'sleep' && state !== 'idle') {
        state = 'idle';
      }
    }

    sitT = isSleep ? Math.min(1, sitT + dt * 4) : Math.max(0, sitT - dt * 3);
    sleepT = sitT;

    // ---- blink ----
    blinkT -= dt;
    let blinking = false;
    if (blinkT <= 0.09) {
      blinking = true;
      if (blinkT <= -0.13) blinkT = 2 + Math.random() * 3.2;
    }

    // ---- ear twitch ----
    if (Math.random() < dt * 0.4) earTwitch = (Math.random() - 0.5) * 0.3;
    earTwitch *= Math.pow(0.02, dt);

    // ---- default timid posture ----
    const t = targets;
    const breathe = Math.sin(elapsed * 2.4);
    t.bodyY = breathe * 0.006;
    t.bodyRX = 0.05 + breathe * 0.012;
    t.bodyRZ = Math.sin(elapsed * 0.9) * 0.02;
    t.headRX = Math.sin(elapsed * 1.5) * 0.025;
    t.headRY = Math.sin(elapsed * 0.7) * 0.06;
    t.headRZ = 0.04;
    t.lShX = 0.05; t.lShZ = -0.3; t.lElX = -0.2;
    t.rShX = 0.05; t.rShZ = 0.3; t.rElX = -0.2;
    t.lHipX = 0; t.rHipX = 0; t.lKneeX = 0; t.rKneeX = 0;
    t.earDroop = 0.06;
    t.lidY = blinking ? 1.25 : 0.13;
    t.browTilt = 0.3;
    let jawOpen = 0;
    let blushTarget = 0;
    tailWagAmp = 0.18; tailWagSpeed = 2.0; tailCurl = 0.25; tailDroop = 0;
    chompGroup.visible = false;
    heartSprite.visible = false;
    tongue.scale.y = 0.6;

    if (isSleep) {
      const slow = Math.sin(elapsed * 1.4);
      t.headRX = 0.3 + slow * 0.02; t.headRZ = 0.18; t.headRY = 0.1;
      t.bodyRX = 0.02; t.bodyRZ = 0;
      t.bodyY = slow * 0.01;
      t.lidY = 1.3; t.earDroop = 0.45;
      t.lShX = -0.6; t.lShZ = -0.2; t.lElX = -0.6;
      t.rShX = -0.5; t.rShZ = 0.2; t.rElX = -0.5;
      t.lHipX = -0.7; t.rHipX = -0.5; t.lKneeX = 0.6; t.rKneeX = 0.4;
      tailWagAmp = 0.03; tailDroop = 0.5; tailCurl = 0.5;
    } else if (state === 'love') {
      t.headRX = -0.12; t.headRZ = 0.18 + Math.sin(elapsed * 3.5) * 0.03;
      t.lidY = 0.75; t.browTilt = 0.1; t.earDroop = -0.14;
      t.lShX = -0.8; t.lShZ = -0.5; t.lElX = -1.3;   // paw to cheek: shy
      t.rShX = -0.35; t.rShZ = 0.35; t.rElX = -0.9;
      t.bodyRZ = Math.sin(elapsed * 2.2) * 0.05;
      blushTarget = 0.85;
      tailWagAmp = 0.55; tailWagSpeed = 13; tailCurl = -0.3;
      tongue.scale.y = 1.2;
      heartSprite.visible = true;
    } else if (state === 'hit') {
      const tremble = Math.sin(elapsed * 42) * 0.03;
      t.bodyRX = 0.35; t.bodyRZ = tremble;
      t.headRX = 0.3; t.headRZ = -0.1 + tremble * 2;
      t.lidY = 1.2; t.browTilt = 0.6; t.earDroop = 0.8;
      t.lShX = -1.45; t.lShZ = -0.6; t.lElX = -1.5;
      t.rShX = -1.45; t.rShZ = 0.6; t.rElX = -1.5;
      t.lHipX = -0.3; t.rHipX = -0.3; t.lKneeX = 0.45; t.rKneeX = 0.45;
      blushTarget = 0.15;
      tailWagAmp = 0.02; tailDroop = 0.75; tailCurl = 0.6;
    } else if (state === 'eat') {
      const chomp = Math.abs(Math.sin(elapsed * 9));
      t.headRX = 0.14 + chomp * 0.1;
      t.lidY = 0.6; t.browTilt = 0.08; t.earDroop = -0.06;
      t.lShX = -0.95; t.lShZ = -0.25; t.lElX = -1.25 + chomp * 0.15;
      t.rShX = -0.95; t.rShZ = 0.25; t.rElX = -1.25 + chomp * 0.15;
      jawOpen = chomp;
      chompGroup.visible = chomp > 0.15;
      chompGroup.scale.set(0.5 + chomp * 0.8, 0.5 + chomp * 0.8, 0.5 + chomp * 0.8);
      blushTarget = 0.45;
      tailWagAmp = 0.4; tailWagSpeed = 9; tailCurl = 0.1;
    } else if (state === 'helping' || state === 'walkHelping') {
      const huff = Math.sin(elapsed * 4);
      t.bodyRX = 0.22 + huff * 0.02;
      t.headRX = 0.1; t.browTilt = 0.4; t.earDroop = 0.16;
      t.lShX = -1.05; t.lShZ = -0.18; t.lElX = -0.9;
      t.rShX = -1.05; t.rShZ = 0.18; t.rElX = -0.9;
      t.lidY = 0.55;
      if (state === 'walkHelping') {
        const local = walkPhase * Math.PI * 2;
        t.lHipX = Math.sin(local) * 0.5;
        t.rHipX = -Math.sin(local) * 0.5;
        t.lKneeX = Math.max(0, -Math.cos(local)) * 0.45;
        t.rKneeX = Math.max(0, Math.cos(local)) * 0.45;
      }
      blushTarget = 0.3;
      tailWagAmp = 0.2; tailWagSpeed = 4;
    } else if (state === 'chase') {
      const local = walkPhase * Math.PI * 2;
      t.bodyRX = 0.22; t.headRX = -0.1; t.browTilt = 0.05;
      t.earDroop = -0.18;
      t.lShX = -0.9; t.lShZ = -0.4; t.lElX = -0.8;
      t.rShX = -0.9; t.rShZ = 0.4; t.rElX = -0.8;
      t.lHipX = Math.sin(local) * 0.85;
      t.rHipX = -Math.sin(local) * 0.85;
      t.lKneeX = Math.max(0, -Math.cos(local)) * 0.8;
      t.rKneeX = Math.max(0, Math.cos(local)) * 0.8;
      t.lidY = 0.7;
      tailWagAmp = 0.35; tailWagSpeed = 10;
    } else if (state === 'walk') {
      const local = walkPhase * Math.PI * 2;
      t.lHipX = Math.sin(local) * 0.6;
      t.rHipX = -Math.sin(local) * 0.6;
      t.lKneeX = Math.max(0, -Math.cos(local)) * 0.55;
      t.rKneeX = Math.max(0, Math.cos(local)) * 0.55;
      t.lShX = -Math.sin(local) * 0.45;
      t.rShX = Math.sin(local) * 0.45;
      t.bodyRX = 0.1;
      t.headRX = -0.03;
      t.bodyY = Math.abs(Math.sin(local)) * 0.035;
      blushTarget = 0.15;
      tailWagAmp = 0.22; tailWagSpeed = 3;
    } else if (state === 'sit') {
      t.lHipX = -1.1; t.rHipX = -1.1; t.lKneeX = 1.5; t.rKneeX = 1.5;
      t.lShX = -0.35; t.rShX = -0.35;
      t.lidY = 0.85;
      t.browTilt = 0.45;
    } else if (state === 'carry') {
      // dangling from the player's hand: legs dangle, paws hang loose
      const sway = Math.sin(elapsed * 3.4);
      t.bodyRX = -0.08;
      t.lShX = 0.9 + sway * 0.1; t.rShX = 0.9 - sway * 0.1;
      t.lShZ = -0.1; t.rShZ = 0.1;
      t.lElX = -0.1; t.rElX = -0.1;
      t.lHipX = 0.32 + sway * 0.12; t.rHipX = -0.28 - sway * 0.12;
      t.lKneeX = 0.35; t.rKneeX = 0.3;
      t.earDroop = 0.5; t.lidY = 0.9;
      t.headRX = 0.15;
      blushTarget = 0.35;
      tailWagAmp = 0.08; tailDroop = 0.3;
    } else if (state === 'shy') {
      t.headRX = 0.25; t.headRZ = 0.1;
      t.lidY = 0.7;
      t.earDroop = 0.4;
      t.lShX = 0.2; t.lShZ = -0.08; t.lElX = -0.6;
      t.rShX = 0.2; t.rShZ = 0.08; t.rElX = -0.6;
      blushTarget = 0.6;
    }

    // low trust / high burden droop
    if (!isSleep && stats) {
      if (stats.burden > 65) { t.bodyRX += 0.07; t.earDroop = Math.max(t.earDroop, 0.3); }
      if (stats.trust < 30) {
        t.earDroop = Math.max(t.earDroop, 0.38);
        tailWagAmp = 0.04;
        tailDroop = Math.max(tailDroop, 0.35);
      }
    }

    const k = Math.min(1, dt * 9);

    bodyY += (t.bodyY - bodyY) * k;
    bodyRX += (t.bodyRX - bodyRX) * k;
    bodyRZ += (t.bodyRZ - bodyRZ) * k;

    // impact squash + hop physics
    squash += (0 - squash) * Math.min(1, dt * 7);
    if (hopVel !== 0 || hopY > 0) {
      hopVel -= dt * 4.5;
      hopY = Math.max(0, hopY + hopVel * dt);
      if (hopY === 0) hopVel = 0;
    }
    if (sitT > 0.6) hopY = 0;

    bodyPivot.position.y = 0.28 + bodyY + hopY - sitT * 0.08;
    bodyPivot.rotation.x = bodyRX;
    bodyPivot.rotation.z = bodyRZ;
    rig.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);

    // head
    headPivot.rotation.x += (t.headRX - headPivot.rotation.x) * k;
    headPivot.rotation.y += (t.headRY - headPivot.rotation.y) * k;
    headPivot.rotation.z += (t.headRZ - headPivot.rotation.z) * k;

    // limbs
    const kk = Math.min(1, dt * 11);
    const ease = (obj, prop, target) => { obj[prop] += (target - obj[prop]) * kk; };
    ease(armL.shoulder.rotation, 'x', t.lShX);
    ease(armL.shoulder.rotation, 'z', t.lShZ);
    ease(armL.elbow.rotation, 'x', t.lElX);
    ease(armR.shoulder.rotation, 'x', t.rShX);
    ease(armR.shoulder.rotation, 'z', t.rShZ);
    ease(armR.elbow.rotation, 'x', t.rElX);
    ease(legL.hip.rotation, 'x', t.lHipX);
    ease(legR.hip.rotation, 'x', t.rHipX);
    ease(legL.knee.rotation, 'x', t.lKneeX);
    ease(legR.knee.rotation, 'x', t.rKneeX);

    // ears / lids / brows
    ears.forEach((e) => {
      const base = e.side * -0.32;
      e.pivot.rotation.z += (base + t.earDroop * e.side + earTwitch * e.side * 0.6 - e.pivot.rotation.z) * k;
      e.pivot.rotation.x += (0.05 + t.earDroop * 0.6 - e.pivot.rotation.x) * k;
    });
    eyelids.forEach((lid) => {
      lid.scale.y += (t.lidY - lid.scale.y) * Math.min(1, dt * 22);
    });
    brows.forEach((b) => {
      const s = b.position.x > 0 ? 1 : -1;
      const browMesh = b.children[0];
      browMesh.rotation.z += ((Math.PI / 2 + s * t.browTilt) - browMesh.rotation.z) * k;
    });

    // blush
    blush += (blushTarget - blush) * Math.min(1, dt * 5);
    matBlush.opacity = blush;

    // tongue / snout
    snoutPivot.rotation.x += ((state === 'eat' ? jawOpen * 0.12 : 0) - snoutPivot.rotation.x) * k;

    // tail (chain, curl towards back, wag)
    const wag = Math.sin(elapsed * tailWagSpeed) * tailWagAmp;
    for (let i = 0; i < tailSegments.length; i++) {
      const seg = tailSegments[i];
      const pitch = (i === 0 ? 2.4 : 0.15) + tailCurl * (i === 0 ? 0.5 : 0.15);
      seg.rotation.x += (pitch - seg.rotation.x) * k;
      seg.rotation.z += (wag * (i === 0 ? 0.6 : 0.35) - seg.rotation.z) * k;
    }
    tailPivot.rotation.x += ((-tailDroop) - tailPivot.rotation.x) * k;

    // heart float
    if (heartSprite.visible) {
      heartSprite.position.y = 0.95 + Math.sin(elapsed * 3) * 0.05;
      heartSprite.material.opacity = 0.65 + Math.sin(elapsed * 3) * 0.35;
    }

    if (isSleep) walkPhase = 0;
    return { sleepT, sitT };
  }

  // API used by game.js
  return {
    root,
    rig,
    bodyPivot,
    headPivot,
    tailEdge: tailHandle,
    setState,
    getState: () => state,
    setCarrying,
    reactHit,
    jump,
    update,
    get walkPhase() { return walkPhase; },
    set walkPhase(v) { walkPhase = v; },
    // extra helpers used by the game loop
    faceYaw() { /* model is turned via root.rotation.y by the game */ }
  };
};
