// Extra zones: kitchen, study (inside the house) and the outdoor street with
// shops, NPCs, a car showroom and traffic. Living room lives in room.js.
// Everything is built from simple primitives (no external models/textures).
window.WolfZones = (function () {
  // ---------------- tiny builder helpers ----------------
  function M(color, opts) {
    return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.85, metalness: 0.04 }, opts || {}));
  }
  function basic(color, opts) {
    return new THREE.MeshBasicMaterial(Object.assign({ color }, opts || {}));
  }
  function mkMesh(parent, geo, mat, x, y, z, part, o) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (part) m.userData.part = part;
    o = o || {};
    if (o.rx) m.rotation.x = o.rx;
    if (o.ry) m.rotation.y = o.ry;
    if (o.rz) m.rotation.z = o.rz;
    if (o.scale !== undefined) {
      if (Array.isArray(o.scale)) m.scale.set(o.scale[0], o.scale[1], o.scale[2]);
      else m.scale.setScalar(o.scale);
    }
    m.castShadow = !!o.cast;
    m.receiveShadow = o.recv !== false;
    parent.add(m);
    return m;
  }
  function mkBox(parent, mat, w, h, d, x, y, z, part, o) {
    return mkMesh(parent, new THREE.BoxGeometry(w, h, d), mat, x, y, z, part, o);
  }
  function mkLabel(parent, text, w, h, x, y, z, ry, bg, fg, part) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 160;
    const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, 512, 160);
    g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(9, 9, 494, 142);
    g.fillStyle = fg; g.font = 'bold 68px sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 256, 86);
    const tex = new THREE.CanvasTexture(c);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true })
    );
    m.position.set(x, y, z);
    if (ry) m.rotation.y = ry;
    if (part) m.userData.part = part;
    parent.add(m);
    return m;
  }
  function tileTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#e9dfca'; x.fillRect(0, 0, 128, 128);
    x.fillStyle = '#d9caae'; x.fillRect(0, 0, 64, 64); x.fillRect(64, 64, 64, 64);
    x.strokeStyle = 'rgba(120,100,80,0.4)'; x.lineWidth = 3;
    x.strokeRect(0, 0, 64, 64); x.strokeRect(64, 0, 64, 64);
    x.strokeRect(0, 64, 64, 64); x.strokeRect(64, 64, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(9, 9);
    return t;
  }
  function woodTexture(base, dark) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = base; x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 5; i++) {
      const y = i * 26;
      x.fillStyle = i % 2 ? dark : base;
      x.fillRect(0, y, 128, 24);
      x.strokeStyle = 'rgba(40,24,14,0.5)'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(0, y + 24); x.lineTo(128, y + 24); x.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(6, 6);
    return t;
  }
  // small doorway panel used inside the house
  function addDoorway(parent, x, y, z, ry, label, part, accent) {
    const g = new THREE.Group();
    g.position.set(x || 0, y || 0, z || 0);
    if (ry) g.rotation.y = ry;
    parent.add(g);
    mkBox(g, M(accent || 0x3a4663, { roughness: 0.9 }), 1.5, 2.5, 0.14, 0, 1.25, 0, part);
    mkBox(g, M(0x8a6544, { roughness: 0.7 }), 0.88, 2.05, 0.09, 0, 1.02, 0.09, part);
    mkBox(g, M(0x5e4530, { roughness: 0.7 }), 0.5, 0.86, 0.02, 0, 1.28, 0.14, part);
    mkBox(g, M(0xe9c05e, { roughness: 0.3, metalness: 0.7 }), 0.09, 0.08, 0.1, 0.3, 0.98, 0.15, part);
    mkLabel(g, label, 1.28, 0.32, 0, 2.27, 0.09, 0, '#1f2a44', '#ffe9a8', part);
    return g;
  }
  function addLight(parent, kind, args, pos, shadow) {
    let l;
    if (kind === 'hemi') l = new THREE.HemisphereLight(args.sky, args.ground, args.intensity);
    else if (kind === 'dir') l = new THREE.DirectionalLight(args.color, args.intensity);
    else l = new THREE.PointLight(args.color, args.intensity, args.distance);
    l.position.set(pos[0], pos[1], pos[2]);
    if (shadow) {
      l.castShadow = true;
      l.shadow.mapSize.width = shadow.size; l.shadow.mapSize.height = shadow.size;
      l.shadow.camera.near = 0.5; l.shadow.camera.far = shadow.far || 26;
      l.shadow.camera.left = -shadow.extent; l.shadow.camera.right = shadow.extent;
      l.shadow.camera.top = shadow.extent; l.shadow.camera.bottom = -shadow.extent;
      l.shadow.bias = -0.0008;
    }
    parent.add(l);
    return l;
  }

  // =====================================================================
  // KITCHEN
  // =====================================================================
  function buildKitchen(scene) {
    const group = new THREE.Group();
    group.name = 'kitchen';
    group.visible = false;
    scene.add(group);
    const matWall = M(0xf0e4cf, { roughness: 0.92 });
    const matWain = M(0x9c8266, { roughness: 0.8 });
    const matWood = M(0x8a6544, { roughness: 0.7 });
    const matWoodDark = M(0x5e4530, { roughness: 0.7 });
    const matWhite = M(0xf7f2e8, { roughness: 0.55 });
    const matMetal = M(0xb9c1cd, { roughness: 0.3, metalness: 0.7 });
    const matDark = M(0x2a2e38, { roughness: 0.45, metalness: 0.35 });
    const matCream = M(0xfff8ec);

    // floor + walls
    mkMesh(group, new THREE.CircleGeometry(7.4, 44), M(0xffffff, { map: tileTexture(), roughness: 0.9 }), 0, -0.005, 0.4, null, { rx: -Math.PI / 2 });
    mkBox(group, matWall, 9.6, 3.5, 0.18, 0, 1.75, -3.95);
    mkBox(group, matWall, 0.18, 3.5, 8.4, -4.05, 1.75, -0.2);
    mkBox(group, matWall, 0.18, 3.5, 8.4, 4.05, 1.75, -0.2);
    mkBox(group, matWain, 9.5, 0.3, 0.06, 0, 0.15, -3.84);
    mkBox(group, matWain, 0.06, 0.3, 8.2, -3.94, 0.15, -0.2);
    mkBox(group, matWain, 0.06, 0.3, 8.2, 3.94, 0.15, -0.2);

    // counter along the back wall
    mkBox(group, matWhite, 4.4, 0.8, 0.8, -0.7, 0.4, -3.35, 'kitchen:counter', { cast: true });
    mkBox(group, matWood, 4.55, 0.08, 0.9, -0.7, 0.84, -3.35, 'kitchen:counter', { cast: true });
    for (let i = 0; i < 4; i++) {
      mkBox(group, M(0xe6dfd2, { roughness: 0.7 }), 0.07, 0.62, 0.02, -2.3 + i * 1.05, 0.42, -2.94, 'kitchen:counter');
      mkBox(group, matWoodDark, 0.16, 0.03, 0.03, -2.05 + i * 1.05, 0.58, -2.92, 'kitchen:counter');
    }
    // sink + faucet
    mkBox(group, matDark, 0.72, 0.05, 0.5, -1.75, 0.88, -3.3, 'kitchen:sink');
    mkMesh(group, new THREE.CylinderGeometry(0.03, 0.03, 0.3, 8), matMetal, -1.75, 1.04, -3.6, 'kitchen:sink');
    mkBox(group, matMetal, 0.14, 0.04, 0.04, -1.75, 1.18, -3.54, 'kitchen:sink');
    // dirty dishes pile (tap to wash)
    const dishCols = [0xffffff, 0xf3e9d2, 0xdfe9f2, 0xfff3dd];
    for (let i = 0; i < 5; i++) {
      mkMesh(group, new THREE.CylinderGeometry(0.15, 0.13, 0.035, 16), M(dishCols[i % 4], { roughness: 0.3 }),
        -0.8 + (i % 2) * 0.03, 0.9 + i * 0.036, -3.25 + (i % 2) * 0.04, 'kitchen:dishes', { cast: i === 4 });
    }
    mkMesh(group, new THREE.CylinderGeometry(0.07, 0.06, 0.13, 12), M(0x8fd0e8, { roughness: 0.3 }), -0.45, 0.96, -3.3, 'kitchen:dishes');
    // stove + pot
    mkBox(group, matDark, 0.85, 0.06, 0.62, 0.45, 0.9, -3.3, 'kitchen:stove');
    mkMesh(group, new THREE.TorusGeometry(0.13, 0.018, 6, 18), M(0x555b66), 0.26, 0.935, -3.3, 'kitchen:stove', { rx: Math.PI / 2 });
    mkMesh(group, new THREE.TorusGeometry(0.13, 0.018, 6, 18), M(0x555b66), 0.64, 0.935, -3.3, 'kitchen:stove', { rx: Math.PI / 2 });
    const potMat = M(0xc3cad6, { roughness: 0.32, metalness: 0.7 });
    mkMesh(group, new THREE.CylinderGeometry(0.2, 0.18, 0.22, 18), potMat, 0.3, 1.06, -3.3, 'kitchen:stove', { cast: true });
    mkMesh(group, new THREE.CylinderGeometry(0.21, 0.21, 0.03, 18), potMat, 0.3, 1.19, -3.3, 'kitchen:stove');
    mkMesh(group, new THREE.SphereGeometry(0.035, 8, 8), matDark, 0.3, 1.23, -3.3, 'kitchen:stove');
    mkBox(group, matDark, 0.28, 0.035, 0.04, 0.1, 1.13, -3.3, 'kitchen:stove');
    // range hood
    mkBox(group, matMetal, 1.0, 0.16, 0.62, 0.45, 2.25, -3.4, 'decor');
    mkMesh(group, new THREE.CylinderGeometry(0.13, 0.13, 0.75, 10), matMetal, 0.45, 2.7, -3.55, 'decor');
    // steam puffs from the pot
    const steam = [];
    for (let i = 0; i < 4; i++) {
      const s = mkMesh(group, new THREE.SphereGeometry(0.07, 8, 6), basic(0xffffff, { transparent: true, opacity: 0.3 }),
        0.3, 1.3, -3.3, 'decor', { recv: false });
      s.userData.phase = i / 4;
      steam.push(s);
    }
    // fridge
    mkBox(group, M(0xdff0f0, { roughness: 0.45, metalness: 0.1 }), 1.0, 1.95, 0.8, -2.65, 0.975, -3.45, 'kitchen:fridge', { cast: true });
    const fridgeDoor = M(0xeef7f7, { roughness: 0.4, metalness: 0.1 });
    mkBox(group, fridgeDoor, 0.94, 0.88, 0.05, -2.65, 1.46, -3.03, 'kitchen:fridge');
    mkBox(group, fridgeDoor, 0.94, 0.78, 0.05, -2.65, 0.59, -3.03, 'kitchen:fridge');
    mkBox(group, matMetal, 0.05, 0.32, 0.06, -2.25, 1.42, -2.99, 'kitchen:fridge');
    mkBox(group, matMetal, 0.05, 0.26, 0.06, -2.25, 0.6, -2.99, 'kitchen:fridge');
    [0xff8a80, 0xffd54f, 0x80cbc4, 0x90caf9].forEach((c, i) => {
      mkBox(group, M(c, { roughness: 0.7 }), 0.07, 0.07, 0.02, -2.92 + i * 0.13, 1.75, -2.99, 'kitchen:fridge');
    });
    mkLabel(group, '冰箱', 0.5, 0.16, -2.65, 1.9, -2.985, 0, '#3c5a72', '#eaf6ff', 'kitchen:fridge');

    // pantry shelves on the left wall
    const shelf = new THREE.Group();
    shelf.position.set(-3.6, 0, -1.15);
    shelf.rotation.y = Math.PI / 2;
    group.add(shelf);
    mkBox(shelf, matWoodDark, 1.35, 2.0, 0.08, 0, 1.0, -0.2, 'kitchen:pantry');
    [-0.66, 0.66].forEach((sx) => mkBox(shelf, matWood, 0.08, 2.0, 0.4, sx, 1.0, 0, 'kitchen:pantry'));
    [0.35, 0.82, 1.3, 1.78].forEach((sy) => mkBox(shelf, matWood, 1.3, 0.05, 0.4, 0, sy, 0, 'kitchen:pantry'));
    const jarCols = [0xe9c46a, 0xe76f51, 0x8ab17d, 0xf4a261, 0xbc6c25, 0x7fb3d5];
    [0.42, 0.89, 1.37, 1.85].forEach((sy, row) => {
      for (let i = 0; i < 4 - (row % 2); i++) {
        const c = jarCols[(row * 3 + i) % jarCols.length];
        const jx = -0.42 + i * 0.26;
        mkMesh(shelf, new THREE.CylinderGeometry(0.075, 0.075, 0.2, 10), M(c, { roughness: 0.4 }), jx, sy + 0.13, 0.04, 'kitchen:pantry');
        mkMesh(shelf, new THREE.CylinderGeometry(0.08, 0.08, 0.035, 10), M(0x6b4a33, { roughness: 0.6 }), jx, sy + 0.25, 0.04, 'kitchen:pantry');
      }
    });

    // dining table + stools
    const tg = new THREE.Group();
    tg.position.set(0.7, 0, 0.95);
    group.add(tg);
    mkMesh(tg, new THREE.CylinderGeometry(0.66, 0.66, 0.07, 24), matWood, 0, 0.78, 0, 'kitchen:table', { cast: true });
    mkMesh(tg, new THREE.CylinderGeometry(0.07, 0.14, 0.74, 12), matWoodDark, 0, 0.38, 0, 'kitchen:table');
    mkMesh(tg, new THREE.CylinderGeometry(0.16, 0.1, 0.04, 16), M(0xff8a80, { roughness: 0.6 }), -0.1, 0.84, 0.05, 'kitchen:table');
    mkMesh(tg, new THREE.CylinderGeometry(0.05, 0.045, 0.12, 12), matWhite, 0.18, 0.88, -0.08, 'kitchen:table');
    [[0.95, 0.1], [-0.2, 0.92]].forEach(([sx, sz]) => {
      mkMesh(tg, new THREE.CylinderGeometry(0.19, 0.19, 0.06, 16), M(0xc77d6b, { roughness: 0.7 }), sx, 0.36, sz, 'kitchen:table', { cast: true });
      mkMesh(tg, new THREE.CylinderGeometry(0.045, 0.06, 0.33, 10), matWoodDark, sx, 0.17, sz, 'kitchen:table');
    });

    // trash bin
    const trash = new THREE.Group();
    trash.position.set(-1.2, 0, 1.95);
    group.add(trash);
    mkMesh(trash, new THREE.CylinderGeometry(0.25, 0.21, 0.58, 16), M(0x8d98a5, { roughness: 0.5, metalness: 0.3 }), 0, 0.29, 0, 'kitchen:trash', { cast: true });
    mkMesh(trash, new THREE.CylinderGeometry(0.28, 0.28, 0.07, 16), M(0x6b7684, { roughness: 0.5, metalness: 0.3 }), 0, 0.62, 0, 'kitchen:trash');
    mkMesh(trash, new THREE.SphereGeometry(0.05, 8, 8), matDark, 0, 0.68, 0, 'kitchen:trash');
    mkLabel(trash, '垃圾', 0.32, 0.11, 0, 0.36, 0.22, 0, '#3b434d', '#e9eef5', 'kitchen:trash');

    // wall decor: shelf with mugs
    const mugShelf = new THREE.Group();
    mugShelf.position.set(0.45, 1.7, -3.82);
    group.add(mugShelf);
    mkBox(mugShelf, matWood, 2.4, 0.05, 0.22, 0, 0, 0, 'decor');
    [0xd9534f, 0x4b6584, 0xf6b93b, 0x55efc4, 0xa29bfe, 0xff9ff3].forEach((c, i) => {
      mkMesh(mugShelf, new THREE.CylinderGeometry(0.075, 0.065, 0.15, 12), M(c, { roughness: 0.45 }), -0.95 + i * 0.38, 0.115, 0, 'decor');
    });
    // window on the right wall
    mkBox(group, matWood, 0.1, 1.3, 1.3, 3.95, 2.15, -1.7, 'decor');
    mkMesh(group, new THREE.PlaneGeometry(1.1, 1.1), basic(0xa8dcff), 3.88, 2.15, -1.7, 'decor', { ry: -Math.PI / 2, recv: false });
    mkBox(group, matWoodDark, 0.08, 1.1, 0.06, 3.84, 2.15, -1.7, 'decor', { ry: 0 });

    // doorways: living room (left wall) and study (right wall)
    addDoorway(group, -3.1, 0, 1.35, Math.PI / 2, '→ 客厅', 'exit:living', 0x3a4663);
    addDoorway(group, 3.1, 0, 0.4, -Math.PI / 2, '→ 书房', 'exit:study', 0x2e3a52);

    // lights
    addLight(group, 'hemi', { sky: 0xfff4e4, ground: 0x50463c, intensity: 0.9 }, [0, 3, 0]);
    addLight(group, 'dir', { color: 0xfff1da, intensity: 1.1 }, [2.6, 5.6, 4.6], { size: 512, extent: 5, far: 20 });
    addLight(group, 'point', { color: 0xffc078, intensity: 0.45, distance: 6 }, [0.7, 2.3, 0.9]);

    function update(dt, elapsed) {
      steam.forEach((s, i) => {
        const f = (elapsed * 0.3 + s.userData.phase) % 1;
        s.position.y = 1.28 + f * 0.8;
        s.position.x = 0.3 + Math.sin(elapsed * 2 + i * 2) * 0.07;
        const sc = 0.6 + f * 1.6;
        s.scale.set(sc, sc, sc);
        s.material.opacity = 0.32 * (1 - f);
      });
    }
    return {
      id: 'kitchen', name: '厨房', emoji: '🍳',
      group, bounds: { minX: -2.6, maxX: 2.6, minZ: -2.6, maxZ: 2.6 },
      solids: [
        { x: 0.7, z: 0.95, r: 0.9 },
        { x: -1.2, z: 1.95, r: 0.36 },
        { x: -3.1, z: 1.35, r: 0.5 },
        { x: 3.1, z: 0.4, r: 0.5 }
      ],
      spawn: { x: 1.85, z: 2.0, yaw: 0 },
      baseRadius: 4.6, phi: 1.2, background: 0x2a2b33, fogColor: 0x2a2b33, fogDensity: 0.028,
      update
    };
  }

  // =====================================================================
  // STUDY
  // =====================================================================
  function buildStudy(scene) {
    const group = new THREE.Group();
    group.name = 'study';
    group.visible = false;
    scene.add(group);
    const matWall = M(0x2e3a52, { roughness: 0.92 });
    const matWain = M(0x44506c, { roughness: 0.85 });
    const matWood = M(0x6b4a33, { roughness: 0.7 });
    const matWoodDark = M(0x4e3626, { roughness: 0.7 });
    const matNavy = M(0x2a3858, { roughness: 0.8 });

    mkMesh(group, new THREE.CircleGeometry(7.0, 44),
      M(0xffffff, { map: woodTexture('#8a6547', '#7d5a3e'), roughness: 0.82 }), 0, -0.005, 0.3, null, { rx: -Math.PI / 2 });
    mkBox(group, matWall, 9.2, 3.5, 0.18, 0, 1.75, -3.85);
    mkBox(group, matWall, 0.18, 3.5, 8.2, -3.95, 1.75, -0.2);
    mkBox(group, matWall, 0.18, 3.5, 8.2, 3.95, 1.75, -0.2);
    mkBox(group, matWain, 9.1, 0.9, 0.06, 0, 0.45, -3.74);
    mkBox(group, matWain, 0.06, 0.9, 8.0, -3.84, 0.45, -0.2);
    mkBox(group, matWain, 0.06, 0.9, 8.0, 3.84, 0.45, -0.2);
    // rug
    mkMesh(group, new THREE.CylinderGeometry(1.5, 1.5, 0.02, 36), M(0x8a4a4a, { roughness: 0.95 }), 0.5, 0.008, 1.2, 'decor');
    mkMesh(group, new THREE.CylinderGeometry(1.15, 1.15, 0.022, 36), M(0xd9c7ae, { roughness: 0.95 }), 0.5, 0.012, 1.2, 'decor');

    // desk + computer
    const desk = new THREE.Group();
    desk.position.set(0.3, 0, -2.95);
    group.add(desk);
    mkBox(desk, matWood, 2.3, 0.09, 0.9, 0, 0.78, 0, 'study:desk', { cast: true });
    mkBox(desk, matWoodDark, 0.08, 0.75, 0.82, -1.05, 0.38, 0, 'study:desk');
    mkBox(desk, matWoodDark, 0.08, 0.75, 0.82, 1.05, 0.38, 0, 'study:desk');
    mkBox(desk, matWoodDark, 0.72, 0.5, 0.7, 0.66, 0.5, 0, 'study:desk');
    mkBox(desk, matMetalGrey(), 0.16, 0.02, 0.02, 0.66, 0.58, 0.36, 'study:desk');
    mkBox(desk, matMetalGrey(), 0.16, 0.02, 0.02, 0.66, 0.42, 0.36, 'study:desk');
    // monitor
    mkBox(desk, matDarkMat(), 0.16, 0.2, 0.16, 0.2, 0.92, -0.28, 'study:desk');
    mkBox(desk, matDarkMat(), 1.0, 0.66, 0.07, 0.2, 1.42, -0.3, 'study:desk', { cast: true });
    const screenMat = basic(0x7fd8ff);
    mkMesh(desk, new THREE.PlaneGeometry(0.88, 0.54), screenMat, 0.2, 1.42, -0.26, 'study:desk', { recv: false });
    mkBox(desk, M(0x22262e), 0.62, 0.025, 0.2, 0.2, 0.84, 0.14, 'study:desk');
    // papers pile (the colleagues' reports)
    mkBox(desk, M(0xf6f1e3, { roughness: 0.8 }), 0.36, 0.1, 0.28, 0.82, 0.88, 0.1, 'study:files', { ry: 0.2, cast: true });
    mkBox(desk, M(0xfff7e2, { roughness: 0.8 }), 0.34, 0.035, 0.26, 0.8, 0.945, 0.1, 'study:files', { ry: -0.15 });
    mkBox(desk, M(0xff8a80, { roughness: 0.7 }), 0.07, 0.06, 0.03, 0.88, 0.98, 0.16, 'study:files');
    // mug + desk lamp
    mkMesh(desk, new THREE.CylinderGeometry(0.07, 0.06, 0.15, 12), M(0xd9534f, { roughness: 0.4 }), -0.52, 0.9, 0.12, 'study:desk');
    mkMesh(desk, new THREE.CylinderGeometry(0.11, 0.13, 0.03, 14), matDarkMat(), -0.78, 0.84, -0.05, 'study:desk');
    const lampArm = mkMesh(desk, new THREE.CylinderGeometry(0.018, 0.018, 0.5, 6), matDarkMat(), -0.78, 1.08, -0.05, 'study:desk', { rz: 0.25 });
    const shade = mkMesh(desk, new THREE.ConeGeometry(0.15, 0.2, 14, 1, true), M(0xffe4b5, { roughness: 0.6, side: THREE.DoubleSide, emissive: 0xffa94d, emissiveIntensity: 0.5 }),
      -0.72, 1.34, 0.02, 'study:desk');
    shade.rotation.x = Math.PI;
    // chair
    const chair = new THREE.Group();
    chair.position.set(0.3, 0, -1.95);
    group.add(chair);
    mkBox(chair, matNavy, 0.56, 0.09, 0.52, 0, 0.45, 0, 'study:chair', { cast: true });
    mkBox(chair, matNavy, 0.56, 0.6, 0.08, 0, 0.78, -0.24, 'study:chair');
    mkMesh(chair, new THREE.CylinderGeometry(0.05, 0.08, 0.42, 10), matDarkMat(), 0, 0.22, 0, 'study:chair');
    mkMesh(chair, new THREE.CylinderGeometry(0.3, 0.3, 0.04, 14), matDarkMat(), 0, 0.03, 0, 'study:chair');

    // bookshelf on the right wall
    const shelf = new THREE.Group();
    shelf.position.set(3.45, 0, -1.45);
    shelf.rotation.y = -Math.PI / 2;
    group.add(shelf);
    mkBox(shelf, matWoodDark, 1.6, 2.1, 0.08, 0, 1.05, -0.2, 'study:books');
    [-0.76, 0.76].forEach((sx) => mkBox(shelf, matWood, 0.08, 2.1, 0.4, sx, 1.05, 0, 'study:books'));
    [0.3, 0.8, 1.3, 1.8, 2.1].forEach((sy) => mkBox(shelf, matWood, 1.5, 0.05, 0.4, 0, sy, 0, 'study:books'));
    const bookCols = [0xd9534f, 0x4b6584, 0xf6b93b, 0x55efc4, 0xa29bfe, 0xff9ff3, 0xff8c69, 0xffd166];
    [0.35, 0.85, 1.35, 1.85].forEach((sy, row) => {
      let bx = -0.62;
      for (let i = 0; i < 6; i++) {
        const bw = 0.08 + ((i * 7 + row) % 3) * 0.025;
        const bh = 0.24 + ((i * 5 + row) % 4) * 0.04;
        const left = bx + bw / 2 > 0.64;
        if (!left) {
          mkBox(shelf, M(bookCols[(i + row * 2) % bookCols.length], { roughness: 0.7 }), bw, bh, 0.24, bx + bw / 2, sy + bh / 2 + 0.03, 0.02, 'study:books');
        }
        bx += bw + 0.025;
      }
    });

    // phone + side cabinet (left back)
    const cab = new THREE.Group();
    cab.position.set(-2.65, 0, -2.95);
    group.add(cab);
    mkBox(cab, matWood, 0.8, 0.72, 0.55, 0, 0.36, 0, 'study:phone', { cast: true });
    mkBox(cab, matWoodDark, 0.72, 0.06, 0.02, 0, 0.5, 0.285, 'study:phone');
    mkBox(cab, matDarkMat(), 0.34, 0.08, 0.24, 0, 0.76, 0, 'study:phone', { cast: true });
    const handset = mkMesh(cab, new THREE.CapsuleGeometry(0.045, 0.26, 6, 10), M(0x2d2f36, { roughness: 0.5 }), 0, 0.84, 0, 'study:phone', { rz: Math.PI / 2 });
    const phoneLed = mkMesh(cab, new THREE.SphereGeometry(0.03, 8, 8), basic(0xff6b6b), 0.13, 0.81, 0.09, 'study:phone', { recv: false });
    // coin jar on wall shelf (left wall)
    const jarShelf = new THREE.Group();
    jarShelf.position.set(-3.45, 0, 0.1);
    jarShelf.rotation.y = Math.PI / 2;
    group.add(jarShelf);
    mkBox(jarShelf, matWood, 1.15, 0.06, 0.3, 0, 1.35, 0, 'study:jar');
    mkBox(jarShelf, matWoodDark, 0.08, 0.3, 0.22, -0.45, 1.2, -0.04, 'study:jar');
    mkBox(jarShelf, matWoodDark, 0.08, 0.3, 0.22, 0.45, 1.2, -0.04, 'study:jar');
    const jarMat = M(0xbfe7f2, { roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.55 });
    mkMesh(jarShelf, new THREE.CylinderGeometry(0.14, 0.14, 0.32, 16), jarMat, 0, 1.55, 0, 'study:jar');
    mkMesh(jarShelf, new THREE.CylinderGeometry(0.155, 0.155, 0.04, 16), M(0xe9c05e, { roughness: 0.3, metalness: 0.75 }), 0, 1.72, 0, 'study:jar');
    for (let i = 0; i < 6; i++) {
      mkMesh(jarShelf, new THREE.CylinderGeometry(0.035, 0.035, 0.012, 8), M(0xf6c445, { roughness: 0.3, metalness: 0.8, emissive: 0x5a4000, emissiveIntensity: 0.25 }),
        -0.05 + (i % 3) * 0.05, 1.44 + Math.floor(i / 3) * 0.04, (i % 2) * 0.04 - 0.02, 'study:jar');
    }
    // bean bag / cushion
    const cushion = mkMesh(group, new THREE.SphereGeometry(0.6, 20, 14), M(0xc77d6b, { roughness: 0.95 }), 1.6, 0.3, 1.6, 'study:cushion', { cast: true });
    cushion.scale.set(1.15, 0.55, 1.15);
    mkMesh(group, new THREE.SphereGeometry(0.22, 12, 10), M(0xf3d9b1, { roughness: 0.9 }), 1.6, 0.58, 1.6, 'study:cushion', { scale: [1.2, 0.5, 1.2] });

    // cork board with duty roster
    mkBox(group, matWoodDark, 1.5, 1.05, 0.06, 1.85, 2.35, -3.7, 'decor');
    mkMesh(group, new THREE.PlaneGeometry(1.36, 0.9), M(0xe6cfa8, { roughness: 0.9 }), 1.85, 2.35, -3.66, 'decor');
    [[1.45, 2.5, 0xfff7e2], [2.1, 2.35, 0xbfe3ff], [1.75, 2.05, 0xffe0a3], [2.3, 2.6, 0xffb3c1]].forEach(([px, py, c]) => {
      mkMesh(group, new THREE.PlaneGeometry(0.3, 0.38), M(c, { roughness: 0.9 }), px, py, -3.65, 'decor', { rz: (px * 3) % 0.2 - 0.1 });
    });
    // wall clock
    const clock = new THREE.Group();
    clock.position.set(-1.5, 2.6, -3.75);
    group.add(clock);
    mkMesh(clock, new THREE.CylinderGeometry(0.24, 0.24, 0.05, 20), matWoodDark, 0, 0, 0, 'decor', { rx: Math.PI / 2 });
    mkMesh(clock, new THREE.CircleGeometry(0.2, 20), M(0xf7f1e3, { roughness: 0.5 }), 0, 0, 0.03, 'decor');
    const handLong = mkBox(clock, matDarkMat(), 0.016, 0.16, 0.006, 0, 0.06, 0.034, 'decor');
    const handShort = mkBox(clock, matDarkMat(), 0.022, 0.11, 0.006, 0, 0.04, 0.036, 'decor');

    // doorway to the kitchen (left wall)
    addDoorway(group, -3.0, 0, 1.45, Math.PI / 2, '→ 厨房', 'exit:kitchen', 0x2e3a52);

    // lights
    addLight(group, 'hemi', { sky: 0xffe9d2, ground: 0x1e2438, intensity: 0.7 }, [0, 3, 0]);
    addLight(group, 'dir', { color: 0xfff0d8, intensity: 0.85 }, [2.2, 5.2, 4.2], { size: 512, extent: 5, far: 20 });
    const deskLight = addLight(group, 'point', { color: 0xffc078, intensity: 0.9, distance: 5.5 }, [-0.4, 1.75, -2.6]);
    addLight(group, 'point', { color: 0x7fd8ff, intensity: 0.35, distance: 3.5 }, [0.5, 1.5, -2.7]);

    function matMetalGrey() { return M(0xb9c1cd, { roughness: 0.35, metalness: 0.7 }); }
    function matDarkMat() { return M(0x22262e, { roughness: 0.45, metalness: 0.3 }); }

    function update(dt, elapsed) {
      // monitor flicker
      screenMat.color.setHex(Math.floor(elapsed * 2.5) % 6 === 0 ? 0x6fc4ff : 0x7fd8ff);
      // phone LED blinks (he's nervous someone will call)
      phoneLed.material.color.setHex(Math.sin(elapsed * 5) > 0.6 ? 0xff9d9d : 0x8a2a2a);
      // clock hands
      const nowD = new Date();
      handLong.rotation.z = -(nowD.getMinutes() / 60) * Math.PI * 2;
      handShort.rotation.z = -((nowD.getHours() % 12) / 12 + nowD.getMinutes() / 720) * Math.PI * 2;
      // desk lamp gentle flicker
      deskLight.intensity = 0.85 + Math.sin(elapsed * 7) * 0.05;
    }
    return {
      id: 'study', name: '书房', emoji: '📚',
      group, bounds: { minX: -2.5, maxX: 2.5, minZ: -2.5, maxZ: 2.5 },
      solids: [
        { x: 0.3, z: -2.95, r: 1.22 },
        { x: 0.3, z: -1.95, r: 0.4 },
        { x: 3.1, z: -1.45, r: 0.85 },
        { x: -2.65, z: -2.95, r: 0.55 },
        { x: 1.6, z: 1.6, r: 0.6 },
        { x: -3.0, z: 1.45, r: 0.5 }
      ],
      spawn: { x: 0.6, z: 1.25, yaw: 0 },
      baseRadius: 4.5, phi: 1.2, background: 0x1c2233, fogColor: 0x1c2233, fogDensity: 0.028,
      update
    };
  }

  // =====================================================================
  // CARS
  // =====================================================================
  function makeCar(bodyColor, opts) {
    opts = opts || {};
    const g = new THREE.Group();
    const part = opts.part || null;
    const paint = M(bodyColor, { roughness: 0.35, metalness: 0.45 });
    const glass = M(0x9fd3ff, { roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.6 });
    const tire = M(0x1b1d22, { roughness: 0.9 });
    const chrome = M(0xd3d9e2, { roughness: 0.25, metalness: 0.85 });
    const lampMat = basic(0xfff2b0);
    const tailMat = basic(0xff5a4a);
    const dark = M(0x3b3f4a, { roughness: 0.9 });

    mkBox(g, paint, 0.98, 0.42, 2.1, 0, 0.44, 0, part, { cast: true });
    mkBox(g, paint, 0.9, 0.14, 0.52, 0, 0.68, 0.78, part);
    mkBox(g, paint, 0.9, 0.12, 0.38, 0, 0.68, -0.84, part);
    mkBox(g, paint, 0.07, 0.34, 1.0, 0.41, 0.8, -0.15, part);
    mkBox(g, paint, 0.07, 0.34, 1.0, -0.41, 0.8, -0.15, part);
    mkBox(g, paint, 0.82, 0.34, 0.07, 0, 0.8, -0.68, part);
    // windshield + frame (open top convertible so he can sit in it)
    mkMesh(g, new THREE.PlaneGeometry(0.78, 0.34), glass, 0, 0.86, 0.36, part, { rx: -0.35 });
    mkBox(g, chrome, 0.84, 0.045, 0.045, 0, 1.03, 0.42, part);
    mkBox(g, chrome, 0.045, 0.36, 0.045, 0.41, 0.86, 0.42, part);
    mkBox(g, chrome, 0.045, 0.36, 0.045, -0.41, 0.86, 0.42, part);
    // seats
    mkBox(g, dark, 0.72, 0.14, 0.5, 0, 0.63, -0.2, part);
    mkBox(g, dark, 0.72, 0.36, 0.1, 0, 0.8, -0.47, part);
    mkMesh(g, new THREE.TorusGeometry(0.12, 0.025, 6, 14), M(0x262a33), 0, 0.88, 0.17, part, { rx: -0.9 });
    mkMesh(g, new THREE.CylinderGeometry(0.025, 0.03, 0.3, 8), M(0x262a33), 0, 0.78, 0.3, part, { rx: 0.6 });
    // wheels
    [[0.46, 0.72], [-0.46, 0.72], [0.46, -0.7], [-0.46, -0.7]].forEach(([wx, wz]) => {
      mkMesh(g, new THREE.CylinderGeometry(0.24, 0.24, 0.16, 14), tire, wx, 0.24, wz, part, { rz: Math.PI / 2, cast: true });
      mkMesh(g, new THREE.CylinderGeometry(0.11, 0.11, 0.17, 10), chrome, wx, 0.24, wz, part, { rz: Math.PI / 2 });
    });
    mkBox(g, chrome, 1.0, 0.09, 0.1, 0, 0.28, 1.06, part);
    mkBox(g, chrome, 1.0, 0.09, 0.1, 0, 0.28, -1.06, part);
    mkMesh(g, new THREE.SphereGeometry(0.08, 8, 8), lampMat, 0.3, 0.5, 1.04, part, { scale: [1, 0.8, 0.5] });
    mkMesh(g, new THREE.SphereGeometry(0.08, 8, 8), lampMat, -0.3, 0.5, 1.04, part, { scale: [1, 0.8, 0.5] });
    mkBox(g, tailMat, 0.2, 0.09, 0.05, 0.3, 0.51, -1.06, part);
    mkBox(g, tailMat, 0.2, 0.09, 0.05, -0.3, 0.51, -1.06, part);
    mkBox(g, M(0xffffff, { roughness: 0.5 }), 0.36, 0.11, 0.03, 0, 0.36, 1.115, part);
    // roof light bar (police car)
    const bar = new THREE.Group();
    mkBox(bar, basic(0xff4444), 0.22, 0.09, 0.16, 0.14, 1.12, 0.43);
    mkBox(bar, basic(0x4488ff), 0.22, 0.09, 0.16, -0.14, 1.12, 0.43);
    bar.visible = !!opts.police;
    g.add(bar);
    return { group: g, paint, glass, bar };
  }

  // =====================================================================
  // STREET
  // =====================================================================
  function buildStreet(scene) {
    const group = new THREE.Group();
    group.name = 'street';
    group.visible = false;
    scene.add(group);
    const street = group;

    // --- ground: sidewalk, road, curbs, markings ---
    mkBox(street, M(0xc9c2b4, { roughness: 0.95 }), 24, 0.2, 4.6, 0, -0.1, -1.65);
    mkBox(street, M(0xc4bdaf, { roughness: 0.95 }), 24, 0.2, 1.65, 0, -0.1, 3.98);
    mkBox(street, M(0x4a4e57, { roughness: 0.9 }), 24, 0.06, 2.55, 0, -0.025, 1.875, 'decor');
    mkBox(street, M(0xd9d4c8), 24, 0.1, 0.14, 0, 0.0, 0.6);
    mkBox(street, M(0xd9d4c8), 24, 0.1, 0.14, 0, 0.0, 3.15);
    for (let i = 0; i < 8; i++) {
      mkBox(street, basic(0xf2e9c9), 0.9, 0.02, 0.1, -9.5 + i * 2.6, 0.012, 1.875, 'decor');
    }
    for (let i = 0; i < 7; i++) {
      mkBox(street, basic(0xf5f5f0), 0.24, 0.02, 2.3, -4.4 + i * 0.42, 0.014, 1.875, 'decor');
    }
    // a couple of manholes
    mkMesh(street, new THREE.CylinderGeometry(0.26, 0.26, 0.02, 16), M(0x3a3d44, { roughness: 0.7, metalness: 0.4 }), 5.6, 0.02, 2.2, 'decor');
    mkMesh(street, new THREE.CylinderGeometry(0.2, 0.2, 0.02, 16), M(0x3a3d44, { roughness: 0.7, metalness: 0.4 }), -7.8, 0.02, 1.5, 'decor');

    // --- clouds high above the shops ---
    const clouds = [];
    [[-8, 6.5, -11], [-2, 7.3, -13], [5, 6.8, -12], [10, 7.2, -11]].forEach(([cx, cy, cz], ci) => {
      const cl = new THREE.Group();
      cl.position.set(cx, cy, cz);
      for (let j = 0; j < 4; j++) {
        mkMesh(cl, new THREE.SphereGeometry(0.8 + (j % 2) * 0.35, 10, 8), basic(0xffffff, { transparent: true, opacity: 0.9 }),
          (j - 1.5) * 0.85, (j % 2) * 0.3, 0, 'decor', { scale: [1.3, 0.7, 0.9], recv: false });
      }
      cl.userData.speed = 0.15 + ci * 0.05;
      street.add(cl);
      clouds.push(cl);
    });

    // --- generic storefront ---
    const matFrame = M(0x343a46, { roughness: 0.6 });
    function storefront(o) {
      const zc = -4.75, depth = 1.9, front = zc + depth / 2; // -3.8
      mkBox(street, M(o.body, { roughness: 0.9 }), o.w, o.h, depth, o.x, o.h / 2, zc, 'decor', { cast: true });
      mkBox(street, M(o.roof, { roughness: 0.7 }), o.w + 0.18, 0.18, depth + 0.18, o.x, o.h + 0.09, zc, 'decor');
      // plinth
      mkBox(street, M(0x8d8779, { roughness: 0.9 }), o.w, 0.18, depth + 0.04, o.x, 0.09, zc, 'decor');
      // awning + stripes
      const awnW = o.w * 0.96;
      mkBox(street, M(o.accent, { roughness: 0.8 }), awnW, 0.1, 0.6, o.x, 1.9, front + 0.24, 'decor', { cast: true });
      const nStripes = 6;
      for (let i = 0; i < nStripes; i += 2) {
        mkBox(street, M(0xfff6e6, { roughness: 0.8 }), awnW / nStripes, 0.105, 0.605, o.x - awnW / 2 + (i + 0.5) * (awnW / nStripes), 1.9, front + 0.24, 'decor');
      }
      // sign (kept above the awning even on shorter shops)
      const signY = Math.max(o.h - 0.42, 2.3);
      // sign & window share the door's interaction target, so tapping anywhere on the
      // storefront (or the house front) works on a small phone screen
      mkBox(street, matFrame, Math.min(o.w * 0.86, 2.9) + 0.1, 0.6, 0.06, o.x, signY, front + 0.02, o.door);
      mkLabel(street, o.sign, Math.min(o.w * 0.84, 2.84), 0.5, o.x, signY, front + 0.06, 0, o.bg, o.fg, o.door);
      // window
      const wx = o.x + o.w * o.winShift;
      const ww = o.winW, wh = o.winH || 1.4;
      mkBox(street, matFrame, ww + 0.12, wh + 0.12, 0.07, wx, 1.3, front + 0.03, o.door);
      mkMesh(street, new THREE.PlaneGeometry(ww, wh), basic(o.glass || 0xa9d8f2), wx, 1.3, front + 0.075, o.door, { recv: false });
      mkBox(street, matFrame, 0.05, wh, 0.03, wx, 1.3, front + 0.09, o.door);
      mkBox(street, matFrame, ww, 0.05, 0.03, wx, 1.3, front + 0.09, o.door);
      // door
      const dx = o.x + o.w * o.doorShift;
      mkBox(street, matFrame, 0.9, 2.0, 0.07, dx, 1.0, front + 0.03, 'decor', { cast: true });
      mkBox(street, M(o.doorColor || 0x5a3a26, { roughness: 0.5 }), 0.78, 1.88, 0.06, dx, 0.95, front + 0.08, o.door, { cast: true });
      mkMesh(street, new THREE.PlaneGeometry(0.5, 0.8), basic(0xbfe4ff), dx, 1.25, front + 0.115, o.door, { recv: false });
      mkMesh(street, new THREE.SphereGeometry(0.045, 8, 8), M(0xe9c05e, { roughness: 0.3, metalness: 0.7 }), dx + 0.28, 0.95, front + 0.13, o.door);
      mkBox(street, M(0xb9b3a6), 1.1, 0.08, 0.4, dx, 0.04, front + 0.28, 'decor');
      // hanging OPEN sign
      mkLabel(street, 'OPEN', 0.42, 0.15, dx, 1.82, front + 0.13, 0, '#2f6b4f', '#f4ffe9', o.door);
    }
    function goodsRow(wx, y, z, cols, part) {
      cols.forEach((c, i) => {
        const n = cols.length;
        const gx = wx - 0.36 + (i % 4) * 0.24 + (i < 4 ? 0 : 0.12);
        mkBox(street, M(c, { roughness: 0.65 }), 0.17, 0.24, 0.06, gx, y + Math.floor(i / 4) * 0.34, z, part);
      });
    }

    // 1) convenience store
    const CONV = { x: -8.8, w: 3.0 };
    storefront({ x: CONV.x, w: CONV.w, h: 3.0, body: 0xf5ecd8, roof: 0x8a5a44, accent: 0xd9534f,
      sign: '便利店 · 24h', bg: '#b8322a', fg: '#fff5d6', door: 'shop:conv', doorShift: 0.3, winW: 1.55, winShift: -0.22 });
    goodsRow(CONV.x - 0.66, 0.68, -3.70, [0xe57373, 0xffd54f, 0x81c784, 0x64b5f6, 0xba68c8, 0xff8a65, 0x4db6ac, 0xffb74d], 'shop:conv');
    mkBox(street, M(0xff8a80, { roughness: 0.6 }), 0.5, 0.22, 0.3, CONV.x - 0.66, 0.72, -3.55, 'shop:conv', { cast: true });

    // 2) flower shop
    const FLOWER = { x: -5.6, w: 2.2 };
    storefront({ x: FLOWER.x, w: FLOWER.w, h: 2.7, body: 0xe7eedb, roof: 0x57754a, accent: 0x6fa05a, doorColor: 0x4d6b45,
      sign: '花店 · 小花房', bg: '#4e7a4a', fg: '#fff8e1', door: 'shop:flower', doorShift: 0.3, winW: 1.12, winShift: -0.2, glass: 0xd8f0c8 });
    function flowerPot(x, z, color, part) {
      mkMesh(street, new THREE.CylinderGeometry(0.2, 0.15, 0.3, 12), M(0xb5654a, { roughness: 0.8 }), x, 0.15, z, part, { cast: true });
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        mkMesh(street, new THREE.SphereGeometry(0.13, 8, 6), M(i % 2 ? 0x4caf72 : 0x3b8c5a, { roughness: 0.85 }), x + Math.cos(a) * 0.15, 0.42, z + Math.sin(a) * 0.15, part);
        mkMesh(street, new THREE.SphereGeometry(0.085, 8, 6), M(color, { roughness: 0.6 }), x + Math.cos(a) * 0.18, 0.58 + (i % 2) * 0.04, z + Math.sin(a) * 0.18, part);
      }
    }
    flowerPot(-6.55, -3.15, 0xff8fab, 'shop:flower');
    flowerPot(-5.95, -3.2, 0xffd54f, 'shop:flower');
    flowerPot(-4.3, -3.15, 0xf06292, 'shop:flower');
    flowerPot(-6.25, -3.0, 0xba68c8, 'shop:flower');

    // 3) cafe
    const CAFE = { x: -2.3, w: 2.2 };
    storefront({ x: CAFE.x, w: CAFE.w, h: 2.8, body: 0xd9b48f, roof: 0x4a3424, accent: 0x6b4a33, doorColor: 0x3f2a1c,
      sign: '咖啡店 ☕', bg: '#5a3c28', fg: '#ffe9c9', door: 'shop:cafe', doorShift: 0.3, winW: 1.12, winShift: -0.2, glass: 0xffe2b0 });
    // little outdoor table with a cup
    const ct = new THREE.Group();
    ct.position.set(-3.05, 0, -2.65);
    street.add(ct);
    mkMesh(ct, new THREE.CylinderGeometry(0.34, 0.34, 0.05, 18), M(0x6b4a33, { roughness: 0.6 }), 0, 0.62, 0, 'street:cafeTable', { cast: true });
    mkMesh(ct, new THREE.CylinderGeometry(0.045, 0.09, 0.6, 10), M(0x3f2a1c), 0, 0.31, 0, 'street:cafeTable');
    mkMesh(ct, new THREE.CylinderGeometry(0.07, 0.055, 0.12, 12), M(0xfff8ec, { roughness: 0.4 }), 0, 0.7, 0, 'street:cafeTable');
    mkMesh(ct, new THREE.CylinderGeometry(0.075, 0.075, 0.02, 12), M(0x6b4a33), 0, 0.72, 0, 'street:cafeTable');
    [[0.48, 0.12], [-0.46, -0.1]].forEach(([sx, sz]) => {
      mkMesh(ct, new THREE.CylinderGeometry(0.17, 0.17, 0.05, 14), M(0x8a5a3c), sx, 0.33, sz, 'street:cafeTable', { cast: true });
      mkMesh(ct, new THREE.CylinderGeometry(0.04, 0.06, 0.3, 8), M(0x3f2a1c), sx, 0.16, sz, 'street:cafeTable');
    });

    // 4) wolf's home
    storefront({ x: -0.25, w: 1.7, h: 2.6, body: 0xf7e4b8, roof: 0x9c4a3f, accent: 0xc77d6b, doorColor: 0x8a5a3c,
      sign: '🏠 回家', bg: '#3b5b8c', fg: '#ffffff', door: 'exit:living', doorShift: 0.08, winW: 0.56, winH: 0.56, winShift: -0.3, glass: 0xffe28a });
    // pyramid roof
    mkMesh(street, new THREE.ConeGeometry(1.42, 1.0, 4), M(0xb35545, { roughness: 0.8 }), -0.25, 3.12, -4.75, 'decor', { ry: Math.PI / 4, cast: true });
    // chimney + heart on the door
    mkBox(street, M(0x9c4a3f), 0.22, 0.5, 0.22, 0.35, 3.3, -4.85, 'decor');
    // heart wreath hanging on the door
    mkMesh(street, new THREE.TorusGeometry(0.14, 0.03, 6, 16), M(0xff8fab, { roughness: 0.5 }), -0.35, 1.35, -3.66, 'exit:living');
    // flower box under home window
    mkBox(street, M(0xb5654a), 0.62, 0.16, 0.2, -0.76, 0.9, -3.66, 'decor');
    for (let i = 0; i < 3; i++) {
      mkMesh(street, new THREE.SphereGeometry(0.09, 8, 6), M([0xff8fab, 0xffd54f, 0x64b5f6][i], { roughness: 0.6 }), -0.94 + i * 0.18, 1.04, -3.63, 'decor');
    }

    // 5) car showroom (open canopy)
    (function showroom() {
      const cx = 3.2, w = 5.2, h = 3.15;
      const backZ = -4.95, frontZ = -2.45;
      mkBox(street, M(0xf3efe6, { roughness: 0.8 }), w - 0.2, 0.1, 2.8, cx, 0.05, -3.65, 'decor');
      mkBox(street, M(0xd5e0ee, { roughness: 0.8 }), w, h, 0.3, cx, h / 2, backZ, 'decor', { cast: true });
      const sideGlass = M(0xa8d4f0, { roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.3 });
      mkBox(street, sideGlass, 0.14, h, 2.7, cx - w / 2 + 0.08, h / 2, -3.65, 'decor');
      mkBox(street, sideGlass, 0.14, h, 2.7, cx + w / 2 - 0.08, h / 2, -3.65, 'decor');
      mkBox(street, M(0x2f5a96, { roughness: 0.6 }), w + 0.35, 0.24, 3.15, cx, h + 0.12, -3.6, 'decor', { cast: true });
      // pillars at the front corners
      mkBox(street, M(0xffffff, { roughness: 0.5 }), 0.26, h, 0.26, cx - w / 2 + 0.2, h / 2, frontZ + 0.05, 'decor', { cast: true });
      mkBox(street, M(0xffffff, { roughness: 0.5 }), 0.26, h, 0.26, cx + w / 2 - 0.2, h / 2, frontZ + 0.05, 'decor', { cast: true });
      mkBox(street, M(0x2f5a96, { roughness: 0.6 }), w, 0.2, 0.16, cx, 2.7, frontZ + 0.05, 'decor');
      // glass front (subtle) + glass door
      mkMesh(street, new THREE.PlaneGeometry(w - 1.0, 2.4), M(0xbfe3ff, { transparent: true, opacity: 0.16, roughness: 0.1, metalness: 0.1, depthWrite: false }), cx - 0.25, 1.4, frontZ + 0.08, 'shop:car', { recv: false });
      mkBox(street, matFrame, 1.0, 2.2, 0.08, cx + 1.55, 1.1, frontZ + 0.06, 'shop:car');
      mkBox(street, M(0x9fd3f2, { transparent: true, opacity: 0.5, roughness: 0.1, metalness: 0.1 }), 0.86, 2.05, 0.1, cx + 1.55, 1.08, frontZ + 0.1, 'shop:car');
      mkBox(street, matFrame, 0.06, 0.3, 0.06, cx + 1.84, 1.05, frontZ + 0.16, 'shop:car');
      // billboard on the roof
      mkBox(street, matFrame, 3.5, 0.74, 0.1, cx + 0.1, h + 0.62, -2.85, 'shop:car');
      mkLabel(street, '铃铛汽车店 🚗', 3.36, 0.62, cx + 0.1, h + 0.62, -2.79, 0, '#1f3f73', '#ffe9a8', 'shop:car');
      mkBox(street, matFrame, 0.08, 0.5, 0.08, cx - 1.4, h + 0.3, -2.85, 'decor');
      mkBox(street, matFrame, 0.08, 0.5, 0.08, cx + 1.6, h + 0.3, -2.85, 'decor');
      // showroom poster on back wall
      mkLabel(street, '可分期 · 可试坐', 2.2, 0.5, cx, 2.2, backZ + 0.17, 0, '#233b5e', '#cfe4ff', 'decor');
      // 3 display cars
      const dispCols = [0xf7d368, 0x6fa8dc, 0xe0665a];
      [-1.5, 0, 1.5].forEach((ox, i) => {
        const car = makeCar(dispCols[i], { part: 'shop:car' });
        car.group.position.set(cx + ox, 0.1, -3.25);
        car.group.rotation.y = [0.28, 0, -0.28][i];
        car.group.scale.setScalar(0.72);
        street.add(car.group);
      });
      // price tags
      mkLabel(street, '来看看吧！', 0.9, 0.26, cx - 1.5, 0.62, -2.36, 0, '#ffe9a8', '#4a3a12', 'shop:car');
    })();

    // 6) toy & book shop
    const TOY = { x: 7.4, w: 2.6 };
    storefront({ x: TOY.x, w: TOY.w, h: 2.8, body: 0xe9d9f2, roof: 0x7a5aa0, accent: 0xf0a13a, doorColor: 0x5b3f86,
      sign: '玩具 · 书店', bg: '#6b4ea0', fg: '#fff4cf', door: 'shop:toy', doorShift: 0.3, winW: 1.35, winShift: -0.2, glass: 0xffe9b8 });
    goodsRow(TOY.x - 0.52, 0.68, -3.70, [0xff8a65, 0x64b5f6, 0xffd54f, 0xba68c8, 0x81c784, 0xf06292, 0x4db6ac, 0xffb74d], 'shop:toy');
    // giant teddy bear outside
    (function teddy() {
      const g = new THREE.Group();
      g.position.set(9.1, 0, -3.05);
      g.rotation.y = -0.3;
      street.add(g);
      const bear = M(0xb07a4f, { roughness: 0.9 });
      mkMesh(g, new THREE.SphereGeometry(0.28, 14, 12), bear, 0, 0.3, 0, 'shop:toy', { scale: [1, 1.1, 0.9], cast: true });
      mkMesh(g, new THREE.SphereGeometry(0.24, 14, 12), bear, 0, 0.72, 0, 'shop:toy', { cast: true });
      [-1, 1].forEach((s) => {
        mkMesh(g, new THREE.SphereGeometry(0.1, 10, 8), bear, s * 0.18, 0.92, 0, 'shop:toy');
        mkMesh(g, new THREE.SphereGeometry(0.13, 10, 8), bear, s * 0.3, 0.42, 0.05, 'shop:toy');
        mkMesh(g, new THREE.SphereGeometry(0.09, 8, 8), bear, s * 0.12, 0.24, 0.14, 'shop:toy');
        mkMesh(g, new THREE.SphereGeometry(0.03, 6, 6), basic(0x2b211a), s * 0.08, 0.78, 0.2, 'shop:toy', { recv: false });
      });
      mkMesh(g, new THREE.SphereGeometry(0.09, 10, 8), M(0xf1dcc0, { roughness: 0.9 }), 0, 0.66, 0.19, 'shop:toy', { scale: [1.2, 0.9, 0.8] });
      mkMesh(g, new THREE.SphereGeometry(0.035, 6, 6), basic(0x2b211a), 0, 0.71, 0.27, 'shop:toy', { recv: false });
    })();

    // --- street furniture ---
    // lamps
    [[-7.0, 0.18], [-3.95, 0.18], [9.0, 0.18], [-10.5, 0.18]].forEach(([lx, lz]) => {
      mkMesh(street, new THREE.CylinderGeometry(0.07, 0.11, 2.9, 8), M(0x3a3f4a, { roughness: 0.5, metalness: 0.5 }), lx, 1.45, lz, 'decor', { cast: true });
      mkMesh(street, new THREE.CylinderGeometry(0.24, 0.3, 0.14, 10), M(0x3a3f4a, { roughness: 0.6 }), lx, 0.07, lz, 'decor');
      mkBox(street, M(0x3a3f4a), 0.06, 0.06, 0.5, lx, 2.86, lz - 0.22, 'decor');
      mkMesh(street, new THREE.SphereGeometry(0.15, 10, 8), basic(0xfff1c4), lx, 2.8, lz - 0.45, 'decor', { recv: false });
    });
    // trees
    [[-6.9, 3.6], [9.6, 3.5], [-10.6, -2.3]].forEach(([tx, tz]) => {
      mkMesh(street, new THREE.CylinderGeometry(0.13, 0.18, 1.5, 8), M(0x6b4a33, { roughness: 0.85 }), tx, 0.75, tz, 'decor', { cast: true });
      [[0, 1.9, 0, 0.55], [0.3, 1.65, 0.1, 0.42], [-0.32, 1.72, -0.1, 0.4], [0.05, 2.25, 0, 0.38]].forEach(([ox, oy, oz, r]) => {
        mkMesh(street, new THREE.SphereGeometry(r, 10, 8), M(0x4caf72, { roughness: 0.85 }), tx + ox, oy, tz + oz, 'decor', { cast: true });
      });
      // flower bed around trunk
      mkMesh(street, new THREE.CylinderGeometry(0.5, 0.55, 0.1, 14), M(0x8d8779, { roughness: 0.9 }), tx, 0.05, tz, 'decor');
    });
    // bench
    const bench = new THREE.Group();
    bench.position.set(-7.9, 0, 3.6);
    street.add(bench);
    mkBox(bench, M(0x8b5e3c, { roughness: 0.7 }), 1.7, 0.1, 0.5, 0, 0.5, 0, 'street:bench', { cast: true });
    mkBox(bench, M(0x8b5e3c, { roughness: 0.7 }), 1.7, 0.45, 0.08, 0, 0.85, -0.24, 'street:bench', { rx: -0.15 });
    [-0.7, 0.7].forEach((sx) => {
      mkBox(bench, M(0x3a3f4a, { metalness: 0.5, roughness: 0.5 }), 0.08, 0.5, 0.48, sx, 0.25, 0, 'street:bench');
    });
    // bird on the bench
    (function bird() {
      const b = new THREE.Group();
      b.position.set(-8.35, 0.72, 3.6);
      street.add(b);
      const bm = M(0x5aa9e6, { roughness: 0.8 });
      mkMesh(b, new THREE.SphereGeometry(0.09, 10, 8), bm, 0, 0.02, 0, 'street:bird', { scale: [1.2, 1, 0.9] });
      mkMesh(b, new THREE.SphereGeometry(0.06, 10, 8), bm, 0.01, 0.13, 0.03, 'street:bird');
      mkMesh(b, new THREE.ConeGeometry(0.02, 0.05, 6), M(0xffb74d, { roughness: 0.6 }), 0.01, 0.12, 0.1, 'street:bird', { rx: Math.PI / 2 });
      mkMesh(b, new THREE.ConeGeometry(0.04, 0.1, 6), bm, -0.1, 0.06, -0.02, 'street:bird', { rz: 1.0 });
      [1, -1].forEach((s) => mkMesh(b, new THREE.SphereGeometry(0.011, 6, 6), basic(0x1a1a1a), 0.01 + s * 0.03, 0.15, 0.075, 'street:bird', { recv: false }));
    })();
    // mailbox
    const mail = new THREE.Group();
    mail.position.set(3.2, 0, 3.9);
    street.add(mail);
    mkMesh(mail, new THREE.CylinderGeometry(0.3, 0.3, 0.7, 16), M(0xc0392b, { roughness: 0.5 }), 0, 0.75, 0, 'street:mail', { cast: true });
    mkMesh(mail, new THREE.SphereGeometry(0.3, 16, 10), M(0xc0392b, { roughness: 0.5 }), 0, 1.1, 0, 'street:mail', { scale: [1, 0.6, 1] });
    mkBox(mail, M(0x2a2a2e), 0.48, 0.05, 0.06, 0, 0.98, 0.28, 'street:mail');
    mkMesh(mail, new THREE.CylinderGeometry(0.07, 0.09, 0.4, 10), M(0x3a3f4a, { roughness: 0.6 }), 0, 0.2, 0, 'street:mail');
    mkLabel(mail, '邮', 0.26, 0.26, 0, 0.72, 0.3, 0, '#fff3d6', '#b8322a', 'street:mail');
    // trash bin
    const bin = new THREE.Group();
    bin.position.set(9.0, 0, -2.3);
    street.add(bin);
    mkMesh(bin, new THREE.CylinderGeometry(0.26, 0.22, 0.66, 14), M(0x5c7a5e, { roughness: 0.6, metalness: 0.2 }), 0, 0.33, 0, 'street:trash', { cast: true });
    mkMesh(bin, new THREE.CylinderGeometry(0.29, 0.29, 0.07, 14), M(0x46603f, { roughness: 0.6 }), 0, 0.69, 0, 'street:trash');
    mkLabel(bin, '垃圾', 0.3, 0.11, 0, 0.38, 0.235, 0, '#2e3d2f', '#e9f5e9', 'street:trash');
    // vending machine
    const vend = new THREE.Group();
    vend.position.set(-3.98, 0, -3.05);
    street.add(vend);
    mkBox(vend, M(0xf2f4f7, { roughness: 0.4, metalness: 0.2 }), 0.82, 1.85, 0.7, 0, 0.93, 0, 'street:vending', { cast: true });
    mkBox(vend, basic(0xffe9a8), 0.62, 0.95, 0.03, 0, 1.08, 0.36, 'street:vending');
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      mkBox(vend, M([0xd9534f, 0x64b5f6, 0xffd54f, 0x81c784][(r + c) % 4], { roughness: 0.5 }), 0.1, 0.2, 0.04, -0.24 + c * 0.16, 0.72 + r * 0.3, 0.39, 'street:vending');
    }
    mkBox(vend, M(0x2d3138), 0.5, 0.14, 0.05, 0, 0.36, 0.36, 'street:vending');
    mkBox(vend, M(0x37405a, { roughness: 0.5 }), 0.82, 0.2, 0.72, 0, 1.95, 0, 'street:vending');
    mkLabel(vend, '饮料', 0.42, 0.14, 0, 1.95, 0.37, 0, '#2a4a7a', '#ffffff', 'street:vending');
    // gacha machine
    const gacha = new THREE.Group();
    gacha.position.set(10.15, 0, -3.05);
    street.add(gacha);
    mkBox(gacha, M(0xf0a13a, { roughness: 0.5 }), 0.6, 0.9, 0.55, 0, 0.45, 0, 'street:gacha', { cast: true });
    mkMesh(gacha, new THREE.SphereGeometry(0.3, 16, 12), M(0xbfe7ff, { roughness: 0.1, transparent: true, opacity: 0.6 }), 0, 1.18, 0, 'street:gacha');
    for (let i = 0; i < 6; i++) {
      const a = i * 1.9;
      mkMesh(gacha, new THREE.SphereGeometry(0.075, 8, 6), M([0xff6b81, 0xffd166, 0x64b5f6, 0x81c784, 0xba68c8, 0xff9f43][i], { roughness: 0.4 }),
        Math.cos(a) * 0.13, 1.08 + (i % 3) * 0.09, Math.sin(a) * 0.13, 'street:gacha');
    }
    mkMesh(gacha, new THREE.CylinderGeometry(0.32, 0.32, 0.1, 16), M(0xd9534f, { roughness: 0.5 }), 0, 1.47, 0, 'street:gacha');
    mkMesh(gacha, new THREE.SphereGeometry(0.05, 8, 8), M(0x2d3138), 0, 0.66, 0.28, 'street:gacha');
    mkBox(gacha, M(0x2d3138), 0.3, 0.1, 0.04, 0, 0.3, 0.28, 'street:gacha');
    mkLabel(gacha, '扭蛋 2币', 0.5, 0.16, 0, 0.86, 0.285, 0, '#ffe9a8', '#4a3a12', 'street:gacha');
    // hydrant, bus stop
    mkMesh(street, new THREE.CylinderGeometry(0.1, 0.12, 0.42, 10), M(0xd9534f, { roughness: 0.5 }), 6.35, 0.21, 0.35, 'decor', { cast: true });
    mkMesh(street, new THREE.SphereGeometry(0.11, 10, 8), M(0xd9534f, { roughness: 0.5 }), 6.35, 0.45, 0.35, 'decor');
    mkBox(street, M(0xb03a35), 0.36, 0.07, 0.08, 6.35, 0.28, 0.35, 'decor');
    [[9.9, 0.35]].forEach(([bx, bz]) => {
      mkMesh(street, new THREE.CylinderGeometry(0.045, 0.045, 2.2, 8), M(0x3a3f4a, { roughness: 0.5, metalness: 0.5 }), bx, 1.1, bz, 'decor', { cast: true });
      mkLabel(street, '🚌 公交站', 0.75, 0.26, bx, 2.0, bz + 0.05, 0, '#2a4a7a', '#ffffff', 'decor');
    });
    // low hedges at the far corners so the street has edges
    [[-11.4, -1.5], [11.4, -1.5]].forEach(([hx, hz]) => {
      for (let i = 0; i < 4; i++) {
        mkMesh(street, new THREE.SphereGeometry(0.55, 10, 8), M(0x4caf72, { roughness: 0.9 }), hx + (i % 2) * 0.3, 0.45, hz - 1.5 + i * 0.9, 'decor', { scale: [1, 0.9, 1.1] });
      }
    });

    // --- NPCs ---
    function npcGroup(x, z, ry) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = ry || 0;
      street.add(g);
      return g;
    }
    // cat clerk
    (function cat() {
      const g = npcGroup(-7.2, -2.9, 0.15);
      const orange = M(0xeb9c4d, { roughness: 0.85 });
      const cream = M(0xfff1dc, { roughness: 0.85 });
      const p = 'npc:clerk';
      mkMesh(g, new THREE.CylinderGeometry(0.24, 0.29, 0.58, 14), orange, 0, 0.44, 0, p, { cast: true });
      mkBox(g, M(0xffffff, { roughness: 0.8 }), 0.36, 0.4, 0.08, 0, 0.52, 0.22, p);
      mkBox(g, M(0x5b8def, { roughness: 0.8 }), 0.3, 0.12, 0.08, 0, 0.4, 0.24, p);
      mkMesh(g, new THREE.SphereGeometry(0.25, 16, 12), orange, 0, 0.98, 0, p, { cast: true });
      [-1, 1].forEach((s) => {
        mkMesh(g, new THREE.ConeGeometry(0.09, 0.18, 8), orange, s * 0.16, 1.21, 0, p, { rz: -s * 0.25 });
        mkMesh(g, new THREE.ConeGeometry(0.05, 0.11, 8), M(0xffc1cd, { roughness: 0.7 }), s * 0.155, 1.2, 0.035, p, { rz: -s * 0.25 });
        mkMesh(g, new THREE.SphereGeometry(0.032, 8, 8), basic(0x1e1e24), s * 0.09, 1.03, 0.22, p, { recv: false });
        mkMesh(g, new THREE.SphereGeometry(0.06, 10, 8), orange, s * 0.22, 0.5, 0.02, p, { scale: [0.8, 1.4, 0.8] });
      });
      mkMesh(g, new THREE.SphereGeometry(0.11, 12, 10), cream, 0, 0.93, 0.2, p, { scale: [1.2, 0.8, 0.8] });
      mkMesh(g, new THREE.SphereGeometry(0.025, 8, 6), M(0xff8fab), 0, 0.98, 0.29, p);
      mkMesh(g, new THREE.TorusGeometry(0.2, 0.045, 6, 14, Math.PI * 1.3), orange, 0.28, 0.5, -0.16, p, { rx: 0.4, rz: 0.6 });
      mkMesh(g, new THREE.SphereGeometry(0.05, 8, 8), M(0xe9c05e, { roughness: 0.3, metalness: 0.7 }), 0, 0.77, 0.22, p);
    })();
    // dog colleague
    (function colleague() {
      const g = npcGroup(-3.6, -2.25, 0.35);
      const gold = M(0xf0c068, { roughness: 0.85 });
      const cream = M(0xfff6e6, { roughness: 0.85 });
      const p = 'npc:colleague';
      mkMesh(g, new THREE.CapsuleGeometry(0.28, 0.34, 6, 12), M(0xdfe8f5, { roughness: 0.8 }), 0, 0.5, 0, p, { cast: true });
      mkBox(g, M(0x3b5b8c, { roughness: 0.8 }), 0.12, 0.42, 0.06, 0, 0.55, 0.27, p);
      mkBox(g, M(0xd9534f, { roughness: 0.8 }), 0.07, 0.3, 0.05, 0, 0.6, 0.3, p);
      mkMesh(g, new THREE.SphereGeometry(0.27, 16, 12), gold, 0, 1.02, 0, p, { cast: true });
      [-1, 1].forEach((s) => {
        mkMesh(g, new THREE.SphereGeometry(0.08, 10, 8), gold, s * 0.26, 1.0, 0, p, { scale: [0.6, 1.5, 0.9] });
        mkMesh(g, new THREE.SphereGeometry(0.035, 8, 8), basic(0x1e1e24), s * 0.1, 1.08, 0.24, p, { recv: false });
        mkMesh(g, new THREE.CapsuleGeometry(0.08, 0.2, 6, 8), gold, s * 0.33, 0.55, 0.1, p, { rz: s * 0.3 });
      });
      mkMesh(g, new THREE.SphereGeometry(0.13, 12, 10), cream, 0, 0.95, 0.22, p, { scale: [1.2, 0.85, 0.9] });
      mkMesh(g, new THREE.SphereGeometry(0.04, 8, 8), M(0x2d2a2a), 0, 0.99, 0.34, p);
      mkMesh(g, new THREE.TorusGeometry(0.2, 0.04, 6, 14, Math.PI * 1.2), gold, 0, 0.55, -0.3, p, { rx: 0.5 });
      // stack of papers he wants to hand over
      mkBox(g, M(0xfff9e8, { roughness: 0.8 }), 0.4, 0.24, 0.06, 0, 0.72, 0.42, p, { cast: true });
      mkBox(g, M(0xfff1c9, { roughness: 0.8 }), 0.36, 0.05, 0.2, 0, 0.84, 0.4, p, { ry: 0.2 });
    })();
    // sheep grandma
    (function grandma() {
      const g = npcGroup(6.55, -2.6, -0.25);
      const wool = M(0xfbfaf4, { roughness: 0.95 });
      const face = M(0xf7dcc4, { roughness: 0.85 });
      const p = 'npc:grandma';
      [[0, 0.5, 0, 0.32], [0.2, 0.42, 0.1, 0.2], [-0.2, 0.45, 0.08, 0.2], [0.05, 0.72, -0.05, 0.26], [0, 0.36, -0.22, 0.22]].forEach(([x, y, z, r]) => {
        mkMesh(g, new THREE.SphereGeometry(r, 12, 10), wool, x, y, z, p, { cast: true });
      });
      mkMesh(g, new THREE.SphereGeometry(0.21, 14, 12), face, 0, 0.98, 0.1, p);
      mkMesh(g, new THREE.SphereGeometry(0.13, 12, 10), wool, 0, 1.15, 0.02, p, { scale: [1.3, 0.6, 1.1] });
      [-1, 1].forEach((s) => {
        mkMesh(g, new THREE.SphereGeometry(0.08, 8, 8), face, s * 0.22, 1.02, 0.02, p, { scale: [0.4, 0.9, 0.6] });
        mkMesh(g, new THREE.SphereGeometry(0.026, 6, 6), basic(0x1e1e24), s * 0.08, 1.0, 0.28, p, { recv: false });
        mkMesh(g, new THREE.TorusGeometry(0.055, 0.012, 5, 10), M(0xd9a441, { roughness: 0.3, metalness: 0.6 }), s * 0.08, 1.0, 0.275, p, { recv: false });
      });
      mkMesh(g, new THREE.TorusGeometry(0.2, 0.07, 8, 16), M(0xe57a85, { roughness: 0.9 }), 0, 0.68, 0.02, p, { rx: Math.PI / 2 });
      mkBox(g, M(0xe57a85, { roughness: 0.9 }), 0.16, 0.34, 0.04, 0.11, 0.62, 0.26, p);
      mkMesh(g, new THREE.CylinderGeometry(0.025, 0.03, 0.95, 8), M(0x5e4530, { roughness: 0.7 }), 0.37, 0.48, 0.16, p, { rz: 0.1, cast: true });
      mkMesh(g, new THREE.TorusGeometry(0.05, 0.018, 6, 10, Math.PI), M(0x5e4530, { roughness: 0.7 }), 0.4, 0.97, 0.16, p);
      // shopping bag
      mkBox(g, M(0xe9c46a, { roughness: 0.85 }), 0.26, 0.32, 0.12, -0.36, 0.32, 0.12, p, { cast: true });
    })();
    // bunny kid with a balloon
    (function kid() {
      const g = npcGroup(-5.62, -2.3, 0.2);
      g.scale.setScalar(0.85);
      const white = M(0xfaf6ef, { roughness: 0.9 });
      const p = 'npc:kid';
      mkMesh(g, new THREE.SphereGeometry(0.24, 14, 12), M(0x64b5f6, { roughness: 0.85 }), 0, 0.36, 0, p, { scale: [1, 0.9, 0.9], cast: true });
      mkMesh(g, new THREE.SphereGeometry(0.22, 16, 12), white, 0, 0.74, 0, p, { cast: true });
      [-1, 1].forEach((s) => {
        mkMesh(g, new THREE.CapsuleGeometry(0.055, 0.24, 6, 8), white, s * 0.1, 1.06, 0, p, { rz: -s * 0.15 });
        mkMesh(g, new THREE.CapsuleGeometry(0.028, 0.2, 6, 8), M(0xffb3c1, { roughness: 0.8 }), s * 0.1, 1.05, 0.03, p, { rz: -s * 0.15 });
        mkMesh(g, new THREE.SphereGeometry(0.03, 8, 8), basic(0x1e1e24), s * 0.08, 0.77, 0.2, p, { recv: false });
        mkMesh(g, new THREE.SphereGeometry(0.05, 8, 8), M(0xffb3c1, { roughness: 0.9 }), s * 0.16, 0.7, 0.15, p, { scale: [1, 0.6, 0.4] });
        mkMesh(g, new THREE.CapsuleGeometry(0.055, 0.14, 5, 8), white, s * 0.24, 0.38, 0.05, p, { rz: s * 0.5 });
      });
      mkMesh(g, new THREE.SphereGeometry(0.025, 6, 6), M(0xff8fab), 0, 0.72, 0.22, p);
      // balloon
      const bal = mkMesh(g, new THREE.SphereGeometry(0.17, 14, 12), M(0xff5a6e, { roughness: 0.4 }), 0.42, 1.62, 0.12, p, { scale: [1, 1.15, 1] });
      mkMesh(g, new THREE.CylinderGeometry(0.008, 0.008, 0.75, 5), M(0xffffff, { roughness: 0.8 }), 0.34, 1.24, 0.1, p, { rz: 0.18 });
      g.userData.balloon = bal;
    })();

    // --- parked car (owned by the wolf, hidden until bought) ---
    const owned = makeCar(0x5b8def, { part: 'car:own' });
    owned.group.visible = false;
    street.add(owned.group);

    // --- ambient traffic ---
    const traffic = [
      { color: 0xe6e9ee, z: 1.35, dir: 1, speed: 2.6, x: -9.5, scale: 1.08 },
      { color: 0x5b8def, z: 2.45, dir: -1, speed: 3.0, x: 6.5, scale: 1.12 },
      { color: 0xf0a13a, z: 1.35, dir: 1, speed: 2.3, x: 2.0, scale: 1.0 }
    ].map((t) => {
      const c = makeCar(t.color, { part: null });
      c.group.scale.setScalar(t.scale);
      c.group.position.set(t.x, 0, t.z);
      c.group.rotation.y = t.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      street.add(c.group);
      return Object.assign({ group: c.group }, t);
    });

    // NPC bob reference list
    const npcGroups = [];
    street.children.forEach((ch) => {
      if (ch.isGroup && ch.children.length && ch.children[0].userData && String(ch.children[0].userData.part || '').indexOf('npc:') === 0) npcGroups.push(ch);
    });

    // --- lights ---
    addLight(street, 'hemi', { sky: 0xdff0ff, ground: 0x8a7f6a, intensity: 0.8 }, [0, 5, 0]);
    addLight(street, 'dir', { color: 0xfff3dc, intensity: 1.35 }, [6, 10, 8], { size: 1024, extent: 11, far: 32 });
    addLight(street, 'point', { color: 0xffd28a, intensity: 0.35, distance: 6 }, [-3.95, 2.8, -0.3]);

    function applyCar(def) {
      owned.group.visible = true;
      if (def) {
        owned.paint.color.setHex(def.color);
        owned.bar.visible = !!def.police;
        owned.group.scale.setScalar(def.scale || 1.1);
      }
      return owned.group;
    }
    function hideCar() { owned.group.visible = false; }
    function setPhoneRing() {}

    let startleCooldown = 0;
    function update(dt, elapsed, ctx) {
      ctx = ctx || {};
      clouds.forEach((cl) => {
        cl.position.x += dt * cl.userData.speed * 0.3;
        if (cl.position.x > 14) cl.position.x = -14;
      });
      // traffic loops along the road
      traffic.forEach((t) => {
        let slow = 1;
        if (!ctx.driving && typeof ctx.wolfX === 'number' &&
            Math.abs(t.z - ctx.wolfZ) < 0.9 && Math.abs(t.x - ctx.wolfX) < 2.4) {
          slow = 0.28;
          if (startleCooldown <= 0 && ctx.onStartle) {
            startleCooldown = 3.5;
            ctx.onStartle(t);
          }
        }
        t.x += t.dir * t.speed * slow * dt;
        if (t.x > 13) t.x = -13;
        if (t.x < -13) t.x = 13;
        t.group.position.set(t.x, 0, t.z);
      });
      if (startleCooldown > 0) startleCooldown -= dt;
      npcGroups.forEach((g, i) => {
        g.position.y = Math.sin(elapsed * 1.6 + i * 1.3) * 0.012;
      });
    }

    return {
      id: 'street', name: '街道', emoji: '🏙️',
      group, bounds: { minX: -11, maxX: 11, minZ: -3.4, maxZ: 4.3 },
      driveBounds: { minX: -10.4, maxX: 10.4, minZ: 0.45, maxZ: 3.35 },
      solids: [
        { x: -6.55, z: -3.15, r: 0.32 }, { x: -5.95, z: -3.2, r: 0.32 },
        { x: -4.3, z: -3.15, r: 0.32 }, { x: -6.25, z: -3.0, r: 0.32 },
        { x: -3.05, z: -2.65, r: 0.5 },
        { x: -7.2, z: -2.9, r: 0.4 }, { x: -3.6, z: -2.25, r: 0.42 },
        { x: 6.55, z: -2.6, r: 0.42 }, { x: -5.62, z: -2.3, r: 0.38 },
        { x: 9.1, z: -3.05, r: 0.42 },
        { x: 3.2, z: 3.9, r: 0.34 }, { x: 9.0, z: -2.3, r: 0.34 },
        { x: -3.98, z: -3.05, r: 0.44 }, { x: 10.15, z: -3.05, r: 0.38 },
        { x: -7.9, z: 3.6, r: 0.7 },
        { x: -6.9, z: 3.6, r: 0.34 }, { x: 9.6, z: 3.5, r: 0.34 }, { x: -10.6, z: -2.3, r: 0.34 },
        { x: -1.45, z: -3.3, r: 0.62 }, { x: 3.2, z: -3.3, r: 0.62 }, { x: 4.7, z: -3.3, r: 0.62 },
        { x: 0.75, z: -2.5, r: 0.3 }, { x: 5.65, z: -2.5, r: 0.3 },
        { x: -7.0, z: 0.18, r: 0.16 }, { x: -3.95, z: 0.18, r: 0.16 }, { x: 9.0, z: 0.18, r: 0.16 }
      ],
      spawn: { x: -0.25, z: -2.2, yaw: 0 },
      baseRadius: 7.6, phi: 1.08, background: 0x8ec9f5, fogColor: 0xa9d6f7, fogDensity: 0.006,
      owned, applyCar, hideCar, traffic,
      update
    };
  }

  function build(scene) {
    const kitchen = buildKitchen(scene);
    const study = buildStudy(scene);
    const street = buildStreet(scene);
    return { kitchen, study, street };
  }

  return { build };
})();