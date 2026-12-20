(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const home = $('collection-home');
  const shell = $('episode-shell');
  const returnButton = $('series-return-game1');
  const canvas = $('episode-canvas');
  const description = $('episode-description');
  const controls = $('episode-controls');
  const status = $('episode-status');
  const meterWrap = $('episode-meter-wrap');
  const meterLabel = $('episode-meter-label');
  const meterFill = $('episode-meter-fill');
  const meterValue = $('episode-meter-value');
  const overlayNote = $('episode-overlay-note');
  const fade = $('episode-fade');
  let episode = 0;
  let raf = 0;
  let lastFrame = 0;
  const held = new Set();
  const joystick = $('episode-joystick');
  const joyKnob = $('episode-joy-knob');
  const stick = { active: false, pointerId: null, x: 0, y: 0 };
  let renderer = null;
  let exploreWorld = null;
  let darkWorld = null;
  let activeWorld = null;
  let yaw = 0, pitch = 0, pointerLook = null;
  const STORE2 = 'wolf_series_episode2_v2';
  const STORE3 = 'wolf_series_episode3_v1';

  function readStore(key, fallback) {
    try { return Object.assign({}, fallback, JSON.parse(localStorage.getItem(key) || '{}')); }
    catch (_) { return Object.assign({}, fallback); }
  }
  let explore = readStore(STORE2, { phase: 'patrol', playerX: 0, playerZ: 5.8, yaw: 0, pitch: 0, trust: 55, questions: 0, routeStress: 0, offRouteSeconds: 0, lastRadioLevel: 0, line: '新调来的助手警员。档案室说，灰狼「无」早已被推定死亡并封存档案；可今晚的巡逻对讲机里，仍有人用他的呼号应答。' });
  if (!['patrol', 'interrogation', 'chase', 'result'].includes(explore.phase)) explore.phase = 'patrol';
  if (!Number.isFinite(explore.questions)) explore.questions = 0;
  if (!Number.isFinite(explore.routeStress)) explore.routeStress = 0;
  let dark = readStore(STORE3, { day: 1, pressure: 0, selected: '', usedToday: false, ended: false, playerX: 0, playerZ: 3.5, yaw: 0, pitch: 0, line: '第一天。屋里安静得让人不安，狼警官站在门边，小心地观察你的脸色。' });
  if (!Number.isFinite(dark.playerX)) dark.playerX = 0;
  if (!Number.isFinite(dark.playerZ)) dark.playerZ = 3.5;
  if (!Number.isFinite(dark.yaw)) dark.yaw = 0;
  if (!Number.isFinite(dark.pitch)) dark.pitch = 0;
  const weapons = ['晾衣架', '木棍', '巴掌', '砖头', '木板', '平底锅', '大声责骂'];
  const keys = { ArrowUp: 'forward', KeyW: 'forward', ArrowDown: 'back', KeyS: 'back', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };

  function save() {
    try { localStorage.setItem(STORE2, JSON.stringify(explore)); } catch (_) {}
    try { localStorage.setItem(STORE3, JSON.stringify(dark)); } catch (_) {}
  }
  function setMeter(label, value, max, color) {
    meterWrap.classList.remove('hidden');
    meterLabel.textContent = label;
    meterValue.textContent = String(value);
    meterFill.style.width = Math.max(0, Math.min(100, (value / max) * 100)) + '%';
    meterFill.style.background = color;
  }
  function setEpisodeCopy(text) { description.textContent = text; }
  function ensureRenderer() {
    if (renderer) return;
    if (!window.THREE || !window.WolfEpisodeScenes) throw new Error('3D scene library unavailable');
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(1.6, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = false;
    if (renderer.outputEncoding !== undefined && THREE.sRGBEncoding !== undefined) renderer.outputEncoding = THREE.sRGBEncoding;
    if (renderer.toneMapping !== undefined && THREE.ACESFilmicToneMapping !== undefined) renderer.toneMapping = THREE.ACESFilmicToneMapping;
  }
  function syncDarkWorld() {
    if (!darkWorld) return;
    darkWorld.setDay(dark.day, dark.pressure);
    darkWorld.setSelected(dark.selected);
    if (dark.ended && dark.endingType === 'fatal') darkWorld.setFatal();
    else if (dark.ended && dark.endingType === 'spared') darkWorld.setSpared();
    else if (dark.knifeTaken) darkWorld.showKitchen(true);
    else darkWorld.showRoom();
  }
  function updateHeader() {
    if (episode === 2) {
      $('episode-number').textContent = '第二部 · 警员助手';
      $('episode-title').textContent = '夜巡档案';
      const labels = { patrol: '夜巡 · 1/3', interrogation: '审讯 · 2/3', chase: '追捕 · 3/3', result: '任务结案' };
      status.textContent = labels[explore.phase] || labels.patrol;
      const value = explore.phase === 'interrogation' ? Math.min(100, explore.questions * 50) : Math.max(0, 100 - Math.round(explore.routeStress || 0));
      setMeter(explore.phase === 'interrogation' ? '口供线索' : explore.phase === 'result' ? '追捕结果' : '路线稳定', value, 100,
        explore.phase === 'chase' && explore.routeStress > 35 ? 'linear-gradient(90deg,#cb4e62,#71364f)' : 'linear-gradient(90deg,#67dfbf,#82a9ff)');
    } else if (episode === 3) {
      $('episode-number').textContent = '第三部 · 黑暗剧情';
      $('episode-title').textContent = '第十二夜';
      status.textContent = dark.ended ? '结局' : '第 ' + dark.day + ' / 12 天';
      setMeter('恐惧', dark.pressure, 12, 'linear-gradient(90deg,#c94d67,#74374f)');
    }
  }
  function openEpisode(which) {
    episode = Number(which);
    shell.dataset.episode = String(episode);
    shell.dataset.phase = episode === 2 ? explore.phase : 'story';
    document.body.classList.remove('collection-home', 'playing-game1');
    document.body.classList.add('playing-episode');
    $('collection-app').classList.remove('hidden');
    home.classList.add('hidden');
    shell.classList.remove('hidden');
    returnButton.classList.add('hidden');
    fade.classList.add('hidden');
    overlayNote.textContent = '';
    held.clear();
    try {
      ensureRenderer();
      if (episode === 2) {
        if (!exploreWorld) exploreWorld = window.WolfEpisodeScenes.createExplore();
        activeWorld = exploreWorld;
        yaw = explore.yaw || 0; pitch = explore.pitch || 0;
        activeWorld.setNight(true);
        activeWorld.setMode(explore.phase === 'interrogation' ? 'interrogation' : explore.phase === 'chase' ? 'chase' : 'patrol');
        activeWorld.setCamera(Number.isFinite(explore.playerX) ? explore.playerX : 0, Number.isFinite(explore.playerZ) ? explore.playerZ : 5.8, yaw, pitch);
        renderExploreControls();
        setEpisodeCopy(explore.line);
        $('episode-help').textContent = '你是灰狼「无」的警员助手。用左下摇杆巡逻、追捕；拖动画面转头。偏离蓝色路标会引来异常回应。';
      } else {
        if (!darkWorld) darkWorld = window.WolfEpisodeScenes.createDarkRoom();
        activeWorld = darkWorld;
        yaw = dark.yaw; pitch = dark.pitch;
        activeWorld.setCamera(dark.playerX, dark.playerZ, yaw, pitch);
        syncDarkWorld();
        renderDarkControls();
        setEpisodeCopy(dark.line);
        overlayNote.textContent = dark.ended ? '结局 · 仍可环顾房间' : '第一人称 · 左下摇杆移动，拖动场景转头';
        $('episode-help').textContent = '左下摇杆在家中移动，拖动画面转头；卧室、客厅和厨房可以步行穿行。';
      }
      updateHeader();
      resizeCanvas();
    } catch (error) {
      activeWorld = null;
      console.error('Episode 3D could not start:', error);
      setEpisodeCopy('这个章节需要支持 WebGL 的浏览器。请确认设备已开启硬件加速后重试。');
      controls.innerHTML = '<button class="episode-action secondary" id="episode-webgl-retry">重新载入 3D 章节</button>';
      controls.querySelector('#episode-webgl-retry').addEventListener('click', () => openEpisode(episode));
      $('episode-help').textContent = '本章节使用 Three.js 实时渲染，不是 2D 预绘图。';
      updateHeader();
      return;
    }
    cancelAnimationFrame(raf);
    lastFrame = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function backToCollection() {
    if (episode === 2) { explore.yaw = yaw; explore.pitch = pitch; save(); }
    if (episode === 3 && darkWorld) {
      const metrics = darkWorld.getMetrics();
      dark.playerX = metrics.player.x; dark.playerZ = metrics.player.z; dark.yaw = yaw; dark.pitch = pitch;
      darkWorld.setMoveInput(0, 0); save();
    }
    episode = 0;
    activeWorld = null;
    cancelAnimationFrame(raf);
    held.clear(); resetStick();
    document.body.classList.remove('playing-episode', 'playing-game1');
    document.body.classList.add('collection-home');
    $('collection-app').classList.remove('hidden');
    home.classList.remove('hidden');
    shell.classList.add('hidden');
    returnButton.classList.add('hidden');
    fade.classList.add('hidden');
    overlayNote.textContent = '';
  }
  function launchFirstGame() {
    episode = 1;
    cancelAnimationFrame(raf);
    document.body.classList.remove('collection-home', 'playing-episode');
    document.body.classList.add('playing-game1');
    $('collection-app').classList.add('hidden');
    returnButton.classList.remove('hidden');
  }
  document.querySelectorAll('[data-open-game]').forEach((button) => button.addEventListener('click', () => {
    const id = Number(button.dataset.openGame);
    if (id === 1) launchFirstGame(); else openEpisode(id);
  }));
  $('episode-back').addEventListener('click', backToCollection);
  returnButton.addEventListener('click', backToCollection);

  function renderExploreControls() {
    shell.dataset.phase = explore.phase;
    const mobileMove = explore.phase === 'patrol' || explore.phase === 'chase';
    joystick.classList.toggle('hidden', !mobileMove);
    stick.active = false; stick.x = 0; stick.y = 0; joyKnob.style.transform = 'translate(0px,0px)';
    if (activeWorld && episode === 2) activeWorld.setMoveInput(0, 0);
    if (explore.phase === 'patrol') {
      controls.innerHTML = `<div class="episode-objective"><b>夜巡任务 01 · 前往审讯室</b><small>沿地面蓝色路标前进。检查失踪警员「无」的旧工位，寻找路线异常。</small></div>
        <div class="episode-action-row"><button class="episode-action secondary" data-ep2="check-log">查看封存档案</button></div>
        <p class="episode-control-hint">你是警员助手。用左下摇杆移动，拖动画面转头；按 WASD / 方向键也可移动。</p>`;
      controls.querySelector('[data-ep2="check-log"]').addEventListener('click', checkOfficerLog);
    } else if (explore.phase === 'interrogation') {
      controls.innerHTML = `<div class="episode-objective"><b>审讯室 · 嫌疑人口供</b><small>嫌疑人一直盯着你身后的空椅子。选择问题追问。</small></div>
        <div class="episode-action-row"><button class="episode-action secondary" data-ep2="ask" ${explore.questions >= 2 ? 'disabled' : ''}>问他：昨夜见过谁</button><button class="episode-action secondary" data-ep2="record" ${explore.questions >= 2 ? 'disabled' : ''}>出示封存门禁记录</button></div>
        ${explore.questions >= 2 ? '<button class="episode-action" data-ep2="dispatch">收到无线电：街口发现目标，开始追捕 →</button>' : '<p class="episode-control-hint">至少问两项，才能锁定街口目标。</p>'}`;
      controls.querySelector('[data-ep2="ask"]').addEventListener('click', () => questionSuspect('ask'));
      controls.querySelector('[data-ep2="record"]').addEventListener('click', () => questionSuspect('record'));
      const dispatch = controls.querySelector('[data-ep2="dispatch"]');
      if (dispatch) dispatch.addEventListener('click', startPursuit);
    } else if (explore.phase === 'chase') {
      controls.innerHTML = `<div class="episode-objective"><b>追捕中 · 街区后巷</b><small id="pursuit-distance">目标正在前方逃跑……</small></div>
        <p class="episode-control-hint">用左下摇杆追上目标，沿蓝色路标走；离开路线太远会出现异常干扰。</p>`;
    } else {
      controls.innerHTML = `<div class="episode-objective"><b>${explore.caught ? '追捕完成 · 嫌疑人已控制' : '追捕失败 · 目标消失在雾里'}</b><small>对讲机里短暂传出灰狼「无」的呼号，随后只剩静电。</small></div>
        <div class="episode-action-row"><button class="episode-action secondary" data-ep2="return-patrol">返回警局继续夜巡</button></div>`;
      controls.querySelector('[data-ep2="return-patrol"]').addEventListener('click', returnToPatrol);
    }
    updateHeader();
  }
  function resetStick() {
    stick.active = false; stick.pointerId = null; stick.x = 0; stick.y = 0;
    joyKnob.style.transform = 'translate(0px,0px)';
  }
  function setStickFromEvent(event) {
    const rect = joystick.getBoundingClientRect();
    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    const max = Math.max(24, rect.width * .34);
    let dx = event.clientX - cx, dy = event.clientY - cy;
    const distance = Math.hypot(dx, dy);
    if (distance > max) { dx = dx / distance * max; dy = dy / distance * max; }
    stick.x = dx / max; stick.y = -dy / max;
    joyKnob.style.transform = 'translate(' + Math.round(dx) + 'px,' + Math.round(dy) + 'px)';
  }
  joystick.addEventListener('pointerdown', (event) => {
    if ((episode !== 2 && episode !== 3) || (episode === 2 && !['patrol', 'chase'].includes(explore.phase)) || (episode === 3 && dark.ended)) return;
    event.preventDefault(); event.stopPropagation();
    stick.active = true; stick.pointerId = event.pointerId;
    if (joystick.setPointerCapture) joystick.setPointerCapture(event.pointerId);
    setStickFromEvent(event);
  });
  joystick.addEventListener('pointermove', (event) => {
    if (!stick.active || event.pointerId !== stick.pointerId) return;
    event.preventDefault(); event.stopPropagation(); setStickFromEvent(event);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((type) => joystick.addEventListener(type, (event) => {
    if (event.pointerId === stick.pointerId || event.pointerId === undefined) resetStick();
  }));

  function checkOfficerLog() {
    explore.line = '封存档案：灰狼「无」，状态为「死亡推定」。最后一条值班记录却比注销时间晚了 13 分钟。旁边的对讲机忽然亮了一下。';
    overlayNote.textContent = '档案已调阅 · 记录时间相互矛盾';
    overlayNote.classList.add('radio-whisper');
    save(); setEpisodeCopy(explore.line);
  }
  function enterInterview() {
    if (explore.phase !== 'patrol') return;
    explore.phase = 'interrogation'; explore.questions = 0;
    explore.line = '你推开审讯室的门。嫌疑人坐在灯下，另一张椅子空着。桌上的旧警徽没有姓名，只有一道被磨掉的刻痕。';
    activeWorld.setMoveInput(0, 0); activeWorld.setMode('interrogation');
    activeWorld.setInterrogationLook(0);
    overlayNote.classList.remove('route-warning'); overlayNote.classList.add('radio-whisper');
    overlayNote.textContent = '审讯室 · 录音已启动';
    save(); setEpisodeCopy(explore.line); renderExploreControls();
  }
  function questionSuspect(kind) {
    if (explore.phase !== 'interrogation' || explore.questions >= 2) return;
    explore.questions = Math.min(2, explore.questions + 1);
    activeWorld.setInterrogationLook(explore.questions);
    explore.line = kind === 'record'
      ? '你把门禁记录推到桌面。嫌疑人低声说：「那个人每晚都会走过走廊。」记录显示，灰狼「无」在三周前已被推定死亡；但这段影像的时间戳，是昨夜。'
      : '你问他昨夜见过谁。嫌疑人盯着空椅子：「他就在你身后，不是吗？」录音里随即出现一声陌生的呼吸。';
    overlayNote.classList.add('radio-whisper');
    overlayNote.textContent = explore.questions >= 2 ? '两份口供都指向昨夜的街口' : '录音波形出现第二道呼吸';
    save(); setEpisodeCopy(explore.line); renderExploreControls();
  }
  function startPursuit() {
    if (explore.phase !== 'interrogation' || explore.questions < 2) return;
    explore.phase = 'chase'; explore.routeStress = 0; explore.offRouteSeconds = 0; explore.lastRadioLevel = 0;
    explore.caught = false; explore.line = '警灯掠过窗户。嫌疑人猛地撞开后门冲进巷子——你抓起手电追了出去。';
    activeWorld.setNight(true); activeWorld.setMode('chase'); activeWorld.setMoveInput(0, 0);
    activeWorld.setTension(0); joystick.classList.remove('hidden');
    overlayNote.classList.remove('route-warning'); overlayNote.classList.add('radio-whisper');
    overlayNote.textContent = '追捕开始 · 别离开蓝色路标';
    save(); setEpisodeCopy(explore.line); renderExploreControls();
  }
  function finishPursuit(caught) {
    explore.phase = 'result'; explore.caught = !!caught;
    explore.line = caught
      ? '你在路灯尽头追上嫌疑人。制服过程中没有人受伤。对讲机却响起灰狼「无」的呼号：「搭档，别往没有灯的地方走。」'
      : '嫌疑人钻进巷口的浓雾里。你停在蓝色路标边，听见身后的脚步声与你保持相同的距离。';
    activeWorld.setMoveInput(0, 0); activeWorld.setTension(0);
    overlayNote.classList.remove('route-warning'); overlayNote.classList.add('radio-whisper');
    overlayNote.textContent = caught ? '目标已控制 · 无人受伤' : '目标失去踪迹 · 对讲机仍在回应';
    save(); setEpisodeCopy(explore.line); renderExploreControls();
  }
  function returnToPatrol() {
    explore.phase = 'patrol'; explore.routeStress = 0; explore.offRouteSeconds = 0; explore.lastRadioLevel = 0;
    explore.playerX = 0; explore.playerZ = 5.8; explore.yaw = 0; explore.pitch = 0;
    explore.line = '夜巡重新开始。蓝色路标指向审讯室；灰狼「无」的旧工位仍亮着一盏灯。';
    yaw = 0; pitch = 0; activeWorld.setMode('patrol'); activeWorld.setTension(0);
    overlayNote.classList.remove('route-warning'); overlayNote.classList.add('radio-whisper');
    overlayNote.textContent = '夜巡 · 案卷未结';
    save(); setEpisodeCopy(explore.line); renderExploreControls();
  }
  window.addEventListener('keydown', (event) => {
    const canMove = episode === 2 ? ['patrol', 'chase'].includes(explore.phase) : episode === 3 && !dark.ended;
    if (!canMove || !keys[event.code]) return;
    event.preventDefault(); held.add(keys[event.code]);
  });
  window.addEventListener('keyup', (event) => { if (keys[event.code]) held.delete(keys[event.code]); });
  window.addEventListener('blur', () => { held.clear(); resetStick(); });
  const episodeViewport = document.querySelector('.episode-viewport');
  episodeViewport.addEventListener('pointerdown', (event) => {
    if (episode !== 2 && episode !== 3) return;
    pointerLook = { x: event.clientX, y: event.clientY };
    if (episodeViewport.setPointerCapture) episodeViewport.setPointerCapture(event.pointerId);
  });
  episodeViewport.addEventListener('pointermove', (event) => {
    if (!pointerLook || !activeWorld) return;
    const dx = event.clientX - pointerLook.x, dy = event.clientY - pointerLook.y;
    pointerLook = { x: event.clientX, y: event.clientY };
    if (episode === 2) {
      yaw -= dx * .004;
      pitch = Math.max(-.7, Math.min(.7, pitch - dy * .003));
      explore.yaw = yaw; explore.pitch = pitch;
      activeWorld.setCamera(explore.playerX, explore.playerZ, yaw, pitch);
    } else if (episode === 3) {
      yaw -= dx * .004;
      pitch = Math.max(-.72, Math.min(.72, pitch - dy * .003));
      dark.yaw = yaw; dark.pitch = pitch;
      activeWorld.setLook(yaw, pitch);
    }
  });
  const stopPointerLook = () => { pointerLook = null; };
  episodeViewport.addEventListener('pointerup', stopPointerLook);
  episodeViewport.addEventListener('pointercancel', stopPointerLook);

  function renderDarkControls() {
    shell.dataset.phase = dark.ended ? 'ending' : 'story';
    joystick.classList.toggle('hidden', !!dark.ended);
    stick.active = false; stick.x = 0; stick.y = 0; joyKnob.style.transform = 'translate(0px,0px)';
    if (activeWorld && activeWorld.setMoveInput) activeWorld.setMoveInput(0, 0);
    if (dark.ended) { renderDarkEnding(); return; }
    if (dark.day < 12) {
      const options = weapons.map((weapon) => `<button class="dark-item ${dark.selected === weapon ? 'selected' : ''}" data-weapon="${weapon}">${weapon}</button>`).join('');
      controls.innerHTML = `<div class="dark-items" aria-label="可选物品">${options}</div>
        <div class="episode-action-row"><button class="episode-action danger" data-dark="use" ${dark.usedToday ? 'disabled' : ''}>${dark.usedToday ? '今天已经结束互动' : dark.selected ? '使用：' + dark.selected : '先选一件物品'}</button><button class="episode-action secondary" data-dark="advance">熬过这一天 →</button></div>
        <p class="episode-control-hint">第 12 天前不会出现刀具。场景避开直接伤害画面。</p>`;
      controls.querySelectorAll('[data-weapon]').forEach((button) => button.addEventListener('click', () => {
        dark.selected = button.dataset.weapon; save();
        if (darkWorld) darkWorld.setSelected(dark.selected);
        renderDarkControls();
      }));
      controls.querySelector('[data-dark="use"]').addEventListener('click', useDarkItem);
      controls.querySelector('[data-dark="advance"]').addEventListener('click', advanceDarkDay);
    } else if (!dark.knifeTaken) {
      const nearDrawer = !!(darkWorld && darkWorld.getMetrics().nearDrawer);
      controls.innerHTML = `<div class="day-twelve-knife"><span>🍽️</span><div><b>厨房 · 抽屉</b><small>${nearDrawer ? '抽屉就在你面前' : '走进厨房，靠近柜台抽屉'}</small></div></div>
        <div class="episode-action-row"><button class="episode-action danger" data-dark="take-knife" ${nearDrawer ? '' : 'disabled'}>${nearDrawer ? '打开抽屉' : '先走到厨房'}</button><button class="episode-action secondary" data-dark="spare">转身离开</button></div>
        <p class="episode-control-hint">用左下摇杆穿过走廊，到厨房柜台前操作。</p>`;
      controls.querySelector('[data-dark="take-knife"]').addEventListener('click', takeDarkKnife);
      controls.querySelector('[data-dark="spare"]').addEventListener('click', spareEnding);
    } else {
      controls.innerHTML = `<div class="day-twelve-knife"><span>🔪</span><div><b>你拿起了刀</b><small>狼警官缩在卧室与书房之间最隐秘的角落</small></div></div>
        <div class="episode-action-row"><button class="episode-action danger" data-dark="ending">走向角落 →</button><button class="episode-action secondary" data-dark="spare">放下刀，离开</button></div>
        <p class="episode-control-hint">结局以黑屏文字呈现，不显示具体伤害过程。</p>`;
      controls.querySelector('[data-dark="ending"]').addEventListener('click', darkEnding);
      controls.querySelector('[data-dark="spare"]').addEventListener('click', spareEnding);
    }
  }
  function takeDarkKnife() {
    if (dark.day !== 12 || dark.ended) return;
    if (!darkWorld || !darkWorld.getMetrics().nearDrawer) {
      overlayNote.textContent = '走到厨房柜台前，靠近抽屉';
      return;
    }
    dark.knifeTaken = true;
    dark.line = '你走进厨房，拉开抽屉。身后传来一声轻响——狼警官已经躲进卧室与书房之间最隐秘的角落。';
    save(); setEpisodeCopy(dark.line); overlayNote.textContent = '第十二天 · 厨房';
    if (darkWorld) darkWorld.showKitchen(true);
    renderDarkControls();
  }
  function useDarkItem() {
    if (!dark.selected || dark.day >= 12 || dark.ended || dark.usedToday) return;
    dark.pressure = Math.min(12, dark.pressure + 1);
    dark.usedToday = true;
    const where = dark.day >= 8 ? '书房最深处的角落' : dark.day >= 4 ? '卧室的角落' : '门边';
    dark.line = dark.selected === '大声责骂'
      ? '你提高声音责骂他。狼警官不敢回嘴，只是低下头，慢慢退向' + where + '。房间里只剩下你的回声。'
      : '你拿起' + dark.selected + '，狼警官立刻缩起肩膀，躲向' + where + '。镜头移开，只留下沉闷的声响和一段很长的沉默。';
    save(); updateHeader(); setEpisodeCopy(dark.line); overlayNote.textContent = '他不敢靠近你';
    if (darkWorld) { darkWorld.setDay(dark.day, dark.pressure); darkWorld.setSelected(dark.selected); darkWorld.reactToPressure(dark.selected); }
    renderDarkControls();
  }
  function advanceDarkDay() {
    if (dark.day >= 12 || dark.ended) return;
    dark.day += 1; dark.selected = ''; dark.usedToday = false;
    const lines = {
      2: '第二天。狼警官比昨天更安静了，走路时总贴着墙边。',
      3: '第三天。门外传来脚步声，他下意识地躲进阴影里。',
      4: '第四天。卧室角落成了他不愿离开的地方。',
      5: '第五天。他把自己缩得很小，像是希望谁都看不见。',
      6: '第六天。房间里没有开灯；他听见你走近，便把头埋低。',
      7: '第七天。桌上的东西越来越多，他已经很少看你的眼睛。',
      8: '第八天。他躲进书房角落，把双臂环在胸前。',
      9: '第九天。屋子里只剩钟表声。他没有再问你今天过得怎样。',
      10: '第十天。狼警官躲在最里面的角落，听见门响也不再出来。',
      11: '第十一天。明天就是最后一天。他抱着膝盖，沉默地望着地板。',
      12: '第十二天。厨房的抽屉仍然关着。狼警官躲在卧室与书房之间最隐秘的角落，缩着头，一动不动。'
    };
    dark.line = lines[dark.day] || '新的一天开始了。屋子安静得让人不安。';
    save(); updateHeader(); setEpisodeCopy(dark.line); overlayNote.textContent = dark.day === 12 ? '第十二天 · 最终选择' : '第 ' + dark.day + ' 天';
    if (darkWorld) { darkWorld.setDay(dark.day, dark.pressure); darkWorld.showRoom(); }
    renderDarkControls();
  }
  function darkEnding() {
    if (dark.day !== 12 || !dark.knifeTaken || dark.ended) return;
    dark.ended = true; dark.endingType = 'fatal';
    joystick.classList.add('hidden'); resetStick();
    if (darkWorld) darkWorld.setMoveInput(0, 0);
    dark.line = '门在你身后轻轻合上。后来，再没有人听见狼警官的脚步声。\n\n这不是胜利，也没有人能把这十二天收回。';
    save(); updateHeader(); controls.innerHTML = '';
    if (darkWorld) { darkWorld.showRoom(); darkWorld.setFatal(); }
    fade.classList.remove('hidden'); fade.classList.remove('fade-out');
    requestAnimationFrame(() => fade.classList.add('fade-out'));
    setTimeout(() => {
      setEpisodeCopy('门在你身后轻轻合上。后来，再没有人听见狼警官的脚步声。\n\n这不是胜利，也没有人能把这十二天收回。');
      overlayNote.textContent = '黑暗结局 · 他没有再回来';
      controls.innerHTML = '<button class="episode-action secondary" data-dark="restart">重新开始第三部</button><button class="episode-action" data-dark="back">返回合集</button>';
      controls.querySelector('[data-dark="restart"]').addEventListener('click', restartDark);
      controls.querySelector('[data-dark="back"]').addEventListener('click', backToCollection);
      setTimeout(() => fade.classList.add('hidden'), 500);
    }, 900);
  }
  function spareEnding() {
    if (dark.day !== 12 || dark.ended) return;
    const hadKnife = !!dark.knifeTaken;
    dark.ended = true; dark.endingType = 'spared';
    joystick.classList.add('hidden'); resetStick();
    if (darkWorld) darkWorld.setMoveInput(0, 0);
    dark.line = hadKnife
      ? '你把刀放在地上，退回门外。很久以后，狼警官终于抬起头。\n\n他没有立刻原谅你，但今晚，他还活着。'
      : '你没有打开抽屉，转身离开了房间。很久以后，狼警官才从角落里抬起头。\n\n他没有立刻原谅你，但今晚，他还活着。';
    save(); updateHeader();
    if (darkWorld) { darkWorld.showRoom(); darkWorld.setSpared(); }
    setEpisodeCopy(dark.line); overlayNote.textContent = '另一种结局 · 仍有机会';
    controls.innerHTML = '<button class="episode-action secondary" data-dark="restart">重新开始第三部</button><button class="episode-action" data-dark="back">返回合集</button>';
    controls.querySelector('[data-dark="restart"]').addEventListener('click', restartDark);
    controls.querySelector('[data-dark="back"]').addEventListener('click', backToCollection);
  }
  function renderDarkEnding() {
    controls.innerHTML = '<button class="episode-action secondary" data-dark="restart">重新开始第三部</button><button class="episode-action" data-dark="back">返回合集</button>';
    controls.querySelector('[data-dark="restart"]').addEventListener('click', restartDark);
    controls.querySelector('[data-dark="back"]').addEventListener('click', backToCollection);
  }
  function restartDark() {
    dark = { day: 1, pressure: 0, selected: '', usedToday: false, ended: false, playerX: 0, playerZ: 3.5, yaw: 0, pitch: 0, line: '第一天。屋里安静得让人不安，狼警官站在门边，小心地观察你的脸色。' };
    try { localStorage.removeItem(STORE3); } catch (_) {}
    fade.classList.add('hidden'); overlayNote.textContent = ''; updateHeader(); setEpisodeCopy(dark.line);
    if (darkWorld) { darkWorld.setCamera(dark.playerX, dark.playerZ, 0, 0); darkWorld.setDay(1, 0); darkWorld.showRoom(); darkWorld.setSelected(''); }
    renderDarkControls();
  }

  function resizeCanvas() {
    if (!canvas || !renderer || !activeWorld || shell.classList.contains('hidden')) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    renderer.setPixelRatio(Math.min(1.6, window.devicePixelRatio || 1));
    renderer.setSize(rect.width, rect.height, false);
    activeWorld.resize(rect.width, rect.height);
  }
  window.addEventListener('resize', resizeCanvas);
  function frame(now) {
    if (!episode || !activeWorld || !renderer) return;
    const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    const elapsed = now / 1000;
    if (episode === 2) {
      const canMove = explore.phase === 'patrol' || explore.phase === 'chase';
      let inputX = stick.active ? stick.x : 0;
      let inputY = stick.active ? stick.y : 0;
      inputX += (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
      inputY += (held.has('forward') ? 1 : 0) - (held.has('back') ? 1 : 0);
      const inputMagnitude = Math.hypot(inputX, inputY);
      if (inputMagnitude > 1) { inputX /= inputMagnitude; inputY /= inputMagnitude; }
      if (!canMove) { inputX = 0; inputY = 0; }
      activeWorld.setMoveInput(inputX, inputY);
      const metrics = activeWorld.getMetrics();
      if (explore.phase === 'patrol') {
        const target = Math.min(1, Math.max(0, (metrics.routeDistance - .52) / 1.75));
        explore.routeStress += ((target * 100) - explore.routeStress) * Math.min(1, dt * (target > .01 ? 3.2 : 1.1));
        activeWorld.setTension(explore.routeStress / 100);
        if (target > .2) explore.offRouteSeconds += dt;
        else explore.offRouteSeconds = Math.max(0, explore.offRouteSeconds - dt * .5);
        const radioLevel = Math.round(target * 4);
        if (radioLevel > (explore.lastRadioLevel || 0) && radioLevel >= 2) {
          explore.line = radioLevel >= 3
            ? '对讲机里传来灰狼「无」的声音：「搭档，你走错了。那条路没有尽头。」可频道日志显示，他的设备早已上缴。'
            : '无线电响了一下。先是你的呼号，然后是另一个与你完全相同的声音。';
          overlayNote.textContent = radioLevel >= 3 ? '信号来源：已注销的警员频道' : '路线偏离 · 无线电有第二道回声';
          overlayNote.classList.add('radio-whisper'); setEpisodeCopy(explore.line);
          explore.lastRadioLevel = radioLevel;
        } else if (target < .05) {
          explore.lastRadioLevel = 0;
          overlayNote.classList.remove('route-warning');
        }
        if (target > .45 && explore.offRouteSeconds > 2) {
          overlayNote.classList.remove('radio-whisper'); overlayNote.classList.add('route-warning');
          overlayNote.textContent = '路线严重偏离 · 请沿蓝色标记返回';
        }
        if (metrics.atInterviewDoor) enterInterview();
      } else if (explore.phase === 'chase') {
        const target = Math.min(1, Math.max(0, (metrics.routeDistance - .58) / 1.65));
        explore.routeStress += ((target * 100) - explore.routeStress) * Math.min(1, dt * 2.8);
        activeWorld.setTension(Math.max(target, explore.routeStress / 100));
        if (target > .42) {
          explore.offRouteSeconds += dt;
          overlayNote.classList.remove('radio-whisper'); overlayNote.classList.add('route-warning');
          overlayNote.textContent = '偏出追捕路线 · 灯光正在消失';
        } else {
          explore.offRouteSeconds = Math.max(0, explore.offRouteSeconds - dt * .7);
          overlayNote.classList.remove('route-warning');
          if (explore.routeStress < 24) overlayNote.classList.remove('radio-whisper');
        }
        const distanceNode = controls.querySelector('#pursuit-distance');
        if (distanceNode) distanceNode.textContent = '与目标距离：' + metrics.suspectDistance.toFixed(1) + ' 米 · 路线偏离 ' + Math.round(explore.routeStress) + '%';
        if (metrics.suspectDistance < 1.45 && !metrics.suspectEscaped) finishPursuit(true);
        else if (metrics.suspectEscaped) finishPursuit(false);
      }
      explore.playerX = metrics.player.x;
      explore.playerZ = metrics.player.z;
      yaw = activeWorld.camera.rotation.y; pitch = activeWorld.camera.rotation.x;
      explore.yaw = yaw; explore.pitch = pitch;
      explore.saveTimer = (explore.saveTimer || 0) + dt;
      if (explore.saveTimer > 1.5) { explore.saveTimer = 0; save(); }
    } else if (episode === 3) {
      const canMove = !dark.ended;
      let inputX = stick.active ? stick.x : 0;
      let inputY = stick.active ? stick.y : 0;
      inputX += (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
      inputY += (held.has('forward') ? 1 : 0) - (held.has('back') ? 1 : 0);
      const inputMagnitude = Math.hypot(inputX, inputY);
      if (inputMagnitude > 1) { inputX /= inputMagnitude; inputY /= inputMagnitude; }
      activeWorld.setMoveInput(canMove ? inputX : 0, canMove ? inputY : 0);
    }
    activeWorld.update(dt, elapsed, { trust: episode === 2 ? explore.trust : 20, burden: episode === 3 ? dark.pressure * 7 : 0 });
    if (episode === 3) {
      const metrics = activeWorld.getMetrics();
      dark.playerX = metrics.player.x; dark.playerZ = metrics.player.z;
      yaw = activeWorld.camera.rotation.y; pitch = activeWorld.camera.rotation.x;
      dark.yaw = yaw; dark.pitch = pitch;
      const takeDrawer = controls.querySelector('[data-dark="take-knife"]');
      if (takeDrawer) {
        takeDrawer.disabled = !metrics.nearDrawer;
        takeDrawer.textContent = metrics.nearDrawer ? '打开抽屉' : '先走到厨房';
      }
      dark.saveTimer = (dark.saveTimer || 0) + dt;
      if (dark.saveTimer > 1.5) { dark.saveTimer = 0; save(); }
    }
    renderer.render(activeWorld.scene, activeWorld.camera);
    raf = requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) held.clear(); });
  save();
})();
