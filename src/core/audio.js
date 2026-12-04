// Procedural WebAudio: every sound in the game is synthesized, no external assets.
let ctx = null;
let master = null;
let musicBus = null;
let sfxBus = null;
let noiseBuf = null;
let started = false;
const listeners = new Set();

export function audioReady() { return !!ctx; }
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.85; master.connect(ctx.destination);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18; comp.knee.value = 12; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.22;
  comp.connect(master);
  musicBus = ctx.createGain(); musicBus.gain.value = 0.55; musicBus.connect(comp);
  sfxBus = ctx.createGain(); sfxBus.gain.value = 1.0; sfxBus.connect(comp);
  // noise buffer
  const len = ctx.sampleRate * 2;
  noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  started = true;
  listeners.forEach(f => f());
  listeners.clear();
  return ctx;
}
export function onAudioReady(fn) { if (ctx) fn(); else listeners.add(fn); }
export function setMasterVolume(v) { if (master) master.gain.value = v; }
export function getCtx() { return ctx; }
export const T = () => ctx.currentTime;

function envGain(t0, a, peak, d, sus = 0.0001, bus = sfxBus) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(peak, t0 + a);
  g.gain.exponentialRampToValueAtTime(Math.max(sus, 0.0001), t0 + a + d);
  g.connect(bus);
  return g;
}
function noiseSrc(t0, dur) {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf; s.loop = true;
  s.start(t0, Math.random() * 1.5); s.stop(t0 + dur + 0.05);
  return s;
}
function filt(type, f, q = 0.8) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }

