// 3D Cozy Room Environment, Walkable Props, Touch Toy & Sprite Particles
window.createRoomEnvironment = function (scene) {
  const roomGroup = new THREE.Group();
  scene.add(roomGroup);

  const matWall = new THREE.MeshStandardMaterial({ color: 0x3a425c, roughness: 0.92 });
  const matWallBack = new THREE.MeshStandardMaterial({ color: 0x2e3449, roughness: 0.94 });
  const matWood = new THREE.MeshStandardMaterial({ color: 0x6b4a33, roughness: 0.72 });
  const matWoodDark = new THREE.MeshStandardMaterial({ color: 0x513625, roughness: 0.72 });
  const matMattress = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.85 });
  const matBlanket = new THREE.MeshStandardMaterial({ color: 0x4b6584, roughness: 0.88 });
  const matPillow = new THREE.MeshStandardMaterial({ color: 0xfff8ef, roughness: 0.9 });
  const matCrate = new THREE.MeshStandardMaterial({ color: 0xb98b5e, roughness: 0.85 });
  const matRed = new THREE.MeshStandardMaterial({ color: 0xd9534f, roughness: 0.55, metalness: 0.25 });
  const matRugOuter = new THREE.MeshStandardMaterial({ color: 0x5d6f8f, roughness: 0.95 });
  const matRugInner = new THREE.MeshStandardMaterial({ color: 0xd9c7ae, roughness: 0.95 });

  const ROOM_SIZE = 5.2; // half-size of walkable area

  function shadow(mesh, part) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (part) mesh.userData.part = part;
    return mesh;
  }

  // ---------------- FLOOR (plank wood) ----------------
  const floorTex = (function () {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#8a6647';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) {
      const y = i * 64;
      ctx.fillStyle = ['#8f6a4a', '#866246', '#94704f', '#82603f'][i % 4];
      ctx.fillRect(0, y, 256, 62);
      ctx.strokeStyle = 'rgba(60,38,24,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, y + 63); ctx.lineTo(256, y + 63); ctx.stroke();
      // plank seams & grain
      ctx.strokeStyle = 'rgba(70,45,28,0.18)';
      ctx.lineWidth = 1;
      for (let g = 0; g < 3; g++) {
        const gy = y + 12 + g * 15;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(80, gy + 3, 160, gy - 3, 256, gy + 1);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(50,32,20,0.5)';
      ctx.beginPath(); ctx.moveTo((i * 97) % 256, y); ctx.lineTo((i * 97) % 256, y + 63); ctx.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(6, 6);
    t.anisotropy = 4;
    return t;
  })();
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(7.5, 56),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  roomGroup.add(floor);

  // ---------------- ARCHED BACK WALL ----------------
  const backWall = new THREE.Mesh(
    new THREE.CylinderGeometry(6.2, 6.2, 4.6, 40, 1, true, Math.PI * 0.66, Math.PI * 0.68),
    new THREE.MeshStandardMaterial({ color: 0x2e3449, roughness: 0.92, side: THREE.BackSide })
  );
  backWall.position.y = 2.25;
  backWall.receiveShadow = true;
  roomGroup.add(backWall);

  // Wall wainscoting
  const wainscot = new THREE.Mesh(
    new THREE.CylinderGeometry(6.15, 6.15, 0.9, 40, 1, true, Math.PI * 0.66, Math.PI * 0.68),
    new THREE.MeshStandardMaterial({ color: 0x3d4763, roughness: 0.85, side: THREE.BackSide })
  );
  wainscot.position.y = 0.45;
  roomGroup.add(wainscot);

  // WINDOW with night/day sky
  const windowGroup = new THREE.Group();
  windowGroup.position.set(0.2, 2.3, -5.1);
  roomGroup.add(windowGroup);
  const windowGlassMat = new THREE.MeshBasicMaterial({ color: 0x9cd3ff });
  windowGlassMat.color = new THREE.Color(0x9cd3ff);
  const windowGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.35), windowGlassMat);
  windowGroup.add(windowGlass);
  const barMat = matWoodDark;
  [
    [0, 0.72, 1.8, 0.1, 0.12],
    [0, -0.72, 1.8, 0.1, 0.12],
    [-0.86, 0, 0.1, 1.5, 0.12],
    [0.86, 0, 0.1, 1.5, 0.12],
    [0, 0, 0.05, 1.4, 0.08],
    [0, 0, 1.66, 0.05, 0.08]
  ].forEach(([x, y, w, h, d]) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), barMat);
    b.position.set(x, y, 0.02);
    b.castShadow = true;
    windowGroup.add(b);
  });
  // window sill curtains
  [-1, 1].forEach((s) => {
    const curtain = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 1.9, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xc77d6b, roughness: 0.9 })
    );
    curtain.position.set(s * 1.02, 0.05, 0.08);
    windowGroup.add(curtain);
  });

  // ---------------- COZY BED (left back) ----------------
  const bed = new THREE.Group();
  bed.position.set(-2.7, 0, -2.5);
  bed.rotation.y = 0.42;
  roomGroup.add(bed);

  const BED = { x: -2.7, z: -2.5, angle: 0.42 };
  // local point on the bed -> world (for placing the sleeping wolf)
  function bedLocalToWorld(lx, lz) {
    const c = Math.cos(BED.angle), s = Math.sin(BED.angle);
    return { x: BED.x + lx * c + lz * s, z: BED.z - lx * s + lz * c };
  }

  const bedFrame = shadow(new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.22, 2.0), matWood), 'bed');
  bedFrame.position.y = 0.14;
  bed.add(bedFrame);
  const headboard = shadow(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 0.12), matWoodDark), 'bed');
  headboard.position.set(0, 0.5, -0.98);
  bed.add(headboard);
  const mattress = shadow(new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.16, 1.9), matMattress), 'bed');
  mattress.position.set(0, 0.33, 0.02);
  bed.add(mattress);
  const blanket = shadow(new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 1.2), matBlanket), 'bed');
  blanket.position.set(0, 0.4, 0.36);
  bed.add(blanket);
  const pillow = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.5, 6, 12), matPillow), 'bed');
  pillow.rotation.z = Math.PI / 2;
  pillow.position.set(0, 0.48, -0.66);
  pillow.scale.set(0.8, 1, 1.2);
  bed.add(pillow);

  // Night stand + lamp
  const stand = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.48, 0.5), matWood), 'bed');
  stand.position.set(-1.02, 0.24, -0.7);
  bed.add(stand);
  const lampShadeMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b5, emissive: 0xffa94d, emissiveIntensity: 0.35, roughness: 0.6
  });
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.22, 16), lampShadeMat);
  lampShade.position.set(-1.02, 0.68, -0.7);
  bed.add(lampShade);
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.22, 8), matWoodDark);
  lampStem.position.set(-1.02, 0.51, -0.7);
  bed.add(lampStem);

  // ---------------- SNACK TABLE (right) ----------------
  const table = new THREE.Group();
  table.position.set(2.9, 0, 0.3);
  roomGroup.add(table);
  const tableTop = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.07, 22), matWood), 'table');
  tableTop.position.y = 0.62;
  table.add(tableTop);
  const tableLeg = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.15, 0.6, 12), matWoodDark), 'table');
  tableLeg.position.y = 0.3;
  table.add(tableLeg);
  const bowl = shadow(
    new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.09, 0.09, 16), new THREE.MeshStandardMaterial({ color: 0xf7f1e3, roughness: 0.4 })),
    'table'
  );
  bowl.position.set(-0.14, 0.7, 0.06);
  table.add(bowl);
  const mug = shadow(
    new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.065, 0.14, 14), new THREE.MeshStandardMaterial({ color: 0x74b9ff, roughness: 0.4 })),
    'table'
  );
  mug.position.set(0.18, 0.73, -0.08);
  table.add(mug);

  // ---------------- OTHERS' CHORES PILE (right back) ----------------
  const pile = new THREE.Group();
  pile.position.set(2.4, 0, -2.7);
  pile.rotation.y = -0.35;
  roomGroup.add(pile);
  const crate1 = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.5), matCrate), 'chores');
  crate1.position.y = 0.2;
  pile.add(crate1);
  const crate2 = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.32, 0.4), matCrate), 'chores');
  crate2.position.set(0.05, 0.56, -0.02);
  crate2.rotation.y = 0.22;
  pile.add(crate2);
  const doc1 = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.26), new THREE.MeshStandardMaterial({ color: 0x70a1ff, roughness: 0.6 })), 'chores');
  doc1.position.set(0.04, 0.76, 0);
  pile.add(doc1);
  const doc2 = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.24), new THREE.MeshStandardMaterial({ color: 0xff7f50, roughness: 0.6 })), 'chores');
  doc2.position.set(0.02, 0.835, 0.01);
  doc2.rotation.y = -0.18;
  pile.add(doc2);

  const PILE = { x: 2.4, z: -2.7 };

  // ---------------- BOOKSHELF (left wall) ----------------
  const shelf = new THREE.Group();
  shelf.position.set(-4.3, 0, 0.4);
  shelf.rotation.y = Math.PI / 2 - 0.25;
  roomGroup.add(shelf);
  const shelfBack = shadow(new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.9, 0.08), matWoodDark), 'shelf');
  shelfBack.position.set(0, 0.95, -0.18);
  shelf.add(shelfBack);
  [-1, 1].forEach((s) => {
    const side = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.9, 0.38), matWood), 'shelf');
    side.position.set(s * 0.71, 0.95, 0);
    shelf.add(side);
  });
  const bookColors = [0xd9534f, 0x4b6584, 0xf6b93b, 0x55efc4, 0xa29bfe, 0xff9ff3];
  [0.35, 0.85, 1.35, 1.75].forEach((y, row) => {
    const plank = shadow(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.05, 0.38), matWood), 'shelf');
    plank.position.set(0, y, 0);
    shelf.add(plank);
    let x = -0.6;
    for (let i = 0; i < 7; i++) {
      const w = 0.07 + ((i * 7 + row) % 3) * 0.03;
      const h = 0.2 + ((i * 5 + row * 3) % 4) * 0.035;
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, 0.22),
        new THREE.MeshStandardMaterial({ color: bookColors[(i + row) % bookColors.length], roughness: 0.7 })
      );
      book.castShadow = true;
      book.position.set(x + w / 2, y + h / 2 + 0.025, 0.02);
      shelf.add(book);
      x += w + 0.02;
    }
  });

  // ---------------- RUG ----------------
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.02, 40), matRugOuter);
  rug.position.set(0, 0.008, 0.3);
  rug.receiveShadow = true;
  roomGroup.add(rug);
  const rug2 = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.022, 40), matRugInner);
  rug2.position.set(0, 0.01, 0.3);
  rug2.receiveShadow = true;
  roomGroup.add(rug2);

  // ---------------- WALL DECOR: poster & shield plaque ----------------
  const posterGroup = new THREE.Group();
  posterGroup.position.set(-1.9, 2.3, -4.9);
  posterGroup.rotation.y = 0.3;
  roomGroup.add(posterGroup);
  const poster = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 1.2),
    new THREE.MeshStandardMaterial({ color: 0xe8dcc6, roughness: 0.9 })
  );
  posterGroup.add(poster);
  const posterFrame = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.28, 0.04), matWoodDark);
  posterFrame.position.z = -0.03;
  posterGroup.add(posterFrame);
  const posterStar = new THREE.Mesh(new THREE.CircleGeometry(0.2, 5), new THREE.MeshStandardMaterial({ color: 0xe9c05e, roughness: 0.4, metalness: 0.5 }));
  posterStar.position.set(0, 0.18, 0.01);
  posterGroup.add(posterStar);
  const posterText = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.12), new THREE.MeshStandardMaterial({ color: 0x4b6584 }));
  posterText.position.set(0, -0.3, 0.01);
  posterGroup.add(posterText);

  // ---------------- CHEW TOY (play) ----------------
  const toy = new THREE.Group();
  toy.userData.part = 'toy';
  const toyRing = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.05, 8, 20), matRed);
  toyRing.castShadow = true;
  toyRing.userData.part = 'toy';
  toy.add(toyRing);
  const toyStem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.2, 10), matWoodDark);
  toyStem.position.y = -0.18;
  toyStem.castShadow = true;
  toyStem.userData.part = 'toy';
  toy.add(toyStem);
  const toyBase = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.05, 14), matWoodDark);
  toyBase.position.y = -0.3;
  toyBase.castShadow = true;
  toyBase.userData.part = 'toy';
  toy.add(toyBase);
  toy.position.set(1.25, 0.35, 0.95);
  toy.scale.setScalar(1.15);
  roomGroup.add(toy);

  // ---------------- FOOD PROP (appears in front of the wolf while eating) ----------------
  const foodGroup = new THREE.Group();
  foodGroup.visible = false;
  roomGroup.add(foodGroup);
  const foodMats = {
    meat: new THREE.MeshStandardMaterial({ color: 0xb84a39, roughness: 0.55 }),
    bone: new THREE.MeshStandardMaterial({ color: 0xfff8e7, roughness: 0.4 }),
    pudding: new THREE.MeshStandardMaterial({ color: 0xffeaa7, roughness: 0.3 }),
    puddingTop: new THREE.MeshStandardMaterial({ color: 0xff6b81, roughness: 0.25 }),
    milk: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 }),
    biscuit: new THREE.MeshStandardMaterial({ color: 0xe6b87d, roughness: 0.7 })
  };

  function showFoodProp(type) {
    while (foodGroup.children.length) foodGroup.remove(foodGroup.children[0]);
    if (type === 'meat') {
      const steak = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.12, 6, 12), foodMats.meat);
      steak.rotation.z = Math.PI / 2;
      foodGroup.add(steak);
      const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 8), foodMats.bone);
      bone.rotation.z = Math.PI / 2;
      foodGroup.add(bone);
    } else if (type === 'pudding') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.12, 16), foodMats.pudding);
      foodGroup.add(base);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.035, 16), foodMats.puddingTop);
      top.position.y = 0.07;
      foodGroup.add(top);
    } else if (type === 'milk') {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.16, 16), foodMats.milk);
      foodGroup.add(cup);
    } else {
      const biscuit = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.24, 12), foodMats.biscuit);
      biscuit.rotation.z = Math.PI / 2;
      foodGroup.add(biscuit);
    }
    foodGroup.visible = true;
  }
  function hideFoodProp() {
    foodGroup.visible = false;
  }

  // ---------------- LIGHTING (day / cozy night) ----------------
  const hemiLight = new THREE.HemisphereLight(0xffeede, 0x2c344d, 0.8);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfff1dc, 1.2);
  dirLight.position.set(3.2, 6.0, 4.2);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 1024;
  dirLight.shadow.mapSize.height = 1024;
  dirLight.shadow.camera.near = 0.5;
  dirLight.shadow.camera.far = 18;
  dirLight.shadow.camera.left = -4.5;
  dirLight.shadow.camera.right = 4.5;
  dirLight.shadow.camera.top = 4.5;
  dirLight.shadow.camera.bottom = -4.5;
  dirLight.shadow.bias = -0.0008;
  scene.add(dirLight);

  const rimLight = new THREE.DirectionalLight(0x8bb8ff, 0.5);
  rimLight.position.set(-3.0, 3.0, -3.0);
  scene.add(rimLight);

  const lampPointLight = new THREE.PointLight(0xffa94d, 0.35, 7);
  lampPointLight.position.set(-3.3, 1.2, -3.0);
  scene.add(lampPointLight);

  // ---------------- SPRITE PARTICLES ----------------
  function makeSymbolTexture(symbol, textColor) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.font = 'bold 82px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = textColor;
    ctx.shadowColor = 'rgba(0,0,0,0.25)';
    ctx.shadowBlur = 6;
    ctx.fillText(symbol, 64, 70);
    const t = new THREE.CanvasTexture(canvas);
    return t;
  }
  const particleTextures = {
    heart: makeSymbolTexture('♥', '#ff5c8a'),
    hit: makeSymbolTexture('!', '#74b9ff'),
    star: makeSymbolTexture('✦', '#ffeaa7'),
    zzz: makeSymbolTexture('Z', '#a4c8ff')
  };
  const particles = [];

  function spawnParticles(kind, origin, count = 6) {
    const tex = particleTextures[kind] || particleTextures.star;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 1, depthWrite: false });
      const sprite = new THREE.Sprite(mat);
      const spread = kind === 'zzz' ? 0.15 : 0.5;
      sprite.position.set(
        origin.x + (Math.random() - 0.5) * spread * 2,
        origin.y + Math.random() * 0.3,
        origin.z + (Math.random() - 0.5) * spread
      );
      const baseScale = kind === 'zzz' ? 0.26 : 0.2 + Math.random() * 0.12;
      sprite.scale.set(baseScale, baseScale, 1);
      scene.add(sprite);
      particles.push({
        sprite,
        vx: (Math.random() - 0.5) * (kind === 'hit' ? 1.6 : 0.4),
        vy: kind === 'zzz' ? 0.4 + Math.random() * 0.15 : 0.6 + Math.random() * 0.5,
        vz: (Math.random() - 0.5) * 0.4,
        life: 0,
        maxLife: kind === 'zzz' ? 2.0 : 1.0 + Math.random() * 0.4,
        baseScale
      });
    }
  }

  // ---------------- CURSOR MARKER (tap-to-walk) ----------------
  const marker = new THREE.Mesh(
    new THREE.RingGeometry(0.14, 0.2, 24),
    new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
  );
  marker.rotation.x = -Math.PI / 2;
  marker.position.y = 0.02;
  marker.visible = false;
  roomGroup.add(marker);
  let markerT = 0;

  function showMarker(x, z) {
    marker.position.set(x, 0.02, z);
    marker.visible = true;
    markerT = 0.9;
  }

  let nightMix = 0;

  function update(dt, elapsed, isSleeping) {
    const targetNight = isSleeping ? 1 : 0;
    nightMix += (targetNight - nightMix) * Math.min(1, dt * 2.2);

    hemiLight.intensity = 0.8 - nightMix * 0.48;
    dirLight.intensity = 1.2 - nightMix * 0.95;
    lampPointLight.intensity = 0.35 + nightMix * 1.5;
    lampShadeMat.emissiveIntensity = 0.35 + nightMix * 1.2;

    const dayCol = new THREE.Color(0x9cd3ff);
    const nightCol = new THREE.Color(0x16213e);
    windowGlassMat.color.copy(dayCol).lerp(nightCol, nightMix);

    const bgDay = new THREE.Color(0x232a3d);
    const bgNight = new THREE.Color(0x0d101b);
    scene.background.copy(bgDay).lerp(bgNight, nightMix);

    // toy bob
    toy.position.y = 0.33 + Math.sin(elapsed * 2.2) * 0.02;
    toy.rotation.y = Math.sin(elapsed * 0.8) * 0.4;
    toy.rotation.z = Math.sin(elapsed * 2.6) * 0.06;

    // food float
    if (foodGroup.visible) {
      foodGroup.rotation.y = elapsed * 1.8;
      foodGroup.position.y = 1.0 + Math.sin(elapsed * 5) * 0.03;
    }

    // marker anim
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
        scene.remove(p.sprite);
        p.sprite.material.dispose();
        particles.splice(i, 1);
        continue;
      }
      const progress = p.life / p.maxLife;
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * dt;
      p.sprite.position.z += p.vz * dt;
      p.sprite.material.opacity = 1 - progress * progress;
      const sc = p.baseScale * (1 + progress * 0.45);
      p.sprite.scale.set(sc, sc, 1);
    }
  }

  return {
    spawnParticles,
    showFoodProp,
    hideFoodProp,
    showMarker,
    foodGroup,
    toy,
    bed,
    bedWorld: bedLocalToWorld(0.05, 0.2),
    bedAngle: BED.angle,
    pilePos: PILE,
    tablePos: { x: 2.9, z: 0.3 },
    ROOM_SIZE,
    update
  };
};
