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
  const cone = (r, h) => new THREE.ConeGeometry(r, h, 8);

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

  // Torso: smooth rounded pear, waist narrower than chest and hips.
  const torso = part(latheGeo([[0, -0.08], [0.16, -0.07], [0.25, -0.03], [0.29, 0.04], [0.30, 0.12], [0.285, 0.20], [0.24, 0.28], [0.16, 0.34], [0.0, 0.37]], 26, 0.86), M.furDark, 'torso', body);
  torso.position.y = 0.02;

  // Cream chest patch with a soft notch-like edge (flattened ellipsoid on the front)
  const chest = part(sphere(0.215, 20), M.cream, 'chest', body);
  chest.position.set(0, 0.13, 0.155);
  chest.scale.set(0.82, 1.08, 0.5);

  // chest floofs (three small tufts)
  [[-0.075, 0.19, 0.27, 0.25], [0, 0.17, 0.285, 0], [0.075, 0.19, 0.27, -0.25]].forEach(([x, y, z, rz]) => {
    const tuft = part(sphere(0.05, 10), M.cream, 'chest', body);
    tuft.position.set(x, y, z);
    tuft.scale.set(0.9, 1.5, 0.55);
    tuft.rotation.z = rz;
    tuft.rotation.x = -0.25;
  });

  // hips / trousers (smooth rounded bottom, wider than the waist)
  const hips = part(latheGeo([[0, -0.15], [0.13, -0.145], [0.22, -0.115], [0.275, -0.06], [0.29, -0.01], [0.285, 0.035], [0.27, 0.07]], 22, 0.84), M.jeans, 'torso', body);

  // belt + buckle + pouches
  const belt = part(new THREE.CylinderGeometry(0.282, 0.288, 0.07, 24), M.leather, 'torso', body);
  belt.position.y = 0.03;
  belt.scale.set(1, 1, 0.84);
  part(new THREE.BoxGeometry(0.085, 0.06, 0.035), M.metal, 'torso', body).position.set(0, 0.03, 0.255);
  [-1, 1].forEach((s) => {
    const pouch = part(new THREE.BoxGeometry(0.075, 0.095, 0.075), M.leather, 'torso', body);
    pouch.position.set(s * 0.235, 0.015, 0.085);
    pouch.rotation.y = s * 0.5;
    part(new THREE.BoxGeometry(0.06, 0.03, 0.08), M.leatherLight, 'torso', body).position.set(s * 0.24, 0.07, 0.085);
  });
  // a radio on the right shoulder strap
  part(new THREE.BoxGeometry(0.06, 0.1, 0.045), M.leatherLight, 'torso', body).position.set(0.165, 0.235, 0.235);

  // harness straps across the chest (two curved straps over the shoulders)
  [-1, 1].forEach((s) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.17, 0.36, 0.1),
      new THREE.Vector3(s * 0.155, 0.26, 0.225),
      new THREE.Vector3(s * 0.12, 0.12, 0.255),
      new THREE.Vector3(s * 0.08, -0.01, 0.235)
    ]);
    part(new THREE.TubeGeometry(curve, 16, 0.014, 5, false), M.leather, 'chest', body);
    part(new THREE.BoxGeometry(0.05, 0.04, 0.028), M.metal, 'chest', body).position.set(s * 0.124, 0.17, 0.245);
  });

  // back: a soft butt patch for tappability + a couple of back tufts
  const backPatch = part(sphere(0.2, 16), M.furDark, 'butt', body);
  backPatch.position.set(0, -0.03, -0.17);
  backPatch.scale.set(1.2, 0.7, 0.5);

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
    // sole with a small heel step
    part(new THREE.BoxGeometry(0.19, 0.022, 0.3), M.sole, 'legs', knee).position.set(0, -0.145, 0.05);
    part(new THREE.BoxGeometry(0.16, 0.024, 0.07), M.sole, 'legs', knee).position.set(0, -0.145, -0.09);
    return { hip, knee };
  }
  const legL = buildLeg(1), legR = buildLeg(-1);

  // ---------------- ARMS (short, with dark gloves) ----------------
  function buildArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.305, 0.25, 0.0); // outside the torso shell (torso r ≈ 0.29)
    body.add(shoulder);
    const upper = part(sphere(0.08, 14), M.furDark, 'arms', shoulder);
    upper.position.y = -0.05;
    upper.scale.set(1, 1.3, 1);
    if (side === -1) {
      const sc = part(new THREE.BoxGeometry(0.02, 0.055, 0.02), M.scar, 'arms', shoulder);
      sc.position.set(-0.04, -0.06, 0.045);
      sc.rotation.z = 0.35;
    }
    const elbow = new THREE.Group();
    elbow.position.y = -0.155;
    shoulder.add(elbow);
    const fore = part(sphere(0.064, 14), M.furDark, 'arms', elbow);
    fore.position.y = -0.05;
    fore.scale.set(1, 1.35, 1);
    // glove cuff
    part(new THREE.CylinderGeometry(0.066, 0.06, 0.07, 14), M.leather, 'arms', elbow).position.y = -0.095;
    // rounded mitten glove (palm) with a thumb bump and a small top patch
    const paw = part(sphere(0.08, 16), M.leather, 'arms', elbow);
    paw.position.y = -0.16;
    paw.scale.set(1, 1.05, 1.12);
    const thumb = part(sphere(0.036, 10), M.leather, 'arms', elbow);
    thumb.position.set(0, -0.145, 0.075);
    thumb.scale.set(0.9, 1.3, 0.9);
    soft(sphere(0.034, 10), M.furMid, 'arms', elbow).position.set(0, -0.185, 0.05);
    return { shoulder, elbow };
  }
  const armL = buildArm(1), armR = buildArm(-1);

  // ---------------- HEAD ----------------
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.42, 0.02);
  body.add(headPivot);

  // cream neck ruff (collar)
  const neck = part(sphere(0.21, 18), M.cream, 'head', headPivot);
  neck.position.y = 0.015;
  neck.scale.set(1, 0.55, 0.95);
  // fur ruff tufts around the neck
  ruffGeo(0.2, 0.55, 0.95, 9, { phi0: -Math.PI * 0.85, theta: 0.18, radius: 0.075, height: 0.12 }).forEach((g) => {
    soft(g, M.cream, 'head', headPivot).position.y = 0.015;
  });

  // skull (lathe profile: jaw tuck, wide cheeks, slightly flattened crown)
  const skull = part(latheGeo([[0, -0.17], [0.15, -0.15], [0.25, -0.1], [0.32, -0.02], [0.345, 0.06], [0.345, 0.13], [0.31, 0.21], [0.24, 0.285], [0.14, 0.335], [0, 0.35]], 26), M.furMid, 'head', headPivot);
  skull.position.y = 0.1;

  // cheek floofs: fans of 3 pointed tufts each side
  [-1, 1].forEach((s) => {
    [[0.18, 0.08, 0.2, 0.9, 0.55], [0.24, 0.02, 0.17, 0.95, 0.9], [0.3, 0.1, 0.1, 0.85, 0.25]].forEach(([r, y, z, rz, rx]) => {
      const c = part(cone(0.085, 0.19), M.cream, 'head', headPivot);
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
    eyeG.position.set(s * 0.15, 0.155, 0.272);
    eyeG.rotation.y = s * 0.34;
    headPivot.add(eyeG);
    const iris = soft(sphere(0.085, 14), M.amber, 'head', eyeG);
    iris.scale.set(1, 1.15, 0.6);
    const pupil = soft(sphere(0.045, 10), M.black, 'head', eyeG);
    pupil.position.z = 0.045;
    pupil.scale.set(0.9, 1.25, 0.6);
    const shine = soft(sphere(0.024, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), 'head', eyeG);
    shine.position.set(s * -0.025, 0.035, 0.062);
    const shine2 = soft(sphere(0.012, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), 'head', eyeG);
    shine2.position.set(s * 0.028, -0.03, 0.058);
    // eyelid group: a fur-coloured cap that slides down over the eye when blinking.
    // Its pivot sits at the top of the eye (y = +0.085): open → tucked above the
    // eye (out of sight), closed → cap covers the whole eye, with a dark lash line
    // on its lower edge. (The old code scaled a sphere in place so it "blinked"
    // over the brow instead of the eye.)
    const lidG = new THREE.Group();
    lidG.isLid = true;
    lidG.position.y = 0.085;
    eyeG.add(lidG);
    const lidCap = soft(sphere(0.09, 14), M.furMid, 'head', lidG);
    lidCap.position.y = 0;
    lidCap.scale.set(1.08, 0.42, 0.66);
    const lash = soft(new THREE.CapsuleGeometry(0.012, 0.09, 4, 8), M.black, 'head', lidG);
    lash.rotation.z = Math.PI / 2;
    lash.position.set(0, -0.036, 0.058);
    lash.visible = false;
    lids.push({ group: lidG, lash: lash });
    // brow
    const browG = new THREE.Group();
    browG.position.set(s * 0.15, 0.275, 0.29);
    browG.rotation.y = s * 0.34;
    headPivot.add(browG);
    const brow = soft(new THREE.CapsuleGeometry(0.014, 0.075, 4, 8), M.furDark, 'head', browG);
    brow.rotation.z = Math.PI / 2 - s * 0.3;
    brows.push(browG);
    // blush
    const blush = soft(sphere(0.06, 12), M.blush, 'head', headPivot);
    blush.position.set(s * 0.245, 0.04, 0.245);
    blush.scale.set(1.1, 0.55, 0.35);
    blush.rotation.y = s * 0.4;
  });

  // ---------------- EARS ----------------
  const ears = [];
  [-1, 1].forEach((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.215, 0.355, -0.03);
    headPivot.add(pivot);
    part(cone(0.092, 0.28), M.furMid, 'head', pivot).position.y = 0.13;
    soft(cone(0.058, 0.21), M.cream, 'head', pivot).position.set(0, 0.115, 0.022);
    pivot.rotation.z = s * -0.3;
    ears.push({ pivot, side: s });
  });

  // ---------------- CAP (navy police cap with gold trim) ----------------
  const capPivot = new THREE.Group();
  capPivot.position.set(0.01, 0.35, -0.01);
  capPivot.rotation.z = 0.08;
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

  // ---------------- FLUFFY TAIL (bushy, curls up behind, tip sways to the side) ----------------
  const tailSegments = [];
  // local -Y = along each tail segment. TAIL_BASE tilts the root "down" axis back
  // and slightly up (hip world y≈0.6); later segments add negative X rotation,
  // curling the tip upward behind him. Never dips below the floor.
  const TAIL_BASE = 2.0;
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, -0.08, -0.2); // behind the hips, below the belt
  tailPivot.rotation.x = TAIL_BASE;
  body.add(tailPivot);
  let parent = tailPivot;
  [
    { r: 0.075, len: 0.1, m: M.furDark },
    { r: 0.1, len: 0.13, m: M.furMid },
    { r: 0.115, len: 0.08, m: M.furMid },
    { r: 0.095, len: 0.0, m: M.cream }
  ].forEach((spec, i) => {
    const seg = new THREE.Group();
    seg.position.y = i === 0 ? 0 : -0.15;
    parent.add(seg);
    if (spec.len) {
      const m = part(new THREE.CapsuleGeometry(spec.r, spec.len, 6, 14), spec.m, 'tail', seg);
      m.position.y = -spec.len * 0.5 - 0.03;
    } else {
      const m = part(sphere(spec.r, 16), spec.m, 'tail', seg);
      m.position.set(0, -0.05, 0);
      m.scale.set(1.0, 1.3, 1.0);
      m.rotation.z = 0.25; // tip flicks slightly to the side
    }
    // each segment curls a little more upward (soft hook), so the bushy tail stands out behind him
    const curl = i === 0 ? 0 : -0.32 - i * 0.1;
    seg.rotation.x = curl;
    seg.userData.curl = curl;
    tailSegments.push(seg);
    parent = seg;
  });
  const tailHandle = new THREE.Mesh(sphere(0.11, 8), new THREE.MeshBasicMaterial({ visible: false }));
  tailHandle.userData.part = 'tail';
  tailHandle.position.y = -0.13;
  tailSegments[1].add(tailHandle);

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
    t.lShX = 0.05; t.lShZ = -0.3; t.lElX = -0.2;
    t.rShX = 0.05; t.rShZ = 0.3; t.rElX = -0.2;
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
      t.lShX = -0.12 + slow * 0.02; t.lShZ = -0.34; t.lElX = -0.35;
      t.rShX = -0.45; t.rShZ = 0.3; t.rElX = -0.85; // one paw on the belly
      t.lHipX = 0.03; t.rHipX = -0.05; t.lKneeX = 0.06; t.rKneeX = 0.1;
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
      e.pivot.rotation.z += ((e.side * -0.3 + t.earDroop * e.side + earTwitch * e.side * 0.5) - e.pivot.rotation.z) * k;
      e.pivot.rotation.x += (t.earDroop * 0.5 - e.pivot.rotation.x) * k;
    });
    lids.forEach((lid) => {
      // lidY 0.3 = open, 1.25 = closed. The cap drops from above the eye down onto it.
      const p = Math.max(0, Math.min(1, (t.lidY - 0.3) / 0.95));
      const targetY = 0.085 - 0.085 * p;   // 0.085 (parked) -> 0.0 (covering)
      lid.group.position.y += (targetY - lid.group.position.y) * Math.min(1, dt * 30);
      lid.lash.visible = p > 0.6;
    });
    brows.forEach((b) => {
      const s = b.position.x > 0 ? 1 : -1;
      b.children[0].rotation.z += ((Math.PI / 2 + s * t.browTilt) - b.children[0].rotation.z) * k;
    });
    blushLevel += (blushTarget - blushLevel) * Math.min(1, dt * 5);
    M.blush.opacity = blushLevel;

    tongue.scale.y += (0.6 - tongue.scale.y) * k;
    const wag = Math.sin(elapsed * wagSpeed) * wagAmp;
    tailSegments.forEach((seg, i) => {
      const base = seg.userData.curl + tailCurl * 0.06;
      seg.rotation.x += ((base - tailDroop * 0.35) - seg.rotation.x) * k;
      seg.rotation.z += ((wag * (i === 0 ? 0.45 : 0.25) + (i > 0 ? -0.08 : 0)) - seg.rotation.z) * k;
    });
    tailPivot.rotation.x += ((TAIL_BASE + tailDroop * 0.7) - tailPivot.rotation.x) * k;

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