(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const home = $('collection-home');
  const shell = $('episode-shell');
  const returnButton = $('series-return-game1');
  const canvas = $('episode-canvas');
  const ctx = canvas.getContext('2d');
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
  const STORE2 = 'wolf_series_episode2_v1';
  const STORE3 = 'wolf_series_episode3_v1';

  function readStore(key, fallback) {
    try { return Object.assign({}, fallback, JSON.parse(localStorage.getItem(key) || '{}')); }
    catch (_) { return Object.assign({}, fallback); }
  }
  let explore = readStore(STORE2, { day: 1, night: false, x: 0, z: 0, wolfX: 0, walkPhase: 0, phaseSeconds: 0, trust: 60, nightsWorked: 0, line: '午后的屋子很安静。你听见走廊尽头传来轻轻的脚步声。' });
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
    if (episode === 2) {
      renderExploreControls();
      setEpisodeCopy(explore.line);
      $('episode-help').textContent = '方向键 / WASD 或屏幕方向按钮移动；夜晚他会自动去值班。';
    } else {
      renderDarkControls();
      setEpisodeCopy(dark.line);
      $('episode-help').textContent = '剧情含压迫、恐吓与非血腥伤害暗示；可以随时回到合集。';
    }
    updateHeader();
    resizeCanvas();
    cancelAnimationFrame(raf);
    lastFrame = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function backToCollection() {
    episode = 0;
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
    save(); updateHeader(); updateExploreControls(); setEpisodeCopy(explore.line);
  }
  function followWolf() {
    if (!explore.night) return;
    explore.x = 0; explore.z = -0.25;
    explore.line = '你快步跟上他。值班室亮着一盏小灯，狼警官回头看见你，耳朵稍稍放松了一点。';
    overlayNote.textContent = '你赶上了他';
    save(); setEpisodeCopy(explore.line);
  }
  function comfortWolf() {
    if (!explore.night) return;
    explore.trust = Math.min(100, explore.trust + 8);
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

  function renderDarkControls() {
    if (dark.ended) { renderDarkEnding(); return; }
    if (dark.day < 12) {
      const options = weapons.map((weapon) => `<button class="dark-item ${dark.selected === weapon ? 'selected' : ''}" data-weapon="${weapon}">${weapon}</button>`).join('');
      controls.innerHTML = `<div class="dark-items" aria-label="可选物品">${options}</div>
        <div class="episode-action-row"><button class="episode-action danger" data-dark="use" ${dark.usedToday ? 'disabled' : ''}>${dark.usedToday ? '今天已经结束互动' : dark.selected ? '使用：' + dark.selected : '先选一件物品'}</button><button class="episode-action secondary" data-dark="advance">熬过这一天 →</button></div>
        <p class="episode-control-hint">第 12 天前不会出现刀具。场景避开直接伤害画面。</p>`;
      controls.querySelectorAll('[data-weapon]').forEach((button) => button.addEventListener('click', () => {
        dark.selected = button.dataset.weapon; save(); renderDarkControls();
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
    save(); setEpisodeCopy(dark.line); overlayNote.textContent = '第十二天 · 厨房'; renderDarkControls();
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
    renderDarkControls();
  }
  function darkEnding() {
    if (dark.day !== 12 || !dark.knifeTaken || dark.ended) return;
    dark.ended = true; dark.endingType = 'fatal';
    dark.line = '门在你身后轻轻合上。后来，再没有人听见狼警官的脚步声。\n\n这不是胜利，也没有人能把这十二天收回。';
    save(); updateHeader(); controls.innerHTML = '';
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
    fade.classList.add('hidden'); overlayNote.textContent = ''; updateHeader(); setEpisodeCopy(dark.line); renderDarkControls();
  }

  function resizeCanvas() {
    if (!canvas || shell.classList.contains('hidden')) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resizeCanvas);
  function frame(now) {
    if (!episode) return;
    const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    if (episode === 2) {
      explore.phaseSeconds = (explore.phaseSeconds || 0) + dt;
      if (explore.phaseSeconds >= (explore.night ? 24 : 42)) toggleExploreTime();
      const speed = dt * 1.35;
      if (held.has('left')) explore.x -= speed;
      if (held.has('right')) explore.x += speed;
      if (held.has('forward')) explore.z -= speed;
      if (held.has('back')) explore.z += speed;
      explore.x = Math.max(-1.1, Math.min(1.1, explore.x));
      explore.z = Math.max(-0.9, Math.min(1.2, explore.z));
      const wolfTarget = explore.night ? 0.28 : 0;
      const remaining = wolfTarget - (explore.wolfX || 0);
      if (Math.abs(remaining) > 0.01) {
        explore.wolfX = (explore.wolfX || 0) + remaining * Math.min(1, dt * 0.7);
        explore.walkPhase = (explore.walkPhase || 0) + dt * 8;
      }
      drawExplore();
    } else drawDarkScene();
    raf = requestAnimationFrame(frame);
  }
  function drawExplore() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const night = explore.night;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, night ? '#111627' : '#8ec1d5');
    sky.addColorStop(0.48, night ? '#303246' : '#f1d4ad');
    sky.addColorStop(1, night ? '#27212a' : '#c88e69');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    const horizon = h * 0.46;
    ctx.fillStyle = night ? '#1c202e' : '#e7d7c3'; ctx.fillRect(0, horizon, w, h - horizon);
    ctx.fillStyle = night ? 'rgba(255,216,143,.88)' : '#fff2c2';
    ctx.beginPath(); ctx.arc(w * (night ? .78 : .18), h * .16, Math.min(w,h) * .045, 0, Math.PI * 2); ctx.fill();
    // Perspective corridor / room walls
    ctx.fillStyle = night ? '#252638' : '#b9a99c';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w * .18, horizon); ctx.lineTo(w * .18, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = night ? '#1d2030' : '#d9c8b6';
    ctx.beginPath(); ctx.moveTo(w, 0); ctx.lineTo(w * .82, horizon); ctx.lineTo(w * .82, h); ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = night ? 'rgba(166,173,209,.18)' : 'rgba(82,66,58,.23)'; ctx.lineWidth = 2;
    for (let i = -3; i <= 3; i++) {
      const x = w / 2 + i * w * .19;
      ctx.beginPath(); ctx.moveTo(x, h); ctx.lineTo(w / 2 + i * w * .055, horizon); ctx.stroke();
    }
    for (let i = 1; i <= 5; i++) {
      const y = horizon + (h - horizon) * Math.pow(i / 6, 1.65);
      ctx.beginPath(); ctx.moveTo(w * .18, y); ctx.lineTo(w * .82, y); ctx.stroke();
    }
    // Doorway and a warmer work-room glow at night
    const doorX = w * .5 + explore.x * w * .09;
    ctx.fillStyle = night ? 'rgba(249,177,94,.18)' : 'rgba(255,245,208,.36)';
    ctx.fillRect(doorX - w*.09, horizon*.25, w*.18, horizon*.78);
    ctx.strokeStyle = night ? '#8c806f' : '#69574e'; ctx.lineWidth = Math.max(3, w * .008);
    ctx.strokeRect(doorX - w*.09, horizon*.25, w*.18, horizon*.78);
    ctx.fillStyle = night ? '#f0c985' : '#f2e7c9'; ctx.font = '600 ' + Math.max(12, w*.025) + 'px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(night ? '值班室' : '走廊尽头', doorX, horizon*.23);
    if (night) {
      const glow = ctx.createRadialGradient(doorX, horizon*.75, 2, doorX, horizon*.75, w*.3);
      glow.addColorStop(0, 'rgba(244,176,99,.22)'); glow.addColorStop(1, 'rgba(244,176,99,0)');
      ctx.fillStyle = glow; ctx.fillRect(0, horizon*.3, w, h*.7);
    }
    drawWolf(ctx, doorX + (explore.wolfX || 0) * w * .30, horizon * .95, Math.max(.55, Math.min(1.2, .7 + explore.z * .16)), night ? '#748099' : '#929cad', night ? '#f3bf71' : '#f5d987', explore.walkPhase || 0);
    // First-person hands
    ctx.fillStyle = night ? '#5b5262' : '#bd876d';
    ctx.beginPath(); ctx.ellipse(w*.36, h*1.02, w*.09, h*.13, -.2, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(w*.64, h*1.02, w*.09, h*.13, .2, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = night ? 'rgba(12,15,26,.45)' : 'rgba(32,35,45,.18)'; ctx.fillRect(0, 0, w, 20);
    ctx.fillStyle = night ? '#f6d38c' : '#fff'; ctx.font = '600 13px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(night ? '夜班走廊' : '家 · 走廊', 16, 26);
    ctx.textAlign = 'center'; ctx.fillStyle = night ? 'rgba(245,231,207,.68)' : 'rgba(40,39,42,.55)'; ctx.font = '12px sans-serif';
    ctx.fillText(night ? '你可以跟上他，也可以陪他说说话' : '按住方向按钮探索房间', w/2, h-22);
  }
  function drawWolf(c, x, y, scale, fur, eye, stride) {
    c.save(); c.translate(x, y); c.scale(scale, scale);
    c.fillStyle = 'rgba(10,12,20,.22)'; c.beginPath(); c.ellipse(0, 5, 38, 9, 0, 0, Math.PI*2); c.fill();
    const step = Math.sin(stride || 0) * 4;
    c.fillStyle = '#252733';
    c.beginPath(); c.ellipse(-10, -1 + step, 6, 10, -.08, 0, Math.PI*2); c.ellipse(10, -1 - step, 6, 10, .08, 0, Math.PI*2); c.fill();
    c.fillStyle = fur; c.beginPath(); c.ellipse(0, -17, 25, 28, 0, 0, Math.PI*2); c.fill();
    c.fillStyle = '#e9e4df'; c.beginPath(); c.ellipse(0, -48, 30, 26, 0, 0, Math.PI*2); c.fill();
    c.fillStyle = fur; c.beginPath(); c.moveTo(-23,-63); c.lineTo(-36,-93); c.lineTo(-8,-72); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(23,-63); c.lineTo(36,-93); c.lineTo(8,-72); c.closePath(); c.fill();
    c.fillStyle = '#25222a'; c.beginPath(); c.ellipse(-10,-49,3,5,0,0,Math.PI*2); c.ellipse(10,-49,3,5,0,0,Math.PI*2); c.fill();
    c.fillStyle = eye; c.beginPath(); c.ellipse(0,-37,4,3,0,0,Math.PI*2); c.fill();
    c.restore();
  }
  function drawDarkScene() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0c101b'); g.addColorStop(.55, '#24202a'); g.addColorStop(1, '#17131a');
    ctx.fillStyle = g; ctx.fillRect(0,0,w,h);
    ctx.fillStyle = 'rgba(196,143,97,.09)'; ctx.beginPath(); ctx.arc(w*.2,h*.16,w*.32,0,Math.PI*2); ctx.fill();
    const floor = h*.7;
    ctx.fillStyle = '#241e24'; ctx.beginPath(); ctx.moveTo(0,floor); ctx.lineTo(w*.5,h*.52); ctx.lineTo(w,h*.67); ctx.lineTo(w,h); ctx.lineTo(0,h); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(205,177,150,.1)'; ctx.lineWidth = 1;
    for(let i=0;i<5;i++){const y=floor+i*(h-floor)/5;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
    // Bedroom doorway; the room gets visually narrower as the pressure grows.
    const inset = Math.min(.24, dark.pressure*.012);
    ctx.strokeStyle = 'rgba(197,173,157,.24)'; ctx.lineWidth = 3;
    ctx.strokeRect(w*(.2+inset),h*.13,w*(.6-2*inset),h*.66);
    const cornerX = w*(dark.day>=8?.76:dark.day>=4?.25:.7);
    const cornerY = h*.7;
    if (!dark.ended || dark.endingType === 'spared') {
      drawWolf(ctx, cornerX, cornerY, Math.max(.65,Math.min(1.1,.72+dark.pressure*.025)), '#626b7d', '#d9bc70');
    }
    const vignette = ctx.createRadialGradient(w/2,h/2,h*.12,w/2,h/2,h*.75);
    vignette.addColorStop(0,'rgba(0,0,0,0)'); vignette.addColorStop(1,'rgba(0,0,0,.74)');
    ctx.fillStyle=vignette;ctx.fillRect(0,0,w,h);
    ctx.fillStyle='rgba(242,222,206,.78)';ctx.font='600 13px sans-serif';ctx.textAlign='left';
    ctx.fillText(dark.ended?'结局':'第 '+dark.day+' 天',16,26);
    ctx.fillStyle='rgba(242,222,206,.55)';ctx.font='12px sans-serif';ctx.textAlign='center';
    ctx.fillText(dark.day>=12?'角落里没有回应。':'房间里很安静。',w/2,h-22);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) held.clear(); });
  save();
})();
