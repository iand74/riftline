/* Riftline audio: synthesised spatial sound with reverb.
   Real recordings in assets/sfx/ (listed in sounds.json) replace the synthesised versions. */
(() => {
'use strict';
const S = {};
let ctx = null, master, bus, ambBus, filt, noiseBuf, brownBuf, muted = false, ambOn = false;
const buffers = {};
const lastPlay = {};
const NAMES = ['clang', 'heavy', 'thrust', 'bite', 'zap', 'beam', 'shot', 'shard', 'mortar', 'explosion', 'hit', 'ice', 'spawn', 'grind', 'splash', 'freeze', 'reveal', 'death', 'tower', 'read', 'tick', 'click', 'lock', 'victory', 'defeat', 'thunder'];
try { muted = localStorage.getItem('riftline-muted') === '1'; } catch (e) {}

function makeNoise(sec, brown) {
  const len = Math.floor(ctx.sampleRate * sec); const b = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let last = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + .02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; } }
  return b;
}
function impulse(sec, decay) {
  const len = Math.floor(ctx.sampleRate * sec); const b = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay) * (i < ctx.sampleRate * .01 ? i / (ctx.sampleRate * .01) : 1); }
  return b;
}
S.init = () => {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : .85;
  filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 18000; filt.Q.value = .8;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .2;
  filt.connect(comp); comp.connect(master); master.connect(ctx.destination);
  bus = ctx.createGain(); bus.connect(filt);
  const verb = ctx.createConvolver(); verb.buffer = impulse(2.6, 2.8);
  const wet = ctx.createGain(); wet.gain.value = .3; bus.connect(verb); verb.connect(wet); wet.connect(filt);
  ambBus = ctx.createGain(); ambBus.gain.value = 0; ambBus.connect(filt);
  noiseBuf = makeNoise(3, false); brownBuf = makeNoise(4, true);
  fetch('assets/sfx/sounds.json').then(r => r.ok ? r.json() : []).then(list => {
    for (const n of list) if (NAMES.includes(n)) fetch('assets/sfx/' + n + '.mp3').then(r => r.ok ? r.arrayBuffer() : null).then(a => a && ctx.decodeAudioData(a)).then(b => { if (b) buffers[n] = b; }).catch(() => {});
  }).catch(() => {});
};

// ---- building blocks ----
function out(pan, gain) {
  const g = ctx.createGain(); g.gain.value = gain;
  if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan || 0)); g.connect(p); p.connect(bus); } else g.connect(bus);
  return g;
}
function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function noise(t, o, dest) {
  const src = ctx.createBufferSource(); src.buffer = o.brown ? brownBuf : noiseBuf; src.loop = true;
  src.playbackRate.value = o.rate || 1;
  const f = ctx.createBiquadFilter(); f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f || 1000, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + (o.a || .005) + o.d); f.Q.value = o.q || 1;
  const g = ctx.createGain(); env(g, t, o.a || .005, o.g || .3, o.d);
  src.connect(f); f.connect(g); g.connect(dest);
  src.start(t, Math.random() * 2); src.stop(t + (o.a || .005) + o.d + .05);
}
function tone(t, o, dest) {
  const osc = ctx.createOscillator(); osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(o.f, t); if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + (o.a || .005) + o.d);
  const g = ctx.createGain(); env(g, t, o.a || .005, o.g || .2, o.d);
  let node = osc;
  if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; osc.connect(f); node = f; }
  node.connect(g); g.connect(dest); osc.start(t); osc.stop(t + (o.a || .005) + o.d + .05);
}
function metal(t, base, dest, g = .2, d = .7) {
  [1, 2.76, 5.4, 8.93, 13.3].forEach((m, i) => tone(t, { f: base * m * (1 + (Math.random() - .5) * .01), g: g / (i + 1.2), d: d / (1 + i * .35), a: .002 }, dest));
}
const r = (a, b) => a + Math.random() * (b - a);

