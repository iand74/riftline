/* Riftline prototype — simultaneous-planning tower battler. Requires three.js r159 (global THREE). */
(() => {
'use strict';
const $ = s => document.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ---------- rules ----------
const W = 18, L = 32, RZ0 = 15, RZ1 = 17, MID = 16;
const SOCKETS = [3, 9, 15];
const PLAN_TIME = 8, BATTLE_TIME = 10, REVEAL_TIME = 1.8, PULSES = 12, MAXC = 10, SHIFT_COST = 2;
const COL = { 1: 0x4cc9f0, '-1': 0xff8a3d };
const DIFF = {
  easy: { smart: .35, shift: .12, predict: .1, attack: .45 },
  normal: { smart: .7, shift: .4, predict: .35, attack: .65 },
  hard: { smart: .95, shift: .7, predict: .6, attack: .8 }
};
const CARDS = {
  bulwark: { name: 'Gorran', title: 'Bulwark', img: 'gorran', cost: 5, cd: 3, kind: 'troop', count: 1, hp: 2600, dmg: 160, atk: 1.4, range: 1.2, speed: 1.05, targets: 'buildings', radius: .75, barY: 3.2,
    desc: 'Huge tank. Ignores troops and marches on buildings.' },
  lancers: { name: 'Ressa', title: 'Lancers', img: 'ressa', cost: 2, cd: 1, kind: 'troop', count: 3, hp: 360, dmg: 72, atk: .9, range: 1.3, speed: 1.9, targets: 'ground', radius: .42, barY: 2.2,
    desc: 'Squad of 3 fast spears. Great against tanks.' },
  sparkwing: { name: 'Kestrel', title: 'Sparkwing', img: 'kestrel', cost: 3, cd: 2, kind: 'troop', count: 1, air: true, hp: 520, dmg: 62, atk: .8, range: 2.8, speed: 2.6, targets: 'any', radius: .6, chain: 2, barY: 1.1,
    desc: 'Flies over the river. Lightning jumps to 2 extra targets.' },
  warden: { name: 'Lantern Warden', title: 'Warden', img: 'warden', cost: 3, cd: 2, kind: 'building', count: 1, hp: 1300, dmg: 70, atk: 1, range: 6.5, speed: 0, targets: 'any', radius: .8, life: 32, barY: 4.4,
    desc: 'Defensive tower. Slows every enemy in range. Fades after 32s.' },
  mortar: { name: 'Bramble', title: 'Mortar', img: 'bramble', cost: 4, cd: 2, kind: 'troop', count: 1, hp: 650, dmg: 180, atk: 2.3, range: 9, minRange: 2.5, speed: 1, targets: 'ground', splash: 1.7, radius: .6, barY: 1.9,
    desc: 'Long-range shells that hit an area. Can’t hit up close.' },
  shardmage: { name: 'Ysolde', title: 'Shard Mage', img: 'ysolde', cost: 4, cd: 2, kind: 'troop', count: 1, hp: 480, dmg: 140, atk: 1.3, range: 5, speed: 1.4, targets: 'any', splash: 1.2, radius: .5, barY: 2.7,
    desc: 'Crystal shards that split on impact. Hits air.' },
  swarm: { name: 'The Hollow', title: 'Swarmlings', img: 'hollow', cost: 2, cd: 1, kind: 'troop', count: 6, hp: 100, dmg: 36, atk: .8, range: .8, speed: 2.7, targets: 'ground', radius: .3, barY: 1.0,
    desc: 'Six fast skull-crawlers. Splits across both bridges.' },
  frostline: { name: 'Nyx', title: 'Frostline', img: 'nyx', cost: 3, cd: 3, kind: 'spell', dmg: 170, freeze: 2.6, width: 2.6,
    desc: 'Spell. Ice erupts along the whole lane: freezes and damages enemies.' }
};
const DECK = ['bulwark', 'lancers', 'sparkwing', 'warden', 'mortar', 'shardmage', 'swarm', 'frostline'];
const SPEED = Number(new URLSearchParams(location.search).get('speed')) || 1;

// ---------- three setup ----------
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.__TEST__ });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070b14);
scene.fog = new THREE.FogExp2(0x0b1424, .016);
const camera = new THREE.PerspectiveCamera(45, 1, .1, 400);

const hemi = new THREE.HemisphereLight(0xa9c4ea, 0x2a2018, 2.3);
scene.add(hemi);
const moon = new THREE.DirectionalLight(0xd6e6ff, 3.4);
moon.position.set(-12, 34, 44); moon.target.position.set(9, 0, 16);
moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048);
Object.assign(moon.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 120 });
moon.shadow.bias = -.0005; moon.shadow.camera.updateProjectionMatrix();
scene.add(moon, moon.target);
const riverLight = new THREE.PointLight(0x4fd1c5, 6, 22, 1.2); riverLight.position.set(9, 2.5, 16); scene.add(riverLight);
const coreLights = { 1: new THREE.PointLight(COL[1], 8, 14, 1.4), '-1': new THREE.PointLight(COL[-1], 8, 14, 1.4) };
coreLights[1].position.set(9, 5, 2); coreLights[-1].position.set(9, 5, 30); scene.add(coreLights[1], coreLights[-1]);

// ---------- textures & materials ----------
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const stoneTex = canvasTex(256, 256, (g) => {
  g.fillStyle = '#20252f'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 8; y++) for (let x = -1; x < 9; x++) {
    const v = 52 + Math.random() * 34 | 0; g.fillStyle = `rgb(${v},${v + 6},${v + 16})`;
    g.fillRect(x * 32 + (y % 2) * 16 + 1.5, y * 32 + 1.5, 29, 29);
  }
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * .08})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1.2;
  for (let i = 0; i < 14; i++) { g.beginPath(); let x = Math.random() * 256, y = Math.random() * 256; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += rand(-14, 14); y += rand(-14, 14); g.lineTo(x, y); } g.stroke(); }
});
stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping; stoneTex.repeat.set(4.5, 3.8);
const glowTex = canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });

const M = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, flatShading: true, roughness: .65, metalness: .15 }, o));
const MAT = {
  steel: M(0x9aa4b8, { metalness: .75, roughness: .32 }), dark: M(0x2a2f3c, { metalness: .5, roughness: .5 }), leather: M(0x5a3e28),
  bone: M(0xd8d0bc, { roughness: .8 }), chitin: M(0x15171e, { metalness: .4, roughness: .35 }), stone: M(0x9aa2b4, { map: stoneTex, roughness: .85 }),
  stoneD: M(0x555c6c, { roughness: .9 }), wood: M(0x6a4e30, { roughness: .85 }), robe: M(0x34205e, { roughness: .7 }), gold: M(0xc9a24a, { metalness: .8, roughness: .3 }),
  cape: M(0x6a1a20, { side: THREE.DoubleSide }), slate: M(0x3f5a80, { roughness: .55 }), slateD: M(0x2a3a55, { side: THREE.DoubleSide, roughness: .6 }),
  olive: M(0x4a5040), helmet: M(0x3c4038, { metalness: .5 }), coat: M(0x44464c), pale: M(0xd9cfe0), silver: M(0xe2e5ee), ice: new THREE.MeshStandardMaterial({ color: 0xbfeaff, transparent: true, opacity: .55, roughness: .1, metalness: .1, flatShading: true })
};
const glow = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
const GLOW = { teal: glow(0x9ffceb), blue: glow(0x9fe4ff), violet: glow(0xe3c2ff), green: glow(0xb8ff6a), amber: glow(0xffc46b) };
const teamMats = {};
function teamMat(side) { return teamMats[side] || (teamMats[side] = M(COL[side], { emissive: COL[side], emissiveIntensity: .35, metalness: .3, roughness: .45 })); }
const teamGlowMats = {};
function teamGlow(side) { return teamGlowMats[side] || (teamGlowMats[side] = glow(new THREE.Color(COL[side]).lerp(new THREE.Color(0xffffff), .12))); }
function makeGlow(color, size, opacity = .8) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); s.scale.setScalar(size); return s; }

const geo = {};
const box = (w, h, d) => geo['b' + w + '_' + h + '_' + d] || (geo['b' + w + '_' + h + '_' + d] = new THREE.BoxGeometry(w, h, d));
function part(g, mat, x, y, z, parent) { const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; }

// ---------- world ----------
const world = new THREE.Group(); scene.add(world);
function buildWorld() {
  const gMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: .88, metalness: .05 });
  for (const [z0, z1] of [[-.8, RZ0], [RZ1, L + .8]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(W + 1.6, 2.4, z1 - z0), gMat); m.position.set(W / 2, -1.2, (z0 + z1) / 2); m.receiveShadow = true; world.add(m);
  }
  const under = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), M(0x0a0e16, { roughness: 1 })); under.rotation.x = -Math.PI / 2; under.position.y = -2.6; under.receiveShadow = true; world.add(under);
  // edge walls
  for (const x of [-.55, W + .55]) for (let z = -.5; z < L + .5; z += 1.1) {
    if (z > RZ0 - .6 && z < RZ1 + .6) continue;
    const h = rand(.25, 1.1); part(box(.6, h, 1.0), MAT.stone, x, h / 2, z, world);
  }
  // ruins in the distance
  for (let i = 0; i < 46; i++) {
    const side = Math.random() < .5 ? -1 : 1; const x = side < 0 ? rand(-26, -4) : rand(W + 4, W + 26); const z = rand(-10, L + 14);
    const h = rand(1.5, 9); const w = rand(.8, 2.2);
    const p = part(Math.random() < .6 ? box(w, h, w) : new THREE.CylinderGeometry(w * .45, w * .55, h, 7), MAT.stoneD, x, h / 2 - 2.4, z, world);
    p.rotation.set(rand(-.08, .08), rand(0, 3), rand(-.12, .12));
  }
  for (let i = 0; i < 6; i++) { // broken arches far behind enemy
    const x = rand(-12, 30), z = L + rand(10, 22), h = rand(6, 12);
    part(box(1.6, h, 1.6), MAT.stoneD, x - 2.5, h / 2 - 2, z, world); part(box(1.6, h * .8, 1.6), MAT.stoneD, x + 2.5, h * .4 - 2, z, world); part(box(6.6, 1.2, 1.6), MAT.stoneD, x, h * .8 - 2.2, z, world);
  }
  // abutments
  for (const sx of SOCKETS) for (const bz of [RZ0 - .15, RZ1 + .15]) for (const dx of [-1.35, 1.35]) part(box(.5, .7, .6), MAT.stone, sx + dx, .2, bz, world);
}
buildWorld();

