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
  let renderer = null;
  let exploreWorld = null;
  let darkWorld = null;
  let activeWorld = null;
  let yaw = 0, pitch = 0, pointerLook = null;
  const STORE2 = 'wolf_series_episode2_v1';
  const STORE3 = 'wolf_series_episode3_v1';

  function readStore(key, fallback) {
    try { return Object.assign({}, fallback, JSON.parse(localStorage.getItem(key) || '{}')); }
    catch (_) { return Object.assign({}, fallback); }
  }
  let explore = readStore(STORE2, { day: 1, night: false, playerX: 0, playerZ: 5.8, yaw: 0, pitch: 0, phaseSeconds: 0, trust: 60, nightsWorked: 0, line: '午后的屋子很安静。你听见走廊尽头传来轻轻的脚步声。' });
  let dark = readStore(STORE3, { day: 1, pressure: 0, selected: '', usedToday: false, ended: false, line: '第一天。屋里安静得让人不安，狼警官站在门边，小心地观察你的脸色。' });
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
      $('episode-number').textContent = '第二部 · 第一人称探索';
      $('episode-title').textContent = '夜班之后';
      status.textContent = (explore.night ? '夜晚' : '白天') + ' · 第 ' + explore.day + ' 天';
      setMeter('安心', explore.trust, 100, 'linear-gradient(90deg,#67dfbf,#82a9ff)');
    } else if (episode === 3) {
      $('episode-number').textContent = '第三部 · 黑暗剧情';
      $('episode-title').textContent = '第十二夜';
      status.textContent = dark.ended ? '结局' : '第 ' + dark.day + ' / 12 天';
      setMeter('恐惧', dark.pressure, 12, 'linear-gradient(90deg,#c94d67,#74374f)');
    }
  }
  function openEpisode(which) {
    episode = Number(which);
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
        activeWorld.setNight(explore.night);
        activeWorld.setCamera(Number.isFinite(explore.playerX) ? explore.playerX : 0, Number.isFinite(explore.playerZ) ? explore.playerZ : 5.8, yaw, pitch);
        renderExploreControls();
        setEpisodeCopy(explore.line);
        $('episode-help').textContent = '第一人称 3D：拖动画面转向，方向键 / WASD 或屏幕按钮移动。夜晚他会自动去值班。';
      } else {
        if (!darkWorld) darkWorld = window.WolfEpisodeScenes.createDarkRoom();
        activeWorld = darkWorld;
        syncDarkWorld();
        renderDarkControls();
        setEpisodeCopy(dark.line);
        $('episode-help').textContent = '3D 房间剧情：可拖动画面观察。包含压迫、恐吓与非血腥伤害暗示；可以随时返回合集。';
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
    episode = 0;
    activeWorld = null;
    cancelAnimationFrame(raf);
    held.clear();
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
    controls.innerHTML = `
      <div class="move-pad" aria-label="第一人称移动">
        <button data-move="forward" aria-label="前进">▲</button>
        <button data-move="left" aria-label="左移">◀</button>
        <button data-move="back" aria-label="后退">▼</button>
        <button data-move="right" aria-label="右移">▶</button>
      </div>
      <div class="episode-action-row">
        <button class="episode-action" data-ep2="toggle-time"></button>
        <button class="episode-action secondary" data-ep2="follow">跟上狼警官</button>
        <button class="episode-action secondary" data-ep2="comfort">陪他值班</button>
      </div>
      <p class="episode-control-hint">昼夜会自动流转，也可点按钮跳过。狼警官夜里会自己去值班。</p>`;
    updateExploreControls();
    controls.querySelectorAll('[data-move]').forEach((button) => {
      const start = (event) => { event.preventDefault(); held.add(button.dataset.move); button.classList.add('pressed'); };
      const stop = () => { held.delete(button.dataset.move); button.classList.remove('pressed'); };
      button.addEventListener('pointerdown', start);
      button.addEventListener('pointerup', stop);
      button.addEventListener('pointerleave', stop);
      button.addEventListener('pointercancel', stop);
    });
    controls.querySelector('[data-ep2="toggle-time"]').addEventListener('click', toggleExploreTime);
    controls.querySelector('[data-ep2="follow"]').addEventListener('click', followWolf);
    controls.querySelector('[data-ep2="comfort"]').addEventListener('click', comfortWolf);
  }
  function updateExploreControls() {
    const timeButton = controls.querySelector('[data-ep2="toggle-time"]');
    if (!timeButton) return;
    timeButton.textContent = explore.night ? '等到天亮 →' : '🌙 让夜幕降临';
    const follow = controls.querySelector('[data-ep2="follow"]');
    const comfort = controls.querySelector('[data-ep2="comfort"]');
    follow.disabled = !explore.night;
    comfort.disabled = !explore.night;
    follow.classList.toggle('is-available', explore.night);
    comfort.classList.toggle('is-available', explore.night);
  }
  function toggleExploreTime() {
    explore.phaseSeconds = 0;
    if (!explore.night) {
      explore.night = true;
      explore.wolfX = -0.62;
      explore.nightsWorked += 1;
      explore.line = '夜幕落下。狼警官像往常一样披上外套，先你一步前往值班室。你可以跟过去，陪他熬过这一夜。';
      overlayNote.textContent = '夜班开始 · 狼警官已出发';
    } else {
      explore.night = false;
      explore.wolfX = 0.58;
      explore.day += 1;
      explore.trust = Math.max(0, explore.trust - 2);
      explore.line = '天亮了。狼警官拖着疲惫的步子回到走廊，还是先问你昨晚睡得好不好。';
      overlayNote.textContent = '新的一天 · 第 ' + explore.day + ' 天';
    }
    save();
    if (activeWorld) activeWorld.setNight(explore.night);
    updateHeader(); updateExploreControls(); setEpisodeCopy(explore.line);
  }
  function followWolf() {
    if (!explore.night) return;
    explore.playerX = 0; explore.playerZ = -9.2; explore.yaw = 0; explore.pitch = 0;
    if (activeWorld) activeWorld.setCamera(explore.playerX, explore.playerZ, explore.yaw, explore.pitch);
    explore.line = '你快步跟上他。值班室亮着一盏小灯，狼警官回头看见你，耳朵稍稍放松了一点。';
    overlayNote.textContent = '你赶上了他';
    save(); setEpisodeCopy(explore.line);
  }
  function comfortWolf() {
    if (!explore.night) return;
    explore.trust = Math.min(100, explore.trust + 8);
    if (activeWorld) activeWorld.setComfort();
    explore.line = '你把热饮递给他，告诉他今晚可以一起值班。狼警官捧着杯子，轻轻点了点头。';
    overlayNote.textContent = '安心 +8';
    save(); updateHeader(); setEpisodeCopy(explore.line);
  }
  window.addEventListener('keydown', (event) => {
    if (episode !== 2 || !keys[event.code]) return;
    event.preventDefault(); held.add(keys[event.code]);
  });
  window.addEventListener('keyup', (event) => { if (keys[event.code]) held.delete(keys[event.code]); });
  window.addEventListener('blur', () => held.clear());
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
    } else if (activeWorld.orbit) activeWorld.orbit(dx, dy);
  });
  const stopPointerLook = () => { pointerLook = null; };
  episodeViewport.addEventListener('pointerup', stopPointerLook);
  episodeViewport.addEventListener('pointercancel', stopPointerLook);

  function renderDarkControls() {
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
      controls.innerHTML = `<div class="day-twelve-knife"><span>🍽️</span><div><b>厨房 · 抽屉</b><small>今天，抽屉里有一样不该拿的东西</small></div></div>
        <div class="episode-action-row"><button class="episode-action danger" data-dark="take-knife">去厨房打开抽屉</button><button class="episode-action secondary" data-dark="spare">转身离开</button></div>
        <p class="episode-control-hint">只有第十二天可以进入厨房抽屉；后续画面会以黑屏文字处理。</p>`;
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
    dark = { day: 1, pressure: 0, selected: '', usedToday: false, ended: false, line: '第一天。屋里安静得让人不安，狼警官站在门边，小心地观察你的脸色。' };
    try { localStorage.removeItem(STORE3); } catch (_) {}
    fade.classList.add('hidden'); overlayNote.textContent = ''; updateHeader(); setEpisodeCopy(dark.line);
    if (darkWorld) { darkWorld.setDay(1, 0); darkWorld.showRoom(); darkWorld.setSelected(''); }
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
      explore.phaseSeconds = (explore.phaseSeconds || 0) + dt;
      if (explore.phaseSeconds >= (explore.night ? 24 : 42)) toggleExploreTime();
      const speed = dt * 3.1;
      const forward = (held.has('forward') ? 1 : 0) - (held.has('back') ? 1 : 0);
      const strafe = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
      explore.playerX += (-Math.sin(yaw) * forward + Math.cos(yaw) * strafe) * speed;
      explore.playerZ += (-Math.cos(yaw) * forward - Math.sin(yaw) * strafe) * speed;
      explore.playerX = Math.max(-3.45, Math.min(3.45, explore.playerX));
      explore.playerZ = Math.max(-17.0, Math.min(7.2, explore.playerZ));
      activeWorld.setCamera(explore.playerX, explore.playerZ, yaw, pitch);
      explore.saveTimer = (explore.saveTimer || 0) + dt;
      if (explore.saveTimer > 2) { explore.saveTimer = 0; save(); }
    }
    activeWorld.update(dt, elapsed, { trust: episode === 2 ? explore.trust : 20, burden: episode === 3 ? dark.pressure * 7 : 0 });
    renderer.render(activeWorld.scene, activeWorld.camera);
    raf = requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) held.clear(); });
  save();
})();