// ---- sound recipes ----
const R = {
  clang(t, o) { metal(t, r(480, 620), o, .16, .55); noise(t, { type: 'highpass', f: 3500, d: .05, g: .35 }, o); noise(t, { f: 900, q: .7, d: .09, g: .12 }, o); },
  heavy(t, o) { metal(t, r(260, 330), o, .2, .9); tone(t, { f: 110, f2: 45, d: .3, g: .55 }, o); noise(t, { type: 'lowpass', f: 600, d: .18, g: .5 }, o); noise(t, { type: 'highpass', f: 3000, d: .06, g: .3 }, o); },
  thrust(t, o) { noise(t, { f: 700, f2: 2600, q: 1.4, a: .04, d: .12, g: .25 }, o); metal(t + .1, r(800, 950), o, .08, .3); noise(t + .1, { type: 'highpass', f: 4000, d: .03, g: .25 }, o); },
  bite(t, o) { for (let i = 0; i < 3; i++) { const s = t + i * r(.03, .06); noise(s, { type: 'highpass', f: 2200, d: .02, g: .25 }, o); tone(s, { type: 'square', f: r(1600, 2400), d: .02, g: .03 }, o); } noise(t, { f: 450, q: 2, d: .1, g: .1 }, o); },
  zap(t, o) { for (let i = 0; i < 7; i++) noise(t + r(0, .16), { type: 'highpass', f: r(2500, 6000), d: r(.01, .04), g: r(.15, .4) }, o); tone(t, { type: 'sawtooth', f: 95, d: .18, g: .08, lp: 1200 }, o); noise(t, { type: 'lowpass', f: 300, d: .4, g: .25, brown: true }, o); },
  beam(t, o) { tone(t, { f: 880, f2: 1460, a: .02, d: .22, g: .06 }, o); tone(t, { type: 'triangle', f: 440, f2: 660, a: .02, d: .22, g: .05 }, o); noise(t, { f: 4200, q: 3, d: .14, g: .06 }, o); },
  shot(t, o) { noise(t, { f: 500, f2: 2000, q: 1.2, a: .03, d: .22, g: .2 }, o); tone(t, { f: 320, f2: 180, d: .2, g: .07 }, o); },
  shard(t, o) { [1, 2.41, 3.93].forEach((m, i) => tone(t + i * .02, { f: 1400 * m, d: .5 - i * .1, g: .05 }, o)); noise(t, { f: 2500, f2: 6000, q: 2, d: .2, g: .08 }, o); },
  mortar(t, o) { tone(t, { f: 120, f2: 40, d: .4, g: .75 }, o); noise(t, { type: 'lowpass', f: 1100, f2: 200, d: .4, g: .6 }, o); noise(t + .05, { f: 380, q: .7, d: .8, g: .12 }, o); },
  explosion(t, o) { tone(t, { f: 85, f2: 28, d: .8, g: .8 }, o); noise(t, { type: 'lowpass', f: 1600, f2: 150, d: 1.2, g: .75 }, o); noise(t, { type: 'lowpass', f: 400, d: 1.6, g: .5, brown: true }, o); for (let i = 0; i < 6; i++) noise(t + r(.05, .5), { type: 'highpass', f: 2500, d: .03, g: .08 }, o); },
  hit(t, o) { noise(t, { f: 1300, q: .8, d: .06, g: .22 }, o); tone(t, { f: 220, f2: 110, d: .08, g: .12 }, o); },
  ice(t, o) { for (let i = 0; i < 5; i++) noise(t + i * r(.04, .09), { type: 'highpass', f: r(2500, 5000), d: .05, g: .35 }, o); for (let i = 0; i < 10; i++) tone(t + r(.05, .7), { f: r(2200, 4800), d: r(.15, .4), g: .035 }, o); noise(t, { type: 'lowpass', f: 500, d: 1.0, g: .35, brown: true }, o); tone(t, { f: 70, f2: 40, d: .6, g: .35 }, o); },
  spawn(t, o) { noise(t, { f: 300, f2: 3200, q: 1, a: .25, d: .2, g: .2 }, o); tone(t + .25, { f: 130, f2: 55, d: .3, g: .5 }, o); noise(t + .25, { type: 'lowpass', f: 700, d: .25, g: .35 }, o); tone(t, { f: 1200, f2: 1800, a: .2, d: .3, g: .025 }, o); },
  grind(t, o) { noise(t, { type: 'lowpass', f: 260, a: .2, d: 1.3, g: .7, brown: true }, o); noise(t, { f: 900, q: 6, a: .3, d: 1.1, g: .06, rate: .6 }, o); tone(t, { type: 'sawtooth', f: 52, f2: 66, a: .2, d: 1.2, g: .05, lp: 300 }, o); for (let i = 0; i < 5; i++) noise(t + r(.1, 1.2), { f: r(1500, 3000), q: 3, d: .05, g: .1 }, o); },
  splash(t, o) { noise(t, { type: 'lowpass', f: 3200, f2: 500, d: .8, g: .55 }, o); noise(t, { f: 1800, q: .6, d: .25, g: .25 }, o); for (let i = 0; i < 8; i++) tone(t + r(.05, .6), { f: r(700, 1700), f2: r(1800, 2600), d: .05, g: .04 }, o); },
  freeze(t, o) { noise(t, { f: 5000, f2: 300, q: 1.5, a: .1, d: .9, g: .25 }, o); [220, 330, 440, 587].forEach((f, i) => tone(t + i * .03, { f, a: .3, d: 1.2, g: .035 }, o)); tone(t, { f: 2600, a: .05, d: 1.4, g: .02 }, o); },
  reveal(t, o) {
    noise(t, { f: 180, f2: 1400, q: .8, a: .22, d: .06, g: .22 }, o);
    const h = t + .26;
    tone(h, { f: 62, f2: 30, a: .004, d: 1.2, g: .9 }, o);
    noise(h, { type: 'lowpass', f: 700, f2: 90, d: 1.1, g: .55 }, o);
    noise(h, { type: 'lowpass', f: 260, a: .02, d: 1.8, g: .45, brown: true }, o);
    noise(h, { type: 'highpass', f: 2500, d: .04, g: .18 }, o);
  },
  death(t, o) { noise(t, { f: 700, q: .9, d: .14, g: .16 }, o); tone(t, { f: 260, f2: 90, d: .18, g: .06 }, o); },
  tower(t, o) { noise(t, { type: 'lowpass', f: 380, d: 2.6, g: .9, brown: true }, o); tone(t, { f: 55, f2: 30, d: 2.2, g: .5 }, o); for (let i = 0; i < 12; i++) noise(t + r(0, 1.6), { f: r(600, 2500), q: .8, d: r(.05, .15), g: r(.08, .25) }, o); },
  read(t, o) { [880, 1320, 1760].forEach((f, i) => tone(t + i * .1, { f, d: .45, g: .08 }, o)); },
  tick(t, o) { tone(t, { type: 'triangle', f: 1300, d: .05, g: .07 }, o); },
  click(t, o) { tone(t, { f: 700, f2: 500, d: .05, g: .07 }, o); },
  lock(t, o) { tone(t, { f: 120, f2: 70, d: .14, g: .35 }, o); noise(t, { type: 'lowpass', f: 500, d: .09, g: .3 }, o); },
  victory(t, o) { [[262, 311, 392], [311, 392, 466], [349, 440, 523], [392, 494, 587]].forEach((ch, i) => ch.forEach(f => tone(t + i * .35, { type: 'sawtooth', f, a: .02, d: i === 3 ? 1.8 : .5, g: .05, lp: 2200 }, o))); },
  defeat(t, o) { [[392, 466], [349, 415], [311, 370], [262, 311]].forEach((ch, i) => ch.forEach(f => tone(t + i * .45, { type: 'sawtooth', f, a: .02, d: i === 3 ? 1.8 : .6, g: .05, lp: 1400 }, o))); },
  thunder(t, o) { noise(t, { type: 'highpass', f: 1500, d: .12, g: .5 }, o); noise(t + .05, { type: 'lowpass', f: 300, a: .1, d: 3.2, g: .9, brown: true }, o); for (let i = 0; i < 4; i++) noise(t + r(.2, 1.8), { type: 'lowpass', f: 500, a: .05, d: .5, g: .35, brown: true }, o); }
};
const LIMIT = { death: .06, hit: .05, clang: .05, bite: .06, shot: .05, beam: .06, zap: .05, thrust: .05, heavy: .08 };
S.play = (name, o = {}) => {
  if (!ctx || muted || !R[name]) return;
  const now = ctx.currentTime;
  if (LIMIT[name] && now - (lastPlay[name] || 0) < LIMIT[name]) return;
  lastPlay[name] = now;
  const dest = out(o.pan, o.vol == null ? 1 : o.vol);
  if (buffers[name]) { const s = ctx.createBufferSource(); s.buffer = buffers[name]; s.playbackRate.value = r(.94, 1.06); s.connect(dest); s.start(now); return; }
  R[name](now + .005, dest);
};

