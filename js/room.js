// 3D Cozy Room Environment, Walkable Props, Animated Decorations & Particles
window.createRoomEnvironment = function (scene) {
  const roomGroup = new THREE.Group();
  scene.add(roomGroup);

  const M = (color, roughness = 0.85, metalness = 0.04, extra) =>
    new THREE.MeshStandardMaterial(Object.assign({ color, roughness, metalness }, extra || {}));
  const matWood = M(0x6b4a33, 0.72);
  const matWoodDark = M(0x513625, 0.72);
  const matCream = M(0xf5efe6);
  const matNavy = M(0x2d3f63);
  const matBlanket = M(0x4b6584, 0.9);
  const matCrate = M(0xb98b5e);
  const matRed = M(0xd9534f, 0.55, 0.2);
  const matGold = M(0xe9c05e, 0.35, 0.7);
  const matLeaf = M(0x4caf72, 0.85);
  const matLeafDark = M(0x3b8c5a, 0.85);
  const matPot = M(0xb5654a, 0.8);
  const matCloud = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 });
  const matStar = new THREE.MeshBasicMaterial({ color: 0xfff6c8 });
  const matScreen = new THREE.MeshBasicMaterial({ color: 0x16213e });
  const matScreenOn = new THREE.MeshBasicMaterial({ color: 0x7fd8ff });
  const ROOM_SIZE = 5.2;

  function part(geo, mat, name, parent) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true; m.receiveShadow = true;
    if (name) m.userData.part = name;
    if (parent) parent.add(m);
    return m;
  }

  // ---------------- FLOOR ----------------
  const floorTex = (function () {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = '#8a6647'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) {
      const y = i * 64;
      x.fillStyle = ['#8f6a4a', '#866246', '#94704f', '#82603f'][i % 4];
      x.fillRect(0, y, 256, 62);
      x.strokeStyle = 'rgba(60,38,24,0.55)'; x.lineWidth = 3;
      x.beginPath(); x.moveTo(0, y + 63); x.lineTo(256, y + 63); x.stroke();
      x.strokeStyle = 'rgba(70,45,28,0.18)'; x.lineWidth = 1;
      for (let g = 0; g < 3; g++) {
        const gy = y + 12 + g * 15;
        x.beginPath(); x.moveTo(0, gy);
        x.bezierCurveTo(80, gy + 3, 160, gy - 3, 256, gy + 1); x.stroke();
      }
      x.strokeStyle = 'rgba(50,32,20,0.5)';
      x.beginPath(); x.moveTo((i * 97) % 256, y); x.lineTo((i * 97) % 256, y + 63); x.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(6, 6); t.anisotropy = 4;
    return t;
  })();
  const floor = new THREE.Mesh(new THREE.CircleGeometry(7.5, 56), M(0xffffff, 0.85, 0, { map: floorTex }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  roomGroup.add(floor);

  // ---------------- WALLS ----------------
  const backWall = new THREE.Mesh(
    new THREE.CylinderGeometry(6.2, 6.2, 4.6, 40, 1, true, Math.PI * 0.66, Math.PI * 0.68),
    new THREE.MeshStandardMaterial({ color: 0x2e3449, roughness: 0.92, side: THREE.BackSide })
  );
  backWall.position.y = 2.25; backWall.receiveShadow = true;
  roomGroup.add(backWall);
  const wainscot = new THREE.Mesh(
    new THREE.CylinderGeometry(6.15, 6.15, 0.9, 40, 1, true, Math.PI * 0.66, Math.PI * 0.68),
    new THREE.MeshStandardMaterial({ color: 0x46516e, roughness: 0.85, side: THREE.BackSide })
  );
  wainscot.position.y = 0.45; roomGroup.add(wainscot);

  // wall paper pattern (small diamonds) on the back wall
  const patternTex = (function () {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    x.clearRect(0, 0, 64, 64);
    x.strokeStyle = 'rgba(255,255,255,0.10)'; x.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      x.beginPath(); x.moveTo(32 + i * 16, 0); x.lineTo(32 + i * 16, 64); x.stroke();
      x.beginPath(); x.moveTo(0, 32 + i * 16); x.lineTo(64, 32 + i * 16); x.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(8, 3);
    return t;
  })();
  const paper = new THREE.Mesh(
    new THREE.CylinderGeometry(6.14, 6.14, 3.0, 40, 1, true, Math.PI * 0.66, Math.PI * 0.68),
    new THREE.MeshBasicMaterial({ map: patternTex, transparent: true, side: THREE.BackSide, depthWrite: false })
  );
  paper.position.y = 2.1; roomGroup.add(paper);

  // ---------------- WINDOW with moving sky ----------------
  const windowGroup = new THREE.Group();
  windowGroup.position.set(0.2, 2.35, -5.1);
  roomGroup.add(windowGroup);
  const windowGlassMat = new THREE.MeshBasicMaterial({ color: 0x9cd3ff });
  windowGlassMat.color = new THREE.Color(0x9cd3ff);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.45), windowGlassMat);
  glass.position.z = -0.02;
  windowGroup.add(glass);
  // clouds (day) and stars (night) inside the window
  const clouds = [], stars = [];
  for (let i = 0; i < 3; i++) {
    const cl = new THREE.Group();
    for (let j = 0; j < 3; j++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.16 + j * 0.03, 10, 8), matCloud);
      puff.position.set(j * 0.16, Math.sin(j * 2) * 0.05, 0);
      cl.add(puff);
    }
    cl.position.set(-0.7 + i * 0.7, 0.25 + (i % 2) * 0.3, 0.01);
    cl.scale.setScalar(0.7);
    windowGroup.add(cl); clouds.push(cl);
  }
  for (let i = 0; i < 9; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), matStar);
    s.position.set(-0.75 + (i % 5) * 0.36, -0.5 + Math.floor(i / 5) * 0.5, 0.01);
    s.visible = false;
    windowGroup.add(s); stars.push(s);
  }
  [
    [0, 0.78, 1.9, 0.1, 0.12], [0, -0.78, 1.9, 0.1, 0.12],
    [-0.94, 0, 0.1, 1.6, 0.12], [0.94, 0, 0.1, 1.6, 0.12],
    [0, 0, 0.06, 1.5, 0.08], [0, 0, 1.82, 0.06, 0.08]
  ].forEach(([x, y, w, h, d]) => {
    const b = part(new THREE.BoxGeometry(w, h, d), matWoodDark, 'window', windowGroup);
    b.position.set(x, y, 0.04);
  });
  [-1, 1].forEach((s) => {
    const curtain = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.0, 0.09), M(0xc77d6b, 0.9));
    curtain.position.set(s * 1.12, 0.05, 0.08);
    windowGroup.add(curtain);
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.02, 6, 14), matGold);
    tie.position.set(s * 1.12, -0.4, 0.14);
    tie.rotation.x = Math.PI / 2;
    windowGroup.add(tie);
  });

  // ---------------- BED ----------------
  const BED = { x: -2.7, z: -2.5, angle: 0.42 };
  const bed = new THREE.Group();
  bed.position.set(BED.x, 0, BED.z);
  bed.rotation.y = BED.angle;
  roomGroup.add(bed);
  function bedLocalToWorld(lx, lz) {
    const c = Math.cos(BED.angle), s = Math.sin(BED.angle);
    return { x: BED.x + lx * c + lz * s, z: BED.z - lx * s + lz * c };
  }
  part(new THREE.BoxGeometry(1.35, 0.22, 2.0), matWood, 'bed', bed).position.y = 0.14;
  const head = part(new THREE.BoxGeometry(1.4, 0.8, 0.12), matWoodDark, 'bed', bed);
  head.position.set(0, 0.5, -0.98);
  part(new THREE.BoxGeometry(1.26, 0.16, 1.9), matCream, 'bed', bed).position.set(0, 0.33, 0.02);
  part(new THREE.BoxGeometry(1.3, 0.12, 1.2), matBlanket, 'bed', bed).position.set(0, 0.4, 0.36);
  const pillow = part(new THREE.CapsuleGeometry(0.15, 0.5, 6, 12), M(0xfff8ef), 'bed', bed);
  pillow.rotation.z = Math.PI / 2;
  pillow.position.set(0, 0.48, -0.66);
  pillow.scale.set(0.8, 1, 1.2);
  // night stand + lamp
  part(new THREE.BoxGeometry(0.5, 0.48, 0.5), matWood, 'bed', bed).position.set(-1.02, 0.24, -0.7);
  const lampShadeMat = M(0xffe4b5, 0.6, 0, { emissive: 0xffa94d, emissiveIntensity: 0.35 });
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.22, 16), lampShadeMat);
  lampShade.position.set(-1.02, 0.68, -0.7);
  bed.add(lampShade);
  part(new THREE.CylinderGeometry(0.025, 0.03, 0.22, 8), matWoodDark, 'bed', bed).position.set(-1.02, 0.51, -0.7);

  // wall photo above the bed
  const photo = new THREE.Group();
  photo.position.set(-2.7, 2.3, -4.7);
  photo.rotation.y = 0.3;
  roomGroup.add(photo);
  part(new THREE.BoxGeometry(0.85, 0.65, 0.05), matWoodDark, 'decor', photo);
  const photoFace = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.52), M(0x9ec6e8));
  photoFace.position.z = 0.031;
  photo.add(photoFace);
  const photoHill = new THREE.Mesh(new THREE.CircleGeometry(0.18, 12), M(0x5f8f6a));
  photoHill.position.set(-0.1, -0.08, 0.032);
  photo.add(photoHill);

  // ---------------- SNACK TABLE ----------------
  const tableGroup = new THREE.Group();
  tableGroup.position.set(2.9, 0, 0.3);
  roomGroup.add(tableGroup);
  part(new THREE.CylinderGeometry(0.55, 0.55, 0.07, 22), matWood, 'table', tableGroup).position.y = 0.62;
  part(new THREE.CylinderGeometry(0.07, 0.15, 0.6, 12), matWoodDark, 'table', tableGroup).position.y = 0.3;
  part(new THREE.CylinderGeometry(0.16, 0.09, 0.09, 16), M(0xf7f1e3, 0.4), 'table', tableGroup).position.set(-0.14, 0.7, 0.06);
  part(new THREE.CylinderGeometry(0.07, 0.065, 0.14, 14), M(0x74b9ff, 0.4), 'table', tableGroup).position.set(0.18, 0.73, -0.08);

  // ---------------- CHORES PILE ----------------
  const PILE = { x: 2.4, z: -2.7 };
  const pile = new THREE.Group();
  pile.position.set(PILE.x, 0, PILE.z);
  pile.rotation.y = -0.35;
  roomGroup.add(pile);
  part(new THREE.BoxGeometry(0.6, 0.4, 0.5), matCrate, 'chores', pile).position.y = 0.2;
  const crate2 = part(new THREE.BoxGeometry(0.48, 0.32, 0.4), matCrate, 'chores', pile);
  crate2.position.set(0.05, 0.56, -0.02); crate2.rotation.y = 0.22;
  part(new THREE.BoxGeometry(0.34, 0.08, 0.26), M(0x70a1ff, 0.6), 'chores', pile).position.set(0.04, 0.76, 0);
  const doc2 = part(new THREE.BoxGeometry(0.32, 0.07, 0.24), M(0xff7f50, 0.6), 'chores', pile);
  doc2.position.set(0.02, 0.835, 0.01); doc2.rotation.y = -0.18;

  // ---------------- BOOKSHELF ----------------
  const shelf = new THREE.Group();
  shelf.position.set(-4.3, 0, 0.4);
  shelf.rotation.y = Math.PI / 2 - 0.25;
  roomGroup.add(shelf);
  part(new THREE.BoxGeometry(1.5, 1.9, 0.08), matWoodDark, 'shelf', shelf).position.set(0, 0.95, -0.18);
  [-1, 1].forEach((s) => {
    part(new THREE.BoxGeometry(0.08, 1.9, 0.38), matWood, 'shelf', shelf).position.set(s * 0.71, 0.95, 0);
  });
  const bookCols = [0xd9534f, 0x4b6584, 0xf6b93b, 0x55efc4, 0xa29bfe, 0xff9ff3, 0xff8c69];
  [0.35, 0.85, 1.35, 1.75].forEach((y, row) => {
    part(new THREE.BoxGeometry(1.4, 0.05, 0.38), matWood, 'shelf', shelf).position.y = y;
    let x = -0.6;
    for (let i = 0; i < 7; i++) {
      const w = 0.07 + ((i * 7 + row) % 3) * 0.03;
      const h = 0.2 + ((i * 5 + row * 3) % 4) * 0.035;
      const b = part(new THREE.BoxGeometry(w, h, 0.22), M(bookCols[(i + row) % bookCols.length], 0.7), 'shelf', shelf);
      b.position.set(x + w / 2, y + h / 2 + 0.025, 0.02);
      x += w + 0.02;
    }
  });

  // ---------------- RUG ----------------
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.02, 40), M(0x5d6f8f, 0.95));
  rug.position.set(0, 0.008, 0.3); rug.receiveShadow = true;
  roomGroup.add(rug);
  const rug2 = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.022, 40), M(0xd9c7ae, 0.95));
  rug2.position.set(0, 0.01, 0.3); rug2.receiveShadow = true;
  roomGroup.add(rug2);

  // ---------------- PLANTS (swaying) ----------------
  const plants = [];
  function makePlant(x, z, scale) {
    const g = new THREE.Group();
    g.position.set(x, 0, z); g.scale.setScalar(scale);
    roomGroup.add(g);
    part(new THREE.CylinderGeometry(0.2, 0.15, 0.3, 12), matPot, 'decor', g).position.y = 0.15;
    const stem = part(new THREE.CylinderGeometry(0.025, 0.035, 0.5, 6), M(0x4a7c50), 'decor', g);
    stem.position.y = 0.55;
    const leaves = new THREE.Group();
    leaves.position.y = 0.75;
    g.add(leaves);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const leaf = part(new THREE.SphereGeometry(0.13, 8, 6), i % 2 ? matLeaf : matLeafDark, 'decor', leaves);
      leaf.position.set(Math.cos(a) * 0.2, 0.08 + (i % 3) * 0.1, Math.sin(a) * 0.2);
      leaf.scale.set(0.7, 1.6, 0.5);
      leaf.rotation.z = -Math.cos(a) * 0.6;
      leaf.rotation.x = Math.sin(a) * 0.6;
    }
    plants.push(leaves);
  }
  makePlant(-4.25, 2.7, 1.1);
  makePlant(4.0, -1.4, 1.0);
  makePlant(0.1, -3.6, 0.85);

  // hanging lamp with warm bulb
  const lampGroup = new THREE.Group();
  lampGroup.position.set(0, 3.2, 0.5);
  roomGroup.add(lampGroup);
  part(new THREE.CylinderGeometry(0.012, 0.012, 0.7, 6), matWoodDark, 'decor', lampGroup).position.y = -0.35;
  const hangingShade = part(new THREE.ConeGeometry(0.32, 0.3, 18, 1, true), M(0xe8c98a, 0.6, 0, { side: THREE.DoubleSide }), 'decor', lampGroup);
  hangingShade.position.y = -0.78;
  hangingShade.rotation.x = Math.PI;
  const bulb = part(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe9a8 }), 'decor', lampGroup);
  bulb.position.y = -0.86;

  // ---------------- TV / monitor (flickers) ----------------
  const tv = new THREE.Group();
  tv.position.set(2.6, 1.5, -4.55);
  roomGroup.add(tv);
  part(new THREE.BoxGeometry(1.35, 0.85, 0.1), matWoodDark, 'decor', tv);
  const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.7), matScreenOn);
  tvScreen.position.z = 0.06;
  tv.add(tvScreen);
  part(new THREE.BoxGeometry(0.1, 0.3, 0.08), matWoodDark, 'decor', tv).position.set(0, -0.55, 0);

  // floating dust motes
  const motes = [];
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), new THREE.MeshBasicMaterial({ color: 0xffe9b0, transparent: true, opacity: 0.35 }));
    m.position.set((Math.random() - 0.5) * 5, 0.6 + Math.random() * 2.2, (Math.random() - 0.5) * 4 + 0.3);
    m.userData.baseY = m.position.y;
    m.userData.phase = Math.random() * 7;
    scene.add(m);
    motes.push(m);
  }

  // ---------------- TOY ----------------
  const toy = new THREE.Group();
  toy.userData.part = 'toy';
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.05, 8, 20), matRed);
  ring.castShadow = true; ring.userData.part = 'toy'; toy.add(ring);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.2, 10), matWoodDark);
  stem.position.y = -0.18; stem.castShadow = true; stem.userData.part = 'toy'; toy.add(stem);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.05, 14), matWoodDark);
  base.position.y = -0.3; base.castShadow = true; base.userData.part = 'toy'; toy.add(base);
  toy.position.set(1.25, 0.35, 0.95);
  toy.scale.setScalar(1.15);
  roomGroup.add(toy);

  // ---------------- WEAPON RACK ( bonk tools: brick / pan / newspaper / squirts ) --------
  const weapons = {};      // name -> { group, home:Vector3, swingT }
  function makeWeapon(name, build, pos, yaw) {
    const g = new THREE.Group();
    g.position.set(pos.x, pos.y, pos.z);
    g.rotation.y = yaw || 0;
    g.userData.part = 'weapon:' + name;
    build(g);
    roomGroup.add(g);
    weapons[name] = { group: g, home: g.position.clone(), swingT: -1 };
    return g;
  }
  // brick
  makeWeapon('brick', (g) => {
    const b = part(new THREE.BoxGeometry(0.22, 0.09, 0.11), M(0xb05a4a, 0.9), 'weapon:brick', g);
    b.castShadow = true;
    for (let i = 0; i < 3; i++) {
      const hole = part(new THREE.CylinderGeometry(0.022, 0.022, 0.115, 8), M(0x8a4438, 0.9), 'weapon:brick', g);
      hole.rotation.z = Math.PI / 2;
      hole.position.set(-0.06 + i * 0.06, 0, 0);
    }
  }, { x: 3.62, y: 0.86, z: 0.35 }, -0.4);
  // frying pan
  makeWeapon('pan', (g) => {
    const p = part(new THREE.CylinderGeometry(0.14, 0.12, 0.045, 16), M(0x3d434f, 0.35, 0.65), 'weapon:pan', g);
    p.castShadow = true;
    const handle = part(new THREE.CylinderGeometry(0.02, 0.024, 0.17, 8), M(0x181a20, 0.5), 'weapon:pan', g);
    handle.position.set(0.21, 0, 0);
    handle.rotation.z = Math.PI / 2;
    const shine = part(new THREE.CylinderGeometry(0.09, 0.09, 0.048, 14), M(0x7d8797, 0.2, 0.8), 'weapon:pan', g);
    shine.position.y = 0.004;
  }, { x: 3.62, y: 1.06, z: 0.05 }, 0.2);
  // rolled newspaper
  makeWeapon('paper', (g) => {
    const roll = part(new THREE.CylinderGeometry(0.045, 0.045, 0.42, 10), M(0xefe9dc, 0.85), 'weapon:paper', g);
    roll.rotation.z = Math.PI / 2;
    roll.castShadow = true;
    const band = part(new THREE.CylinderGeometry(0.047, 0.047, 0.06, 10), M(0xd9534f, 0.6), 'weapon:paper', g);
    band.rotation.z = Math.PI / 2;
    band.position.x = 0.05;
  }, { x: 3.62, y: 0.86, z: -0.25 }, 0.1);
  // water gun
  makeWeapon('squirt', (g) => {
    const bodyM = part(new THREE.CapsuleGeometry(0.05, 0.16, 6, 10), M(0x4ba3e3, 0.4), 'weapon:squirt', g);
    bodyM.rotation.z = Math.PI / 2;
    bodyM.castShadow = true;
    const barrel = part(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 8), M(0x2d6da3, 0.4), 'weapon:squirt', g);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(0.2, 0.01, 0);
    const tank = part(new THREE.SphereGeometry(0.07, 10, 8), M(0x9fd8ff, 0.2, 0.1, { transparent: true, opacity: 0.8 }), 'weapon:squirt', g);
    tank.position.set(-0.02, 0.09, 0);
    const trigger = part(new THREE.BoxGeometry(0.02, 0.05, 0.03), M(0x22262e, 0.5), 'weapon:squirt', g);
    trigger.position.set(0.06, -0.06, 0);
  }, { x: 3.62, y: 1.24, z: 0.5 }, -0.1);
  // little weapon stand (a crate shelf on the wall)
  const rack = new THREE.Group();
  rack.position.set(3.62, 0, 0.15);
  roomGroup.add(rack);
  part(new THREE.BoxGeometry(0.34, 0.05, 1.0), matWood, 'decor', rack).position.y = 0.72;

  // ---------------- FOOD PROP ----------------
  const foodGroup = new THREE.Group();
  foodGroup.visible = false;
  roomGroup.add(foodGroup);
  const FM = {
    meat: M(0xb84a39, 0.55), bone: M(0xfff8e7, 0.4), pudding: M(0xffeaa7, 0.3),
    top: M(0xff6b81, 0.25), milk: M(0xffffff, 0.2), biscuit: M(0xe6b87d, 0.7)
  };
  function showFoodProp(type) {
    while (foodGroup.children.length) foodGroup.remove(foodGroup.children[0]);
    if (type === 'meat') {
      const steak = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.12, 6, 12), FM.meat);
      steak.rotation.z = Math.PI / 2; foodGroup.add(steak);
      const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8), FM.bone);
      bone.rotation.z = Math.PI / 2; foodGroup.add(bone);
    } else if (type === 'pudding') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.12, 16), FM.pudding);
      foodGroup.add(base);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.035, 16), FM.top);
      top.position.y = 0.07; foodGroup.add(top);
    } else if (type === 'milk') {
      foodGroup.add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.16, 16), FM.milk));
    } else {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.24, 12), FM.biscuit);
      b.rotation.z = Math.PI / 2; foodGroup.add(b);
    }
    foodGroup.visible = true;
  }
  function hideFoodProp() { foodGroup.visible = false; }

  // ---------------- WALL CLOCK (ticking) ----------------
  const clock = new THREE.Group();
  clock.position.set(-0.9, 2.75, -4.95);
  roomGroup.add(clock);
  part(new THREE.CylinderGeometry(0.26, 0.26, 0.05, 22), matWoodDark, 'clock', clock).rotation.x = Math.PI / 2;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.23, 22), M(0xf7f1e3, 0.5));
  face.position.z = 0.03;
  clock.add(face);
  for (let i = 0; i < 12; i++) {
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.045, 0.005), M(0x2c2a35, 0.5));
    const a = (i / 12) * Math.PI * 2;
    tick.position.set(Math.sin(a) * 0.19, Math.cos(a) * 0.19, 0.033);
    tick.rotation.z = -a;
    clock.add(tick);
  }
  const handH = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.14, 0.006), M(0x2c2a35));
  handH.position.z = 0.036;
  clock.add(handH);
  const handM = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.19, 0.006), M(0xd9534f, 0.5));
  handM.position.z = 0.037;
  clock.add(handM);

  // ---------------- DOORWAYS (door -> other rooms / outside) ----------------
  function makeLabelTexture(text, bg, fg) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, 512, 128);
    x.strokeStyle = fg; x.lineWidth = 6; x.strokeRect(6, 6, 500, 116);
    x.fillStyle = fg; x.font = 'bold 64px sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, 256, 70);
    return new THREE.CanvasTexture(c);
  }
  function addDoorway(x, z, yaw, label, partName) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    roomGroup.add(g);
    part(new THREE.BoxGeometry(1.6, 2.55, 0.14), M(0x3a4663, 0.9), partName, g).position.y = 1.275;
    part(new THREE.BoxGeometry(0.92, 2.1, 0.08), matWood, partName, g).position.set(0, 1.05, 0.09);
    part(new THREE.BoxGeometry(0.5, 0.9, 0.02), M(0x6f4a33, 0.7), partName, g).position.set(0, 1.3, 0.135);
    part(new THREE.BoxGeometry(0.1, 0.08, 0.1), matGold, partName, g).position.set(0.32, 1.0, 0.15);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.32, 0.34),
      new THREE.MeshBasicMaterial({ map: makeLabelTexture(label, '#1f2a44', '#ffe9a8'), transparent: true })
    );
    sign.position.set(0, 2.3, 0.085);
    sign.userData.part = partName;
    g.add(sign);
  }
  // front door on the right wall -> street; inner door on the left wall -> kitchen
  addDoorway(3.5, -1.4, -Math.PI / 2, '大门 → 街道', 'exit:street');
  addDoorway(-3.5, 1.9, Math.PI / 2, '里屋 → 厨房', 'exit:kitchen');

  // ---------------- LIGHTS ----------------
  const hemi = new THREE.HemisphereLight(0xffeede, 0x2c344d, 0.85);
  roomGroup.add(hemi);
  const dir = new THREE.DirectionalLight(0xfff1dc, 1.25);
  dir.position.set(3.2, 6.0, 4.2);
  dir.castShadow = true;
  dir.shadow.mapSize.width = 1024; dir.shadow.mapSize.height = 1024;
  dir.shadow.camera.near = 0.5; dir.shadow.camera.far = 18;
  dir.shadow.camera.left = -4.5; dir.shadow.camera.right = 4.5;
  dir.shadow.camera.top = 4.5; dir.shadow.camera.bottom = -4.5;
  dir.shadow.bias = -0.0008;
  roomGroup.add(dir);
  const rim = new THREE.DirectionalLight(0x8bb8ff, 0.5);
  rim.position.set(-3, 3, -3); roomGroup.add(rim);
  const lampLight = new THREE.PointLight(0xffa94d, 0.35, 7);
  lampLight.position.set(-2.0, 2.2, -2.0); roomGroup.add(lampLight);

  // ---------------- PARTICLES ----------------
  function makeTex(symbol, color) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    x.font = 'bold 82px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = color; x.fillText(symbol, 64, 70);
    return new THREE.CanvasTexture(c);
  }
  const textures = {
    heart: makeTex('♥', '#ff5c8a'), hit: makeTex('!', '#74b9ff'),
    star: makeTex('✦', '#ffeaa7'), zzz: makeTex('Z', '#a4c8ff')
  };
  const particles = [];
  function spawnParticles(kind, origin, count = 6) {
    const tex = textures[kind] || textures.star;
    for (let i = 0; i < count; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 1, depthWrite: false }));
      const spread = kind === 'zzz' ? 0.15 : 0.5;
      sp.position.set(origin.x + (Math.random() - 0.5) * spread * 2, origin.y + Math.random() * 0.3, origin.z + (Math.random() - 0.5) * spread);
      const bs = kind === 'zzz' ? 0.26 : 0.2 + Math.random() * 0.12;
      sp.scale.set(bs, bs, 1);
      scene.add(sp);
      particles.push({
        sprite: sp,
        vx: (Math.random() - 0.5) * (kind === 'hit' ? 1.6 : 0.4),
        vy: kind === 'zzz' ? 0.4 + Math.random() * 0.15 : 0.6 + Math.random() * 0.5,
        vz: (Math.random() - 0.5) * 0.4,
        life: 0, maxLife: kind === 'zzz' ? 2 : 1 + Math.random() * 0.4, baseScale: bs
      });
    }
  }

  // ---------------- CLICK MARKER ----------------
  const marker = new THREE.Mesh(
    new THREE.RingGeometry(0.14, 0.2, 24),
    new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
  );
  marker.rotation.x = -Math.PI / 2; marker.position.y = 0.02; marker.visible = false;
  scene.add(marker);
  let markerT = 0;
  function showMarker(x, z) {
    marker.position.set(x, 0.02, z); marker.visible = true; markerT = 0.9;
  }

  // Particles + tap marker live in the root scene so they keep animating while
  // the wolf is in another room/zone (game.js calls updateFx every frame).
  function updateFx(dt) {
    if (marker.visible) {
      markerT -= dt;
      const p = 1 - Math.max(0, markerT) / 0.9;
      marker.scale.setScalar(1 + p * 0.6);
      marker.material.opacity = Math.max(0, markerT / 0.9);
      if (markerT <= 0) marker.visible = false;
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        scene.remove(p.sprite); p.sprite.material.dispose(); particles.splice(i, 1); continue;
      }
      const pr = p.life / p.maxLife;
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * dt;
      p.sprite.position.z += p.vz * dt;
      p.sprite.material.opacity = 1 - pr * pr;
      const sc = p.baseScale * (1 + pr * 0.45);
      p.sprite.scale.set(sc, sc, 1);
    }
  }

  let nightMix = 0;
  function update(dt, elapsed, isSleeping) {
    const targetNight = isSleeping ? 1 : 0;
    nightMix += (targetNight - nightMix) * Math.min(1, dt * 2.2);

    hemi.intensity = 0.85 - nightMix * 0.5;
    dir.intensity = 1.25 - nightMix * 1.0;
    lampLight.intensity = 0.35 + nightMix * 1.5;
    lampShadeMat.emissiveIntensity = 0.35 + nightMix * 1.2;
    bulb.material.color.setHex(isSleeping ? 0xffcf72 : 0xffe9a8);

    const dayCol = new THREE.Color(0x9cd3ff), nightCol = new THREE.Color(0x16213e);
    windowGlassMat.color.copy(dayCol).lerp(nightCol, nightMix);
    const bgDay = new THREE.Color(0x232a3d), bgNight = new THREE.Color(0x0d101b);
    scene.background.copy(bgDay).lerp(bgNight, nightMix);

    // clouds slide by, stars twinkle at night
    clouds.forEach((cl, i) => {
      cl.position.x = ((cl.position.x + dt * (0.035 + i * 0.012) + 0.95) % 1.9) - 0.95;
      cl.visible = nightMix < 0.5;
    });
    stars.forEach((s, i) => {
      s.visible = nightMix > 0.5;
      s.scale.setScalar(0.7 + Math.sin(elapsed * 2 + i) * 0.3);
    });

    // hanging lamp sway
    lampGroup.rotation.z = Math.sin(elapsed * 0.9) * 0.035;
    // plants sway
    plants.forEach((pl, i) => {
      pl.rotation.z = Math.sin(elapsed * 1.1 + i) * 0.08;
      pl.rotation.x = Math.sin(elapsed * 0.7 + i * 2) * 0.05;
    });
    // TV channel flicker
    if (Math.random() < dt * 1.5) {
      tvScreen.material = Math.random() < 0.12 ? matScreen : matScreenOn;
    }
    tvScreen.material.color.setHex(Math.floor(elapsed * 2) % 5 === 0 ? 0x6fc4ff : 0x7fd8ff);
    // dust motes float
    motes.forEach((m) => {
      m.position.y = m.userData.baseY + Math.sin(elapsed * 0.6 + m.userData.phase) * 0.18;
      m.position.x += Math.sin(elapsed * 0.3 + m.userData.phase) * dt * 0.01;
    });

    // toy bob
    toy.position.y = 0.35 + Math.sin(elapsed * 2.2) * 0.02;
    toy.rotation.y = Math.sin(elapsed * 0.8) * 0.4;
    toy.rotation.z = Math.sin(elapsed * 2.6) * 0.06;

    // clock hands tick
    const nowD = new Date();
    handM.rotation.z = -(nowD.getMinutes() / 60) * Math.PI * 2;
    handH.rotation.z = -((nowD.getHours() % 12) / 12 + nowD.getMinutes() / 720) * Math.PI * 2;

    // weapon swing animations
    for (const name in weapons) {
      const w = weapons[name];
      if (w.swingT >= 0) {
        w.swingT += dt;
        const p = w.swingT / 0.55;
        if (p >= 1) {
          w.group.position.copy(w.home);
          w.group.rotation.set(0, w.group.rotation.y, 0);
          w.swingT = -1;
        } else {
          // fly toward +Z and shake, then return
          const e = Math.sin(p * Math.PI);
          w.group.position.z = w.home.z + e * 1.6;
          w.group.position.y = w.home.y + Math.sin(p * Math.PI * 2) * 0.18;
          w.group.rotation.z = Math.sin(p * Math.PI * 4) * 0.35;
        }
      } else {
        w.group.position.y = w.home.y + Math.sin(elapsed * 2 + w.home.z * 4) * 0.008;
      }
    }

    if (foodGroup.visible) {
      foodGroup.rotation.y = elapsed * 1.8;
      foodGroup.position.y = 0.78 + Math.sin(elapsed * 5) * 0.03;
    }
  }

  return {
    spawnParticles, showFoodProp, hideFoodProp, showMarker,
    foodGroup, toy, bed,
    bedWorld: bedLocalToWorld(0.05, 0.2),
    bedCenter: bedLocalToWorld(0, 0.15),
    bedAngle: BED.angle, pilePos: PILE,
    tablePos: { x: 2.9, z: 0.3 }, ROOM_SIZE, update,
    group: roomGroup, lights: { hemi, dir, rim, lampLight }, updateFx,
    swingWeapon(name) { const w = weapons[name]; if (w && w.swingT < 0) w.swingT = 0; }
  };
};
