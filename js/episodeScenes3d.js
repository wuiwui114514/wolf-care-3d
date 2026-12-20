(function () {
  'use strict';
  const T = window.THREE;
  const mat = (color, roughness, extra) => new T.MeshStandardMaterial(Object.assign({ color, roughness: roughness === undefined ? 0.82 : roughness }, extra || {}));
  const box = (parent, size, position, material, name) => {
    const mesh = new T.Mesh(new T.BoxGeometry(size[0], size[1], size[2]), material);
    mesh.position.set(position[0], position[1], position[2]);
    mesh.castShadow = false; mesh.receiveShadow = false;
    if (name) mesh.name = name;
    parent.add(mesh);
    return mesh;
  };
  const wolfActor = (scale) => {
    const wolf = window.createWolfModel();
    wolf.root.scale.setScalar(scale);
    wolf.root.position.y = 0;
    return wolf;
  };
  const pointLamp = (parent, position, color, intensity, distance) => {
    const light = new T.PointLight(color, intensity, distance, 2);
    light.position.set(position[0], position[1], position[2]);
    light.castShadow = false;
    parent.add(light);
    return light;
  };

  function createExplore() {
    const scene = new T.Scene();
    scene.background = new T.Color(0xc7d4dc);
    scene.fog = new T.Fog(0xc7d4dc, 22, 52);
    const camera = new T.PerspectiveCamera(67, 1, 0.08, 90);
    camera.position.set(0, 1.62, 5.8);
    camera.rotation.order = 'YXZ';
    const hemi = new T.HemisphereLight(0xe0efff, 0x625a58, 1.35); scene.add(hemi);
    const sun = new T.DirectionalLight(0xffe7cc, 1.35); sun.position.set(-3, 8, 4); scene.add(sun);
    const ambientWork = new T.AmbientLight(0x7180aa, 0.12); scene.add(ambientWork);
    const wall = mat(0xb6a89d), wallSide = mat(0xc5b9aa), floor = mat(0x7f6d63), ceiling = mat(0x8c8682), trim = mat(0x544b4a);
    const door = mat(0x594a45), panel = mat(0x39465d), brass = mat(0xd9b66a, 0.35, { metalness: 0.55 });
    const routeBeaconMat = mat(0x668f9d, .35, { emissive: 0x244b58, emissiveIntensity: .58 });
    box(scene, [8, .22, 27], [0, -.12, -5], floor, 'hall-floor');
    box(scene, [8, .16, 27], [0, 4.15, -5], ceiling, 'hall-ceiling');
    box(scene, [.18, 4.15, 27], [-4.08, 2, -5], wall, 'left-hall-wall');
    box(scene, [.18, 4.15, 27], [4.08, 2, -5], wallSide, 'right-hall-wall');
    // Baseboards and repeating floor seams establish strong depth cues.
    box(scene, [.08, .24, 26.7], [-3.96, .12, -5], trim);
    box(scene, [.08, .24, 26.7], [3.96, .12, -5], trim);
    for (let z = 7; z >= -17; z -= 1.35) box(scene, [.16, .028, .34], [0, .015, z], routeBeaconMat, 'patrol-route-beacon');
    // Side doors, wall lamps and framed notices.
    for (const z of [2.2, -4.0, -10.0]) {
      box(scene, [.04, 2.55, 1.45], [-3.96, 1.3, z], door, 'room-door');
      box(scene, [.05, .16, .18], [-3.91, 1.2, z + .49], brass);
      box(scene, [.04, 2.65, 1.55], [3.96, 1.33, z - 1.5], panel, 'notice-panel');
      box(scene, [.06, .08, .08], [3.91, 2.45, z - 1.5], brass);
    }
    const lamps = [];
    for (const z of [4, 0, -4, -8, -12, -16]) {
      box(scene, [.74, .06, .35], [0, 4.02, z], mat(0xe4ddcf, .35, { emissive: 0xffdfa0, emissiveIntensity: .28 }));
      lamps.push(pointLamp(scene, [0, 3.72, z], 0xffe5be, 1.25, 8));
    }
    // End-of-hall duty room and desk.
    box(scene, [8, 4.15, .2], [0, 2, -18.55], wall, 'far-wall');
    box(scene, [2.3, 3.1, .18], [0, 1.55, -18.36], door, 'duty-room-door');
    box(scene, [1.95, 2.75, .05], [0, 1.48, -18.23], mat(0x283241));
    box(scene, [.13, .15, .08], [.72, 1.5, -18.12], brass);
    const poster = mat(0xd8c8a7, .9, { emissive: 0x352b1d, emissiveIntensity: .15 });
    box(scene, [1.1, 1.35, .045], [-2.7, 2.3, -18.4], poster);
    box(scene, [1.1, .07, .07], [-2.7, 3.0, -18.33], trim);
    box(scene, [2.3, .15, 1.05], [0, .78, -15.9], trim, 'night-shift-desk');
    box(scene, [2.16, .05, .9], [0, .89, -15.9], mat(0x725b4c));
    box(scene, [.78, .05, .52], [0, 1.02, -15.92], mat(0x394c62));
    const workLamp = pointLamp(scene, [0, 2.3, -15.3], 0xffbe76, 0, 9);

    // Interview room: evidence table, lamp, one restrained but non-graphic suspect silhouette.
    const interview = new T.Group(); interview.position.x = 20; interview.name = 'interview-room'; scene.add(interview);
    const interviewFloor = mat(0x4b4649), interviewWall = mat(0x595155), tableWood = mat(0x4b3b36), chairMat = mat(0x292d39);
    box(interview, [9, .22, 15], [0, -.12, -2], interviewFloor);
    box(interview, [.18, 4.2, 15], [-4.6, 2, -2], interviewWall);
    box(interview, [.18, 4.2, 15], [4.6, 2, -2], interviewWall);
    box(interview, [9, 4.2, .18], [0, 2, -9.55], interviewWall);
    box(interview, [2.4, .17, 1.35], [0, .92, -2.2], tableWood, 'interrogation-table');
    for (const x of [-1.02, 1.02]) for (const z of [-2.65, -1.75]) box(interview, [.11, .88, .11], [x, .43, z], chairMat);
    const interviewLight = pointLamp(interview, [0, 3.55, -2.8], 0xe5c593, .95, 8);
    box(interview, [.7, .035, .46], [0, 1.03, -2.2], mat(0xa4957b));
    box(interview, [.22, .08, .12], [.45, 1.05, -2.18], mat(0x303643));
    // Humanoid figures are made from Three.js meshes, not sprites.
    function makePerson(parent, x, y, z, colors, scale) {
      const person = new T.Group(); person.position.set(x, y, z); person.scale.setScalar(scale || 1); person.userData.limbs = []; parent.add(person);
      const torso = new T.Mesh(new T.CapsuleGeometry(.25, .48, 4, 8), mat(colors[0])); torso.position.y = .86; person.add(torso);
      const head = new T.Mesh(new T.SphereGeometry(.2, 14, 12), mat(colors[1])); head.position.y = 1.48; head.scale.set(.88, 1.08, .86); person.add(head);
      const hood = new T.Mesh(new T.SphereGeometry(.23, 12, 9), mat(colors[2] || colors[0])); hood.position.set(0, 1.48, -.045); hood.scale.set(.94, 1.08, .88); hood.material.side = T.DoubleSide; person.add(hood);
      for (const side of [-1, 1]) {
        const leg = new T.Mesh(new T.CapsuleGeometry(.095, .42, 3, 7), mat(0x262b35)); leg.position.set(side * .14, .25, .02); person.add(leg); person.userData.limbs.push({ mesh: leg, phase: side * Math.PI });
        const arm = new T.Mesh(new T.CapsuleGeometry(.075, .36, 3, 7), mat(colors[0])); arm.position.set(side * .31, .9, .02); arm.rotation.z = side * -.15; person.add(arm); person.userData.limbs.push({ mesh: arm, phase: side * Math.PI + Math.PI / 2 });
        const eye = new T.Mesh(new T.SphereGeometry(.025, 8, 6), mat(0x16161b)); eye.position.set(side * .067, 1.51, .165); person.add(eye);
      }
      return person;
    }
    const suspect = makePerson(interview, 0, .14, -3.5, [0x464855, 0x8d796e, 0x353541], .95);
    suspect.rotation.y = Math.PI;
    // A framed but deliberately blanked-out photograph hints that a former officer was removed from the roster.
    box(interview, [1.35, 1.45, .06], [-3.3, 2.25, -9.35], mat(0x29292f));
    box(interview, [.94, 1.04, .035], [-3.3, 2.28, -9.29], mat(0x11131b));
    box(interview, [.26, .22, .04], [-3.3, 2.67, -9.25], mat(0x596274));
    box(interview, [.48, .44, .04], [-3.3, 2.29, -9.25], mat(0x202530));
    const sealedBadge = new T.Mesh(new T.OctahedronGeometry(.16, 0), mat(0x9a8a66, .4, { metalness: .3 }));
    sealedBadge.position.set(-3.3, 1.84, -9.24); interview.add(sealedBadge);
    const redPin = new T.Mesh(new T.SphereGeometry(.055, 8, 6), mat(0x9f3d4b, .5, { emissive: 0x4c111c, emissiveIntensity: .3 }));
    redPin.position.set(3.45, 2.8, -9.22); interview.add(redPin);

    // Outdoor pursuit lane: raised curbs, alley walls, route beacons and a moving suspect.
    const alley = new T.Group(); alley.position.x = -20; alley.name = 'pursuit-alley'; scene.add(alley);
    const alleyFloor = mat(0x292b31), alleyWall = mat(0x34343b), alleyBrick = mat(0x494247), beaconMat = mat(0x668f9d, .35, { emissive: 0x244b58, emissiveIntensity: .55 });
    box(alley, [9, .22, 28], [0, -.12, -5], alleyFloor);
    box(alley, [.22, 4.8, 28], [-4.6, 2.25, -5], alleyWall);
    box(alley, [.22, 4.8, 28], [4.6, 2.25, -5], alleyBrick);
    box(alley, [9, 4.8, .22], [0, 2.25, -19], alleyWall);
    box(alley, [.08, .35, 27.8], [-4.43, .16, -5], mat(0x6c5351));
    box(alley, [.08, .35, 27.8], [4.43, .16, -5], mat(0x6c5351));
    for (let z = 6; z > -18; z -= 3) {
      box(alley, [.22, .08, .8], [0, .015, z], beaconMat, 'patrol-route-beacon');
    }
    for (const p of [[-3.2, .6, -1], [3.15, .55, -7], [-3.1, .65, -12]]) {
      box(alley, [1.1, 1.1, 1.1], p, mat(0x4f4847));
    }
    for (const z of [3, -4, -11, -17]) {
      box(alley, [.75, .07, .25], [-3.65, 4.05, z], mat(0x99929a, .4, { emissive: 0xb8a8b9, emissiveIntensity: .22 }));
    }
    const alleyLampA = pointLamp(alley, [-3.5, 3.8, -2], 0xc4c2d0, .55, 8);
    const alleyLampB = pointLamp(alley, [3.4, 3.8, -12], 0xe48e71, .42, 8);
    const runner = makePerson(alley, 0, 0, -8, [0x292832, 0x766d69, 0x1b1b22], 1.02);
    runner.rotation.y = Math.PI;
    const echo = wolfActor(.67); echo.root.position.set(0, 0, -14.7); echo.root.rotation.y = Math.PI; echo.root.visible = false;
    const echoMaterials = [];
    echo.root.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      const copies = list.map((source) => {
        const m = source.clone();
        if (m.color) m.color.set(0x8390a5);
        if (m.emissive) { m.emissive.set(0x28354d); m.emissiveIntensity = .35; }
        m.transparent = true; m.depthWrite = false; m.opacity = 0;
        echoMaterials.push(m); return m;
      });
      o.material = Array.isArray(o.material) ? copies : copies[0];
    });
    scene.add(echo.root);
    const wolf = echo;
    let echoLevel = 0, mode = 'patrol', anchorX = 0, playerX = 0, playerZ = 5.8, moveX = 0, moveY = 0, runnerZ = -8, runnerX = 0, runnerEscaped = false;
    let onNight = true, tension = 0;
    function setNight(v) {
      onNight = !!v;
      scene.background.set(onNight ? 0x101522 : 0xc7d4dc);
      scene.fog.color.set(onNight ? 0x101522 : 0xc7d4dc);
      hemi.intensity = onNight ? .28 : 1.35;
      sun.intensity = onNight ? .12 : 1.35;
      ambientWork.intensity = onNight ? .2 : .12;
      lamps.forEach((l) => { l.intensity = onNight ? .72 : .22; });
      workLamp.intensity = onNight ? .85 : .12;
      interviewLight.intensity = onNight ? .75 : .95;
      alleyLampA.intensity = onNight ? .46 : .7;
      alleyLampB.intensity = onNight ? .3 : .5;
      wolf.root.visible = false;
    }
    function setMode(next) {
      mode = next;
      anchorX = mode === 'interrogation' ? 20 : mode === 'chase' ? -20 : 0;
      playerX = 0;
      playerZ = mode === 'chase' ? 6.2 : 5.8;
      moveX = 0; moveY = 0;
      camera.position.set(anchorX + playerX, 1.62, playerZ);
      camera.rotation.order = 'YXZ'; camera.rotation.x = mode === 'interrogation' ? -.035 : 0; camera.rotation.y = 0; camera.rotation.z = 0;
      if (mode === 'chase') {
        runnerZ = -8; runnerX = 0; runnerEscaped = false;
        runner.position.set(anchorX + runnerX, 0, runnerZ); runner.visible = true;
      } else if (mode === 'interrogation') runner.visible = false;
      else runner.visible = false;
      suspect.visible = mode === 'interrogation';
      applyEcho(0);
    }
    function getRouteDistance() {
      const center = mode === 'chase' ? Math.sin((playerZ + 4) * .16) * .72 : 0;
      return Math.abs(playerX - center);
    }
    function getMetrics() {
      const dx = runner.position.x - (anchorX + playerX), dz = runnerZ - playerZ;
      return {
        mode,
        routeDistance: getRouteDistance(),
        atInterviewDoor: mode === 'patrol' && playerZ < -12.6 && Math.abs(playerX) < 2.7,
        suspectDistance: Math.hypot(dx, dz),
        suspectEscaped: mode === 'chase' && runnerEscaped,
        player: { x: playerX, z: playerZ },
        runner: { x: runnerX, z: runnerZ }
      };
    }
    function applyEcho(level) {
      echoLevel = Math.max(0, Math.min(1, level));
      const visible = mode === 'patrol' && echoLevel > .12;
      wolf.root.visible = visible;
      wolf.root.position.set(0, 0, -14.7 + Math.min(.6, echoLevel * .6));
      echoMaterials.forEach((m) => { m.opacity = visible ? Math.min(.52, echoLevel * .58) : 0; });
      if (visible) wolf.setState('idle', 0);
    }
    return {
      scene, camera, wolf,
      setNight,
      setMode,
      getMode: () => mode,
      getMetrics,
      getPlayer: () => ({ x: playerX, z: playerZ }),
      setMoveInput(x, y) { moveX = x; moveY = y; },
      setComfort() { interviewLight.intensity = 1.1; },
      setCamera(x, z, viewYaw, pitch) {
        playerX = x; playerZ = z;
        camera.position.set(anchorX + x, 1.62, z);
        camera.rotation.order = 'YXZ'; camera.rotation.y = viewYaw; camera.rotation.x = pitch; camera.rotation.z = 0;
      },
      setTension(amount) {
        tension = Math.max(0, Math.min(1, amount));
        applyEcho(tension);
        if (mode === 'patrol') {
          lamps.forEach((l, i) => { l.intensity = onNight ? .72 - tension * (.2 + (i % 2) * .12) : .22; });
          routeBeaconMat.emissiveIntensity = .58 - tension * .4;
        } else if (mode === 'chase') {
          alleyLampA.intensity = Math.max(.06, (onNight ? .46 : .7) - tension * .35);
          alleyLampB.intensity = Math.max(.04, (onNight ? .3 : .5) - tension * .3);
        }
      },
      setInterrogationLook(turn) {
        suspect.rotation.y = Math.PI + (turn % 2 ? -.11 : .11);
        interviewLight.intensity = .78 + (turn % 2) * .12;
      },
      resize(w, h) { camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); },
      update(dt, elapsed, stats) {
        const canMove = mode === 'patrol' || mode === 'chase';
        if (canMove) {
          const magnitude = Math.hypot(moveX, moveY);
          const ix = magnitude > 1 ? moveX / magnitude : moveX;
          const iy = magnitude > 1 ? moveY / magnitude : moveY;
          const speed = mode === 'chase' ? 4.35 : 3.45;
          playerX += (-Math.sin(camera.rotation.y) * iy + Math.cos(camera.rotation.y) * ix) * speed * dt;
          playerZ += (-Math.cos(camera.rotation.y) * iy - Math.sin(camera.rotation.y) * ix) * speed * dt;
          playerX = Math.max(-3.85, Math.min(3.85, playerX));
          playerZ = Math.max(-17.5, Math.min(8.0, playerZ));
          camera.position.set(anchorX + playerX, 1.62, playerZ);
        }
        if (mode === 'chase' && !runnerEscaped) {
          runnerZ -= dt * 1.36;
          runnerX = Math.sin(elapsed * 1.15) * .62;
          runner.position.set(anchorX + runnerX, 0, runnerZ);
          runner.rotation.y = Math.PI + Math.sin(elapsed * 1.8) * .08;
          runner.userData.limbs.forEach((limb) => { limb.mesh.rotation.x = Math.sin(elapsed * 10 + limb.phase) * .55; });
          if (runnerZ < -18.4) runnerEscaped = true;
        }
        const actor = mode === 'interrogation' ? suspect : runner;
        if (mode === 'patrol') {
          const footstep = Math.sin(elapsed * 8) * Math.min(1, Math.hypot(moveX, moveY));
          if (footstep) camera.position.y = 1.62 + Math.abs(footstep) * .018;
          else camera.position.y += (1.62 - camera.position.y) * Math.min(1, dt * 10);
        }
        void actor;
        wolf.update(dt, elapsed, stats || { trust: 25, burden: 40 });
      }
    };
  }

  function makeWeapon(parent, id, position) {
    const group = new T.Group(); group.name = 'weapon-' + id; parent.add(group); group.position.set(position[0], position[1], position[2]);
    const metal = mat(0x7d8994, .44, { metalness: .35 });
    if (id === '晾衣架') {
      const wire = new T.Mesh(new T.TorusGeometry(.22, .018, 5, 20), metal); wire.rotation.x = Math.PI / 2; wire.position.y = .13; group.add(wire);
      const hook = new T.Mesh(new T.TorusGeometry(.055, .014, 5, 12, Math.PI * 1.5), metal); hook.position.set(0, .34, 0); group.add(hook);
    } else if (id === '木棍') {
      const stick = new T.Mesh(new T.CylinderGeometry(.035, .045, .72, 8), mat(0x87603d)); stick.rotation.z = Math.PI / 2; stick.position.y = .08; group.add(stick);
    } else if (id === '巴掌' || id === '大声责骂') {
      const palm = new T.Mesh(new T.SphereGeometry(.2, 12, 10), mat(0xb68575)); palm.scale.set(1.15, .72, .24); palm.position.y = .09; group.add(palm);
      for (let i = 0; i < 4; i++) { const finger = new T.Mesh(new T.CylinderGeometry(.032, .04, .2, 6), mat(0xb68575)); finger.position.set(-.12 + i * .08, .24, 0); finger.rotation.z = -.12; group.add(finger); }
    } else if (id === '砖头') {
      group.add(new T.Mesh(new T.BoxGeometry(.42, .19, .28), mat(0x8d5047)));
    } else if (id === '木板') {
      const board = new T.Mesh(new T.BoxGeometry(.7, .07, .2), mat(0x876b4d)); board.rotation.z = -.1; board.position.y = .07; group.add(board);
    } else if (id === '平底锅') {
      const pan = new T.Mesh(new T.CylinderGeometry(.2, .2, .08, 18), mat(0x303743, .45, { metalness: .45 })); pan.position.y = .06; group.add(pan);
      const handle = new T.Mesh(new T.BoxGeometry(.35, .055, .075), mat(0x24262b)); handle.position.set(.27, .06, 0); group.add(handle);
    }
    group.userData.baseY = group.position.y;
    return group;
  }

  function createDarkRoom() {
    const scene = new T.Scene();
    scene.background = new T.Color(0x15131b);
    scene.fog = new T.Fog(0x15131b, 18, 46);
    const camera = new T.PerspectiveCamera(72, 1, .08, 90);
    camera.rotation.order = 'YXZ';
    let playerX = 0, playerZ = 3.5, moveX = 0, moveY = 0;
    let yaw = 0, pitch = 0, fatal = false;
    camera.position.set(playerX, 1.62, playerZ);
    camera.rotation.set(0, 0, 0);

    // Reuse the same recognizable home room as chapter one, then connect a kitchen wing.
    const home = window.createRoomEnvironment(scene);
    home.lights.hemi.intensity = .34;
    home.lights.dir.intensity = .32;
    home.lights.rim.intensity = .18;
    home.lights.lampLight.intensity = .92;
    const hemi = new T.HemisphereLight(0x8992ad, 0x201b22, .16); scene.add(hemi);
    const moon = new T.DirectionalLight(0x7f8aa8, .18); moon.position.set(-4, 8, 3); scene.add(moon);
    const kitchenLamp = pointLamp(scene, [14, 3.2, .2], 0xf1d09a, .62, 11);
    const darkFloor = mat(0x3e3940), wallMat = mat(0x4b4145), trim = mat(0x332d34), wood = mat(0x6d5248);

    // Short hallway joins the shared living room to the kitchen; all spaces are walkable.
    box(scene, [5.4, .18, 2.5], [7.3, -.1, 0], darkFloor, 'home-hall-floor');
    box(scene, [5.4, 3.8, .16], [7.3, 1.8, -1.28], wallMat, 'home-hall-wall');
    box(scene, [5.4, 3.8, .16], [7.3, 1.8, 1.28], wallMat, 'home-hall-wall');
    box(scene, [10, .2, 10], [14, -.1, 0], darkFloor, 'kitchen-floor');
    box(scene, [10, 4.1, .18], [14, 2, -5], wallMat, 'kitchen-back-wall');
    box(scene, [10, 4.1, .18], [14, 2, 5], wallMat, 'kitchen-front-wall');
    for (const z of [-3.2, 3.2]) box(scene, [.18, 4.1, 3.6], [9, 2, z], wallMat, 'kitchen-side-wall');
    box(scene, [.18, 4.1, 10], [19, 2, 0], wallMat, 'kitchen-east-wall');
    box(scene, [5.5, .95, .95], [14, .48, -2.5], wood, 'kitchen-counter');
    box(scene, [5.55, .08, 1], [14, 1, -2.5], mat(0x77706f));
    const drawer = new T.Group(); drawer.position.set(14, .75, -1.99); scene.add(drawer);
    box(drawer, [1.5, .28, .09], [0, 0, 0], mat(0x52423e), 'kitchen-drawer');
    box(drawer, [.25, .045, .06], [0, .02, .07], mat(0xc0a26a, .35, { metalness: .5 }));
    const knifeGroup = new T.Group(); knifeGroup.position.set(14, 1.1, -2.48); scene.add(knifeGroup); knifeGroup.visible = false;
    const blade = new T.Mesh(new T.BoxGeometry(.58, .035, .16), mat(0xb7c2cc, .26, { metalness: .82 })); blade.position.x = .21; blade.rotation.y = -.08; knifeGroup.add(blade);
    const handle = new T.Mesh(new T.BoxGeometry(.3, .07, .12), mat(0x40302b)); handle.position.x = -.21; knifeGroup.add(handle);
    box(scene, [1.3, 1.1, .5], [10.3, .55, -3.55], mat(0x48434b), 'refrigerator');

    // The prop table keeps the story objects from the existing chapter-three choices.
    const propTable = new T.Group(); propTable.position.set(-2.5, .61, 2.55); scene.add(propTable);
    box(propTable, [1.9, .18, .85], [0, -.11, 0], wood, 'prop-table');
    const weaponIds = ['晾衣架','木棍','巴掌','砖头','木板','平底锅','大声责骂'];
    const props = {};
    weaponIds.forEach((id, i) => { props[id] = makeWeapon(propTable, id, [((i%4)-1.5)*.37, 0, Math.floor(i/4)*.34]); props[id].visible = i < 6 || id === '大声责骂'; });

    const wolf = wolfActor(.7); scene.add(wolf.root);
    let wolfGoal = new T.Vector3(.15, 0, -3.1);
    function setDay(day, pressure) {
      fatal = false; wolf.root.visible = true;
      if (day >= 8) wolfGoal.set(4.85, 0, -3.72);
      else if (day >= 4) wolfGoal.set(-5.05, 0, -3.72);
      else wolfGoal.set(.15, 0, -3.1);
      wolf.setState(day >= 4 ? 'shy' : 'idle', 0);
      home.lights.hemi.intensity = Math.max(.18, .38 - (pressure || 0) * .012);
      home.lights.dir.intensity = Math.max(.12, .34 - (pressure || 0) * .016);
      home.lights.lampLight.intensity = .86 - (pressure || 0) * .025;
      kitchenLamp.intensity = Math.max(.18, .55 - (pressure || 0) * .018);
      drawer.position.z = -1.99;
    }
    function isWalkable(x, z) {
      const inLivingRoom = Math.hypot(x, z) <= 5.95;
      const inHall = x >= 4.8 && x <= 9.55 && Math.abs(z) <= 1.05;
      const inKitchen = x >= 9.55 && x <= 18.55 && Math.abs(z) <= 4.55;
      return inLivingRoom || inHall || inKitchen;
    }
    const blockers = [
      [-4.0, -1.25, -4.1, -.95], // bed
      [2.0, 3.85, -.55, 1.05], // living-room table
      [1.45, 3.4, -3.55, -1.85], // chore pile
      [-3.65, -1.35, 1.95, 3.2], // story props
      [11.15, 16.85, -3.22, -1.72], // kitchen counter
      [9.75, 10.9, -4.15, -3.0] // refrigerator
    ];
    function collides(x, z) {
      const r = .34;
      if (!isWalkable(x, z)) return true;
      if (x > 5.95 && x < 9.55 && Math.abs(z) > .98) return true;
      if (x > 5.65 && x < 6.35 && Math.abs(z) > 1.38) return true;
      if (x > 8.65 && x < 9.35 && Math.abs(z) > 1.38) return true;
      return blockers.some(([x1, x2, z1, z2]) => x + r > x1 && x - r < x2 && z + r > z1 && z - r < z2);
    }
    function getMetrics() {
      const kitchenDistance = Math.hypot(playerX - 14, playerZ + 1.99);
      return { player: { x: playerX, z: playerZ }, room: playerX >= 9.55 ? 'kitchen' : playerX > 4.8 && Math.abs(playerZ) < 1.1 ? 'hall' : 'living', nearDrawer: kitchenDistance < 1.2 };
    }
    function setCamera(x, z, viewYaw, viewPitch) {
      playerX = Number.isFinite(x) ? x : 0;
      playerZ = Number.isFinite(z) ? z : 3.5;
      yaw = Number.isFinite(viewYaw) ? viewYaw : 0;
      pitch = Number.isFinite(viewPitch) ? viewPitch : 0;
      camera.position.set(playerX, 1.62, playerZ);
      camera.rotation.order = 'YXZ'; camera.rotation.set(pitch, yaw, 0);
    }
    return {
      scene, camera, wolf,
      resize(w, h) { camera.aspect = w / Math.max(1,h); camera.updateProjectionMatrix(); },
      setDay,
      setMoveInput(x, y) { moveX = x; moveY = y; },
      getMetrics,
      setCamera,
      setLook(viewYaw, viewPitch) {
        yaw = viewYaw; pitch = Math.max(-.72, Math.min(.72, viewPitch));
        camera.rotation.order = 'YXZ'; camera.rotation.set(pitch, yaw, 0);
      },
      setSelected(id) {
        Object.keys(props).forEach((key) => {
          const selected = key === id;
          props[key].scale.setScalar(selected ? 1.18 : 1);
          props[key].position.y = props[key].userData.baseY + (selected ? .14 : 0);
        });
      },
      reactToPressure(id) {
        if (id === '大声责骂') wolf.setState('shy', 1.4);
        else wolf.reactHit();
        home.lights.lampLight.intensity = .24;
        setTimeout(() => { home.lights.lampLight.intensity = .68; }, 260);
      },
      showKitchen(openDrawer) {
        knifeGroup.visible = !!openDrawer;
        drawer.position.z = openDrawer ? -1.72 : -1.99;
      },
      showRoom() { kitchenLamp.intensity = .55; },
      setFatal() { fatal = true; wolf.root.visible = false; },
      setSpared() { fatal = false; wolf.root.visible = true; wolf.setState('shy', 0); },
      update(dt, elapsed, stats) {
        const magnitude = Math.hypot(moveX, moveY);
        const ix = magnitude > 1 ? moveX / magnitude : moveX;
        const iy = magnitude > 1 ? moveY / magnitude : moveY;
        if (!fatal && magnitude > .01) {
          const speed = 2.65;
          const dx = (-Math.sin(yaw) * iy + Math.cos(yaw) * ix) * speed * dt;
          const dz = (-Math.cos(yaw) * iy - Math.sin(yaw) * ix) * speed * dt;
          if (!collides(playerX + dx, playerZ)) playerX += dx;
          if (!collides(playerX, playerZ + dz)) playerZ += dz;
        }
        camera.position.set(playerX, 1.62 + Math.abs(Math.sin(elapsed * 8) * magnitude) * .018, playerZ);
        camera.rotation.order = 'YXZ'; camera.rotation.set(pitch, yaw, 0);
        home.update(dt, elapsed, true);
        if (!fatal) {
          const dx = wolfGoal.x - wolf.root.position.x, dz = wolfGoal.z - wolf.root.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist > .07) {
            const step = Math.min(dist, dt * 1.65);
            wolf.root.position.x += dx / dist * step; wolf.root.position.z += dz / dist * step;
            wolf.root.rotation.y = Math.atan2(dx, dz);
            wolf.setState('walk', 0);
          } else {
            wolf.root.position.x = wolfGoal.x; wolf.root.position.z = wolfGoal.z;
            wolf.root.rotation.y = Math.PI;
          }
          wolf.update(dt, elapsed, stats || { trust: 20, burden: 70 });
        }
      }
    };
  }

  window.WolfEpisodeScenes = { createExplore, createDarkRoom };
})();