// ============ SFX ============
export const sfx = {
  shot(kind = 'rifle', dist = 0) {
    if (!ctx) return;
    const t = T();
    const vol = 0.9 / (1 + dist * 0.12);
    const g = envGain(t, 0.002, vol, kind === 'pistol' ? 0.12 : 0.22);
    const n = noiseSrc(t, 0.3);
    const lp = filt('lowpass', kind === 'pistol' ? 3200 : 2200, 0.7);
    lp.frequency.setValueAtTime(kind === 'pistol' ? 6000 : 5000, t);
    lp.frequency.exponentialRampToValueAtTime(300, t + 0.18);
    n.connect(lp).connect(g);
    // body
    const o = ctx.createOscillator(); o.type = 'square';
    o.frequency.setValueAtTime(kind === 'pistol' ? 220 : 150, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.09);
    const og = envGain(t, 0.001, vol * 0.50, 0.09);
    o.connect(og); o.start(t); o.stop(t + 0.15);
    // crack
    const hp = filt('highpass', 4200, 0.6);
    const ng = envGain(t, 0.001, vol * 0.35, 0.03);
    noiseSrc(t, 0.06).connect(hp).connect(ng);
  },
  suppressedShot() {
    if (!ctx) return;
    const t = T();
    const g = envGain(t, 0.002, 0.35, 0.08);
    noiseSrc(t, 0.12).connect(filt('lowpass', 900, 0.7)).connect(g);
  },
  click(freq = 2400, amp = 0.18) {
    if (!ctx) return;
    const t = T();
    const g = envGain(t, 0.001, amp, 0.035);
    noiseSrc(t, 0.05).connect(filt('highpass', freq, 0.8)).connect(g);
  },
  reload() {
    if (!ctx) return;
    const t = T();
    [[0, 1800], [0.28, 1200], [0.55, 2600], [0.78, 900]].forEach(([dt, f]) => {
      const g = envGain(t + dt, 0.001, 0.23, 0.045);
      noiseSrc(t + dt, 0.06).connect(filt('bandpass', f, 3)).connect(g);
    });
  },
  hit() {
    if (!ctx) return;
    const t = T();
    const g = envGain(t, 0.001, 0.30, 0.06);
    noiseSrc(t, 0.08).connect(filt('bandpass', 1500, 1.4)).connect(g);
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(340, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.08);
    const og = envGain(t, 0.001, 0.22, 0.08); o.connect(og); o.start(t); o.stop(t + 0.1);
  },
  kill() {
    if (!ctx) return;
    const t = T();
    const g = envGain(t, 0.001, 0.35, 0.12);
    const o = ctx.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(880, t); o.frequency.exponentialRampToValueAtTime(440, t + 0.12);
    o.connect(g); o.start(t); o.stop(t + 0.15);
    const g2 = envGain(t + 0.06, 0.001, 0.22, 0.2);
    const o2 = ctx.createOscillator(); o2.type = 'sine';
    o2.frequency.setValueAtTime(1320, t + 0.06); o2.frequency.exponentialRampToValueAtTime(880, t + 0.3);
    o2.connect(g2); o2.start(t + 0.06); o2.stop(t + 0.36);
  },
  explosion(dist = 0) {
    if (!ctx) return;
    const t = T();
    const vol = 1.2 / (1 + dist * 0.06);
    const g = envGain(t, 0.004, vol, 0.9, 0.0001);
    const n = noiseSrc(t, 1.0);
    const lp = filt('lowpass', 1800, 0.6);
    lp.frequency.setValueAtTime(1800, t); lp.frequency.exponentialRampToValueAtTime(90, t + 0.7);
    n.connect(lp).connect(g);
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(24, t + 0.8);
    const og = envGain(t, 0.004, 0.8 / (1 + dist * 0.05), 0.85);
    o.connect(og); o.start(t); o.stop(t + 1.0);
  },
  mortarIncoming() {
    if (!ctx) return;
    const t = T();
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(1400, t); o.frequency.exponentialRampToValueAtTime(320, t + 1.6);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.10, t + 1.3);
    g.gain.linearRampToValueAtTime(0.0001, t + 1.75);
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    o.connect(g);
    if (p) { p.pan.value = Math.random() * 1.6 - 0.8; g.connect(p); p.connect(sfxBus); } else g.connect(sfxBus);
    o.start(t); o.stop(t + 1.8);
  },
  whistle() {
    if (!ctx) return;
    const t = T();
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(1850, t);
    o.frequency.linearRampToValueAtTime(2050, t + 0.18);
    o.frequency.linearRampToValueAtTime(1800, t + 0.36);
    o.frequency.linearRampToValueAtTime(2050, t + 0.55);
    const g = envGain(t, 0.01, 0.13, 0.6, 0.0001);
    o.connect(g); o.start(t); o.stop(t + 0.7);
  },
  alarm(dist = 0) {
    if (!ctx) return;
    const t = T();
    const vol = 0.05 / (1 + dist * 0.08);
    for (let i = 0; i < 3; i++) {
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(720, t + i * 0.7);
      o.frequency.linearRampToValueAtTime(980, t + i * 0.7 + 0.35);
      o.frequency.linearRampToValueAtTime(720, t + i * 0.7 + 0.7);
      const g = envGain(t + i * 0.7, 0.02, vol, 0.6);
      o.connect(g); o.start(t + i * 0.7); o.stop(t + i * 0.7 + 0.7);
    }
  },
  step(kind = 'boot') {
    if (!ctx) return;
    const t = T();
    const g = envGain(t, 0.002, kind === 'boot' ? 0.09 : 0.06, 0.07);
    noiseSrc(t, 0.09).connect(filt('lowpass', kind === 'boot' ? 800 : 480, 0.9)).connect(g);
  },
  shell() {
    if (!ctx) return;
    const t = T();
    for (let i = 0; i < 3; i++) {
      const tt = t + i * 0.07 + Math.random() * 0.04;
      const g = envGain(tt, 0.001, 0.05, 0.03);
      noiseSrc(tt, 0.04).connect(filt('bandpass', 3000 + Math.random() * 2500, 6)).connect(g);
    }
  },
  bodyFall() {
    if (!ctx) return;
    const t = T();
    const g = envGain(t, 0.004, 0.35, 0.25);
    noiseSrc(t, 0.3).connect(filt('lowpass', 300, 0.7)).connect(g);
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.2);
    const og = envGain(t, 0.002, 0.25, 0.2); o.connect(og); o.start(t); o.stop(t + 0.25);
  },
  heartbeat() {
    if (!ctx) return;
    const t = T();
    [[0, 0.30], [0.22, 0.22]].forEach(([dt, a]) => {
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(72, t + dt); o.frequency.exponentialRampToValueAtTime(38, t + dt + 0.1);
      const g = envGain(t + dt, 0.005, a, 0.12); o.connect(g); o.start(t + dt); o.stop(t + dt + 0.15);
    });
  },
  uiHover() { this.click(4200, 0.05); },
  uiClick() { this.click(2600, 0.16); },
  uiConfirm() {
    if (!ctx) return;
    const t = T();
    [520, 780].forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
      const g = envGain(t + i * 0.05, 0.005, 0.10, 0.2); o.connect(g); o.start(t + i * 0.05); o.stop(t + i * 0.05 + 0.25);
    });
  },
  typewriter() { this.click(3600 + Math.random() * 1800, 0.035); },
  radio(open = true) {
    if (!ctx) return;
    const t = T();
    const n = noiseSrc(t, 0.5);
    const bp = filt('bandpass', 1800, 1.2);
    const g = envGain(t, 0.01, 0.10, 0.4);
    n.connect(bp).connect(g);
    const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = open ? 1450 : 980;
    const og = envGain(t + 0.06, 0.005, 0.05, 0.12); o.connect(og); o.start(t + 0.06); o.stop(t + 0.3);
  },
  rotor(dist = 0) {
    if (!ctx) return;
    const t = T();
    const vol = 0.5 / (1 + dist * 0.03);
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 26;
    const lp = filt('lowpass', 320, 1.2);
    const g = envGain(t, 0.4, vol * 0.5, 0.2, vol * 0.35);
    o.connect(lp).connect(g); o.start(t); o.stop(t + 2.5);
  },
  missile() {
    if (!ctx) return;
    const t = T();
    const n = noiseSrc(t, 1.4);
    const bp = filt('bandpass', 900, 1.0);
    bp.frequency.setValueAtTime(2400, t); bp.frequency.exponentialRampToValueAtTime(500, t + 1.2);
    const g = envGain(t, 0.05, 0.35, 1.3); n.connect(bp).connect(g);
  },
  crash() {
    if (!ctx) return;
    this.explosion(0);
    const t = T();
    const n = noiseSrc(t, 1.2);
    const hp = filt('highpass', 1500, 0.7);
    const g = envGain(t, 0.005, 0.5, 1.0); n.connect(hp).connect(g);
  },
};

