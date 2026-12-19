// Chibi 3D Wolf Officer — sculpted from primitives with lathe profiles so the
// silhouette (torso, hips, head, cap) is smooth and organic instead of a pile
// of spheres. Feet at y=0, front = +Z. Total height ≈ 1.22 (scaled 1.2 in game).
window.createWolfModel = function () {
  const root = new THREE.Group();
  const rig = new THREE.Group();        // feet pivot: bobs / squashes / lies down
  rig.position.y = 0.075;               // lift so the soles rest on, not through, the floor
  root.add(rig);

  // ---------------- MATERIALS ----------------
  const mat = (color, roughness = 0.85, metalness = 0.04, extra) =>
    new THREE.MeshStandardMaterial(Object.assign({ color, roughness, metalness }, extra || {}));
  const M = {
    furDark: mat(0x6d7688), furDarker: mat(0x5c6577),
    furMid: mat(0x9aa3b4),
    cream: mat(0xf7f2ea),
    scar: mat(0xd9736a, 0.7),
    navy: mat(0x25325e, 0.6, 0.1),
    navyDark: mat(0x171e38, 0.6, 0.1),
    visor: mat(0x111319, 0.25, 0.4),
    gold: mat(0xe9c05e, 0.35, 0.75),
    leather: mat(0x23262e, 0.5, 0.18),
    leatherLight: mat(0x343840, 0.5, 0.18),
    metal: mat(0xaab3c2, 0.35, 0.75),
    jeans: mat(0x2d3f63, 0.85),
    jeansLight: mat(0x3c5280, 0.85),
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
  function soft(geo, material, name, parent) { // no shadow (small face details)
    const m = part(geo, material, name, parent);
    m.castShadow = false;
    return m;
  }
  const sphere = (r, seg = 18) => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75));
  const cone = (r, h) => new THREE.ConeGeometry(r, h, 16);

  // Turn a profile [[radius, height], ...] (bottom -> top) into a solid of revolution.
  function latheGeo(profile, segments, squashZ) {
    const pts = [];
    for (let i = 0; i < profile.length; i++) {
      pts.push(new THREE.Vector2(profile[i][0], profile[i][1]));
    }
    const geo = new THREE.LatheGeometry(pts, segments || 24);
    if (squashZ) geo.scale(1, 1, squashZ);
    return geo;
  }
  // A pointed fur cone lying on the surface of a (possibly scaled) ellipsoid at
  // spherical coords (phi = azimuth from +Z toward +X, theta = polar from +Y).
  // The cone base sinks slightly into the body; its tip points outward.
  function tuftGeo(radius, height, scale, phi, theta) {
    const g = new THREE.ConeGeometry(radius, height, 7);
    g.rotateX(Math.PI / 2); // tip now points +Z, base sits at -height/2
    g.translate(0, 0, radius - height * 0.12);
    const m = new THREE.Matrix4();
    const rot = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(theta, phi, 0, 'YXZ'));
    const scl = new THREE.Matrix4().makeScale(scale[0], scale[1], scale[2]);
    m.multiplyMatrices(rot, scl);
    g.applyMatrix4(m);
    return g;
  }
  // Ellipsoid (rx, ry, rz) fur ruff: a ring of cones around +Z at a tilt from +Y.
  // Spreads the tufts to both layers: lower layer points out/down, upper points up.
  function ruffGeo(rx, ry, rz, count, options) {
    const o = options || {};
    const geos = [];
    const phi0 = o.phi0 === undefined ? -Math.PI : -Math.PI;
    for (let i = 0; i < count; i++) {
      const phi = phi0 + (i / count) * Math.PI * 2 + (i % 2) * 0.25;
      const theta = o.theta;
      geos.push(tuftGeo(o.radius * (0.85 + 0.3 * ((i * 7) % 3) / 2), o.height * (0.9 + 0.2 * ((i * 5) % 3) / 2), [rx, ry, rz], phi, theta));
    }
    return geos;
  }

  // ---------------- BODY (hip pivot at world y=0.335) ----------------
  const body = new THREE.Group();
  body.position.y = 0.30; // hip pivot; with rig lift the soles sit at y≈0
  rig.add(body);

  // Torso: taller, tapered waist, broad chest and softly rounded lower belly.
  const torso = part(latheGeo([[0, -0.09], [0.16, -0.085], [0.22, -0.055], [0.245, 0.0], [0.235, 0.07], [0.25, 0.14], [0.28, 0.22], [0.29, 0.29], [0.26, 0.35], [0.2, 0.4], [0.12, 0.44], [0.0, 0.46]], 26, 0.86), M.furDark, 'torso', body);
  torso.position.y = 0.02;

  // One fitted cream chest patch; the old overlapping tufts read as separate balls.
  const chest = part(sphere(0.18, 24), M.cream, 'chest', body);
  chest.position.set(0, 0.13, 0.18);
  chest.scale.set(0.78, 1.02, 0.36);

  // hips / trousers (smooth rounded bottom, wider than the waist)
  const hips = part(latheGeo([[0, -0.15], [0.13, -0.145], [0.22, -0.115], [0.275, -0.06], [0.29, -0.01], [0.285, 0.035], [0.27, 0.07]], 22, 0.84), M.jeans, 'torso', body);

  // A narrow belt and one clear gold buckle keep the uniform readable.
  const belt = part(new THREE.CylinderGeometry(0.252, 0.255, 0.052, 28), M.navyDark, 'torso', body);
  belt.position.y = 0.025;
  belt.scale.set(1, 1, 0.84);
  part(new THREE.BoxGeometry(0.075, 0.052, 0.025), M.gold, 'torso', body).position.set(0, 0.025, 0.218);

  // Tail is attached directly to the rump; no extra butt sphere under the tail.

  // ---------------- LEGS & BOOTS (feet at y≈0) ----------------
  function buildLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.145, -0.06, 0);
    body.add(hip);
    const thigh = part(latheGeo([[0, -0.18], [0.085, -0.16], [0.095, -0.1], [0.1, -0.04], [0.09, 0.0], [0, 0.02]], 14, 0.95), M.jeans, 'legs', hip);
    const pocket = part(new THREE.BoxGeometry(0.07, 0.105, 0.095), M.jeansLight, 'legs', hip);
    pocket.position.set(side * 0.085, -0.08, 0.01);
    part(new THREE.BoxGeometry(0.075, 0.03, 0.1), M.navy, 'legs', hip).position.set(side * 0.085, -0.032, 0.01);
    const knee = new THREE.Group();
    knee.position.y = -0.115;
    hip.add(knee);
    // boot shaft
    part(new THREE.CylinderGeometry(0.075, 0.08, 0.1, 14), M.boot, 'legs', knee).position.y = -0.025;
    // boot toe (rounded, pointing forward)
    const boot = part(sphere(0.092, 16), M.boot, 'legs', knee);
    boot.position.set(0, -0.085, 0.05);
    boot.scale.set(1.02, 0.78, 1.36);
    // Rounded sole follows the toe instead of sticking out as a square plate.
    const sole = part(sphere(0.092, 16), M.sole, 'legs', knee);
    sole.position.set(0, -0.137, 0.05);
    sole.scale.set(0.96, 0.12, 1.4);
    return { hip, knee };
  }
  const legL = buildLeg(1), legR = buildLeg(-1);

  // ---------------- ARMS (short, joined to the shoulders, with dark gloves) ----------------
  function buildArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.255, 0.245, 0.015);
    body.add(shoulder);
    // Long overlapping fur pieces make a single readable arm from the chest to cuff.
    const upper = part(new THREE.CapsuleGeometry(0.061, 0.105, 6, 12), M.furDark, 'arms', shoulder);
    upper.position.set(side * 0.018, -0.067, 0);
    upper.rotation.z = side * -0.12;
    if (side === -1) {
      const sc = part(new THREE.BoxGeometry(0.018, 0.05, 0.018), M.scar, 'arms', shoulder);
      sc.position.set(-0.035, -0.06, 0.052);
      sc.rotation.z = 0.35;
    }
    const elbow = new THREE.Group();
    elbow.position.set(side * 0.035, -0.145, 0.005);
    shoulder.add(elbow);
    const fore = part(new THREE.CapsuleGeometry(0.052, 0.075, 6, 12), M.furDark, 'arms', elbow);
    fore.position.set(side * 0.008, -0.047, 0);
    fore.rotation.z = side * -0.08;
    // Cuff and mitten overlap slightly so there is no visible gap at the wrist.
    const cuff = part(new THREE.CylinderGeometry(0.055, 0.058, 0.055, 18), M.leather, 'arms', elbow);
    cuff.position.set(side * 0.01, -0.088, 0.005);
    const paw = part(sphere(0.046, 18), M.leather, 'arms', elbow);
    paw.position.set(side * 0.008, -0.13, 0.02);
    paw.scale.set(0.82, 1.04, 0.9);
    return { shoulder, elbow };
  }
  const armL = buildArm(1), armR = buildArm(-1);

  // ---------------- HEAD ----------------
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.42, 0.02);
  body.add(headPivot);

  // a compact cream neck ruff tucked between the head and shoulders
  const neck = part(sphere(0.19, 22), M.cream, 'head', headPivot);
  neck.position.set(0, -0.005, -0.005);
  neck.scale.set(1.02, 0.62, 0.82);

  // skull (lathe profile: jaw tuck, wide cheeks, slightly flattened crown)
  const skull = part(latheGeo([[0, -0.17], [0.15, -0.15], [0.25, -0.1], [0.32, -0.02], [0.345, 0.06], [0.345, 0.13], [0.31, 0.21], [0.24, 0.285], [0.14, 0.335], [0, 0.35]], 26), M.furMid, 'head', headPivot);
  skull.position.y = 0.1;

  // cheek floofs: two soft pointed tufts on each side
  [-1, 1].forEach((s) => {
    [[0.21, 0.07, 0.2, 0.82, 0.45], [0.28, 0.04, 0.12, 0.78, 0.25]].forEach(([r, y, z, rz, rx]) => {
      const c = part(cone(0.065, 0.12), M.cream, 'head', headPivot);
      c.position.set(s * r, y, z);
      c.rotation.z = s * -1.25 + s * 0.1;
      c.rotation.x = rx * 0.35;
      c.rotation.y = rx * 0.55;
    });
    // small dark tuft on the temple
    const t2 = soft(cone(0.06, 0.13), M.furDark, 'head', headPivot);
    t2.position.set(s * 0.28, 0.2, 0.02);
    t2.rotation.z = s * -1.3;
  });

  // snout
  const snoutPivot = new THREE.Group();
  snoutPivot.position.set(0, 0.06, 0.27);
  headPivot.add(snoutPivot);
  const muzzle = part(sphere(0.165, 18), M.cream, 'head', snoutPivot);
  muzzle.position.set(0, -0.01, 0.05);
  muzzle.scale.set(1.05, 0.74, 0.95);
  const bridge = part(sphere(0.14, 16), M.furMid, 'head', snoutPivot);
  bridge.position.set(0, 0.06, 0.0);
  bridge.scale.set(0.95, 0.5, 0.9);
  const nose = part(sphere(0.055, 14), M.nose, 'head', snoutPivot);
  nose.position.set(0, 0.03, 0.19);
  nose.scale.set(1.25, 0.82, 0.9);

  // w-shaped mouth
  const mouthMat = new THREE.MeshBasicMaterial({ color: 0x3a2f35 });
  [-1, 1].forEach((s) => {
    const m = soft(new THREE.TorusGeometry(0.04, 0.007, 4, 10, Math.PI), mouthMat, 'head', snoutPivot);
    m.position.set(s * 0.04, -0.035, 0.17);
    m.rotation.z = Math.PI;
  });
  const tongue = soft(new THREE.CapsuleGeometry(0.03, 0.03, 6, 10), M.tongue, 'head', snoutPivot);
  tongue.rotation.x = Math.PI / 2;
  tongue.position.set(0, -0.075, 0.155);
  tongue.scale.set(1, 1, 0.4);
  [-1, 1].forEach((s) => {
    const f = soft(new THREE.ConeGeometry(0.012, 0.03, 6), M.fang, 'head', snoutPivot);
    f.position.set(s * 0.055, -0.06, 0.158);
    f.rotation.x = Math.PI;
  });

  // chomp group (eating / yawning)
  const chomp = new THREE.Group();
  chomp.position.set(0, -0.065, 0.15);
  chomp.visible = false;
  snoutPivot.add(chomp);
  soft(sphere(0.075, 12), mat(0x5a2530, 0.6), 'head', chomp).scale.set(1, 0.7, 0.7);
  const chompTongue = soft(sphere(0.05, 10), M.tongue, 'head', chomp);
  chompTongue.position.set(0, -0.025, 0.015);
  chompTongue.scale.set(1, 0.5, 0.7);

  // eyes
  const lids = [], brows = [];
  [-1, 1].forEach((s) => {
    const eyeG = new THREE.Group();
    eyeG.position.set(s * 0.15, 0.155, 0.29);
    eyeG.rotation.y = s * 0.34;
    headPivot.add(eyeG);
    const iris = soft(sphere(0.07, 16), M.amber, 'head', eyeG);
    iris.scale.set(1, 1.12, 0.65);
    const pupil = soft(sphere(0.037, 12), M.black, 'head', eyeG);
    pupil.position.z = 0.037;
    pupil.scale.set(0.92, 1.18, 0.65);
    const shine = soft(sphere(0.019, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }), 'head', eyeG);
    shine.position.set(s * -0.021, 0.029, 0.053);
    const shine2 = soft(sphere(0.01, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), 'head', eyeG);
    shine2.position.set(s * 0.023, -0.025, 0.05);
    // The lid parks clear above the eye, then covers the iris smoothly on a blink.
    const lidG = new THREE.Group();
    lidG.position.y = 0.145;
    eyeG.add(lidG);
    const lidCap = soft(sphere(0.07, 16), M.furMid, 'head', lidG);
    lidCap.scale.set(1.1, 1.0, 0.72);
    lids.push({ group: lidG, cap: lidCap });
    const browG = new THREE.Group();
    browG.position.set(s * 0.15, 0.245, 0.30);
    browG.rotation.y = s * 0.34;
    headPivot.add(browG);
    const brow = soft(new THREE.CapsuleGeometry(0.01, 0.052, 4, 8), M.furDark, 'head', browG);
    brow.rotation.z = Math.PI / 2 - s * 0.3;
    brows.push(browG);
    const blush = soft(sphere(0.06, 12), M.blush, 'head', headPivot);
    blush.position.set(s * 0.245, 0.04, 0.245);
    blush.scale.set(1.1, 0.55, 0.35);
    blush.rotation.y = s * 0.4;
  });

  const ears = [];
  [-1, 1].forEach((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.325, 0.265, -0.105);
    headPivot.add(pivot);
    const outerEar = part(latheGeo([
      [0, -0.055], [0.035, -0.052], [0.060, -0.025], [0.069, 0.012],
      [0.056, 0.05], [0.036, 0.085], [0.015, 0.118], [0, 0.128]
    ], 20, 0.56), M.furMid, 'head', pivot);
    outerEar.position.y = 0.02;
    const innerEar = soft(latheGeo([
      [0, -0.032], [0.019, -0.022], [0.030, 0.005], [0.027, 0.032],
      [0.016, 0.056], [0, 0.068]
    ], 18, 0.52), M.scar, 'head', pivot);
    innerEar.position.set(0, 0.018, 0.018);
    ears.push({ pivot, side: s });
  });

  // ---------------- CAP (navy police cap with gold trim) ----------------
  const capPivot = new THREE.Group();
  capPivot.position.set(0.01, 0.43, -0.01);
  capPivot.scale.setScalar(0.82);
  capPivot.rotation.z = 0.06;
  capPivot.rotation.x = -0.12;
  headPivot.add(capPivot);
  // soft lathe dome: band edge, puffed crown, slightly flattened top
  const dome = part(latheGeo([[0.352, -0.02], [0.36, 0.02], [0.385, 0.07], [0.395, 0.12], [0.375, 0.175], [0.3, 0.215], [0.17, 0.235], [0, 0.24]], 26), M.navy, 'cap', capPivot);
  dome.scale.set(1, 0.9, 1.02);
  // band
  part(new THREE.CylinderGeometry(0.356, 0.352, 0.075, 28), M.navyDark, 'cap', capPivot).position.y = 0.0;
  // gold cord above the band
  const trim = part(new THREE.TorusGeometry(0.352, 0.011, 6, 32), M.gold, 'cap', capPivot);
  trim.rotation.x = Math.PI / 2;
  trim.position.y = 0.045;
  // flat visor, tilted slightly down
  const brim = part(new THREE.CylinderGeometry(0.3, 0.32, 0.028, 24, 1, false, Math.PI - 0.95, 1.9), M.visor, 'cap', capPivot);
  brim.scale.set(1, 1, 0.72);
  brim.position.set(0, -0.02, 0.1);
  brim.rotation.x = 0.16;
  // gold visor trim arc
  const brimTrim = soft(new THREE.TorusGeometry(0.315, 0.013, 6, 24, 1.9), M.gold, 'cap', capPivot);
  brimTrim.rotation.x = Math.PI / 2 - 0.16;
  brimTrim.rotation.z = Math.PI + 0.95;
  brimTrim.position.set(0, -0.008, 0.1);
  // front badge
  const badge = part(new THREE.OctahedronGeometry(0.06, 0), M.gold, 'cap', capPivot);
  badge.position.set(0, 0.125, 0.385);
  badge.scale.set(0.9, 1.15, 0.45);
  const badgeGem = soft(sphere(0.022, 8), M.amber, 'cap', capPivot);
  badgeGem.position.set(0, 0.125, 0.405);

  // ---------------- TAPERED BUSHY WOLF TAIL ----------------
  // The old tube + ball read like a separate appendage. Shape one continuous
  // mesh: narrow at the base, wide through the middle, pointed and drooping at
  // the tip.
  const tailSegments = [];
  const TAIL_BASE = 0.12;
  const tailPivot = new THREE.Group();
  // Sink the tail root into the rump so the fur grows continuously from it.
  tailPivot.position.set(-0.01, 0.045, -0.22);
  tailPivot.rotation.x = TAIL_BASE;
  body.add(tailPivot);
  const tailProfile = [
    [0.0, 0.0, 0.0], [0.08, 0.032, 0.034], [0.24, 0.052, 0.056],
    [0.46, 0.075, 0.078], [0.64, 0.078, 0.080], [0.78, 0.062, 0.064],
    [0.90, 0.032, 0.034], [1.0, 0.0, 0.0]
  ];
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.014, -0.09),
    new THREE.Vector3(0.004, 0.018, -0.18),
    new THREE.Vector3(0.008, -0.004, -0.27),
    new THREE.Vector3(0.012, -0.055, -0.34)
  ]);
  const tailPositions = [], tailUvs = [], tailIndices = [];
  const tailRings = 32, tailSides = 20;
  const sampleTail = (i) => {
    const t = i / tailRings;
    let k = 1;
    for (let j = 1; j < tailProfile.length; j++) {
      if (t <= tailProfile[j][0]) {
        const a = tailProfile[j - 1], b = tailProfile[j];
        k = (t - a[0]) / (b[0] - a[0]);
        return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
      }
    }
    return [0, 0];
  };
  for (let i = 0; i <= tailRings; i++) {
    const t = i / tailRings;
    const p = tailCurve.getPointAt(t);
    const tan = tailCurve.getTangentAt(t).normalize();
    const side = new THREE.Vector3(tan.z, 0, -tan.x).normalize();
    const up = new THREE.Vector3().crossVectors(tan, side).normalize();
    const [rx, rz] = sampleTail(i);
    for (let j = 0; j < tailSides; j++) {
      const a = (j / tailSides) * Math.PI * 2;
      const cp = Math.cos(a) * rx, sp = Math.sin(a) * rz;
      tailPositions.push(p.x + side.x * cp + up.x * sp, p.y + side.y * cp + up.y * sp, p.z + side.z * cp + up.z * sp);
      tailUvs.push(j / tailSides, t);
    }
  }
  for (let i = 0; i < tailRings; i++) {
    for (let j = 0; j < tailSides; j++) {
      const a = i * tailSides + j;
      const b = i * tailSides + (j + 1) % tailSides;
      const c = (i + 1) * tailSides + j;
      const d = (i + 1) * tailSides + (j + 1) % tailSides;
      // Correct outward winding: keep the fluffy surface visible from outside.
      tailIndices.push(a, b, c, b, d, c);
    }
  }
  const tailGeo = new THREE.BufferGeometry();
  tailGeo.setAttribute('position', new THREE.Float32BufferAttribute(tailPositions, 3));
  tailGeo.setAttribute('uv', new THREE.Float32BufferAttribute(tailUvs, 2));
  tailGeo.setIndex(tailIndices);
  tailGeo.computeVertexNormals();
  const tailMesh = part(tailGeo, M.furDark, 'tail', tailPivot);
  const tailSwing = new THREE.Group();
  tailPivot.add(tailSwing);
  tailSwing.add(tailMesh); // animate the visible tail, not only the hidden hit target
  tailSegments.push(tailSwing);
  const tailHandle = new THREE.Mesh(sphere(0.1, 10), new THREE.MeshBasicMaterial({ visible: false }));
  tailHandle.userData.part = 'tail';
  tailHandle.position.set(0, -0.3, -0.08);
  tailSwing.add(tailHandle);

  // ---------------- BURDEN BOX ----------------
  const box = new THREE.Group();
  box.position.set(0, 0.1, 0.34);
  box.visible = false;
  body.add(box);
  part(new THREE.BoxGeometry(0.34, 0.2, 0.26), mat(0xb98b5e, 0.85), 'box', box).position.y = 0.1;
  const f1 = part(new THREE.BoxGeometry(0.27, 0.04, 0.2), mat(0x5aa9ff, 0.6), 'box', box);
  f1.position.set(-0.01, 0.22, 0);
  f1.rotation.y = 0.15;
  const f2 = part(new THREE.BoxGeometry(0.24, 0.035, 0.19), mat(0xff7f6b, 0.6), 'box', box);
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
  const RIG_BASE_Y = rig.position.y; // ground lift baked into the rig; game.js must preserve it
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
    t.bodyY = breath * 0.006;
    t.bodyRX = 0.035 + breath * 0.01;
    t.bodyRZ = Math.sin(elapsed * 0.9) * 0.015;
    t.headRX = Math.sin(elapsed * 1.5) * 0.02;
    t.headRY = Math.sin(elapsed * 0.75) * 0.05;
    t.headRZ = 0.035;
    t.lShX = 0.08; t.lShZ = 0.34; t.lElX = -0.10;
    t.rShX = 0.08; t.rShZ = -0.34; t.rElX = -0.10;
    t.lHipX = 0; t.rHipX = 0; t.lKneeX = 0; t.rKneeX = 0;
    t.earDroop = 0.06;
    t.lidY = blinking ? 1.25 : 0.3;
    t.browTilt = 0.3;
    let chompOpen = 0, blushTarget = 0;
    let wagAmp = 0.16, wagSpeed = 2, tailCurl = 0.35, tailDroop = 0;
    chomp.visible = false;
    heart.visible = false;

    if (state === 'sleep') {
      // lying on the back: body is rotated back by game.js; here the legs go
      // straight (a slight relaxed bend) and the arms rest at the sides/on the belly
      const slow = Math.sin(elapsed * 1.4);
      t.headRX = 0.16 + slow * 0.02; t.headRZ = 0.12; t.headRY = 0.06;
      t.bodyRX = 0.0; t.bodyY = slow * 0.008;
      t.lidY = 1.3; t.earDroop = 0.35;
      t.lShX = 0.04 + slow * 0.008; t.lShZ = 0.24; t.lElX = -0.18;
      t.rShX = 0.04 - slow * 0.008; t.rShZ = -0.24; t.rElX = -0.18;
      t.lHipX = 0; t.rHipX = 0; t.lKneeX = 0.02; t.rKneeX = 0.02;
      wagAmp = 0.02; tailDroop = 0.25;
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
      // carried pose: arms hang close to the sides, hands below the elbows
      t.bodyRX = -0.03;
      t.lShX = 0.16; t.rShX = 0.16; t.lShZ = 0.38; t.rShZ = -0.38;
      t.lElX = -0.22; t.rElX = -0.22;
      t.lHipX = 0.18; t.rHipX = 0.18; t.lKneeX = 0.22; t.rKneeX = 0.22;
      t.earDroop = 0.5; t.lidY = 0.95; t.headRX = 0.1;
      blushTarget = 0.35;
      wagAmp = 0.06; tailDroop = 0.3;
    } else if (state === 'shy') {
      t.headRX = 0.25; t.lidY = 0.8; t.earDroop = 0.4;
      t.lShX = 0.2; t.rShX = 0.2; t.lElX = -0.55; t.rElX = -0.55;
      blushTarget = 0.6;
    } else if (state === 'scratch') {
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
      t.lHipX = -1.15; t.rHipX = -1.15;
      t.lKneeX = 1.35; t.rKneeX = 1.35;
      t.lShX = -0.2; t.rShX = -0.2;
      t.lidY = 0.9; t.browTilt = 0.42;
      t.headRX = 0.04;
      wagAmp = 0.22; wagSpeed = 2.6;
    } else if (state === 'bow') {
      t.bodyRX = 0.45;
      t.headRX = 0.5; t.headRZ = 0.05;
      t.lidY = 0.95; t.browTilt = 0.5; t.earDroop = 0.35;
      t.lShX = -0.35; t.rShX = -0.35; t.lShZ = -0.5; t.rShZ = 0.5;
      t.lElX = -1.3; t.rElX = -1.3;
      t.lHipX = -0.3; t.rHipX = -0.3; t.lKneeX = 0.3; t.rKneeX = 0.3;
      blushTarget = 0.5;
      wagAmp = 0.12; wagSpeed = 3; tailDroop = 0.3;
    } else if (state === 'drive') {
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
    body.position.y = 0.30 + t.bodyY + hopY - sitT * 0.1;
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
      e.pivot.rotation.z += ((e.side * -0.18 + t.earDroop * e.side + earTwitch * e.side * 0.5) - e.pivot.rotation.z) * k;
      e.pivot.rotation.x += (t.earDroop * 0.5 - e.pivot.rotation.x) * k;
    });
    lids.forEach((lid) => {
      // lidY 0.3 = open, 1.25 = closed; hide the lid completely while open.
      const p = Math.max(0, Math.min(1, (t.lidY - 0.3) / 0.95));
      const targetY = 0.145 * (1 - p);
      lid.group.position.y += (targetY - lid.group.position.y) * Math.min(1, dt * 30);
      lid.group.visible = p > 0.04;
    });
    brows.forEach((b) => {
      const s = b.position.x > 0 ? 1 : -1;
      b.children[0].rotation.z += ((Math.PI / 2 + s * t.browTilt) - b.children[0].rotation.z) * k;
    });
    blushLevel += (blushTarget - blushLevel) * Math.min(1, dt * 5);
    M.blush.opacity = blushLevel;

    tongue.scale.y += (0.6 - tongue.scale.y) * k;
    const tailWag = Math.sin(elapsed * wagSpeed) * wagAmp;
    tailSwing.rotation.z += (tailWag * 0.7 - tailSwing.rotation.z) * k;
    tailSwing.rotation.y += ((state === 'sleep' ? 0 : tailWag * 0.18) - tailSwing.rotation.y) * k;
    const tailTargetX = state === 'sleep' ? Math.PI / 2 : TAIL_BASE + tailDroop * 0.7;
    tailPivot.rotation.x += (tailTargetX - tailPivot.rotation.x) * k;

    if (heart.visible) {
      heart.position.y = 1.1 + Math.sin(elapsed * 3) * 0.05;
      heart.material.opacity = 0.65 + Math.sin(elapsed * 3) * 0.35;
    }
    return { sitT };
  }

  return {
    root, rig, body, headPivot, tailEdge: tailHandle,
    rigBaseY: () => RIG_BASE_Y,
    setState, getState: () => state, setCarrying, reactHit, jump, update,
    get walkPhase() { return walkPhase; },
    set walkPhase(v) { walkPhase = v; }
  };
};