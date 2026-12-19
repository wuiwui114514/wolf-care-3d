// Lightweight procedural Web Audio engine.
// The wolf never speaks with a human voice: every "word" he says is carried
// by a sine wave melody (see playSineSpeech). Other sounds: critter barks for
// flavour, UI tones, coins, door knocks, thunder and a little engine hum.
window.WolfAudio = (function () {
  let ctx = null;
  let muted = false;
  let noiseBuf = null;
  let speechBus = null; // newspeech disconnects the previous one so lines never overlap
  let unlocked = false; // becomes true on the first real user gesture

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { return null; }
    }
    if (ctx.state === 'suspended') { try { ctx.resume().catch(() => {}); } catch (e) {} }
    return ctx;
  }
  // Until the first gesture, stay silent: scheduling notes on a suspended
  // AudioContext would make the intro line burst out later when audio unlocks.
  function getCtx() {
    if (muted) return null;
    if (!unlocked) {
      if (ctx && ctx.state === 'suspended') { try { ctx.resume().catch(() => {}); } catch (e) {} }
      return null;
    }
    return ensureCtx();
  }

  function tone(freq, duration, type = 'sine', vol = 0.12, delay = 0, endFreq = null) {
    const c = getCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  // Pure sine note with a soft (quiet) 2nd harmonic — his "voice box".
  function sineNote(freq, dur, vol, at, dest) {
    const c = getCtx();
    if (!c) return;
    const out = dest || c.destination;
    const now = c.currentTime + at;
    const g1 = c.createGain();
    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.linearRampToValueAtTime(vol, now + 0.012);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    g1.connect(out);
    const o1 = c.createOscillator();
    o1.type = 'sine';
    o1.frequency.setValueAtTime(freq, now);
    o1.connect(g1);
    o1.start(now); o1.stop(now + dur + 0.03);
    if (vol > 0.06) { // quiet octave sparkle, still a sine
      const g2 = c.createGain();
      g2.gain.setValueAtTime(0.0001, now);
      g2.gain.linearRampToValueAtTime(vol * 0.22, now + 0.02);
      g2.gain.exponentialRampToValueAtTime(0.0001, now + dur * 0.9);
      g2.connect(out);
      const o2 = c.createOscillator();
      o2.type = 'sine';
      o2.frequency.setValueAtTime(freq * 2, now);
      o2.connect(g2);
      o2.start(now); o2.stop(now + dur * 0.9 + 0.03);
    }
  }
  function newSpeechBus() {
    const c = getCtx();
    if (!c) return null;
    if (speechBus && speechBus.disconnect) {
      try { speechBus.disconnect(); } catch (e) {}
    }
    speechBus = c.createGain();
    if (speechBus.gain) speechBus.gain.value = 0.85;
    speechBus.connect(c.destination);
    return speechBus;
  }

  // Vibrato "bark": a quick pitch-up then down on a triangle wave.
  function bark(base = 430, delay = 0, vol = 0.11, len = 0.16) {
    const c = getCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    const vib = c.createOscillator();
    const vibGain = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(base * 0.8, now);
    osc.frequency.linearRampToValueAtTime(base * 1.25, now + len * 0.25);
    osc.frequency.exponentialRampToValueAtTime(base * 0.55, now + len);
    vib.frequency.value = 34;
    vibGain.gain.value = base * 0.09;
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + len);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now); vib.start(now);
    osc.stop(now + len + 0.02);
    vib.stop(now + len + 0.02);
  }

  // ---------------------------------------------------------------
  // SINE-WAVE SPEECH: the wolf's only way of "talking".
  // Each character becomes a sine note picked from a pentatonic-ish scale,
  // with a pitch contour by mood (happy rises, sad falls, scared stutters).
  // ---------------------------------------------------------------
  const SPEECH = {
    happy:  { base: 560, scale: [0, 2, 4, 7, 9], rate: 0.075, vol: 0.105, contour: 'rise' },
    talk:   { base: 480, scale: [0, 2, 4, 7, 9], rate: 0.088, vol: 0.095, contour: 'wave' },
    humble: { base: 425, scale: [0, 2, 4, 7, 9], rate: 0.101, vol: 0.088, contour: 'dip' },
    sad:    { base: 385, scale: [0, 2, 3, 5, 7], rate: 0.112, vol: 0.082, contour: 'fall' },
    scared: { base: 640, scale: [0, 1, 4, 6, 8], rate: 0.062, vol: 0.098, contour: 'stutter' },
    sleepy: { base: 330, scale: [0, 2, 4, 7], rate: 0.135, vol: 0.075, contour: 'fall' }
  };
  function playSineSpeech(text, mood) {
    const c = getCtx();
    if (!c) return;
    const bus = newSpeechBus() || c.destination;
    const conf = SPEECH[mood] || SPEECH.talk;
    const chars = String(text || '').replace(/\s+/g, '').split('');
    if (!chars.length) return;
    let at = 0.015;
    chars.forEach((ch, i) => {
      const code = ch.charCodeAt(0);
      const deg = conf.scale[code % conf.scale.length] + ((code % 3 === 0) ? 12 : 0);
      const p = i / Math.max(1, chars.length - 1);
      let mult = 1;
      if (conf.contour === 'rise') mult = 1 + p * 0.18;
      else if (conf.contour === 'fall') mult = 1 - p * 0.2;
      else if (conf.contour === 'wave') mult = 1 + Math.sin(p * Math.PI * 2) * 0.08;
      else if (conf.contour === 'dip') mult = 1 - Math.sin(p * Math.PI) * 0.06;
      const freq = conf.base * Math.pow(2, (deg - 12) / 12) * mult;
      let dur = conf.rate;
      let vol = conf.vol;
      if (conf.contour === 'stutter') { dur = conf.rate * 0.72; vol = conf.vol * (0.65 + Math.random() * 0.35); }
      sineNote(freq, dur, vol, at, bus);
      at += dur + (code === 44 || code === 12290 || code === 12289 ? 0.1 : 0.012);
      if (at > 6) return; // keep bubbles short on the ears
    });
  }

  function noise() {
    const c = getCtx();
    if (!c || !c.createBuffer) return null;
    if (!noiseBuf) {
      try {
        noiseBuf = c.createBuffer(1, c.sampleRate * 1.2, c.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      } catch (e) { return null; }
    }
    return noiseBuf;
  }

  return {
    isMuted: () => muted,
    setMuted: (v) => { muted = !!v; },
    toggleMute: () => { muted = !muted; return muted; },
    unlock: () => { unlocked = true; ensureCtx(); },
    playSineSpeech,

    // "汪！" happy short bark x1~2 (flavour layer under the sine speech)
    playBark: () => {
      bark(470, 0, 0.1);
      bark(440, 0.13, 0.07);
    },
    // "呜呜…" worried long whine
    playWhine: () => {
      tone(620, 0.55, 'sine', 0.07, 0, 520);
    },
    // "嗷呜！" surprised yelp
    playYelp: () => {
      bark(760, 0, 0.11, 0.12);
      bark(520, 0.11, 0.07, 0.2);
    },
    playChase: () => {
      bark(520, 0, 0.08, 0.12);
      bark(560, 0.16, 0.06, 0.1);
    },
    playLove: () => {
      tone(523.25, 0.16, 'sine', 0.07, 0);
      tone(659.25, 0.18, 'sine', 0.07, 0.09);
      tone(783.99, 0.28, 'sine', 0.06, 0.18);
    },
    playHit: () => {
      tone(170, 0.1, 'triangle', 0.16, 0, 65);
      bark(700, 0.08, 0.08, 0.24);
    },
    playEat: () => {
      tone(260, 0.06, 'square', 0.04, 0, 180);
      tone(240, 0.06, 'square', 0.04, 0.18, 170);
      tone(250, 0.06, 'square', 0.04, 0.36, 175);
      tone(523.25, 0.14, 'sine', 0.06, 0.5);
      tone(659.25, 0.2, 'sine', 0.06, 0.62);
    },
    playSleep: () => {
      tone(392, 0.35, 'sine', 0.06, 0);
      tone(329.63, 0.45, 'sine', 0.06, 0.22);
      tone(261.63, 0.65, 'sine', 0.05, 0.48);
    },
    playHelp: () => {
      tone(180, 0.15, 'triangle', 0.06, 0, 110);
      tone(200, 0.15, 'triangle', 0.05, 0.2, 120);
    },
    playAlert: () => {
      tone(440, 0.12, 'sine', 0.07, 0);
      tone(554.37, 0.16, 'sine', 0.07, 0.11);
    },
    playBonk: () => {
      tone(120, 0.16, 'square', 0.2, 0, 45);
      tone(300, 0.1, 'triangle', 0.12, 0.02, 90);
      bark(700, 0.14, 0.09, 0.3);
    },
    playPaper: () => {
      tone(220, 0.05, 'square', 0.07, 0, 160);
      tone(180, 0.05, 'square', 0.06, 0.07, 130);
      tone(260, 0.04, 'square', 0.05, 0.14, 190);
    },
    playSplash: () => {
      tone(880, 0.38, 'sine', 0.06, 0, 500);
    },
    playStep: () => {
      tone(150 + Math.random() * 40, 0.035, 'triangle', 0.018);
    },
    // --- new world sounds ---
    playCoin: () => {
      tone(987.77, 0.09, 'sine', 0.09, 0);
      tone(1318.5, 0.14, 'sine', 0.08, 0.07);
    },
    playPurchase: () => {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.15, 'sine', 0.08, i * 0.09));
    },
    playDenied: () => {
      tone(300, 0.12, 'sine', 0.08, 0, 220);
      tone(240, 0.16, 'sine', 0.07, 0.1, 180);
    },
    playDoor: () => {
      tone(196, 0.09, 'sine', 0.12, 0);
      tone(165, 0.12, 'sine', 0.1, 0.1);
      tone(233, 0.1, 'sine', 0.06, 0.24); // hinge creak-ish sparkle
    },
    playEngine: (speed01 = 0.2) => {
      const f = 55 + speed01 * 90;
      tone(f, 0.16, 'sine', 0.05 + speed01 * 0.03, 0, f * 1.15);
    },
    playThunder: () => {
      const c = getCtx();
      if (!c) return;
      const buf = noise();
      if (!buf) return;
      const src = c.createBufferSource();
      src.buffer = buf;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, c.currentTime);
      g.gain.linearRampToValueAtTime(0.16, c.currentTime + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 1.1);
      const lp = c.createBiquadFilter ? c.createBiquadFilter() : null;
      if (lp) { lp.type = 'lowpass'; lp.frequency.value = 320; src.connect(lp); lp.connect(g); }
      else src.connect(g);
      g.connect(c.destination);
      src.start();
    },
    playBubble: () => {
      tone(600, 0.18, 'sine', 0.05, 0, 1200);
    },
    // timid little car horn (two soft toots, sine waves)
    playHorn: () => {
      tone(392, 0.2, 'sine', 0.12, 0);
      tone(466.16, 0.2, 'sine', 0.1, 0.012);
      tone(392, 0.26, 'sine', 0.11, 0.28);
      tone(466.16, 0.26, 'sine', 0.09, 0.292);
    }
  };
})();