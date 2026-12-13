// Main game controller: orbit camera, drag-to-carry, tap-to-walk, chase toy,
// speech bubble with critter sounds, personality stats & chore events.
(function () {
  const STORAGE_KEY = 'wolf_officer_chibi_v1';

  // ---------------- DOM ----------------
  const $ = (id) => document.getElementById(id);
  const container = $('canvas-container');
  const elMoodTag = $('mood-tag');
  const elFoodDrawer = $('food-drawer');
  const elBurdenPill = $('burden-pill');
  const elSleepBtn = document.querySelector('[data-act="sleep"]');
  const elEatBtn = document.querySelector('[data-act="eat"]');
  const elSoundBtn = $('btn-sound');
  const elCamBtn = $('btn-cam');
  const elHelpBtn = $('btn-help');
  const elHelpModal = $('help-modal');
  const elHelpOk = $('help-btn-ok');
  const elModal = $('event-modal');
  const elModalTitle = $('modal-title');
  const elModalDesc = $('modal-desc');
  const elBtnShare = $('modal-btn-share');
  const elBtnLet = $('modal-btn-let');
  const elBtnClose = $('modal-btn-close');
  const elTouchTip = $('touch-tip');
  const elBubble = $('world-bubble');
  const elBubbleSfx = $('wb-sfx');
  const elBubbleText = $('wb-text');

  const statEls = {};
  ['hunger', 'energy', 'trust', 'burden'].forEach((k) => {
    statEls[k] = {
      val: $('stat-' + k + '-val'),
      bar: $('stat-' + k + '-bar'),
      item: $('stat-' + k + '-val').closest('.stat-item')
    };
  });

  // ---------------- STATE ----------------
  const defaultStats = { hunger: 72, energy: 78, trust: 62, burden: 38, helpedCount: 0 };
  let stats = loadStats();
  let isSleeping = false;
  let activeEvent = null;
  let nextEventTimer = 20 + Math.random() * 10;
  let zzzTimer = 0;
  let cameraShake = 0;
  let introSaid = false;
  let foodHideTimer = 0;
  let toyCooldown = 0;
  let toyReleasedAt = -99;

  // --- autonomous behaviour: he does little things on his own ---
  let idleTimer = 6;          // countdown to the next spontaneous action
  let idleAction = null;       // { type, t, duration, ... }
  let idleTalkTimer = 8;
  let sleepTravel = null;   // { x, z, t }
  let walkTarget = null;    // { x, z } tap-to-walk
  let introTimer = 1.2;     // seconds until the intro line (works even without setTimeout)
  let lastInteract = 0;     // seconds on the game clock
  let stepSoundTimer = 0;

  function loadStats() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return Object.assign({}, defaultStats, JSON.parse(raw));
    } catch (e) {}
    return Object.assign({}, defaultStats);
  }
  function saveStats() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(stats)); } catch (e) {}
  }
  const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  // ---------------- DIALOGUES ----------------
  const SFX = {
    bark: ['汪！', '汪呜！', '嗷、汪！'],
    whine: ['呜……', '呜嗯……', '呜…呜……'],
    yelp: ['嗷呜！！', '呜哇！'],
    hum: ['唔嗯~', '哼呜~', '呜~'],
    sleep: ['呼…呼…Zzz', '呼噜……', '嗯…Zzz'],
    heavy: ['嘿咻…嘿咻…', '哼哧…']
  };
  const DIALOGUES = {
    intro: [
      '报、报告！我是刚来报到的狼警官……虽然看起来有点大只，其实特别胆小，请、请多关照！有什么脏活累活都可以推给我！'
    ],
    love: [
      '呜…像我这样没用又胆小的家伙，真的可以被这样温柔地摸摸吗？……谢谢你，你的手心好暖……',
      '唔唔…尾巴不小心自己摇起来了！对不起扫到灰尘了吗？待会我立刻把地板再擦三遍！',
      '被、被夸奖了…耳朵有点发烫……其实刚才房间里的杂物我也顺手整理过了，千万别和我客气！',
      '只是轻轻安抚一下，我就觉得自己能再帮大家扛十箱文件了…真的非常感谢你……'
    ],
    headpat: [
      '哇啊！帽、帽子歪了吗？……原来只是在摸头呀，我还以为自己又做错事要被骂了……',
      '请、请轻一点…耳朵很敏感的……呜，但是这样好安心……'
    ],
    chestTap: [
      '呀！别、别戳胸口啦……我只是平时抢着帮队友搬重物才长了这点肌肉，其实胆子比兔子还小……',
      '呜…毛被弄乱了吗？对不起，是不是看起来太凶吓到你了？我一点都不凶的……'
    ],
    tailTap: [
      '呜哇！！尾、尾巴被抓住了！吓死我了…对不起，是不是它挡住你的路了？',
      '唔…尾巴很蓬松对吧？冬天可以给你当抱枕用，只要你不嫌弃……'
    ],
    pickup: [
      '咦、咦？我飞起来了？！呜…请不要突然拎我，我会晕的……',
      '呜哇…好高……我、我会乖乖不动，你拎着的时候请轻一点……'
    ],
    dropped: [
      '嗯…到这里就可以了吗？谢谢、谢谢你拎着我……',
      '呼…落地了。那个，有需要我帮忙搬东西随时叫我！'
    ],
    chase: [
      '汪！那个红色的玩具球！我、我可以帮你把它叼回来！',
      '哼哼，这次我一定能追上！……啊，请别告诉别人我跑得这么慢。'
    ],
    caught: [
      '汪呜！抓、抓到了！这个应该还给你……还是我帮你收好？',
      '嘿咻——好，玩具叼回来了！这么点小事不用感谢我啦！'
    ],
    dragToy: ['汪！这边吗？我来我来！', '等我等我，马上就追到！'],
    sit: ['坐、坐一下下……你没在看我做错什么吧？……没有就好。'],
    idle: [
      '……那份巡逻报告，不知道大家写完了没有……',
      '如果有人忙不过来，我可以按下巴铃……啊没有，我是说我可以帮忙！',
      '呜，房间里好安静……要不要擦擦地板呢？',
      '尾巴今天好像有点兴奋，抱歉抱歉。'
    ],
    hit: [
      '对、对不起！！是我不好！就算那件事原本是队长弄错的，也肯定是我没提前提醒才害大家受累……请只骂我一个就好了！',
      '呜…好痛……对不起我又挡路了吗？别去怪旁边的小队，所有的错都算在我头上吧……',
      '唔嗯…我知道自己这么大只却这么胆小很丢人……我会更努力干活弥补的，请不要讨厌我……',
      '对不起！咖啡洒了不是新人的错，是我路过时呼吸太大声吓到他了……扣我晚饭也没关系的……'
    ],
    eat: {
      meat: '哇…这么大一块烤肉排真的给我吗？！那、那我先吃一小角，剩下的留给你和值夜班的大家垫肚子！',
      pudding: '草莓布丁…好甜好软……像我这样粗手粗脚的家伙吃这么精致的点心，真有点受宠若惊……',
      milk: '热呼呼的牛奶……喝下去之后感觉不那么紧张了。杯子待会我自己洗，顺便把厨房的碗也一起洗掉吧！',
      bone: '咔嚓咔嚓…好香的骨头饼干！那个…如果你不介意，我能分一半带去给门口值岗的同事吗？'
    },
    sleep: [
      '呼…唔…那份执勤报告……让我来写就好……大家先去休息吧……呼噜……',
      '没关系的…这点小事我一个人扛得住……不用管我……晚安……',
      '居然能睡这么软的床…真的可以吗……谢谢你帮我盖被子……呼……'
    ],
    wake: [
      '呜哇！我、我睡着了吗？！真对不起耽误干活了！还有什么别人没做完的事吗，现在全部交给我！'
    ]
  };

  // ---- bonk tools: pick one, then whack him with it ----
  const WEAPONS = {
    hand: {
      label: '👋 徒手拍', trust: 12, energy: 6, burden: 9, shake: 0.2,
      sound: 'playHit', particle: 'hit', particleCount: 5, swing: null,
      lines: DIALOGUES.hit
    },
    brick: {
      label: '🧱 板砖', trust: 22, energy: 14, burden: 14, shake: 0.55,
      sound: 'playBonk', particle: 'hit', particleCount: 10, swing: 'brick',
      lines: [
        '呜哇！！板、板砖?!为什么随身带着这种东西啊！…对不起，我这就去反省！',
        '呜嗯…头上好痛……是不是我在梦里也偷懒了？对不起对不起！',
        '嗷呜……砖头都搬家了，回头我把仓库也重新码一遍！'
      ]
    },
    pan: {
      label: '🍳 平底锅', trust: 18, energy: 12, burden: 12, shake: 0.45,
      sound: 'playBonk', particle: 'star', particleCount: 9, swing: 'pan',
      lines: [
        '哐——！！耳朵嗡嗡的…锅、锅子是不是被我敲凹了？我待会去买新的赔！',
        '呜哇…眼前有小星星…对不起！今天晚饭我来洗一百个盘子！',
        '嗷…这声音好响…隔壁小队要不要紧？我去道歉！'
      ]
    },
    paper: {
      label: '📰 报纸卷', trust: 8, energy: 4, burden: 7, shake: 0.12,
      sound: 'playPaper', particle: 'star', particleCount: 5, swing: 'paper',
      lines: [
        '啪！…呜…报纸卷其实一点都不痛…所以请、请用力一点也没关系…咦，我在说什么啊。',
        '呜…像被教官训话一样……我错了我错了，马上写检讨！',
        '啪嗒…纸屑掉了一地…对不起，我马上打扫！'
      ]
    },
    squirt: {
      label: '🔫 水枪', trust: 6, energy: 8, burden: 5, shake: 0.08,
      sound: 'playSplash', particle: 'star', particleCount: 7, swing: 'squirt',
      lines: [
        '咿呀——！水、水好冰！毛都湿透了……呜，等我甩干，别拍下来！',
        '嗷呜…湿答答的…对不起！我这就去阳台罚站滴水！',
        '抖抖抖…啊，水甩到你了吗？对不起对不起！'
      ]
    }
  };

  const BURDEN_EVENTS = [
    { title: '巡逻队的积压报告', desc: '隔壁小队把 12 份逾期报告全堆在门口偷懒去了。狼警官正悄悄把箱子往自己怀里抱，小声嘟囔着："大家一定很累了，这些本来也该我顺手检查的……"' },
    { title: '打翻的咖啡与黑锅', desc: '同事不小心把咖啡泼到了值班表上，却慌张地跑开了。狼警官正拿抹布跪地猛擦，准备等长官来时主动说是自己撞翻的。' },
    { title: '堆积如山的仓库快递', desc: '后勤组说今天不想加班就下班了。狼警官背起两箱沉甸甸的器材，浑身冒汗还硬撑着笑："我力气大，多扛一点也没关系的，可不能麻烦别人……"' },
    { title: '没洗的碗筷和垃圾桶', desc: '茶水间堆满了大家用完的杯盘。狼警官默默挽起战术手套准备全包了："反正我也没什么本事，能帮大家扫扫卫生就已经很开心了。"' },
    { title: '队友训练迟到的惩罚', desc: '新来的队员睡过头没赶上集合，狼警官正准备举手替他顶罪："是我昨晚没去敲门叫醒他，加罚跑圈也请让我替他跑吧！"' }
  ];

  // ---------------- BUBBLE (typewriter, world anchored) ----------------
  let bubbleText = '', bubbleShown = 0, bubbleTyping = false, bubbleVisibleT = 0;
  let curSfx = '';
  let nowSec = 0;

  function say(text, sfx) {
    bubbleText = text;
    bubbleShown = 0;
    bubbleTyping = true;
    bubbleVisibleT = 5.5;
    elBubble.classList.remove('hidden', 'pop');
    void elBubble.offsetWidth;
    elBubble.classList.add('pop', 'typing');
    elBubbleText.textContent = '';
    // Natural bark sounds while talking (no voice line)
    if (sfx) {
      curSfx = sfx;
      elBubbleSfx.textContent = sfx;
      playCritterSound(sfx);
    }
    lastInteract = nowSec;
  }

  function playCritterSound(sfx) {
    if (SFX.bark.includes(sfx)) window.WolfAudio.playBark();
    else if (SFX.whine.includes(sfx) || SFX.yelp.includes(sfx)) window.WolfAudio.playWhine();
    else if (SFX.hum.includes(sfx)) window.WolfAudio.playLove();
    else if (SFX.sleep.includes(sfx)) window.WolfAudio.playSleep();
    else if (SFX.heavy.includes(sfx)) window.WolfAudio.playHelp();
  }

  function line(text, sfxKey) {
    say(text, pick(SFX[sfxKey]));
  }

  function updateBubble(dt) {
    if (bubbleTyping) {
      bubbleShown = Math.min(bubbleText.length, bubbleShown + dt * 26);
      elBubbleText.textContent = bubbleText.slice(0, Math.floor(bubbleShown));
      if (bubbleShown >= bubbleText.length) {
        bubbleTyping = false;
        elBubble.classList.remove('typing');
      }
    } else if (bubbleVisibleT > 0) {
      bubbleVisibleT -= dt;
      if (bubbleVisibleT <= 0) {
        elBubble.classList.add('hidden');
        elBubbleText.textContent = '';
        curSfx = '';
      }
    }
  }

  // ---------------- THREE.JS SETUP ----------------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x232a3d);
  scene.fog = new THREE.FogExp2(0x232a3d, 0.03);

  const camera = new THREE.PerspectiveCamera(
    40,
    (window.innerWidth || 360) / (window.innerHeight || 720),
    0.1,
    60
  );
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  container.appendChild(renderer.domElement);

  const room = window.createRoomEnvironment(scene);
  const wolf = window.createWolfModel();
  scene.add(wolf.root);

  const ROOM_LIMIT = 3.6;
  const wolfPos = new THREE.Vector3(0, 0, 0.6);
  let wolfYaw = Math.PI; // face the camera at start

  // Soft blob shadow under the wolf (reads better on phones)
  const blobCanvas = document.createElement('canvas');
  blobCanvas.width = blobCanvas.height = 64;
  {
    const c = blobCanvas.getContext('2d');
    const g = c.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(0,0,0,0.42)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  }
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(blobCanvas), transparent: true, depthWrite: false })
  );
  blob.rotation.x = -Math.PI / 2;
  blob.scale.set(0.95, 0.85, 1);
  blob.position.y = 0.012;
  scene.add(blob);

  // ---------------- CAMERA ----------------
  const isLandscape = () => window.innerWidth > window.innerHeight;
  const camState = {
    theta: isLandscape() ? 0.25 : 0.15,
    phi: isLandscape() ? 1.18 : 1.2,
    radius: isLandscape() ? 5.2 : 4.4,
    targetTheta: isLandscape() ? 0.25 : 0.15,
    targetPhi: isLandscape() ? 1.18 : 1.2,
    targetRadius: isLandscape() ? 5.2 : 4.4,
    focus: new THREE.Vector3(0, 0.62, 0.4),
    targetFocus: new THREE.Vector3(0, 0.62, 0.4)
  };

  function fitCamera() {
    const aspect = window.innerWidth / window.innerHeight;
    if (aspect >= 1) {
      camState.targetRadius = 4.3 + 1.0 / Math.min(aspect, 2.2);
    } else {
      camState.targetRadius = 4.3 + (1.0 - aspect) * 0.9;
    }
    camState.targetPhi = aspect >= 1 ? 1.2 : 1.22;
  }

  function resetCamera() {
    camState.targetTheta = isLandscape() ? 0.25 : 0.15;
    fitCamera();
    const t = isSleeping ? room.bedWorld : wolfPos;
    camState.targetFocus.set(t.x * 0.75, isSleeping ? 0.45 : 0.62, t.z * 0.75);
  }

  // ---------------- WALK HELPERS ----------------
  function moveToward(pos, tx, tz, speed, dt) {
    const dx = tx - pos.x, dz = tz - pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.02) return 0;
    const step = Math.min(dist, speed * dt);
    pos.x += (dx / dist) * step;
    pos.z += (dz / dist) * step;
    const targetYaw = Math.atan2(dx, dz);
    let diff = ((targetYaw - wolfYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    wolfYaw += diff * Math.min(1, dt * 9);
    return dist;
  }

  function setWolfMovingState(s) {
    if (wolf.getState() !== s) wolf.setState(s, 0);
  }

  function setWolfWalkState(s) {
    setWolfMovingState(s);
    wolf.walkPhase = 0;
  }

  // ---------------- INTERACTION ----------------
  function wakeUp() {
    if (!isSleeping) return;
    isSleeping = false;
    sleepTravel = null;
    wolf.setState('idle', 0);
    elSleepBtn.classList.remove('active');
    elSleepBtn.querySelector('.act-name').textContent = '睡';
    elSleepBtn.querySelector('.act-sub').textContent = '哄睡休息';
    room.hideFoodProp();
    resetCamera();
    line(pick(DIALOGUES.wake), 'yelp');
  }

  function closeFoodDrawer() {
    elFoodDrawer.classList.add('hidden');
    elEatBtn.classList.remove('active');
    if (elWeaponDrawer) {
      elWeaponDrawer.classList.add('hidden');
      elHitBtn.classList.remove('active');
    }
  }

  function performLove(customLine, particlePos) {
    idleAction = null;
    if (isSleeping) {
      isSleeping = false;
      wolf.setState('idle', 0);
      elSleepBtn.classList.remove('active');
      elSleepBtn.querySelector('.act-name').textContent = '睡';
      resetCamera();
    }
    closeFoodDrawer();
    room.hideFoodProp();
    wolf.setState('love', 2.8);
    stats.trust = clamp(stats.trust + 10);
    stats.burden = clamp(stats.burden - 10);
    room.spawnParticles('heart', particlePos || new THREE.Vector3(wolfPos.x, 0.95, wolfPos.z + 0.2), 7);
    line(customLine || pick(DIALOGUES.love), 'hum');
    updateUI();
  }

  function performHit(weapon) {
    idleAction = null;
    if (isSleeping) {
      isSleeping = false;
      elSleepBtn.classList.remove('active');
      elSleepBtn.querySelector('.act-name').textContent = '睡';
      elSleepBtn.querySelector('.act-sub').textContent = '哄睡休息';
      resetCamera();
    }
    closeWeaponDrawer();
    closeFoodDrawer();
    room.hideFoodProp();
    wolf.setState('hit', 2.6);
    wolf.reactHit();
    const w = WEAPONS[weapon] || WEAPONS.hand;
    stats.trust = clamp(stats.trust - w.trust);
    stats.energy = clamp(stats.energy - w.energy);
    stats.burden = clamp(stats.burden + w.burden); // he blames himself even more
    cameraShake = w.shake;
    window.WolfAudio[w.sound]();
    const hitPos = new THREE.Vector3(wolfPos.x, 0.85, wolfPos.z + 0.2);
    room.spawnParticles(w.particle, hitPos, w.particleCount);
    if (w.swing) room.swingWeapon(w.swing);
    say(pick(w.lines), pick(SFX.yelp));
    updateUI();
  }

  function performEat(foodType) {
    idleAction = null;
    if (isSleeping) wakeUp();
    closeFoodDrawer();
    const rewards = {
      meat: { hunger: 30, energy: 10, burden: -8, trust: 6 },
      pudding: { hunger: 18, energy: 6, burden: -12, trust: 9 },
      milk: { hunger: 16, energy: 14, burden: -10, trust: 7 },
      bone: { hunger: 22, energy: 6, burden: -6, trust: 8 }
    };
    const r = rewards[foodType] || rewards.meat;
    wolf.setState('eat', 3.2);
    room.showFoodProp(foodType);
    // food floats right at his mouth
    const fx = wolfPos.x + Math.sin(wolfYaw) * 0.45;
    const fz = wolfPos.z + Math.cos(wolfYaw) * 0.45;
    room.foodGroup.position.set(fx, 0.78, fz);
    foodHideTimer = 3.2;

    stats.hunger = clamp(stats.hunger + r.hunger);
    stats.energy = clamp(stats.energy + r.energy);
    stats.burden = clamp(stats.burden + r.burden);
    stats.trust = clamp(stats.trust + r.trust);

    window.WolfAudio.playEat();
    room.spawnParticles('star', new THREE.Vector3(fx, 0.9, fz), 6);
    line(DIALOGUES.eat[foodType] || DIALOGUES.eat.meat, 'hum');
    updateUI();
  }

  function toggleSleep() {
    closeFoodDrawer();
    room.hideFoodProp();
    if (isSleeping) {
      wakeUp();
      updateUI();
      return;
    }
    if (wolf.getState() === 'eat') { /* let it finish, sleep overrides */ }
    walkTarget = null;
    isSleeping = true;
    sleepTravel = { t: 0 };
    wolf.setState('sleep', 0);
    elSleepBtn.classList.add('active');
    elSleepBtn.querySelector('.act-name').textContent = '醒';
    elSleepBtn.querySelector('.act-sub').textContent = '叫醒他';
    line(pick(DIALOGUES.sleep), 'hum');
    updateUI();
  }

  // ---------------- BURDEN EVENTS ----------------
  function triggerBurdenPrompt() {
    if (activeEvent) return;
    activeEvent = pick(BURDEN_EVENTS);
    elBurdenPill.classList.remove('hidden');
    window.WolfAudio.playAlert();
  }

  function openBurdenEvent() {
    if (!activeEvent) activeEvent = pick(BURDEN_EVENTS);
    elModalTitle.textContent = activeEvent.title;
    elModalDesc.textContent = activeEvent.desc;
    elModal.classList.remove('hidden');
  }

  elBurdenPill.addEventListener('click', openBurdenEvent);

  elBtnShare.addEventListener('click', () => {
    elModal.classList.add('hidden');
    elBurdenPill.classList.add('hidden');
    activeEvent = null;
    nextEventTimer = 26;
    if (isSleeping) wakeUp();
    wolf.setState('love', 2.8);
    stats.trust = clamp(stats.trust + 14);
    stats.burden = clamp(stats.burden - 18);
    room.spawnParticles('heart', new THREE.Vector3(wolfPos.x, 0.95, wolfPos.z + 0.2), 7);
    say('不、不用！怎么能让主人你亲自帮我分担这种杂事呢？！……呜，谢谢你拦住我，心里一下子轻松了好多……', pick(SFX.whine));
    updateUI();
  });

  elBtnLet.addEventListener('click', () => {
    elModal.classList.add('hidden');
    elBurdenPill.classList.add('hidden');
    activeEvent = null;
    nextEventTimer = 26;
    if (isSleeping) wakeUp();
    // head to the chore pile and help
    walkTarget = { x: room.pilePos.x - 0.8, z: room.pilePos.z + 0.9, arriving: 'helping' };
    stats.burden = clamp(stats.burden + 16);
    stats.energy = clamp(stats.energy - 8);
    stats.trust = clamp(stats.trust + 4);
    stats.helpedCount += 1;
    room.spawnParticles('star', new THREE.Vector3(wolfPos.x, 0.7, wolfPos.z), 5);
    line('太好了，这些活就全交给我吧！能帮上大家的忙我真的很开心……嘿咻，一点都不重！', 'heavy');
    updateUI();
  });

  elBtnClose.addEventListener('click', () => elModal.classList.add('hidden'));
  elModal.addEventListener('click', (e) => { if (e.target === elModal) elModal.classList.add('hidden'); });

  // ---------------- HELP ----------------
  elHelpBtn.addEventListener('click', () => elHelpModal.classList.remove('hidden'));
  elHelpOk.addEventListener('click', () => elHelpModal.classList.add('hidden'));
  elHelpModal.addEventListener('click', (e) => { if (e.target === elHelpModal) elHelpModal.classList.add('hidden'); });

  // ---------------- BUTTONS ----------------
  const elWeaponDrawer = $('weapon-drawer');
  const elHitBtn = document.querySelector('[data-act="hit"]');

  function closeWeaponDrawer() {
    elWeaponDrawer.classList.add('hidden');
    elHitBtn.classList.remove('active');
  }
  document.querySelector('[data-act="love"]').addEventListener('click', () => performLove());
  elHitBtn.addEventListener('click', () => {
    elFoodDrawer.classList.add('hidden');
    elEatBtn.classList.remove('active');
    elWeaponDrawer.classList.toggle('hidden');
    elHitBtn.classList.toggle('active', !elWeaponDrawer.classList.contains('hidden'));
  });
  elEatBtn.addEventListener('click', () => {
    closeWeaponDrawer();
    elFoodDrawer.classList.toggle('hidden');
    elEatBtn.classList.toggle('active', !elFoodDrawer.classList.contains('hidden'));
  });
  elSleepBtn.addEventListener('click', () => toggleSleep());

  document.querySelectorAll('.weapon-chip').forEach((btn) => {
    btn.addEventListener('click', () => performHit(btn.dataset.weapon));
  });
  document.querySelectorAll('.food-chip').forEach((btn) => {
    btn.addEventListener('click', () => performEat(btn.dataset.food));
  });

  elSoundBtn.addEventListener('click', () => {
    const muted = window.WolfAudio.toggleMute();
    elSoundBtn.textContent = muted ? '🔇' : '🔊';
  });

  elCamBtn.addEventListener('click', resetCamera);

  // ---------------- POINTER: orbit / carry / walk / toy ----------------
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pointers = new Map();
  let mode = null;          // null | 'orbit' | 'carry' | 'toy'
  let dragStart = null;
  let lastPinch = null;
  let lastCarry = null;
  let toyGrabOffset = new THREE.Vector3();
  let interactGeo = null;

  function setNdc(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
  }

  function hitWolf() {
    wolf.root.updateMatrixWorld(true);
    const hits = raycaster.intersectObject(wolf.root, true);
    return hits.find((h) => h.object.userData && h.object.userData.part) || null;
  }

  function hitToy() {
    const hits = raycaster.intersectObject(room.toy, true);
    return hits[0] || null;
  }

  // Invisible plane at wolf chest height for carrying
  function chestPlane() {
    if (interactGeo) interactGeo.dispose();
    interactGeo = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(0.45));
    return interactGeo;
  }

  function carryToPointer(clientX, clientY) {
    setNdc(clientX, clientY);
    const pt = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(chestPlane(), pt)) {
      lastCarry = { x: pt.x, z: pt.z };
    }
  }

  function floorPoint(clientX, clientY) {
    setNdc(clientX, clientY);
    const pt = new THREE.Vector3();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    if (!raycaster.ray.intersectPlane(plane, pt)) return null;
    return pt;
  }

  function partTarget(part) {
    return new THREE.Vector3(
      wolfPos.x + (Math.random() - 0.5) * 0.25,
      part === 'cap' || part === 'head' ? 1.05 : 0.85,
      wolfPos.z + Math.random() * 0.15 + 0.15
    );
  }

  const canvasEl = renderer.domElement;

  canvasEl.addEventListener('pointerdown', (e) => {
    window.WolfAudio.unlock();
    canvasEl.setPointerCapture && canvasEl.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now() });
    if (pointers.size === 2) {
      mode = 'orbit';
      lastPinch = pinchDist();
      return;
    }
    if (pointers.size > 2) return;

    setNdc(e.clientX, e.clientY);
    const toyHit = hitToy();
    const wolfHit = toyHit ? null : hitWolf();

    if (toyHit) {
      mode = 'toy';
      const grab = floorPoint(e.clientX, e.clientY);
      toyGrabOffset.set(grab ? room.toy.position.x - grab.x : 0, 0, grab ? room.toy.position.z - grab.z : 0);
      tipOnce('toy');
      if (!isSleeping) line(pick(DIALOGUES.dragToy), 'bark');
    } else if (wolfHit && !isSleeping) {
      mode = 'carry';
      carryToPointer(e.clientX, e.clientY);
      wolf.setState('carry', 0);
      wolf.jump(0.6);
      tipOnce('carry');
      line(pick(DIALOGUES.pickup), 'whine');
    } else {
      mode = 'orbit';
      dragStart = { x: e.clientX, y: e.clientY, time: performance.now() };
      pointers.get(e.pointerId).moved = 0;
    }
  });

  function pinchDist() {
    const p = Array.from(pointers.values());
    return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
  }

  canvasEl.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    prev.x = e.clientX;
    prev.y = e.clientY;

    if (pointers.size === 2) {
      const d = pinchDist();
      if (lastPinch && d) {
        camState.targetRadius = Math.max(2.2, Math.min(8.5, camState.targetRadius + (lastPinch - d) * 0.012));
      }
      lastPinch = d;
      return;
    }
    if (mode === 'orbit') {
      prev.moved = (prev.moved || 0) + Math.abs(dx) + Math.abs(dy);
      camState.targetTheta -= dx * 0.007;
      camState.targetPhi = Math.max(0.45, Math.min(1.45, camState.targetPhi - dy * 0.005));
    } else if (mode === 'carry') {
      carryToPointer(e.clientX, e.clientY);
    } else if (mode === 'toy') {
      const pt = floorPoint(e.clientX, e.clientY);
      if (pt) {
        room.toy.position.x = Math.max(-ROOM_LIMIT + 0.3, Math.min(ROOM_LIMIT - 0.3, pt.x + toyGrabOffset.x));
        room.toy.position.z = Math.max(-ROOM_LIMIT + 0.3, Math.min(ROOM_LIMIT - 0.3, pt.z + toyGrabOffset.z));
      }
    }
  });

  function onPointerUp(e) {
    const prev = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (pointers.size < 2) lastPinch = null;
    if (pointers.size > 0) return;

    const dur = prev ? performance.now() - prev.t : 999;
    const moved = prev ? prev.moved || 0 : 999;

    if (mode === 'orbit' && dragStart && moved < 14 && dur < 420) {
      handleTap(e.clientX, e.clientY);
    } else if (mode === 'carry') {
      endCarry();
    } else if (mode === 'toy') {
      endToy();
    }
    mode = null;
    dragStart = null;
    lastCarry = null;
    canvasEl.classList.remove('grabbing');
  }
  canvasEl.addEventListener('pointerup', onPointerUp);
  canvasEl.addEventListener('pointercancel', onPointerUp);

  canvasEl.addEventListener('wheel', (e) => {
    e.preventDefault();
    camState.targetRadius = Math.max(2.2, Math.min(8.5, camState.targetRadius + e.deltaY * 0.003));
  }, { passive: false });

  function handleTap(clientX, clientY) {
    idleAction = null;
    setNdc(clientX, clientY);
    const wolfHit = hitWolf();
    if (wolfHit) {
      handleWolfTap(wolfHit);
      return;
    }
    const hits = raycaster.intersectObjects(scene.children, true);
    const partHit = hits.find((h) => h.object.userData && h.object.userData.part);
    if (partHit) {
      const part = partHit.object.userData.part;
      if (part === 'bed') { toggleSleep(); return; }
      if (part === 'chores') { openBurdenEvent(); return; }
      if (part === 'clock') {
        room.spawnParticles('star', partHit.point, 3);
        window.WolfAudio.playAlert();
        const h = new Date().getHours();
        say(h >= 23 || h < 6 ? '已经这么晚了……主人你也早点休息吧，我先去写报告。' : '现在 ' + h + ' 点多。那个……有什么需要我做的吗？！', pick(SFX.hum));
        return;
      }
      if (part === 'weapon:brick' || part === 'weapon:pan' || part === 'weapon:paper' || part === 'weapon:squirt') {
        performHit(part.split(':')[1]);
        return;
      }
      if (part === 'decor') {
        const point = partHit.point;
        room.spawnParticles('star', point, 4);
        window.WolfAudio.playBark();
        const lines = [
          '这个也擦过了！房间里的东西我每天都擦三遍的……',
          '啊，这个……有、有什么问题吗？需要我搬走吗？',
          '是我整理的！看、看起来还可以吗？'
        ];
        say(pick(lines), pick(SFX.hum));
        return;
      }
    }
    // tap floor -> walk there
    if (isSleeping) { wakeUp(); return; }
    const pt = floorPoint(clientX, clientY);
    if (pt) {
      walkTarget = {
        x: Math.max(-ROOM_LIMIT, Math.min(ROOM_LIMIT, pt.x)),
        z: Math.max(-ROOM_LIMIT, Math.min(ROOM_LIMIT, pt.z)),
        arriving: null
      };
      room.showMarker(walkTarget.x, walkTarget.z);
      tipOnce('walk');
    }
  }

  function handleWolfTap(hit) {
    const part = hit.object.userData.part;
    const p = partTarget(part === 'tail' ? 'tail' : part);
    if (isSleeping) { wakeUp(); return; }
    walkTarget = null;
    if (part === 'cap' || part === 'head') {
      performLove(pick(DIALOGUES.headpat), p);
    } else if (part === 'chest') {
      wolf.setState('love', 2.4);
      stats.trust = clamp(stats.trust + 6);
      stats.burden = clamp(stats.burden - 5);
      room.spawnParticles('heart', p, 5);
      line(pick(DIALOGUES.chestTap), 'hum');
      updateUI();
    } else if (part === 'tail') {
      wolf.setState('hit', 1.6); // startled!
      stats.trust = clamp(stats.trust + 3);
      room.spawnParticles('star', p, 5);
      line(pick(DIALOGUES.tailTap), 'yelp');
      updateUI();
    } else if (part === 'box') {
      openBurdenEvent();
    } else {
      performLove(null, p);
    }
  }

  function endCarry() {
    if (lastCarry) {
      wolfPos.x = Math.max(-ROOM_LIMIT, Math.min(ROOM_LIMIT, lastCarry.x));
      wolfPos.z = Math.max(-ROOM_LIMIT, Math.min(ROOM_LIMIT, lastCarry.z));
    }
    wolf.setState('idle', 0);
    wolf.jump(0.3);
    room.spawnParticles('star', new THREE.Vector3(wolfPos.x, 0.2, wolfPos.z), 3);
    if (Math.random() < 0.6) line(pick(DIALOGUES.dropped), 'hum');
    stats.trust = clamp(stats.trust + 2); // he trusts being handled gently
    updateUI();
  }

  function endToy() {
    // toy dropped on the floor: he keeps chasing it for a moment, then settles
    if (isSleeping) return;
    toyReleasedAt = nowSec;
  }

  // tip micro-copy: first time each action, update the hint line
  const seenTips = {};
  const TIPS = {
    drag: '拖动屏幕转视角 · 双指缩放 · 点地板让他走过去',
    carry: '正在拎着他…松手可以把他放下来（他有点晕）',
    toy: '玩具被你拖动了！他会跑过来追着抓',
    walk: '他正快步走过去～点床铺可以直接睡觉'
  };
  function tipOnce(k) {
    if (seenTips[k]) return;
    seenTips[k] = true;
    if (TIPS[k]) elTouchTip.textContent = TIPS[k];
  }

  // ---------------- UI ----------------
  function updateBar(key, val, color) {
    const v = Math.round(val);
    const e = statEls[key];
    e.val.textContent = v;
    e.bar.style.width = v + '%';
    e.bar.style.backgroundColor = color;
    e.item.classList.toggle('low', v < 25);
  }

  function getMoodLabel() {
    if (isSleeping) return '熟睡中';
    if (wolf.getState() === 'carry') return '被拎着';
    if (stats.trust < 28) return '瑟瑟发抖';
    if (stats.burden > 75) return '强撑愧疚';
    if (stats.hunger < 25) return '肚子饿扁';
    if (stats.energy < 25) return '困倦乏力';
    if (stats.trust >= 80 && stats.burden <= 35) return '粘人安心';
    return '谦虚胆小';
  }

  function updateUI() {
    updateBar('hunger', stats.hunger, stats.hunger < 30 ? '#ff6b6b' : '#f6b93b');
    updateBar('energy', stats.energy, stats.energy < 30 ? '#ff6b6b' : '#70a1ff');
    updateBar('trust', stats.trust, '#ff6b9d');
    updateBar('burden', stats.burden, stats.burden > 70 ? '#ff7a45' : '#55efc4');
    elMoodTag.textContent = getMoodLabel();
    saveStats();
  }

  // ---------------- RESIZE (portrait + landscape) ----------------
  let lastOrientation = isLandscape();
  function onResize() {
    const w = window.innerWidth || 360, h = window.innerHeight || 720;
    camera.aspect = w / h;
    // widen FOV in portrait so the room still fits across
    camera.fov = w / h < 0.8 ? 58 : 40;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    fitCamera();
    if (isLandscape() !== lastOrientation) {
      lastOrientation = isLandscape();
      resetCamera();
    }
  }
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => setTimeout(onResize, 250));

  // ---------------- MAIN LOOP ----------------
  const bubbleWorld = new THREE.Vector3();
  const clock = { last: performance.now() };
  let uiTick = 0;

  function updateWolfWorld(dt, elapsed) {
    const state = wolf.getState();

    if (mode === 'carry') {
      // follow the pointer directly on the chest plane
      if (lastCarry) {
        wolfPos.x += (Math.max(-ROOM_LIMIT, Math.min(ROOM_LIMIT, lastCarry.x)) - wolfPos.x) * Math.min(1, dt * 14);
        wolfPos.z += (Math.max(-ROOM_LIMIT, Math.min(ROOM_LIMIT, lastCarry.z)) - wolfPos.z) * Math.min(1, dt * 14);
      }
      // lifted a little off the floor; the model's carry pose supplies the dangling
      wolf.root.position.set(wolfPos.x, 0.42 + Math.sin(elapsed * 4) * 0.02, wolfPos.z);
      wolf.root.rotation.y = wolfYaw + Math.sin(elapsed * 5) * 0.25;
      return;
    }

    // sleep: walk to the bed, then lie down
    if (isSleeping) {
      const bed = room.bedWorld;
      if (sleepTravel && sleepTravel.t < 1) {
        wolf.root.position.y = 0;
        moveToward(wolfPos, bed.x, bed.z, 2.2, dt);
        if (Math.hypot(bed.x - wolfPos.x, bed.z - wolfPos.z) < 0.06) {
          sleepTravel.t = Math.min(1, sleepTravel.t + dt * 2);
        }
      } else if (sleepTravel) {
        sleepTravel.t = 1;
      }
      const lie = sleepTravel ? sleepTravel.t : 1;
      wolf.root.position.set(wolfPos.x, 0, wolfPos.z);
      // lie flat on the bed: rotate the whole rig backward
      wolf.rig.rotation.x += (-Math.PI / 2 * lie - wolf.rig.rotation.x) * Math.min(1, dt * 4);
      wolf.rig.position.y += (0.45 * lie - wolf.rig.position.y) * Math.min(1, dt * 4);
      wolfYaw += (((room.bedAngle + Math.PI / 2) - wolfYaw + Math.PI * 3) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 4);
      wolf.root.rotation.y = wolfYaw;
      return;
    } else {
      wolf.rig.rotation.x += (0 - wolf.rig.rotation.x) * Math.min(1, dt * 5);
      wolf.rig.position.y += (0 - wolf.rig.position.y) * Math.min(1, dt * 5);
    }

    // toy chase: if the player is dragging / dropped the toy nearby, he runs for it
    const toyPos = room.toy.position;
    const toyDist = Math.hypot(toyPos.x - wolfPos.x, toyPos.z - wolfPos.z);
    // A dragged toy is followed while held; a dropped one keeps him curious for ~2s.
    const toyActive = mode === 'toy' || (toyDist < 2.6 && nowSec - toyReleasedAt < 2.5);
    const canOverride = ['idle', 'walk', 'sit', 'chase', 'shy'].includes(state);

    if (toyActive && toyDist > 0.5 && canOverride && toyCooldown <= 0) {
      if (wolf.getState() !== 'chase') {
        setWolfWalkState('chase');
        if (Math.random() < 0.5) line(pick(DIALOGUES.chase), 'bark');
        window.WolfAudio.playChase();
      }
      wolf.walkPhase += dt * 2.8;
      moveToward(wolfPos, toyPos.x, toyPos.z, 2.9, dt);
      // caught: he grabs the ring in his mouth and yips
      if (toyDist < 0.58 && state === 'chase') {
        wolf.setState('love', 2.2);
        wolf.jump(1.2);
        room.spawnParticles('star', new THREE.Vector3(wolfPos.x, 0.85, wolfPos.z), 6);
        line(pick(DIALOGUES.caught), 'bark');
        stats.trust = clamp(stats.trust + 5);
        stats.energy = clamp(stats.energy - 4);
        room.toy.position.set(1.25, 0.35, 0.95);
        toyCooldown = 7; // he catches his breath before playing again
        updateUI();
      }
    } else if (walkTarget) {
      setWolfWalkState('walk');
      const d = moveToward(wolfPos, walkTarget.x, walkTarget.z, 2.4, dt);
      if (d < 0.05) {
        const arr = walkTarget.arriving;
        walkTarget = null;
        if (arr) {
          wolf.setState(arr, 4.5);
          wolf.setCarrying(arr === 'helping');
          room.spawnParticles('star', new THREE.Vector3(wolfPos.x, 0.6, wolfPos.z), 4);
        } else {
          wolf.setState('idle', 0);
        }
      }
    } else {
      if (['walk', 'chase', 'walkHelping'].includes(wolf.getState())) wolf.setState('idle', 0);
    }

    // --- spontaneous little actions when left alone ---
    const playerBusy = mode !== null || !!walkTarget || isSleeping || activeEvent || bubbleTyping;
    if (idleAction) {
      idleAction.t += dt;
      const a = idleAction;
      if (a.type === 'patrol') {
        // small trot to a random spot, then stop
        const d = moveToward(wolfPos, a.x, a.z, 1.7, dt);
        wolf.setState('walk', 0);
        wolf.walkPhase += dt * 1.8;
        if (d < 0.08 || a.t > 4.5) { idleAction = null; wolf.setState('idle', 0); idleTimer = 5 + Math.random() * 7; }
      } else if (a.type === 'spin') {
        wolf.setState('shy', 0);
        wolfYaw += dt * 7;
        if (a.t > 0.9) { idleAction = null; wolf.setState('idle', 0); idleTimer = 6 + Math.random() * 8; }
      } else if (a.type === 'scratch') {
        wolf.setState('scratch', 0);
        if (a.t < 0.1) window.WolfAudio.playWhine();
        if (a.t > 1.6) {
          idleAction = null; wolf.setState('idle', 0); idleTimer = 7 + Math.random() * 8;
          room.spawnParticles('star', new THREE.Vector3(wolfPos.x, 1.0, wolfPos.z), 3);
          line('耳朵好痒……啊，被看到挠耳朵了，好丢脸……', 'hum');
        }
      } else if (a.type === 'yawn') {
        wolf.setState('yawn', 0);
        if (a.t > 1.8) {
          idleAction = null; wolf.setState('idle', 0); idleTimer = 6 + Math.random() * 8;
          line('呼啊……啊啾！抱歉，打哈欠被你看到了……', 'hum');
        }
      } else if (a.type === 'sit') {
        wolf.setState('sit', 0);
        if (a.t > 2.6) {
          idleAction = null; wolf.setState('idle', 0); idleTimer = 6 + Math.random() * 8;
          if (Math.random() < 0.5) line(pick(DIALOGUES.sit), 'hum');
        }
      }
    } else {
      idleTimer -= dt;
      if (idleTimer <= 0 && !playerBusy && wolf.getState() === 'idle' && toyCooldown <= 0) {
        const roll = Math.random();
        if (roll < 0.4) {
          idleAction = { type: 'patrol', t: 0, x: rand(-2.3, 2.3), z: rand(-1.8, 1.8) };
          if (Math.random() < 0.3) line('巡逻巡逻……嗯，没有东西需要我帮忙的吧？', 'hum');
        } else if (roll < 0.58) {
          idleAction = { type: 'scratch', t: 0 };
        } else if (roll < 0.72) {
          idleAction = { type: 'yawn', t: 0 };
        } else if (roll < 0.86) {
          idleAction = { type: 'spin', t: 0 };
        } else {
          idleAction = { type: 'sit', t: 0 };
        }
      }
    }

    wolf.root.position.set(wolfPos.x, 0, wolfPos.z);
    wolf.root.rotation.y = wolfYaw;
  }

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.max(0, Math.min(0.05, (now - clock.last) / 1000));
    clock.last = now;
    const elapsed = now / 1000;
    nowSec = elapsed;

    // intro line
    if (!introSaid) {
      introTimer -= dt;
      if (introTimer <= 0) {
        introSaid = true;
        say(DIALOGUES.intro[0], pick(SFX.bark));
      }
    }

    // --- passive stats ---
    if (isSleeping) {
      stats.energy = clamp(stats.energy + dt * 4.2);
      stats.burden = clamp(stats.burden - dt * 2.2);
      stats.hunger = clamp(stats.hunger - dt * 0.35);
      zzzTimer -= dt;
      if (zzzTimer <= 0 && sleepTravel && sleepTravel.t >= 1) {
        zzzTimer = 1.3;
        room.spawnParticles('zzz', new THREE.Vector3(wolfPos.x + 0.15, 0.8, wolfPos.z - 0.2), 1);
      }
    } else if (mode !== 'carry') {
      stats.hunger = clamp(stats.hunger - dt * 0.4);
      stats.energy = clamp(stats.energy - dt * 0.22);
      nextEventTimer -= dt;
      if (nextEventTimer <= 0 && !activeEvent) {
        triggerBurdenPrompt();
        nextEventTimer = 34;
      }
    }

    if (foodHideTimer > 0) {
      foodHideTimer -= dt;
      if (foodHideTimer <= 0) room.hideFoodProp();
    }
    if (toyCooldown > 0) toyCooldown -= dt;

    // --- world & model ---
    updateWolfWorld(dt, elapsed);
    wolf.update(dt, elapsed, stats);
    room.update(dt, elapsed, isSleeping);

    // soft blob shadow follows the wolf
    blob.position.x = wolfPos.x;
    blob.position.z = wolfPos.z;
    const lift = Math.max(0, wolf.root.position.y);
    blob.material.opacity = isSleeping ? 0.25 : Math.max(0.25, 0.9 - lift * 1.2);
    blob.scale.setScalar(isSleeping ? 1.25 : 0.95 + lift * 0.6);

    // footstep sound while walking
    const movingNow = ['walk', 'chase', 'walkHelping'].includes(wolf.getState());
    if (movingNow) {
      stepSoundTimer -= dt;
      if (stepSoundTimer <= 0) {
        stepSoundTimer = 0.28;
        window.WolfAudio.playStep();
      }
    }

    // --- UI & bubble ---
    uiTick += dt;
    if (uiTick >= 0.6) { uiTick = 0; updateUI(); }
    updateBubble(dt);

    // idle chatter
    if (!isSleeping && mode !== 'carry' && !bubbleTyping && bubbleVisibleT <= 0) {
      idleTalkTimer -= dt;
      if (nowSec - lastInteract > 16 && idleTalkTimer <= 0) {
        idleTalkTimer = 12 + Math.random() * 10;
        lastInteract = nowSec;
        line(pick(DIALOGUES.idle), 'hum');
      }
    }

    // --- camera ---
    const lerpK = Math.min(1, dt * 7);
    const follow = 1; // 0..1: the camera keeps the wolf in view as he walks
    camState.targetFocus.x += (wolfPos.x * 0.8 - camState.targetFocus.x) * Math.min(1, dt * 3) * follow;
    camState.targetFocus.z += (wolfPos.z * 0.6 + 0.3 - camState.targetFocus.z) * Math.min(1, dt * 3) * follow;
    if (isSleeping) {
      camState.targetFocus.set(room.bedWorld.x * 0.75, 0.45, room.bedWorld.z * 0.75);
    }
    camState.theta += (camState.targetTheta - camState.theta) * lerpK;
    camState.phi += (camState.targetPhi - camState.phi) * lerpK;
    camState.radius += (camState.targetRadius - camState.radius) * lerpK;
    camState.focus.lerp(camState.targetFocus, lerpK);

    let sx = 0, sy = 0;
    if (cameraShake > 0) {
      cameraShake = Math.max(0, cameraShake - dt * 1.6);
      sx = (Math.random() - 0.5) * cameraShake;
      sy = (Math.random() - 0.5) * cameraShake;
    }
    const sinPhi = Math.sin(camState.phi);
    camera.position.set(
      camState.focus.x + camState.radius * sinPhi * Math.sin(camState.theta) + sx,
      camState.focus.y + camState.radius * Math.cos(camState.phi) + sy,
      camState.focus.z + camState.radius * sinPhi * Math.cos(camState.theta)
    );
    camera.lookAt(camState.focus);

    renderer.render(scene, camera);
    positionBubble();
  }

  function positionBubble() {
    if (elBubble.classList.contains('hidden')) return;
    camera.updateMatrixWorld();
    const lift = mode === 'carry' ? 0.55 : 0;
    bubbleWorld.set(wolfPos.x, 1.22 + lift + wolf.rig.position.y, wolfPos.z);
    bubbleWorld.project(camera);
    const x = (bubbleWorld.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-bubbleWorld.y * 0.5 + 0.5) * window.innerHeight;
    elBubble.style.left = Math.round(x) + 'px';
    elBubble.style.top = Math.round(y) + 'px';
    elBubble.style.transform = 'translate(-50%, -100%)';
    // keep on screen
    const r = elBubble.getBoundingClientRect();
    const margin = 8;
    let dx = 0, dy = 0;
    if (r.left < margin) dx = margin - r.left;
    if (r.right > window.innerWidth - margin) dx = window.innerWidth - margin - r.right;
    if (r.top < margin) dy = margin - r.top;
    if (dx || dy) {
      elBubble.style.left = Math.round(x + dx) + 'px';
      elBubble.style.top = Math.round(y + dy) + 'px';
    }
  }

  // ---------------- BOOT ----------------
  onResize();
  updateUI();
  requestAnimationFrame(animate);
})();