// ============ MUSIC / AMBIENCE ============
// Each scene calls score.startTheme(name). Simple layered synths.
const scales = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  phryg: [0, 1, 4, 5, 7, 8, 10],   // mexican / western flavor
  dorian: [0, 2, 3, 5, 7, 9, 10],
};
const themes = {
  title: { bpm: 62, root: 45, scale: 'phryg', pad: 0.35, drums: false, arp: 0.20, bass: 0.30 },
  street: { bpm: 56, root: 40, scale: 'phryg', pad: 0.30, drums: false, arp: 0.12, bass: 0.25, drone: true },
  firefight: { bpm: 96, root: 41, scale: 'phryg', pad: 0.22, drums: true, arp: 0.22, bass: 0.42 },
  testudo: { bpm: 72, root: 43, scale: 'minor', pad: 0.38, drums: true, arp: 0.14, bass: 0.30 },
  mortar: { bpm: 104, root: 38, scale: 'minor', pad: 0.42, drums: true, arp: 0.24, bass: 0.46 },
  escape: { bpm: 118, root: 41, scale: 'minor', pad: 0.26, drums: true, arp: 0.28, bass: 0.5 },
  heli: { bpm: 132, root: 40, scale: 'minor', pad: 0.30, drums: true, arp: 0.30, bass: 0.42 },
  usa: { bpm: 52, root: 48, scale: 'dorian', pad: 0.42, drums: false, arp: 0.10, bass: 0.16 },
};
const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);