// ---- ambience ----
function loopNoise(o) {
  const src = ctx.createBufferSource(); src.buffer = o.brown ? brownBuf : noiseBuf; src.loop = true;
  const f = ctx.createBiquadFilter(); f.type = o.type; f.frequency.value = o.f; f.Q.value = o.q || .7;
  const g = ctx.createGain(); g.gain.value = o.g; src.connect(f); f.connect(g);
  if (o.lfo) { const l = ctx.createOscillator(); l.frequency.value = o.lfo; const lg = ctx.createGain(); lg.gain.value = o.g * .6; l.connect(lg); lg.connect(g.gain); l.start(); }
  g.connect(ambBus); src.start();
}
S.ambience = on => {
  if (!ctx) return;
  if (on && !ambOn) {
    ambOn = true;
    loopNoise({ type: 'highpass', f: 900, g: .07 });           // rain hiss
    loopNoise({ type: 'bandpass', f: 3200, q: .5, g: .05, lfo: .13 }); // patter
    loopNoise({ type: 'lowpass', f: 380, g: .18, brown: true, lfo: .07 }); // wind
    loopNoise({ type: 'bandpass', f: 260, q: .6, g: .06, lfo: .21 });   // river
  }
  ambBus.gain.setTargetAtTime(on ? .9 : 0, ctx.currentTime, .8);
};
S.freeze = on => { if (!ctx) return; const t = ctx.currentTime; filt.frequency.cancelScheduledValues(t); filt.frequency.setTargetAtTime(on ? 650 : 18000, t, on ? .15 : .25); };
S.toggle = () => {
  muted = !muted; try { localStorage.setItem('riftline-muted', muted ? '1' : '0'); } catch (e) {}
  if (ctx) master.gain.setTargetAtTime(muted ? 0 : .85, ctx.currentTime, .05);
  return muted;
};
S.isMuted = () => muted;
window.SFX = S;
})();
