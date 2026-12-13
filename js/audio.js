// Lightweight procedural Web Audio engine: barks, whimpers and UI tones.
// No recorded voice — the wolf only makes soft critter sounds ("汪…呜…").
window.WolfAudio = (function () {
  let ctx = null;
  let muted = false;

  function getCtx() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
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

  return {
    isMuted: () => muted,
    setMuted: (v) => { muted = !!v; },
    toggleMute: () => { muted = !muted; return muted; },
    unlock: () => { getCtx(); },

    // "汪！" happy short bark x1~2
    playBark: () => {
      bark(470, 0, 0.1);
      bark(440, 0.13, 0.07);
    },
    // "呜呜…" worried long whine
    playWhine: () => {
      const c = getCtx();
      if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.linearRampToValueAtTime(760, now + 0.15);
      osc.frequency.linearRampToValueAtTime(520, now + 0.55);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.07, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now); osc.stop(now + 0.62);
    },
    // "嗷呜！" surprised yelp
    playYelp: () => {
      bark(760, 0, 0.11, 0.12);
      bark(520, 0.11, 0.07, 0.2);
    },
    // playful "汪！汪！" while chasing the toy
    playChase: () => {
      bark(520, 0, 0.08, 0.12);
      bark(560, 0.16, 0.06, 0.1);
    },
    // happy "哼呜~" (tail wag / love)
    playLove: () => {
      tone(523.25, 0.16, 'sine', 0.07, 0);
      tone(659.25, 0.18, 'sine', 0.07, 0.09);
      tone(783.99, 0.28, 'triangle', 0.06, 0.18);
      bark(500, 0.42, 0.05, 0.1);
    },
    playHit: () => {
      tone(170, 0.1, 'triangle', 0.16, 0, 65); // soft bonk
      bark(700, 0.08, 0.08, 0.24);             // startled yelp
    },
    playEat: () => {
      // nom nom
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
      // little puff of effort
      tone(180, 0.15, 'triangle', 0.06, 0, 110);
      tone(200, 0.15, 'triangle', 0.05, 0.2, 120);
    },
    playAlert: () => {
      tone(440, 0.12, 'sine', 0.07, 0);
      tone(554.37, 0.16, 'sine', 0.07, 0.11);
    },
    // heavy clonk for the brick / pan
    playBonk: () => {
      tone(120, 0.16, 'square', 0.2, 0, 45);
      tone(300, 0.1, 'triangle', 0.12, 0.02, 90);
      bark(700, 0.14, 0.09, 0.3);
    },
    // paper whack: short noise-ish swat
    playPaper: () => {
      tone(220, 0.05, 'square', 0.07, 0, 160);
      tone(180, 0.05, 'square', 0.06, 0.07, 130);
      tone(260, 0.04, 'square', 0.05, 0.14, 190);
    },
    // water gun: bubbly squirt
    playSplash: () => {
      const c = getCtx();
      if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(1800, now + 0.18);
      osc.frequency.exponentialRampToValueAtTime(500, now + 0.38);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.06, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
      osc.connect(gain); gain.connect(c.destination);
      osc.start(now); osc.stop(now + 0.42);
    },
    playStep: () => {
      tone(150 + Math.random() * 40, 0.035, 'triangle', 0.018);
    }
  };
})();