// river shader
const riverMat = new THREE.ShaderMaterial({
  uniforms: { t: { value: 0 }, flow: { value: 1 } },
  vertexShader: `varying vec2 vUv; uniform float t; void main(){ vUv=uv; vec3 p=position; p.z+=sin(p.x*.8+t*2.)*.05; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
  fragmentShader: `varying vec2 vUv; uniform float t;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){ vec2 p=vec2(vUv.x*70.-t*2.2, vUv.y*5.);
      float v=n(p)*.6+n(p*2.1+vec2(t*.7,0.))*.4; float s=smoothstep(.55,.95,v);
      vec3 deep=vec3(.01,.07,.1), mid=vec3(.05,.35,.38), hi=vec3(.62,1.,.93);
      vec3 c=mix(deep,mid,v); c=mix(c,hi,s*.8);
      float edge=1.-smoothstep(0.,.22,min(vUv.y,1.-vUv.y)); c+=vec3(.7,1.,.95)*edge*.35*(.6+.4*sin(vUv.x*90.-t*4.));
      gl_FragColor=vec4(c,1.); }`
});
const river = new THREE.Mesh(new THREE.PlaneGeometry(W + 60, RZ1 - RZ0 + .8, 160, 6), riverMat);
river.rotation.x = -Math.PI / 2; river.position.set(W / 2, -.45, MID); world.add(river);
const riverGlow = makeGlow(0x4fd1c5, 1, .25); riverGlow.scale.set(40, 6, 1); riverGlow.position.set(9, 0, MID); world.add(riverGlow);

// ---------- effects ----------
const fx = [];
const PGEO = new THREE.TetrahedronGeometry(.09);
const pmats = {};
const pmat = c => pmats[c] || (pmats[c] = new THREE.MeshBasicMaterial({ color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
let partCount = 0;
function burst(x, y, z, color, n = 12, sp = 3, life = .7, grav = 5, size = 1) {
  for (let i = 0; i < n && partCount < 700; i++) {
    const m = new THREE.Mesh(PGEO, pmat(color)); m.position.set(x, y, z);
    const a = Math.random() * Math.PI * 2, u = Math.random();
    const s = size * rand(.6, 1.5); m.scale.setScalar(s); m.rotation.set(rand(0, 6), rand(0, 6), 0);
    scene.add(m); partCount++;
    fx.push({ kind: 'p', m, vx: Math.cos(a) * sp * u, vy: rand(.3, 1.1) * sp, vz: Math.sin(a) * sp * u, life, max: life, grav, s });
  }
}
const RINGGEO = new THREE.RingGeometry(.86, 1, 56);
function ring(x, z, color, maxR = 3, life = .6, y = .06) {
  const m = new THREE.Mesh(RINGGEO, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); scene.add(m); fx.push({ kind: 'r', m, life, max: life, maxR });
}
function bolt(a, b, color, jag = .5, life = .18, width = 1) {
  const pts = []; const seg = Math.max(4, Math.round(Math.hypot(b.x - a.x, b.z - a.z) * 2));
  for (let i = 0; i <= seg; i++) { const t = i / seg; const j = (i === 0 || i === seg) ? 0 : jag; pts.push(new THREE.Vector3(lerp(a.x, b.x, t) + rand(-j, j), lerp(a.y, b.y, t) + rand(-j, j), lerp(a.z, b.z, t) + rand(-j, j))); }
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, linewidth: width }));
  scene.add(l); fx.push({ kind: 'l', m: l, life, max: life });
  const gl = makeGlow(color, 1.4, .9); gl.position.set(b.x, b.y, b.z); scene.add(gl); fx.push({ kind: 's', m: gl, life: life * 1.6, max: life * 1.6, s0: 1.4 });
}
function flashSprite(x, y, z, color, size = 3, life = .4) { const s = makeGlow(color, size, 1); s.position.set(x, y, z); scene.add(s); fx.push({ kind: 's', m: s, life, max: life, s0: size }); }
const CONEGEO = new THREE.ConeGeometry(.35, 1.8, 5);
function iceLine(x, side) {
  const z0 = side === 1 ? 0 : 0;
  for (let z = .5 + z0; z < L; z += .9) {
    if (z > RZ0 - .3 && z < RZ1 + .3) continue;
    const m = new THREE.Mesh(CONEGEO, MAT.ice); const s = rand(.5, 1.3);
    m.position.set(x + rand(-1.2, 1.2), 0, z); m.rotation.set(rand(-.35, .35), rand(0, 6), rand(-.35, .35)); m.scale.set(s, .01, s); m.castShadow = true; scene.add(m);
    fx.push({ kind: 'ice', m, life: 3.2, max: 3.2, s, delay: Math.abs(z - (side === 1 ? 0 : L)) * .018 });
  }
  for (let z = 2; z < L; z += 4) burst(x, .4, z, 0xcff4ff, 6, 3, .8, 3);
}
function updateFx(dt, frozen) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i];
    if (frozen && f.kind === 'p') continue;
    if (f.delay > 0) { f.delay -= dt; continue; }
    f.life -= dt; const k = 1 - f.life / f.max;
    if (f.kind === 'p') { f.vy -= f.grav * dt; f.m.position.x += f.vx * dt; f.m.position.y += f.vy * dt; f.m.position.z += f.vz * dt; f.m.rotation.x += dt * 6; f.m.scale.setScalar(Math.max(.01, f.s * (1 - k))); if (f.m.position.y < 0) { f.m.position.y = 0; f.vy *= -.3; } }
    else if (f.kind === 'r') { f.m.scale.setScalar(.2 + f.maxR * ease(k)); f.m.material.opacity = .9 * (1 - k); }
    else if (f.kind === 'l') { f.m.material.opacity = 1 - k; }
    else if (f.kind === 's') { f.m.material.opacity = 1 - k; f.m.scale.setScalar(f.s0 * (1 + k * .6)); }
    else if (f.kind === 'ice') { const up = Math.min(1, (f.max - f.life) / .18); const down = f.life < .5 ? f.life / .5 : 1; f.m.scale.set(f.s * down, f.s * ease(up) * down, f.s * down); f.m.position.y = .5 * f.s * ease(up) * down; }
    if (f.life <= 0) {
      scene.remove(f.m);
      if (f.kind === 'p') partCount--;
      if (f.kind === 'l') { f.m.geometry.dispose(); f.m.material.dispose(); }
      if (f.kind === 'r' || f.kind === 's') f.m.material.dispose();
      fx.splice(i, 1);
    }
  }
}

// rain & embers
const RAIN_N = 1800;
const rainGeo = new THREE.BufferGeometry(); const rainPos = new Float32Array(RAIN_N * 3);
for (let i = 0; i < RAIN_N; i++) { rainPos[i * 3] = rand(-14, W + 14); rainPos[i * 3 + 1] = rand(0, 30); rainPos[i * 3 + 2] = rand(-12, L + 14); }
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rainMat = new THREE.PointsMaterial({ color: 0xa8c4e4, size: .07, transparent: true, opacity: .55, depthWrite: false });
const rain = new THREE.Points(rainGeo, rainMat); scene.add(rain);
const EMB_N = 160;
const embGeo = new THREE.BufferGeometry(); const embPos = new Float32Array(EMB_N * 3);
for (let i = 0; i < EMB_N; i++) { embPos[i * 3] = rand(-6, W + 6); embPos[i * 3 + 1] = rand(0, 12); embPos[i * 3 + 2] = rand(-4, L + 6); }
embGeo.setAttribute('position', new THREE.BufferAttribute(embPos, 3));
const embers = new THREE.Points(embGeo, new THREE.PointsMaterial({ color: 0xffa04a, size: .12, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(embers);
function updateWeather(dt, frozen) {
  if (!frozen) for (let i = 0; i < RAIN_N; i++) { rainPos[i * 3 + 1] -= 22 * dt; rainPos[i * 3] -= 2 * dt; if (rainPos[i * 3 + 1] < 0) { rainPos[i * 3 + 1] = 28 + Math.random() * 4; rainPos[i * 3] = rand(-14, W + 14); } }
  rainGeo.attributes.position.needsUpdate = true;
  const f = frozen ? .08 : 1;
  for (let i = 0; i < EMB_N; i++) { embPos[i * 3 + 1] += .7 * dt * f; embPos[i * 3] += Math.sin(G.time + i) * .3 * dt * f; if (embPos[i * 3 + 1] > 12) embPos[i * 3 + 1] = 0; }
  embGeo.attributes.position.needsUpdate = true;
}

// ---------- bridges ----------
const bridges = [];
function makeBridge(socket) {
  const g = new THREE.Group();
  part(box(2.3, .3, 3.5), MAT.wood, 0, 0, 0, g);
  for (let i = 0; i < 7; i++) part(box(2.32, .05, .07), MAT.dark, 0, .16, -1.5 + i * .5, g);
  for (const sx of [-1.12, 1.12]) { part(box(.12, .12, 3.5), MAT.steel, sx, .55, 0, g); for (const pz of [-1.65, 0, 1.65]) part(box(.22, .6, .22), MAT.stone, sx, .3, pz, g); }
  const rune = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.6), new THREE.MeshBasicMaterial({ color: 0x4fd1c5, transparent: true, opacity: .25, blending: THREE.AdditiveBlending, depthWrite: false }));
  rune.rotation.x = -Math.PI / 2; rune.position.y = -.3; g.add(rune);
  g.position.set(SOCKETS[socket], 0, MID); world.add(g);
  const b = { socket, x: SOCKETS[socket], g, rune, moving: false, t: 0, from: 0, to: 0 };
  bridges.push(b); return b;
}
const socketMarks = SOCKETS.map(sx => { const m = new THREE.Mesh(RINGGEO, new THREE.MeshBasicMaterial({ color: 0x9ffceb, transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(sx, -.3, MID); m.scale.setScalar(1.3); world.add(m); return m; });
const emptySocket = () => [0, 1, 2].find(i => !bridges.some(b => b.socket === i));
function nearestBridge(x) { let best = bridges[0]; for (const b of bridges) if (Math.abs(b.x - x) < Math.abs(best.x - x)) best = b; return best; }
function updateBridges(dt) {
  for (const b of bridges) {
    if (b.moving) {
      b.t = Math.min(1, b.t + dt / 1.4); const k = ease(b.t);
      b.x = lerp(b.from, b.to, k); b.g.position.set(b.x, Math.sin(Math.PI * b.t) * .9, MID); b.g.rotation.z = Math.sin(Math.PI * b.t * 2) * .06 * Math.sign(b.to - b.from);
      b.rune.material.opacity = .25 + Math.sin(Math.PI * b.t) * .7;
      if (Math.random() < .5) burst(b.x + rand(-1, 1), -.2, MID + rand(-1.6, 1.6), 0x9ffceb, 2, 2.5, .6, 6, .8);
      if (b.t >= 1) { b.moving = false; b.g.rotation.z = 0; b.g.position.y = 0; burst(b.x, 0, MID, 0xcff8ff, 30, 4.5, .9, 7); ring(b.x, MID, 0x9ffceb, 3.5, .7, .1); shake(.25); }
    } else b.rune.material.opacity = .22 + Math.sin(G.time * 2 + b.socket) * .06;
  }
  SOCKETS.forEach((sx, i) => { const empty = !bridges.some(b => b.socket === i && !b.moving); socketMarks[i].visible = empty; socketMarks[i].material.opacity = .25 + Math.sin(G.time * 3) * .12; socketMarks[i].rotation.z += dt * .5; });
}

// ---------- models ----------
function buildModel(id, side) {
  const g = new THREE.Group(); const T = teamMat(side); const A = {}; g.userData.A = A;
  const legPair = (dx, y, w, h, d, mat) => { const L1 = new THREE.Group(), R1 = new THREE.Group(); L1.position.set(-dx, y, 0); R1.position.set(dx, y, 0); g.add(L1, R1); part(box(w, h, d), mat, 0, -h / 2, 0, L1); part(box(w, h, d), mat, 0, -h / 2, 0, R1); A.legs = [L1, R1]; };
  switch (id) {
    case 'bulwark': {
      legPair(.25, .7, .32, .7, .34, MAT.dark);
      const cape = part(box(1.0, 1.4, .05), MAT.cape, 0, 1.15, -.38, g); cape.rotation.x = .18; A.cape = cape;
      part(box(1.0, .95, .62), MAT.steel, 0, 1.17, 0, g); part(box(.92, .16, .66), MAT.leather, 0, .72, 0, g);
      part(box(.5, .34, .62), MAT.steel, -.7, 1.55, 0, g); part(box(.5, .34, .62), MAT.steel, .7, 1.55, 0, g);
      part(box(.46, .5, .46), MAT.steel, 0, 1.92, 0, g);
      part(box(.36, .06, .02), GLOW.teal, 0, 1.96, .235, g); part(box(.06, .22, .02), GLOW.teal, 0, 1.85, .235, g);
      const horn = part(new THREE.ConeGeometry(.07, .42, 5), MAT.bone, .3, 2.27, 0, g); horn.rotation.z = -.7;
      const sh = new THREE.Group(); sh.position.set(.42, 1.05, .45); g.add(sh); A.shield = sh;
      part(box(.95, 1.35, .12), T, 0, 0, 0, sh); part(box(.32, .32, .04), GLOW.teal, 0, .05, .07, sh); part(box(1.0, .06, .14), MAT.steel, 0, .66, 0, sh);
      const sw = part(box(.08, 1.2, .16), MAT.steel, -.62, .75, .35, g); sw.rotation.x = .3; A.weapon = sw;
      g.scale.setScalar(1.3); break;
    }
    case 'lancers': {
      legPair(.12, .55, .14, .55, .16, MAT.dark);
      part(new THREE.CylinderGeometry(.2, .26, .7, 6), MAT.steel, 0, .92, 0, g); part(box(.3, .62, .05), T, 0, .82, .23, g);
      part(new THREE.SphereGeometry(.21, 8, 6), MAT.steel, 0, 1.47, 0, g); part(box(.3, .05, .05), MAT.dark, 0, 1.47, .18, g);
      const pl = part(new THREE.ConeGeometry(.06, .4, 5), T, 0, 1.75, -.08, g); pl.rotation.x = -.6;
      const sp = new THREE.Group(); sp.position.set(.28, 1.02, .05); g.add(sp); A.weapon = sp;
      const sh = part(new THREE.CylinderGeometry(.028, .028, 2.3, 5), MAT.wood, 0, 0, .55, sp); sh.rotation.x = Math.PI / 2;
      const tip = part(new THREE.ConeGeometry(.07, .38, 4), MAT.steel, 0, 0, 1.85, sp); tip.rotation.x = Math.PI / 2;
      part(box(.02, .2, .3), T, 0, -.08, 1.45, sp);
      g.scale.setScalar(.95); break;
    }
    case 'sparkwing': {
      const body = part(new THREE.SphereGeometry(.34, 8, 6), MAT.slate, 0, 0, 0, g); body.scale.set(1, .85, 1.5);
      part(new THREE.SphereGeometry(.22, 8, 6), MAT.slate, 0, .15, .5, g);
      const bk = part(new THREE.ConeGeometry(.07, .24, 4), MAT.gold, 0, .1, .75, g); bk.rotation.x = Math.PI / 2;
      part(new THREE.SphereGeometry(.045, 6, 4), GLOW.blue, .1, .22, .64, g); part(new THREE.SphereGeometry(.045, 6, 4), GLOW.blue, -.1, .22, .64, g);
      part(box(.36, .2, .3), T, 0, -.08, .2, g);
      const tail = part(new THREE.ConeGeometry(.2, .6, 4), MAT.slate, 0, 0, -.65, g); tail.rotation.x = -Math.PI / 2;
      const s = new THREE.Shape(); s.moveTo(0, .1); s.lineTo(1.5, .35); s.lineTo(1.25, .05); s.lineTo(1.45, -.2); s.lineTo(1.1, -.3); s.lineTo(1.2, -.5); s.lineTo(.15, -.45); s.lineTo(0, .1);
      const wg = new THREE.ShapeGeometry(s);
      const wL = new THREE.Group(), wR = new THREE.Group(); wL.position.set(-.22, .06, 0); wR.position.set(.22, .06, 0); g.add(wL, wR);
      const mr = new THREE.Mesh(wg, MAT.slateD); mr.rotation.x = -Math.PI / 2; mr.castShadow = true; wR.add(mr);
      const ml = new THREE.Mesh(wg, MAT.slateD); ml.rotation.x = -Math.PI / 2; ml.scale.x = -1; ml.castShadow = true; wL.add(ml);
      A.wings = [wL, wR]; const gl = makeGlow(0x7fe0ff, 1.6, .35); g.add(gl);
      g.scale.setScalar(1.15); break;
    }
    case 'warden': {
      part(new THREE.CylinderGeometry(.8, 1.0, .4, 6), MAT.stone, 0, .2, 0, g);
      const ob = part(new THREE.CylinderGeometry(.22, .42, 2.6, 4), MAT.stone, 0, 1.7, 0, g); ob.rotation.y = Math.PI / 4;
      const tr = part(new THREE.TorusGeometry(.4, .06, 6, 16), T, 0, 1.0, 0, g); tr.rotation.x = Math.PI / 2;
      A.crystal = part(new THREE.OctahedronGeometry(.34), GLOW.teal, 0, 3.5, 0, g);
      const gl = makeGlow(0x4fd1c5, 2.6, .8); gl.position.y = 3.5; g.add(gl); A.glow = gl;
      const k = new THREE.Group(); k.position.set(.85, 0, .25); g.add(k);
      part(new THREE.ConeGeometry(.3, 1.35, 6), MAT.coat, 0, .67, 0, k); part(new THREE.SphereGeometry(.18, 6, 5), MAT.coat, 0, 1.42, 0, k);
      part(new THREE.SphereGeometry(.045, 4, 3), GLOW.teal, .05, 1.42, .15, k);
      part(new THREE.CylinderGeometry(.025, .025, 2.0, 4), MAT.wood, .3, 1.0, .05, k); part(box(.15, .22, .15), GLOW.teal, .3, 2.05, .05, k);
      const lg = makeGlow(0x9ffceb, 1.2, .9); lg.position.set(.3, 2.05, .05); k.add(lg);
      break;
    }
    case 'mortar': {
      part(box(.9, .08, .9), MAT.dark, .3, .04, .2, g);
      const tube = new THREE.Group(); tube.position.set(.3, .15, .2); g.add(tube); A.tube = tube;
      part(new THREE.CylinderGeometry(.16, .21, 1.2, 8), MAT.dark, 0, .55, 0, tube);
      const tr = part(new THREE.TorusGeometry(.2, .045, 5, 10), T, 0, .45, 0, tube); tr.rotation.x = Math.PI / 2;
      tube.rotation.x = .55;
      const s = new THREE.Group(); s.position.set(-.4, 0, -.1); g.add(s);
      part(box(.38, .55, .3), MAT.olive, 0, .62, 0, s); part(box(.34, .2, .52), MAT.olive, 0, .2, .1, s);
      part(new THREE.SphereGeometry(.17, 7, 5), MAT.dark, 0, 1.03, 0, s);
      part(new THREE.SphereGeometry(.21, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), MAT.helmet, 0, 1.08, 0, s);
      part(new THREE.SphereGeometry(.05, 5, 4), GLOW.amber, -.07, 1.04, .15, s); part(new THREE.SphereGeometry(.05, 5, 4), GLOW.amber, .07, 1.04, .15, s);
      part(box(.4, .1, .32), T, 0, .78, 0, s);
      g.scale.setScalar(1.1); break;
    }
    case 'shardmage': {
      part(new THREE.ConeGeometry(.46, 1.45, 7), MAT.robe, 0, .72, 0, g);
      part(new THREE.CylinderGeometry(.17, .27, .5, 7), MAT.robe, 0, 1.38, 0, g);
      part(box(.64, .12, .3), T, 0, 1.55, 0, g);
      part(new THREE.SphereGeometry(.17, 8, 6), MAT.pale, 0, 1.8, 0, g); part(box(.36, .55, .1), MAT.silver, 0, 1.66, -.1, g);
      part(new THREE.SphereGeometry(.03, 4, 3), GLOW.violet, .06, 1.82, .15, g); part(new THREE.SphereGeometry(.03, 4, 3), GLOW.violet, -.06, 1.82, .15, g);
      const orb = new THREE.Group(); orb.position.y = 2.2; g.add(orb); A.orbit = orb;
      for (let i = 0; i < 5; i++) { const c = part(new THREE.OctahedronGeometry(.07), GLOW.violet, Math.cos(i / 5 * Math.PI * 2) * .3, 0, Math.sin(i / 5 * Math.PI * 2) * .3, orb); c.scale.y = 2.2; }
      A.weapon = part(new THREE.OctahedronGeometry(.14), GLOW.violet, .38, 1.55, .35, g);
      const gl = makeGlow(0xc084fc, 1.3, .8); gl.position.set(.38, 1.55, .35); g.add(gl);
      break;
    }
    case 'swarm': {
      const b = part(new THREE.SphereGeometry(.24, 7, 5), MAT.chitin, 0, .38, 0, g); b.scale.set(1, .6, 1.4);
      part(new THREE.SphereGeometry(.15, 7, 5), MAT.bone, 0, .5, .36, g);
      part(new THREE.SphereGeometry(.035, 4, 3), GLOW.green, .055, .52, .49, g); part(new THREE.SphereGeometry(.035, 4, 3), GLOW.green, -.055, .52, .49, g);
      for (let i = 0; i < 3; i++) { const c = part(new THREE.ConeGeometry(.04, .18, 4), MAT.chitin, 0, .55, -.15 + i * .12, g); c.rotation.x = -.4; }
      part(box(.26, .04, .26), T, 0, .52, -.05, g);
      A.legs = [];
      for (const [dx, dz] of [[.2, .15], [-.2, .15], [.2, -.15], [-.2, -.15]]) { const lg = new THREE.Group(); lg.position.set(dx, .38, dz); g.add(lg); const m = part(box(.04, .04, .42), MAT.chitin, Math.sign(dx) * .16, -.16, 0, lg); m.rotation.z = Math.sign(dx) * .9; A.legs.push(lg); }
      break;
    }
  }
  return g;
}
const ghostMats = {};
function ghostMat(side) { return ghostMats[side] || (ghostMats[side] = new THREE.MeshBasicMaterial({ color: COL[side], transparent: true, opacity: .42, depthWrite: false })); }
function ghostOf(id, side, x, z) {
  const d = CARDS[id]; let g;
  if (d.kind === 'spell') {
    g = new THREE.Group();
    const p = new THREE.Mesh(new THREE.PlaneGeometry(d.width * 2, L), new THREE.MeshBasicMaterial({ color: 0x9fe4ff, transparent: true, opacity: .18, depthWrite: false, blending: THREE.AdditiveBlending }));
    p.rotation.x = -Math.PI / 2; p.position.set(0, .08, L / 2 - z); g.add(p);
    for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(CONEGEO, ghostMat(side)); c.position.set(rand(-1, 1), .5, rand(-1.5, 1.5)); c.scale.setScalar(.6); g.add(c); }
  } else {
    g = buildModel(id, side);
    g.traverse(o => { if (o.isMesh) { o.material = ghostMat(side); o.castShadow = false; } if (o.isSprite) o.visible = false; });
    if (side === -1) g.rotation.y = Math.PI;
  }
  const r = new THREE.Mesh(RINGGEO, new THREE.MeshBasicMaterial({ color: COL[side], transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide }));
  r.rotation.x = -Math.PI / 2; r.position.y = .07; r.scale.setScalar(1.2); g.add(r); g.userData.ring = r;
  g.userData.air = !!d.air; g.position.set(x, d.air ? 2.6 : 0, z); scene.add(g); return g;
}
function dropGhost(g) { if (!g) return; scene.remove(g); }

// ---------- entities ----------
const ents = []; const projs = [];
let EID = 0;
const HPGEO = new THREE.PlaneGeometry(1, 1); const HPFG = new THREE.PlaneGeometry(1, 1).translate(.5, 0, 0);
const HPBG = new THREE.MeshBasicMaterial({ color: 0x05070c, transparent: true, opacity: .75, depthTest: false });
const hpMats = { 1: new THREE.MeshBasicMaterial({ color: COL[1], depthTest: false }), '-1': new THREE.MeshBasicMaterial({ color: COL[-1], depthTest: false }) };
const ringMats = { 1: new THREE.MeshBasicMaterial({ color: COL[1], transparent: true, opacity: .75, depthWrite: false, side: THREE.DoubleSide }), '-1': new THREE.MeshBasicMaterial({ color: COL[-1], transparent: true, opacity: .75, depthWrite: false, side: THREE.DoubleSide }) };
function addBar(e) {
  const w = e.type === 'tower' ? (e.role === 'core' ? 3 : 2.4) : Math.max(.8, e.radius * 1.9);
  const g = new THREE.Group(); const bg = new THREE.Mesh(HPGEO, HPBG); bg.scale.set(w + .1, .22, 1);
  const fg = new THREE.Mesh(HPFG, hpMats[e.side]); fg.position.set(-w / 2, 0, .001); fg.scale.set(w, .14, 1);
  bg.renderOrder = 998; fg.renderOrder = 999; g.add(bg, fg); g.userData = { fg, w }; scene.add(g); e.bar = g;
  const rg = new THREE.Mesh(RINGGEO, ringMats[e.side]); rg.rotation.x = -Math.PI / 2; rg.scale.setScalar(e.radius * 1.15); scene.add(rg); e.ring = rg;
}
function makeEnt(o) {
  const e = Object.assign({ id: ++EID, alive: true, atkCd: rand(0, .4), target: null, frozen: 0, slowed: 0, anim: Math.random() * 10, lunge: 0, spawnT: 0, hitT: 0, dying: 0, onBridge: null, crossed: false, face: o.side === 1 ? 0 : Math.PI, retarget: 0, moving: false, y: 0 }, o);
  e.model.position.set(e.x, e.y, e.z); e.model.rotation.y = e.face; scene.add(e.model); addBar(e);
  const ice = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), MAT.ice); ice.visible = false; ice.scale.set(e.radius * 1.5, e.radius * 2.2 + .6, e.radius * 1.5); scene.add(ice); e.ice = ice;
  ents.push(e); return e;
}
function spawnCard(id, side, x, z) {
  const d = CARDS[id];
  if (d.kind === 'spell') { castFrost(side, x); return; }
  const n = d.count || 1;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + rand(-.2, .2), r = n > 1 ? .5 + n * .07 : 0;
    const ux = clamp(x + Math.cos(a) * r, .4, W - .4); let uz = z + Math.sin(a) * r;
    uz = side === 1 ? clamp(uz, .4, RZ0 - .3) : clamp(uz, RZ1 + .3, L - .4);
    makeEnt({ type: d.kind === 'building' ? 'building' : 'unit', card: id, d, side, x: ux, z: uz, y: d.air ? 2.6 : 0, hp: d.hp, maxHp: d.hp, air: !!d.air, radius: d.radius, barY: d.barY * 1.5, model: (() => { const m = buildModel(id, side); m.scale.multiplyScalar(1.5); return m; })() });
  }
  ring(x, z, COL[side], 2.6, .7); ring(x, z, 0xffffff, 1.4, .4); burst(x, .4, z, COL[side], 26, 4.5, .9, 6); flashSprite(x, 1, z, COL[side], 4, .5);
}
function makeTower(side, role, x, z) {
  const g = new THREE.Group(); const A = {}; g.userData.A = A; const T = teamMat(side);
  if (role === 'spire') {
    part(new THREE.CylinderGeometry(1.25, 1.55, 1.0, 8), MAT.stone, 0, .5, 0, g);
    part(new THREE.CylinderGeometry(.85, 1.1, 3.1, 8), MAT.stone, 0, 2.55, 0, g);
    const tr = part(new THREE.TorusGeometry(.98, .1, 6, 18), T, 0, 1.3, 0, g); tr.rotation.x = Math.PI / 2;
    part(new THREE.CylinderGeometry(1.08, .9, .4, 8), MAT.stoneD, 0, 4.2, 0, g);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; part(box(.32, .38, .32), MAT.stone, Math.cos(a) * .88, 4.55, Math.sin(a) * .88, g); }
    const cr = part(new THREE.OctahedronGeometry(.55), teamGlow(side), 0, 5.5, 0, g); cr.scale.y = 1.6; A.crystal = cr; A.cy = 5.5;
    const gl = makeGlow(COL[side], 4.5, .7); gl.position.y = 5.5; g.add(gl); A.glow = gl;
  } else {
    part(box(3.4, .8, 3.4), MAT.stone, 0, .4, 0, g); part(box(2.6, .8, 2.6), MAT.stoneD, 0, 1.2, 0, g);
    part(new THREE.CylinderGeometry(.7, 1.05, 1.7, 6), MAT.stone, 0, 2.4, 0, g);
    for (const [dx, dz] of [[1.4, 1.4], [-1.4, 1.4], [1.4, -1.4], [-1.4, -1.4]]) { part(new THREE.CylinderGeometry(.2, .26, 2.2, 6), MAT.stone, dx, 1.9, dz, g); part(new THREE.OctahedronGeometry(.18), teamGlow(side), dx, 3.2, dz, g); }
    const cr = part(new THREE.OctahedronGeometry(1.05), teamGlow(side), 0, 4.7, 0, g); cr.scale.y = 1.5; A.crystal = cr; A.cy = 4.7;
    const r1 = part(new THREE.TorusGeometry(1.7, .05, 6, 40), teamGlow(side), 0, 4.7, 0, g);
    const r2 = part(new THREE.TorusGeometry(1.95, .04, 6, 40), teamGlow(side), 0, 4.7, 0, g); A.rings = [r1, r2];
    const gl = makeGlow(COL[side], 8, .75); gl.position.y = 4.7; g.add(gl); A.glow = gl;
  }
  return makeEnt({ type: 'tower', role, side, x, z, hp: role === 'core' ? 3000 : 1500, maxHp: role === 'core' ? 3000 : 1500, radius: role === 'core' ? 1.75 : 1.35, barY: role === 'core' ? 7.2 : 7.0, model: g,
    d: { range: role === 'core' ? 7.4 : 6.8, dmg: role === 'core' ? 95 : 72, atk: 1, targets: 'any' }, face: 0 });
}

// ---------- combat ----------
const halfOf = z => z < MID ? 1 : -1;
function canHit(a, t) {
  if (a.type === 'tower' || a.type === 'building') return true;
  if (t.air) return a.d.targets === 'any';
  if (a.d.targets === 'buildings') return t.type !== 'unit';
  return true;
}
function inRiverBand(e) { return e.z > RZ0 - .1 && e.z < RZ1 + .1; }
function acquire(e) {
  let best = null, bd = 1e9; const mobile = e.type === 'unit'; const aggro = Math.max(e.d.range + 1.5, 5);
  for (const t of ents) {
    if (!t.alive || t.side === e.side || !canHit(e, t)) continue;
    if (mobile && !e.air && halfOf(t.z) !== halfOf(e.z) && !t.air) continue;
    if (mobile && !e.air && t.air && halfOf(t.z) !== halfOf(e.z)) continue;
    if (!t.air && inRiverBand(t) && t.onBridge && mobile && !e.air) continue;
    const dd = dist(e, t) - t.radius;
    if (e.d.minRange && dd < e.d.minRange) continue;
    if (dd > (mobile ? aggro : e.d.range)) continue;
    const sc = dd + (t.type === 'tower' && mobile ? 1.5 : 0);
    if (sc < bd) { bd = sc; best = t; }
  }
  return best;
}
function nearestEnemyTower(e) { let best = null, bd = 1e9; for (const t of ents) if (t.alive && t.type === 'tower' && t.side !== e.side) { const d = dist(e, t); if (d < bd) { bd = d; best = t; } } return best; }
function damage(t, amount, srcSide) {
  if (!t.alive) return;
  t.hp -= amount; t.hitT = .15;
  if (t.type === 'tower') { if (t.side === 1) shake(.06); burst(t.x, (t.model.userData.A.cy || 3) - 1, t.z, 0xffd9a8, 3, 2, .4, 4); }
  if (t.hp <= 0) kill(t, srcSide);
}
function splashAt(x, z, r, amount, side, primary) {
  for (const t of ents) if (t.alive && t.side !== side && t !== primary && !t.air && Math.hypot(t.x - x, t.z - z) <= r + t.radius) damage(t, amount * (t.type === 'tower' ? .6 : 1), side);
}
function kill(t, srcSide) {
  t.alive = false; t.dying = t.type === 'tower' ? 1.4 : .5;
  const col = COL[t.side];
  burst(t.x, (t.y || 0) + .8, t.z, col, t.type === 'unit' ? 18 : 60, t.type === 'unit' ? 4 : 7, .9, 6, t.type === 'unit' ? 1 : 2);
  burst(t.x, (t.y || 0) + .6, t.z, 0xdfe6f2, t.type === 'unit' ? 8 : 40, 3, 1.1, 7, 1.5);
  ring(t.x, t.z, col, t.type === 'tower' ? 8 : 2, .7);
  if (t.bar) t.bar.visible = false; if (t.ring) t.ring.visible = false; t.ice.visible = false;
  if (t.type === 'tower') {
    shake(t.role === 'core' ? 1.2 : .7); flashSprite(t.x, 4, t.z, col, 14, .8);
    const S = G.sides[-t.side];
    if (t.role === 'spire') { S.spires++; banner(t.side === 1 ? 'SPIRE LOST' : 'SPIRE DESTROYED', t.side === 1 ? 'Shore up that lane.' : 'One step closer to the Core.'); }
    else endGame(-t.side, 'Core destroyed');
    updateUI();
  }
}
function attack(e, t) {
  const d = e.d; e.atkCd = d.atk; e.lunge = 1;
  if (e.type === 'unit' && !e.air && d.range <= 1.6) {
    damage(t, d.dmg, e.side); burst(lerp(e.x, t.x, .7), 1, lerp(e.z, t.z, .7), 0xffe2b0, 5, 2.5, .3, 4, .8);
    if (e.card === 'bulwark') { ring(t.x, t.z, 0xffffff, 1.6, .35); shake(.05); }
    return;
  }
  const from = new THREE.Vector3(e.x, (e.y || 0) + (e.type === 'tower' ? e.model.userData.A.cy : e.type === 'building' ? 3.5 : 1.3), e.z);
  const ty = (t.y || 0) + (t.type === 'tower' ? 2.5 : .8);
  if (e.card === 'sparkwing') {
    let prev = from, cur = t; const hitSet = new Set();
    for (let i = 0; i <= (d.chain || 0) && cur; i++) {
      const to = new THREE.Vector3(cur.x, (cur.y || 0) + (cur.type === 'tower' ? 2.5 : .8), cur.z);
      bolt(prev, to, 0x9fe4ff, .45, .2); damage(cur, d.dmg * (i ? .55 : 1), e.side); hitSet.add(cur); prev = to;
      let nx = null, nd = 2.8; for (const o of ents) if (o.alive && o.side !== e.side && !hitSet.has(o)) { const dd = dist(o, cur); if (dd < nd) { nd = dd; nx = o; } } cur = nx;
    }
    return;
  }
  if (e.card === 'warden') { bolt(from, new THREE.Vector3(t.x, ty, t.z), 0x9ffceb, .15, .22); damage(t, d.dmg, e.side); return; }
  const kind = e.card === 'mortar' ? 'shell' : e.card === 'shardmage' ? 'shard' : 'orb';
  const color = kind === 'shell' ? 0xffb347 : kind === 'shard' ? 0xc084fc : (e.side === 1 ? 0x9fe8ff : 0xffb27a);
  const m = new THREE.Mesh(kind === 'shard' ? new THREE.OctahedronGeometry(.16) : new THREE.SphereGeometry(kind === 'shell' ? .18 : .2, 8, 6), glow(color));
  const gl = makeGlow(color, 1.4, .9); m.add(gl); m.position.copy(from); scene.add(m);
  const len = Math.hypot(t.x - e.x, t.z - e.z);
  projs.push({ m, kind, color, sx: from.x, sy: from.y, sz: from.z, tx: t.x, ty, tz: t.z, t, k: 0, dur: kind === 'shell' ? 1.1 : Math.max(.15, len / 15), dmg: d.dmg, splash: d.splash || 0, side: e.side });
  if (e.card === 'mortar') { burst(from.x, from.y + .5, from.z, 0xd0d4dc, 6, 1.5, .8, -1, 1.4); e.model.userData.A.recoil = 1; }
}
function updateProjs(dt) {
  for (let i = projs.length - 1; i >= 0; i--) {
    const p = projs[i]; p.k += dt / p.dur;
    if (p.kind !== 'shell' && p.t.alive) { p.tx = p.t.x; p.tz = p.t.z; }
    const k = Math.min(1, p.k);
    const x = lerp(p.sx, p.tx, k), z = lerp(p.sz, p.tz, k); let y = lerp(p.sy, p.ty, k);
    if (p.kind === 'shell') y += Math.sin(Math.PI * k) * 6;
    p.m.position.set(x, y, z); p.m.rotation.x += dt * 10; p.m.rotation.y += dt * 8;
    if (Math.random() < .7) burst(x, y, z, p.color, 1, .3, .35, 0, .8);
    if (p.k >= 1) {
      scene.remove(p.m); projs.splice(i, 1);
      if (p.kind === 'shell') { splashAt(p.tx, p.tz, p.splash, p.dmg, p.side, null); burst(p.tx, .3, p.tz, 0xff8a3d, 30, 5, .8, 8, 1.4); burst(p.tx, .3, p.tz, 0x8a8f9a, 14, 2.5, 1.2, 1, 2); ring(p.tx, p.tz, 0xffb347, p.splash + 1, .5); flashSprite(p.tx, .8, p.tz, 0xffb347, 4, .35); shake(.12); }
      else { if (p.t.alive) damage(p.t, p.dmg, p.side); if (p.splash) splashAt(p.tx, p.tz, p.splash, p.dmg * .6, p.side, p.t); burst(p.tx, p.ty, p.tz, p.color, 10, 3, .45, 3); if (p.kind === 'shard') ring(p.tx, p.tz, 0xc084fc, p.splash + .8, .4); }
    }
  }
}
function castFrost(side, x) {
  iceLine(x, side); shake(.35); flash();
  for (const t of ents) {
    if (!t.alive || t.side === side || Math.abs(t.x - x) > CARDS.frostline.width + t.radius) continue;
    if (t.type === 'tower') { damage(t, CARDS.frostline.dmg * .35, side); continue; }
    t.frozen = CARDS.frostline.freeze; damage(t, CARDS.frostline.dmg, side);
  }
}

// ---------- simulation ----------
function moveTo(e, tx, tz, dt) {
  const dx = tx - e.x, dz = tz - e.z, dd = Math.hypot(dx, dz); if (dd < .02) return 0;
  const s = Math.min(e.d.speed * (e.slowed > 0 ? .55 : 1) * dt, dd);
  e.x += dx / dd * s; e.z += dz / dd * s; e.face = Math.atan2(dx, dz); e.moving = true; return dd;
}
function clampRiver(e) {
  if (e.air || e.onBridge) return;
  const s = e.side;
  if (!e.crossed) e.z = s === 1 ? Math.min(e.z, RZ0 - .2) : Math.max(e.z, RZ1 + .2);
  else e.z = s === 1 ? Math.max(e.z, RZ1 + .2) : Math.min(e.z, RZ0 - .2);
  e.x = clamp(e.x, .3, W - .3); e.z = clamp(e.z, .3, L - .3);
}
function unitUpdate(e, dt) {
  const s = e.side; e.moving = false;
  if (e.onBridge) {
    const b = e.onBridge; e.x = lerp(e.x, b.x, Math.min(1, dt * 10)); e.z += s * e.d.speed * (e.slowed > 0 ? .55 : 1) * dt; e.face = s === 1 ? 0 : Math.PI; e.moving = true;
    if ((s === 1 && e.z > RZ1 + .25) || (s === -1 && e.z < RZ0 - .25)) { e.onBridge = null; e.crossed = true; }
    return;
  }
  if (e.target && (!e.target.alive || (!e.air && !e.target.air && halfOf(e.target.z) !== halfOf(e.z)))) e.target = null;
  e.retarget -= dt;
  if (!e.target || e.retarget <= 0) { const t = acquire(e); e.target = t || null; e.retarget = .35; }
  if (e.target) {
    const t = e.target; const dd = dist(e, t) - t.radius - e.radius;
    if (dd <= e.d.range) { e.face = Math.atan2(t.x - e.x, t.z - e.z); if (e.atkCd <= 0) attack(e, t); return; }
    moveTo(e, t.x, t.z, dt); clampRiver(e); return;
  }
  if (e.air) { const tw = nearestEnemyTower(e); if (tw) moveTo(e, tw.x, tw.z, dt); return; }
  if (!e.crossed) {
    const b = nearestBridge(e.x); const bz = s === 1 ? RZ0 - .3 : RZ1 + .3;
    moveTo(e, b.x, bz, dt);
    if (Math.abs(e.x - b.x) < .55 && Math.abs(e.z - bz) < .4 && !b.moving) e.onBridge = b;
    clampRiver(e); return;
  }
  const tw = nearestEnemyTower(e); if (tw) { moveTo(e, tw.x, tw.z, dt); clampRiver(e); }
}
function simulate(dt) {
  for (const e of ents) {
    if (!e.alive) continue;
    if (e.frozen > 0) { e.frozen -= dt; continue; }
    e.slowed = Math.max(0, e.slowed - dt); e.atkCd -= dt;
    if (e.type === 'building') { e.hp -= e.maxHp / e.d.life * dt; if (e.hp <= 0) { kill(e); continue; } }
    if (e.type !== 'unit') {
      if (e.target && (!e.target.alive || dist(e, e.target) - e.target.radius > e.d.range)) e.target = null;
      if (!e.target) e.target = acquire(e);
      if (e.target && e.atkCd <= 0) attack(e, e.target);
      if (e.card === 'warden') for (const t of ents) if (t.alive && t.side !== e.side && t.type === 'unit' && dist(e, t) < e.d.range) t.slowed = .25;
      continue;
    }
    unitUpdate(e, dt);
  }
  // separation
  for (let i = 0; i < ents.length; i++) {
    const a = ents[i]; if (!a.alive || a.type !== 'unit' || a.onBridge) continue;
    for (let j = 0; j < ents.length; j++) {
      if (i === j) continue; const b = ents[j]; if (!b.alive || b.air !== a.air) continue;
      if (b.type === 'unit' && j < i) continue;
      const dx = a.x - b.x, dz = a.z - b.z, dd = Math.hypot(dx, dz), min = a.radius + b.radius;
      if (dd > 0 && dd < min) {
        const push = (min - dd) / dd;
        if (b.type === 'unit' && !b.onBridge) { a.x += dx * push * .5; a.z += dz * push * .5; b.x -= dx * push * .5; b.z -= dz * push * .5; clampRiver(b); }
        else { a.x += dx * push; a.z += dz * push; }
        clampRiver(a);
      }
    }
  }
  updateProjs(dt);
}

// ---------- visuals per frame ----------
const camQ = new THREE.Quaternion();
function animateEnts(dt, frozen) {
  camQ.copy(camera.quaternion);
  for (let i = ents.length - 1; i >= 0; i--) {
    const e = ents[i]; const g = e.model; const A = g.userData.A || {};
    if (!e.alive) {
      e.dying -= dt; const k = Math.max(0, e.dying / (e.type === 'tower' ? 1.4 : .5));
      if (e.type === 'tower') { g.scale.set(1, k, 1); g.position.y = -(1 - k) * 2; if (A.crystal) A.crystal.visible = false; if (A.glow) A.glow.visible = false; if (Math.random() < .5) burst(e.x + rand(-1, 1), 1, e.z + rand(-1, 1), 0x8a8f9a, 2, 2, .8, 4, 2); }
      else { g.scale.setScalar(Math.max(.001, k) * (g.userData.s0 || 1)); g.position.y = (e.y || 0) - (1 - k) * .6; }
      if (e.dying <= 0) { if (e.type !== 'tower') scene.remove(g); scene.remove(e.bar); scene.remove(e.ring); scene.remove(e.ice); ents.splice(i, 1); }
      continue;
    }
    if (!g.userData.s0) g.userData.s0 = g.scale.x;
    const s0 = g.userData.s0;
    const live = !frozen && e.frozen <= 0;
    if (live) e.anim += dt * (e.moving ? 9 : 2.5);
    if (e.spawnT < 1) e.spawnT = Math.min(1, e.spawnT + dt * 2.5);
    e.hitT = Math.max(0, e.hitT - dt); if (live) e.lunge = Math.max(0, e.lunge - dt * 4);
    const sp = ease(e.spawnT); const sq = e.hitT > 0 ? 1 + e.hitT * 1.2 : 1;
    let y = (e.y || 0);
    if (e.air) y += Math.sin(e.anim * .5) * .25;
    if (e.spawnT < 1) y += (1 - sp) * (e.air ? 3 : -1.2);
    const lf = Math.sin(e.lunge * Math.PI) * .35;
    g.position.set(e.x + Math.sin(e.face) * lf, y, e.z + Math.cos(e.face) * lf);
    if (e.type !== 'tower') {
      let dr = e.face - g.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); g.rotation.y += dr * Math.min(1, dt * 10);
      g.scale.set(s0 * sp * sq, s0 * sp / sq, s0 * sp * sq);
    } else if (e.hitT > 0) g.scale.set(1 + e.hitT * .1, 1 - e.hitT * .1, 1 + e.hitT * .1); else g.scale.setScalar(1);
    if (A.legs) A.legs.forEach((l, k) => { l.rotation.x = e.moving && live ? Math.sin(e.anim + k * Math.PI) * .6 : l.rotation.x * .8; });
    if (A.wings) { const f = Math.sin(e.anim * 1.4) * .7; A.wings[0].rotation.z = -f; A.wings[1].rotation.z = f; if (live && Math.random() < dt * 1.5) bolt(new THREE.Vector3(g.position.x - 1, y, g.position.z), new THREE.Vector3(g.position.x + 1, y + .2, g.position.z), 0x9fe4ff, .25, .1); }
    if (A.cape) A.cape.rotation.x = .18 + Math.sin(e.anim * .7) * .12;
    if (A.weapon) A.weapon.rotation.x = (A.weapon.userData.r0 ?? (A.weapon.userData.r0 = A.weapon.rotation.x)) - Math.sin(e.lunge * Math.PI) * .9;
    if (A.orbit) A.orbit.rotation.y += dt * (live ? 3 : .3);
    if (A.crystal) { A.crystal.rotation.y += dt * (live ? 1.5 : .2); A.crystal.position.y = (A.cy || 3.5) + Math.sin(G.time * 2 + e.id) * .15; }
    if (A.rings) { A.rings[0].rotation.x += dt * .9; A.rings[0].rotation.y += dt * .4; A.rings[1].rotation.z += dt * .7; A.rings[1].rotation.x -= dt * .5; }
    if (A.glow) A.glow.material.opacity = .55 + Math.sin(G.time * 3 + e.id) * .15 + (e.atkCd > e.d.atk - .15 ? .3 : 0);
    if (A.tube) { A.recoil = Math.max(0, (A.recoil || 0) - dt * 3); A.tube.position.z = .2 - A.recoil * .25; }
    // bar & ring
    const bar = e.bar; bar.position.set(e.x, y + e.barY, e.z); bar.quaternion.copy(camQ);
    bar.userData.fg.scale.x = bar.userData.w * clamp(e.hp / e.maxHp, 0, 1);
    bar.visible = e.type === 'tower' || e.type === 'building' || e.hp < e.maxHp;
    e.ring.position.set(e.x, .06, e.z);
    e.ice.visible = e.frozen > 0; if (e.ice.visible) { e.ice.position.set(e.x, y + e.radius, e.z); e.ice.rotation.y += dt * .3; }
  }
}

// ---------- camera ----------
const camState = { pos: new THREE.Vector3(), look: new THREE.Vector3(), shake: 0, intro: 0, fixed: null };
function camBase() {
  const asp = innerWidth / innerHeight; camera.fov = asp < .8 ? 52 : 45;
  const vf = THREE.MathUtils.degToRad(camera.fov); const hf = 2 * Math.atan(Math.tan(vf / 2) * asp);
  const d = Math.max(12 / Math.tan(hf / 2), 43);
  const dir = new THREE.Vector3(0, .88, -.48).normalize();
  const look = new THREE.Vector3(9, 0, asp < .8 ? 14.8 : 15.8);
  return { pos: look.clone().addScaledVector(dir, d * (G.phase === 'plan' ? .95 : 1)), look };
}
function shake(a) { camState.shake = Math.min(1.4, camState.shake + a); }
function updateCamera(dt) {
  const b = camBase();
  if (camState.fixed) { camera.position.copy(camState.fixed[0]); camera.lookAt(camState.fixed[1]); camera.clearViewOffset(); camera.updateProjectionMatrix(); return; }
  if (G.phase === 'title' || G.phase === 'over') {
    const a = G.time * .08; const r = 34;
    const p = G.phase === 'over' ? new THREE.Vector3(9 + Math.sin(a) * r, 20, 16 + Math.cos(a) * r) : new THREE.Vector3(9 + Math.sin(a) * r, 16, 16 - Math.cos(a) * r);
    camState.pos.lerp(p, Math.min(1, dt * .8)); camState.look.lerp(new THREE.Vector3(9, 0, 16), Math.min(1, dt));
  } else if (camState.intro < 1) {
    camState.intro = Math.min(1, camState.intro + dt / 3); const k = ease(camState.intro);
    const start = new THREE.Vector3(9, 26, L + 26);
    const mid = new THREE.Vector3(W + 18, 18, 16);
    const p = k < .5 ? start.clone().lerp(mid, ease(k * 2)) : mid.clone().lerp(b.pos, ease((k - .5) * 2));
    camState.pos.copy(p); camState.look.lerp(b.look, Math.min(1, dt * 3));
  } else { camState.pos.lerp(b.pos, Math.min(1, dt * 2.5)); camState.look.lerp(b.look, Math.min(1, dt * 3)); }
  camera.position.copy(camState.pos);
  if (camState.shake > 0) { const s = camState.shake * .5; camera.position.x += rand(-s, s); camera.position.y += rand(-s, s); camState.shake = Math.max(0, camState.shake - dt * 2.2); }
  camera.lookAt(camState.look);
  const hud = (G.phase === 'title' || G.phase === 'over') ? 0 : Math.round(($('#bottom').offsetHeight - 40) * .9);
  if (hud > 0) camera.setViewOffset(innerWidth, innerHeight + hud, 0, hud, innerWidth, innerHeight); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}

// ---------- game state ----------
const G = { phase: 'title', pulse: 0, timer: 0, time: 0, diff: 'normal', locked: false, sides: {}, plan: {}, shift: {}, ghosts: [], shiftGhost: null, sel: null, shiftMode: false, revealStep: 0, reads: 0, played: 0, revealed: {} };
function newSide() { return { charge: 6, cd: {}, spires: 0, reads: 0, lastX: null }; }
function clearBoard() {
  for (const e of ents) { scene.remove(e.model); scene.remove(e.bar); scene.remove(e.ring); scene.remove(e.ice); }
  ents.length = 0; for (const p of projs) scene.remove(p.m); projs.length = 0;
  for (const b of bridges) world.remove(b.g); bridges.length = 0;
  G.ghosts.forEach(x => dropGhost(x.g)); G.ghosts = []; dropGhost(G.shiftGhost); G.shiftGhost = null; dropGhost(hover.g); hover.g = null; hover.id = null;
}
function resetGame() {
  clearBoard();
  G.sides = { 1: newSide(), '-1': newSide() }; G.pulse = 0; G.reads = 0; G.played = 0; G.revealed = {};
  makeBridge(0); makeBridge(2);
  makeTower(1, 'core', 9, 2.2); makeTower(1, 'spire', 3, 5.6); makeTower(1, 'spire', 15, 5.6);
  makeTower(-1, 'core', 9, L - 2.2); makeTower(-1, 'spire', 3, L - 5.6); makeTower(-1, 'spire', 15, L - 5.6);
}
function startMatch() {
  resetGame(); $('#title').hidden = true; $('#over').hidden = true; document.body.classList.add('ingame');
  camState.intro = 0; G.phase = 'intro'; G.timer = 3.1; buildHand(); updateUI();
}
function startPulse() {
  G.pulse++; G.phase = 'plan'; G.timer = PLAN_TIME; G.locked = false; G.sel = null; G.shiftMode = false;
  for (const s of [1, -1]) { const S = G.sides[s]; if (G.pulse > 1) S.charge = Math.min(MAXC, S.charge + 3); for (const k in S.cd) if (S.cd[k] > 0) S.cd[k]--; }
  G.plan = { 1: [], '-1': [] }; G.shift = { 1: null, '-1': null };
  aiPlan();
  document.body.classList.add('frozen', 'planning');
  ring(9, 16, 0x9fe4ff, 30, 1.2, .3);
  banner('PLAN PHASE', G.pulse === 1 ? 'Time is frozen. Pick a card, then tap your half.' : 'Time is frozen. Read your opponent.');
  updateUI();
}
function startReveal() {
  G.phase = 'reveal'; G.timer = REVEAL_TIME; G.revealStep = 0; G.sel = null; G.shiftMode = false; clearHover();
  document.body.classList.remove('planning');
  for (const p of G.plan[-1]) G.ghosts.push({ side: -1, g: ghostOf(p.id, -1, p.x, p.z) });
  flash(); banner('REVEAL', describePlans()); updateUI();
}
function describePlans() {
  const f = s => { const a = G.plan[s].map(p => CARDS[p.id].title); if (G.shift[s]) a.push('bridge shift'); return a.length ? a.join(', ') : 'nothing'; };
  return `You: ${f(1)}  ·  Enemy: ${f(-1)}`;
}
function applyShift(s) {
  const sh = G.shift[s]; if (!sh) return;
  const b = bridges[sh.bridge]; const to = emptySocket();
  if (to === undefined || b.moving) { toast('Bridge shift clashed and failed', s === 1 ? 'bad' : ''); return; }
  G.sides[s].charge -= SHIFT_COST;
  const caught = ents.filter(e => e.alive && e.side === -s && e.type === 'unit' && !e.air && !e.crossed && !e.onBridge && nearestBridge(e.x) === b);
  b.socket = to; b.from = b.x; b.to = SOCKETS[to]; b.t = 0; b.moving = true;
  burst(b.x, 0, MID, 0x9ffceb, 30, 5, 1, 6); ring(b.x, MID, 0x9ffceb, 4, .6, .1);
  if (caught.length) {
    const S = G.sides[s]; S.charge = Math.min(MAXC, S.charge + 1); S.reads++;
    caught.forEach(e => burst(e.x, 1.6, e.z, 0x9ffceb, 5, 1.5, .6, 2));
    if (s === 1) { G.reads++; toast(`+1 READ  ·  rerouted ${caught.length} enemy troop${caught.length > 1 ? 's' : ''}`, 'good'); }
    else toast(`Enemy read you · ${caught.length} troop${caught.length > 1 ? 's' : ''} rerouted`, 'bad');
  }
}
function revealStep(dt) {
  G.timer -= dt; const t = REVEAL_TIME - G.timer;
  G.ghosts.forEach(x => { x.g.userData.ring.scale.setScalar(1.2 + Math.sin(G.time * 10) * .15); });
  if (G.revealStep === 0 && t > .5) { G.revealStep = 1; applyShift(1); applyShift(-1); dropGhost(G.shiftGhost); G.shiftGhost = null; }
  if (G.revealStep === 1 && t > 1.0) {
    G.revealStep = 2;
    for (const s of [1, -1]) {
      const S = G.sides[s];
      for (const p of G.plan[s]) { const d = CARDS[p.id]; S.charge -= d.cost; S.cd[p.id] = d.cd; spawnCard(p.id, s, p.x, p.z); S.lastX = p.x; if (s === 1) G.played++; else G.revealed[p.id] = true; }
    }
    G.ghosts.forEach(x => dropGhost(x.g)); G.ghosts = [];
    document.body.classList.remove('frozen'); updateUI();
  }
  if (G.timer <= 0) { G.phase = 'battle'; G.timer = BATTLE_TIME; updateUI(); }
}
function endBattle() {
  if (G.pulse >= PULSES) {
    const a = G.sides[1].spires, b = G.sides[-1].spires;
    if (a !== b) endGame(a > b ? 1 : -1, 'More Spires destroyed');
    else {
      const ch = ents.find(e => e.type === 'tower' && e.role === 'core' && e.side === 1), ce = ents.find(e => e.type === 'tower' && e.role === 'core' && e.side === -1);
      const ph = ch ? ch.hp / ch.maxHp : 0, pe = ce ? ce.hp / ce.maxHp : 0;
      endGame(Math.abs(ph - pe) < .01 ? 0 : (ph > pe ? 1 : -1), 'Decided on Core health');
    }
  } else startPulse();
}
function endGame(winner, why) {
  if (G.phase === 'over') return;
  G.phase = 'over'; document.body.classList.remove('frozen', 'planning', 'ingame'); clearHover();
  setTimeout(() => {
    $('#overTitle').textContent = winner === 1 ? 'VICTORY' : winner === -1 ? 'DEFEAT' : 'DRAW';
    $('#overTitle').style.color = winner === 1 ? '#4CC9F0' : winner === -1 ? '#FF8A3D' : '#e8eef8';
    $('#overSub').textContent = why + '.';
    $('#stSpires').textContent = G.sides[1].spires; $('#stReads').textContent = G.reads; $('#stCards').textContent = G.played;
    $('#over').hidden = false;
  }, 1600);
  updateUI();
}

// ---------- AI ----------
function aiPlan() {
  const S = G.sides[-1]; const P = DIFF[G.diff]; let budget = S.charge; const plan = []; let shift = null;
  const ready = id => !S.cd[id] && CARDS[id].cost <= budget && !plan.some(p => p.id === id);
  const add = (id, x, z) => { if (plan.length >= 2 || !ready(id)) return false; plan.push({ id, x: clamp(x, .8, W - .8), z: CARDS[id].kind === 'spell' ? z : clamp(z, RZ1 + 1.2, L - .8) }); budget -= CARDS[id].cost; return true; };
  const foes = ents.filter(e => e.alive && e.side === 1 && e.type === 'unit');
  const inv = foes.filter(e => e.z > MID - 1 || e.onBridge);
  if (inv.length) {
    const cx = inv.reduce((a, e) => a + e.x, 0) / inv.length, cz = inv.reduce((a, e) => a + e.z, 0) / inv.length;
    const air = inv.filter(e => e.air).length, small = inv.filter(e => e.maxHp <= 150).length, tank = inv.some(e => e.card === 'bulwark');
    let opts = air ? ['sparkwing', 'shardmage', 'warden'] : small >= 3 ? ['shardmage', 'frostline', 'mortar', 'warden'] : tank ? ['lancers', 'swarm', 'frostline', 'warden'] : ['lancers', 'shardmage', 'warden', 'swarm'];
    if (Math.random() > P.smart) opts = opts.sort(() => Math.random() - .5);
    for (const id of opts) if (id === 'frostline' ? add(id, cx, cz) : add(id, cx + rand(-1, 1), Math.max(cz + 3, RZ1 + 2))) break;
  }
  const approach = foes.filter(e => !e.air && !e.crossed && !e.onBridge && e.z > 6);
  if (approach.length && budget >= SHIFT_COST && emptySocket() !== undefined && Math.random() < P.shift) {
    const w = bridges.map(b => approach.filter(e => nearestBridge(e.x) === b).reduce((a, e) => a + e.hp, 0));
    const bi = w[0] >= w[1] ? 0 : 1;
    if (w[bi] >= 400) { shift = { bridge: bi }; budget -= SHIFT_COST; }
  }
  const pS = G.sides[1];
  if (plan.length < 2 && pS.lastX != null && Math.random() < P.predict && ready('warden')) add('warden', pS.lastX + rand(-1, 1), RZ1 + 3.5);
  if (plan.length < 2 && Math.random() < P.attack) {
    const spires = ents.filter(e => e.alive && e.type === 'tower' && e.role === 'spire' && e.side === 1);
    const tgt = spires.length ? spires.sort((a, b) => a.hp - b.hp)[0].x : 9;
    if (budget >= 5 && ready('bulwark') && Math.random() < .7) { add('bulwark', tgt, L - 4.5); if (ready('shardmage')) add('shardmage', tgt, L - 2.5); else add('lancers', tgt, L - 3); }
    else if (budget >= 4 || G.pulse >= 3) { const pool = ['mortar', 'lancers', 'sparkwing', 'swarm', 'shardmage'].filter(ready); if (pool.length) add(pick(pool), tgt + rand(-1.5, 1.5), rand(L - 8, L - 3)); }
  }
  G.plan[-1] = plan; G.shift[-1] = shift;
}

// ---------- input ----------
const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2(); const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); const hit = new THREE.Vector3();
const hover = { g: null, id: null };
function groundAt(ev) { const r = canvas.getBoundingClientRect(); ndc.set((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera); return ray.ray.intersectPlane(plane, hit) ? hit.clone() : null; }
function reserved() { return G.plan[1].reduce((a, p) => a + CARDS[p.id].cost, 0) + (G.shift[1] ? SHIFT_COST : 0); }
function validSpot(id, x, z) {
  const d = CARDS[id]; if (x < .4 || x > W - .4 || z < .3 || z > L - .3) return false;
  if (d.kind === 'spell') return true;
  if (z > RZ0 - .5) return false;
  for (const e of ents) if (e.alive && e.type === 'tower' && e.side === 1 && dist(e, { x, z }) < e.radius + .4) return false;
  return true;
}
function canAfford(id) { return G.sides[1].charge - reserved() >= CARDS[id].cost; }
function clearHover() { dropGhost(hover.g); hover.g = null; hover.id = null; }
canvas.addEventListener('pointermove', ev => {
  if (G.phase !== 'plan' || !G.sel) return; const p = groundAt(ev); if (!p) return;
  if (hover.id !== G.sel) { clearHover(); hover.g = ghostOf(G.sel, 1, p.x, p.z); hover.id = G.sel; }
  hover.g.position.x = p.x; hover.g.position.z = p.z;
  const ok = validSpot(G.sel, p.x, p.z); hover.g.userData.ring.material.color.set(ok ? 0x4cc9f0 : 0xff4d4d);
  if (CARDS[G.sel].kind === 'spell') hover.g.position.z = L / 2, hover.g.children[0].position.z = 0;
});
canvas.addEventListener('pointerdown', ev => {
  if (G.phase !== 'plan') return; const p = groundAt(ev); if (!p) return;
  if (G.shiftMode) {
    const b = bridges.find(b => Math.abs(b.x - p.x) < 2.6 && p.z > RZ0 - 3 && p.z < RZ1 + 3);
    if (!b) { toast('Tap one of the bridges'); return; }
    if (G.sides[1].charge - reserved() < SHIFT_COST) { toast('Not enough Charge'); return; }
    const to = emptySocket(); G.shift[1] = { bridge: bridges.indexOf(b) }; G.shiftMode = false;
    dropGhost(G.shiftGhost); const g = new THREE.Group();
    const gb = new THREE.Mesh(box(2.3, .3, 3.5), ghostMat(1)); gb.position.set(SOCKETS[to], .3, MID); g.add(gb);
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(b.x, .8, MID), new THREE.Vector3((b.x + SOCKETS[to]) / 2, 4, MID), new THREE.Vector3(SOCKETS[to], .8, MID));
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, .07, 6), new THREE.MeshBasicMaterial({ color: 0x9ffceb })); g.add(tube);
    const head = new THREE.Mesh(new THREE.ConeGeometry(.25, .6, 8), new THREE.MeshBasicMaterial({ color: 0x9ffceb })); head.position.set(SOCKETS[to], .9, MID); head.rotation.z = Math.PI; g.add(head);
    scene.add(g); G.shiftGhost = g; updateUI(); return;
  }
  if (!G.sel) {
    const i = G.plan[1].findIndex(q => Math.hypot(q.x - p.x, (CARDS[q.id].kind === 'spell' ? p.z : q.z) - p.z) < 1.2);
    if (i >= 0) removePlan(i);
    return;
  }
  const id = G.sel;
  if (!validSpot(id, p.x, p.z)) { toast(CARDS[id].kind === 'spell' ? 'Out of bounds' : 'Place troops on your side of the river'); return; }
  if (G.plan[1].length >= 2) { toast('Max 2 cards per pulse'); return; }
  if (!canAfford(id)) { toast('Not enough Charge'); return; }
  const z = CARDS[id].kind === 'spell' ? L / 2 : p.z;
  G.plan[1].push({ id, x: p.x, z: p.z }); const g = ghostOf(id, 1, p.x, z); if (CARDS[id].kind === 'spell') g.children[0].position.z = 0;
  G.ghosts.push({ side: 1, g, id }); ring(p.x, p.z, 0x4cc9f0, 1.6, .4);
  G.sel = null; clearHover(); updateUI();
});
function removePlan(i) {
  const p = G.plan[1][i]; G.plan[1].splice(i, 1);
  const gi = G.ghosts.findIndex(x => x.side === 1 && x.id === p.id); if (gi >= 0) { dropGhost(G.ghosts[gi].g); G.ghosts.splice(gi, 1); }
  updateUI();
}
$('#shiftBtn').addEventListener('click', () => {
  if (G.phase !== 'plan') return;
  if (G.shift[1]) { G.shift[1] = null; dropGhost(G.shiftGhost); G.shiftGhost = null; G.shiftMode = false; }
  else { G.shiftMode = !G.shiftMode; G.sel = null; clearHover(); }
  updateUI();
});
$('#lockBtn').addEventListener('click', () => { if (G.phase === 'plan') { G.locked = true; } });
document.querySelectorAll('.diff button').forEach(b => b.addEventListener('click', () => { G.diff = b.dataset.d; document.querySelectorAll('.diff button').forEach(x => x.classList.toggle('on', x === b)); }));
$('#playBtn').addEventListener('click', startMatch);
$('#againBtn').addEventListener('click', startMatch);
$('#menuBtn').addEventListener('click', () => { $('#over').hidden = true; $('#title').hidden = false; G.phase = 'title'; clearBoard(); resetGame(); updateUI(); });
addEventListener('keydown', ev => {
  if (G.phase !== 'plan') return;
  const n = parseInt(ev.key, 10); if (n >= 1 && n <= 8) selectCard(DECK[n - 1]);
  if (ev.key === ' ' || ev.key === 'Enter') { ev.preventDefault(); G.locked = true; }
  if (ev.key === 'b' || ev.key === 'B') $('#shiftBtn').click();
  if (ev.key === 'Escape') { G.sel = null; G.shiftMode = false; clearHover(); updateUI(); }
});

// ---------- UI ----------
function buildHand() {
  $('#hand').innerHTML = DECK.map((id, i) => { const d = CARDS[id]; return `<button class="card" type="button" data-id="${id}" aria-label="${d.name}, ${d.title}, cost ${d.cost}, key ${i + 1}"><img src="assets/cards/${d.img}.jpg" alt=""><span class="cost">${d.cost}</span><span class="nm">${d.name}</span><span class="cd"></span></button>`; }).join('');
  document.querySelectorAll('#hand .card').forEach(c => {
    c.addEventListener('click', () => selectCard(c.dataset.id));
    c.addEventListener('pointerenter', () => showInfo(c.dataset.id)); c.addEventListener('focus', () => showInfo(c.dataset.id));
  });
  $('#chargeBar').innerHTML = '<i></i>'.repeat(10);
  $('#foeDeck').innerHTML = DECK.map(() => '<div class="slot">?</div>').join('');
}
function showInfo(id) {
  const d = CARDS[id]; const stats = d.kind === 'spell' ? `${d.dmg} damage · freeze ${d.freeze}s` : `${d.count > 1 ? d.count + '× ' : ''}${d.hp} HP · ${Math.round(d.dmg / d.atk)} DPS · range ${d.range}`;
  $('#info').innerHTML = `<b>${d.name} · ${d.title}</b> (${d.cost} Charge, recharge ${d.cd} pulse${d.cd > 1 ? 's' : ''}) — ${d.desc} <span style="color:#8e9ab2">${stats}</span>`;
}
function selectCard(id) {
  if (G.phase !== 'plan') return; const S = G.sides[1];
  if (S.cd[id]) { toast(`${CARDS[id].name} is recharging`); return; }
  if (G.plan[1].some(p => p.id === id)) { toast('Already planned this pulse'); return; }
  if (!canAfford(id)) { toast('Not enough Charge'); return; }
  G.sel = G.sel === id ? null : id; G.shiftMode = false; clearHover(); showInfo(id); updateUI();
}
function updateUI() {
  const S = G.sides[1], E = G.sides[-1]; if (!S) return;
  const res = G.phase === 'plan' ? reserved() : 0;
  const bars = $('#chargeBar').children;
  for (let i = 0; i < bars.length; i++) bars[i].className = i < S.charge - res ? 'on' : i < S.charge ? 'res' : '';
  $('#chargeTxt').textContent = `Charge ${S.charge - res} / ${MAXC}`;
  $('#foeCharge').textContent = `· Charge ${E.charge}`;
  document.querySelectorAll('#hand .card').forEach(c => {
    const id = c.dataset.id, cd = S.cd[id] || 0;
    c.classList.toggle('cool', cd > 0); c.querySelector('.cd').innerHTML = cd ? `Ready in<br>${cd} pulse${cd > 1 ? 's' : ''}` : '';
    c.classList.toggle('poor', G.phase === 'plan' && !cd && !canAfford(id) && !G.plan[1].some(p => p.id === id));
    c.classList.toggle('sel', G.sel === id); c.classList.toggle('used', G.plan[1] ? G.plan[1].some(p => p.id === id) : false);
  });
  const slots = $('#foeDeck').children;
  DECK.forEach((id, i) => { const sl = slots[i]; if (!sl) return; if (G.revealed[id]) { sl.style.backgroundImage = `url(assets/cards/${CARDS[id].img}.jpg)`; sl.innerHTML = E.cd[id] ? `<b>${E.cd[id]}</b>` : ''; sl.title = `${CARDS[id].name}${E.cd[id] ? ' · ready in ' + E.cd[id] : ' · ready'}`; } else { sl.style.backgroundImage = ''; sl.textContent = '?'; } });
  $('#score').innerHTML = `<span style="color:#4CC9F0">${S.spires}</span> – <span style="color:#FF8A3D">${E.spires}</span><small>Spires destroyed</small>`;
  $('#pulse').textContent = `Pulse ${Math.max(G.pulse, 0)} / ${PULSES}`;
  const ph = { plan: 'PLAN PHASE', reveal: 'REVEAL', battle: 'CLASH', intro: 'GET READY', over: 'BATTLE OVER', title: '' }[G.phase] || '';
  $('#phase').textContent = ph; $('#phase').style.color = G.phase === 'plan' ? '#9fe4ff' : G.phase === 'battle' ? '#ffd2b0' : '#e8eef8';
  const sb = $('#shiftBtn'); sb.classList.toggle('on', G.shiftMode || !!G.shift[1]);
  sb.textContent = G.shift[1] ? 'Cancel shift' : G.shiftMode ? 'Tap a bridge…' : 'Shift bridge · 2';
  const hint = $('#hint'); let h = '';
  if (G.phase === 'plan') h = G.shiftMode ? 'Tap a bridge to slide it into the empty slot' : G.sel ? `Tap your half to place ${CARDS[G.sel].name}${CARDS[G.sel].kind === 'spell' ? ' (hits the whole lane)' : ''}` : `${G.plan[1].length}/2 cards planned · tap a planned card on the board to remove it`;
  hint.hidden = !h; hint.textContent = h;
  document.documentElement.style.setProperty('--handH', $('#bottom').offsetHeight + 'px');
}
function banner(t, s) { const b = $('#banner'); $('#banTitle').textContent = t; $('#banSub').textContent = s || ''; b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); }
function toast(msg, kind = '') { const d = document.createElement('div'); d.className = 'toast ' + kind; d.textContent = msg; $('#toasts').appendChild(d); setTimeout(() => d.remove(), 2700); }
function flash() { const f = $('#flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }

// ---------- loop ----------
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); updateUI(); }
addEventListener('resize', resize);
let last = performance.now(); let uiT = 0;
function step(dt) {
  G.time += dt;
  const frozen = G.phase === 'plan';
  if (G.phase === 'intro') { G.timer -= dt; if (G.timer <= 0) startPulse(); }
  else if (G.phase === 'plan') { G.timer -= dt; if (G.timer <= 0 || G.locked) startReveal(); }
  else if (G.phase === 'reveal') { revealStep(dt); updateBridges(dt); }
  else if (G.phase === 'battle') { simulate(dt); updateBridges(dt); G.timer -= dt; if (G.timer <= 0) endBattle(); }
  else if (G.phase === 'over') { updateProjs(dt); }
  if (G.phase !== 'battle' && G.phase !== 'reveal') updateBridges(0);
  riverMat.uniforms.t.value += dt * (frozen ? .06 : 1);
  rainMat.color.set(frozen ? 0x9fe4ff : 0xa8c4e4); rainMat.size = frozen ? .1 : .07;
  hemi.intensity = lerp(hemi.intensity, frozen ? 1.5 : 2.3, Math.min(1, dt * 3));
  riverLight.intensity = 5 + Math.sin(G.time * 1.7) * 1.2;
  for (const s of [1, -1]) { const core = ents.find(e => e.type === 'tower' && e.role === 'core' && e.side === s); coreLights[s].intensity = core && core.alive ? 7 + Math.sin(G.time * 2.4 + s) * 2 : 0; }
  animateEnts(dt, frozen); updateFx(dt, frozen); updateWeather(dt, frozen); updateCamera(dt);
  if (hover.g) hover.g.userData.ring.rotation.z += dt * 2;
  G.ghosts.forEach(x => { x.g.position.y = (x.g.userData.air ? 2.6 : 0) + Math.sin(G.time * 4) * .08; });
  uiT -= dt; if (uiT <= 0) { uiT = .1; const tt = Math.max(0, Math.ceil(G.timer)); $('#timer').textContent = (G.phase === 'plan' || G.phase === 'battle') ? `0:${String(tt).padStart(2, '0')}` : (G.phase === 'reveal' ? '!!' : '—'); $('#timer').style.color = G.phase === 'plan' && G.timer < 3 ? '#ff8a3d' : '#fff'; }
}
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(.05, (now - last) / 1000) * SPEED; last = now;
  step(dt);
  renderer.render(scene, camera);
}
resetGame(); buildHand(); resize(); updateUI(); requestAnimationFrame(loop);
window.RIFT = { camState, G, ents, bridges, CARDS, startMatch, step, selectCard, renderer, scene, camera, spawnCard, aiPlan };
})();