class Score {
  constructor() {
    this.theme = null;
    this.timer = null;
    this.step = 0;
    this.intensity = 1;
    this.sectionIndex = 0;
  }
  stop(fade = 0.6) {
    if (!ctx) return;
    clearTimeout(this.timer); this.timer = null;
    if (this.active) {
      const t = T();
      this.active.forEach(({ g, srcs }) => {
        try {
          g.gain.cancelScheduledValues(t);
          g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t);
          g.gain.exponentialRampToValueAtTime(0.0001, t + fade);
          srcs.forEach(s => { try { s.stop(t + fade + 0.1); } catch (e) {} });
        } catch (e) {}
      });
    }
    this.active = [];
    this.theme = null;
  }
  startTheme(name, opts = {}) {
    if (!ctx) return;
    this.stop(0.3);
    const th = themes[name]; if (!th) return;
    this.theme = { ...th, ...opts, name };
    this.timer = null; this.step = 0;
    this.t0 = T() + 0.1;
    this.beatDur = 60 / this.theme.bpm;
    this.schedule();
  }
  schedule() {
    if (!ctx || !this.theme) return;
    const th = this.theme;
    const bd = this.beatDur;
    const now = T();
    const start = Math.max(now + 0.05, this.t0 + this.step * bd);
    const step = this.step;
    // PAD every 4 beats
    if (step % 8 === 0) {
      const degs = [0, 4, 2, 5];
      const deg = degs[(step / 8) % 4];
      const root = th.root + scales[th.scale][Math.floor(deg) % 7];
      const dur = bd * 8;
      this.pad(start, root, dur, th.pad * (0.75 + 0.25 * Math.sin(step)));
      if (th.drone) this.drone(start, th.root - 12, dur + 1, 0.10);
    }
    // BASS
    if (th.bass) {
      if (step % 2 === 0) {
        const root = th.root - 12 + scales[th.scale][(step / 2) % 3 === 0 ? 0 : 4];
        this.bass(start, root, bd * 1.6, th.bass);
      }
    }
    // ARP
    if (th.arp && step % 1 === 0) {
      const seq = [0, 2, 4, 6, 5, 3, 4, 1];
      const n = th.root + 12 + scales[th.scale][seq[step % 8]] + (step % 16 >= 8 ? 12 : 0);
      this.pluck(start, n, th.arp * (step % 4 === 0 ? 1 : 0.7));
    }
    // DRUMS
    if (th.drums) {
      if (step % 2 === 0) this.kick(start, 0.55);
      if (step % 4 === 0) this.snare(start, 0.14);
      if (step % 8 === 4) this.snare(start, 0.10);
      this.hat(start, step % 1 === 0 ? 0.045 : 0.02);
    }
    this.step++;
    const delay = (start + bd) * 1000 - performance.now() - (ctx.currentTime - performance.now() / 1000) * 1000;
    const nextIn = Math.max(20, (start + bd - T()) * 1000 - 20);
    this.timer = setTimeout(() => this.schedule(), nextIn);
  }
  bus(bus = musicBus) {
    const g = ctx.createGain(); g.connect(bus);
    if (!this.active) this.active = [];
    const entry = { g, srcs: [] };
    this.active.push(entry);
    if (this.active.length > 40) this.active.splice(0, this.active.length - 40);
    return entry;
  }
  pad(t, midi, dur, vol) {
    const e = this.bus();
    const g = e.g;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.9);
    g.gain.setValueAtTime(vol, t + dur - 0.9);
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.4);
    const lp = filt('lowpass', 900, 0.6);
    lp.connect(g);
    [0, 0.09, -0.07].forEach((det, i) => {
      const o = ctx.createOscillator();
      o.type = i === 2 ? 'triangle' : 'sawtooth';
      o.frequency.value = NOTE(midi - 12 + (i === 2 ? 12 : 0));
      o.detune.value = det * 100;
      const og = ctx.createGain(); og.gain.value = 0.28;
      o.connect(og).connect(lp);
      o.start(t); o.stop(t + dur + 0.5);
      e.srcs.push(o);
    });
  }
  drone(t, midi, dur, vol) {
    const e = this.bus();
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = NOTE(midi);
    const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = NOTE(midi) * 1.5;
    const g = e.g;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 1.5);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(g); o2.connect(g);
    o.start(t); o2.start(t); o.stop(t + dur + 0.1); o2.stop(t + dur + 0.1);
    e.srcs.push(o, o2);
  }
  bass(t, midi, dur, vol) {
    const e = this.bus();
    const g = e.g;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = NOTE(midi);
    const lp = filt('lowpass', 420, 2);
    o.connect(lp).connect(g); o.start(t); o.stop(t + dur + 0.05);
    e.srcs.push(o);
  }
  pluck(t, midi, vol) {
    const e = this.bus();
    const g = e.g;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = NOTE(midi);
    const bp = filt('bandpass', 2400, 2.8);
    o.connect(bp).connect(g); o.start(t); o.stop(t + 0.5);
    e.srcs.push(o);
  }
  kick(t, vol) {
    const e = this.bus();
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.16);
    const g = e.g; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g); o.start(t); o.stop(t + 0.26);
    e.srcs.push(o);
  }
  snare(t, vol) {
    const e = this.bus();
    const g = e.g; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    const n = ctx.createBufferSource(); n.buffer = noiseBuf;
    n.connect(filt('highpass', 900, 0.8)).connect(g);
    n.start(t); n.stop(t + 0.15);
    e.srcs.push(n);
  }
  hat(t, vol) {
    const e = this.bus();
    const g = e.g; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    const n = ctx.createBufferSource(); n.buffer = noiseBuf;
    n.connect(filt('highpass', 7500, 0.9)).connect(g);
    n.start(t); n.stop(t + 0.05);
    e.srcs.push(n);
  }
}
export const score = new Score();

