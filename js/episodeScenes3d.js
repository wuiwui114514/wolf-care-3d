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
    const scene = new T.Scene(); scene.background = new T.Color(0x15131b); scene.fog = new T.Fog(0x15131b, 14, 34);
    const camera = new T.PerspectiveCamera(49, 1, .1, 100);
    const roomCamera = new T.Vector3(0, 6.4, 11.5), roomLook = new T.Vector3(0, 1.15, -1.1);
    const kitchenCamera = new T.Vector3(14, 5.3, 10.5), kitchenLook = new T.Vector3(14, 1.2, -1.2);
    camera.position.copy(roomCamera); camera.lookAt(roomLook);
    const hemi = new T.HemisphereLight(0xb1bdd2, 0x251c24, .64); scene.add(hemi);
    const moon = new T.DirectionalLight(0x8896ba, .45); moon.position.set(-4, 8, 3); scene.add(moon);
    const practical = pointLamp(scene, [-3.8, 2.8, -2.4], 0xe4ab76, .5, 9);
    const deskLamp = pointLamp(scene, [4.4, 2.2, -2], 0xa5b7e0, .18, 7);
    const floorMat = mat(0x383139), wallMat = mat(0x4b4145), innerWall = mat(0x5a4c4b), darkTrim = mat(0x29242b), wood = mat(0x6d5248), mattress = mat(0x8b8790), blanket = mat(0x454c60);
    const bedGroup = new T.Group(); bedGroup.name = 'bedroom'; scene.add(bedGroup);
    box(bedGroup, [12, .2, 10], [0, -.1, 0], floorMat, 'room-floor');
    box(bedGroup, [.2, 4.2, 10], [-6, 2, 0], wallMat);
    box(bedGroup, [.2, 4.2, 10], [6, 2, 0], wallMat);
    box(bedGroup, [12, 4.2, .2], [0, 2, -5], innerWall);
    box(bedGroup, [3.2, 3.1, .2], [-1.1, 1.55, 4.9], wallMat);
    box(bedGroup, [3.2, 3.1, .2], [4.4, 1.55, 4.9], wallMat);
    box(bedGroup, [2.4, .22, 3.4], [-3.5, .4, -1.8], wood, 'bed-frame');
    box(bedGroup, [2.28, .25, 3.25], [-3.5, .62, -1.8], mattress, 'mattress');
    box(bedGroup, [2.3, .08, 1.25], [-3.5, .79, -2.75], blanket);
    box(bedGroup, [.95, .2, .55], [-3.5, .79, -.55], mat(0xc7c0b4));
    box(bedGroup, [2.65, .12, .18], [-3.5, .95, -3.55], wood);
    // Study desk and a tall bookcase form the other hiding corner.
    box(bedGroup, [2.25, .15, .9], [3.15, .95, -2.2], wood, 'study-desk');
    box(bedGroup, [.12, .9, .12], [2.15, .48, -1.9], darkTrim); box(bedGroup, [.12, .9, .12], [4.15, .48, -1.9], darkTrim);
    box(bedGroup, [.65, .035, .42], [3.2, 1.05, -2.2], mat(0x293548));
    box(bedGroup, [.18, 2.7, 1.15], [5.05, 1.35, -3.55], wood, 'bookcase');
    for (let y = .65; y < 2.6; y += .62) box(bedGroup, [.22, .055, 1.12], [5.04, y, -3.55], darkTrim);
    for (let i = 0; i < 9; i++) box(bedGroup, [.08 + (i%3)*.025, .4 + (i%2)*.08, .11], [4.91, .9 + Math.floor(i/3)*.62, -4.0 + (i%3)*.36], mat([0x48505f,0x71604d,0x706579][i%3]));
    // Small objects and lamp pools for depth.
    box(bedGroup, [1.9, .18, .85], [-2.5, .5, 2.6], wood, 'prop-table');
    const propTable = new T.Group(); propTable.position.set(-2.5, .61, 2.55); scene.add(propTable);
    const weaponIds = ['晾衣架','木棍','巴掌','砖头','木板','平底锅','大声责骂'];
    const props = {};
    weaponIds.forEach((id, i) => { props[id] = makeWeapon(propTable, id, [((i%4)-1.5)*.37, 0, Math.floor(i/4)*.34]); props[id].visible = i < 6 || id === '大声责骂'; });
    // Dim door, frame and edge trim.
    box(bedGroup, [1.55, 2.9, .12], [0, 1.45, -4.82], mat(0x292a35), 'back-door');
    box(bedGroup, [.15, .15, .09], [.56, 1.4, -4.72], mat(0x98815c, .4, { metalness: .25 }));
    // Separate kitchen set. It is shown by moving the 3D camera there on day twelve.
    const kitchen = new T.Group(); kitchen.position.x = 14; kitchen.name = 'kitchen'; scene.add(kitchen);
    box(kitchen, [10, .2, 10], [0, -.1, 0], mat(0x3e3940), 'kitchen-floor');
    box(kitchen, [10, 4.1, .18], [0, 2, -5], wallMat);
    box(kitchen, [.18, 4.1, 10], [-5, 2, 0], wallMat); box(kitchen, [.18, 4.1, 10], [5, 2, 0], wallMat);
    box(kitchen, [5.5, .95, .95], [0, .48, -2.5], wood, 'kitchen-counter');
    box(kitchen, [5.55, .08, 1], [0, 1, -2.5], mat(0x77706f));
    const drawer = new T.Group(); drawer.position.set(0, .75, -1.99); kitchen.add(drawer);
    box(drawer, [1.5, .28, .09], [0, 0, 0], mat(0x52423e), 'drawer-front');
    box(drawer, [.25, .045, .06], [0, .02, .07], mat(0xc0a26a, .35, { metalness: .5 }));
    const knifeGroup = new T.Group(); knifeGroup.position.set(0, 1.1, -2.48); kitchen.add(knifeGroup); knifeGroup.visible = false;
    const blade = new T.Mesh(new T.BoxGeometry(.58, .035, .16), mat(0xb7c2cc, .26, { metalness: .82 })); blade.position.x = .21; blade.rotation.y = -.08; knifeGroup.add(blade);
    const handle = new T.Mesh(new T.BoxGeometry(.3, .07, .12), mat(0x40302b)); handle.position.x = -.21; knifeGroup.add(handle);
    box(kitchen, [1.3, 1.1, .5], [-3.7, .55, -3.55], mat(0x48434b), 'refrigerator');
    const kitchenLight = pointLamp(kitchen, [0, 3.3, .2], 0xf1d09a, .65, 11);
    const wolf = wolfActor(.7); scene.add(wolf.root);
    let wolfGoal = new T.Vector3(0, 0, -2.4), fatal = false, transitionView = false;
    function moveCamera() {
      const dest = transitionView ? kitchenCamera : roomCamera;
      const look = transitionView ? kitchenLook : roomLook;
      camera.position.lerp(dest, .16);
      camera.lookAt(look);
    }
    function setDay(day, pressure) {
      fatal = false; wolf.root.visible = true;
      if (day < 12) knifeGroup.visible = false;
      if (day >= 8) wolfGoal.set(4.85, 0, -3.72);
      else if (day >= 4) wolfGoal.set(-5.05, 0, -3.72);
      else wolfGoal.set(.15, 0, -3.1);
      wolf.setState(day >= 4 ? 'shy' : 'idle', 0);
      practical.intensity = Math.max(.12, .55 - (pressure || 0) * .028);
      deskLamp.intensity = .12 + Math.min(.35, (pressure || 0) * .018);
      kitchenLight.intensity = transitionView ? 1.05 : .45;
      drawer.position.z = -1.99;
    }
    return {
      scene, camera, wolf,
      resize(w, h) { camera.aspect = w / Math.max(1,h); camera.updateProjectionMatrix(); },
      setDay,
      orbit(dx, dy) {
        if (transitionView) return;
        roomCamera.x = Math.max(-4.2, Math.min(4.2, roomCamera.x + dx * .018));
        roomCamera.z = Math.max(8.2, Math.min(15.5, roomCamera.z + dy * .02));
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
        practical.intensity = .18;
        setTimeout(() => { practical.intensity = .48; }, 260);
      },
      showKitchen(openDrawer) {
        transitionView = true;
        knifeGroup.visible = !!openDrawer;
        drawer.position.z = openDrawer ? -1.72 : -1.99;
      },
      showRoom() {
        transitionView = false; roomCamera.copy(new T.Vector3(0, 6.4, 11.5)); roomLook.copy(new T.Vector3(0, 1.15, -1.1));
        kitchenLight.intensity = .45;
      },
      setFatal() { fatal = true; wolf.root.visible = false; transitionView = false; },
      setSpared() { fatal = false; wolf.root.visible = true; transitionView = false; wolf.setState('shy', 0); },
      update(dt, elapsed, stats) {
        moveCamera();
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