// Simple ambience: wind / crickets / distant city
let ambNodes = null;
export function setAmbience(kind = 'street') {
  if (!ctx) return;
  stopAmbience(0.8);
  const t = T();
  const g = ctx.createGain(); g.gain.value = 0.0001;
  const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
  const lp = filt('lowpass', kind === 'night' ? 260 : 900, 0.5);
  if (kind === 'heli') { lp.frequency.value = 320; g.gain.linearRampToValueAtTime(0.16, t + 1); }
  else g.gain.linearRampToValueAtTime(0.055, t + 1.2);
  n.connect(lp).connect(g); g.connect(master);
  n.start(t);
  ambNodes = { g, n };
  if (kind === 'night' || kind === 'street') {
    // crickets
    const cg = ctx.createGain(); cg.gain.value = 0.0001; cg.connect(master);
    cg.gain.linearRampToValueAtTime(0.025, t + 2);
    const tick = () => {
      if (!ambNodes) return;
      const tt = T();
      for (let i = 0; i < 4; i++) {
        const o = ctx.createOscillator(); o.type = 'sine';
        o.frequency.value = 4200 + Math.random() * 900;
        const og = ctx.createGain();
        og.gain.setValueAtTime(0.0001, tt + i * 0.045);
        og.gain.linearRampToValueAtTime(0.5, tt + i * 0.045 + 0.01);
        og.gain.exponentialRampToValueAtTime(0.0001, tt + i * 0.045 + 0.035);
        o.connect(og).connect(cg); o.start(tt + i * 0.045); o.stop(tt + i * 0.045 + 0.05);
      }
      ambNodes.cricketTimer = setTimeout(tick, 700 + Math.random() * 1800);
    };
    ambNodes.cg = cg;
    tick();
  }
}
export function stopAmbience(fade = 1) {
  if (!ctx || !ambNodes) return;
  const t = T();
  try {
    ambNodes.g.gain.cancelScheduledValues(t);
    ambNodes.g.gain.setValueAtTime(Math.max(0.0001, ambNodes.g.gain.value), t);
    ambNodes.g.gain.exponentialRampToValueAtTime(0.0001, t + fade);
    if (ambNodes.cg) {
      ambNodes.cg.gain.setValueAtTime(Math.max(0.0001, ambNodes.cg.gain.value), t);
      ambNodes.cg.gain.exponentialRampToValueAtTime(0.0001, t + fade);
    }
    clearTimeout(ambNodes.cricketTimer);
    ambNodes.n.stop(t + fade + 0.1);
  } catch (e) {}
  ambNodes = null;
}
