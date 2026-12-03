// SEND IT: BMX · City · Races
// Ride an open city on a BMX. Land tricks, win races in different locations, meet sponsors,
// buy better bikes and cars, crack the bank vault and outrun the cops.
import * as THREE from 'three';

// ═══════════════════════════ tuning: change these freely ═══════════════════════════
const BIKES = [
  { id: 'street', name: 'Street 20',    price: 0,     top: 12.5, accel: 6,   hop: 5.2, spin: 5.5, frame: 0x1a1a1a, chrome: false },
  { id: 'park',   name: 'Park Pro',     price: 1500,  top: 13.5, accel: 7,   hop: 6.0, spin: 7.0, frame: 0xb3261e, chrome: false },
  { id: 'carbon', name: 'Race Carbon',  price: 4000,  top: 16,   accel: 8.5, hop: 5.6, spin: 6.0, frame: 0xeeeeee, chrome: false },
  { id: 'ghost',  name: 'Neon Ghost',   price: 9000,  top: 16.5, accel: 9,   hop: 6.6, spin: 8.0, frame: 0x16e0ff, glow: true },
  { id: 'gold',   name: 'Gold Rush',    price: 20000, top: 18,   accel: 10,  hop: 7.0, spin: 9.0, frame: 0xd4a017, chrome: true },
  { id: 'summit', name: 'Summit Pro',   price: -1,    top: 17,   accel: 9.5, hop: 7.0, spin: 8.5, frame: 0x8a5cff, chrome: false }, // sponsor bike
];
const CARS = [
  { id: 'hatch',  name: 'City Hatch', price: 3000,  top: 26, accel: 9,  turn: 1.7, paint: 0x2f6fd6, shape: 'hatch' },
  { id: 'pickup', name: 'Pickup',     price: 6500,  top: 28, accel: 9,  turn: 1.5, paint: 0xe8e8e8, shape: 'pickup' },
  { id: 'muscle', name: 'Muscle 70',  price: 14000, top: 36, accel: 12, turn: 1.6, paint: 0xff7a1a, shape: 'sedan' },
  { id: 'gt',     name: 'GT Sport',   price: 30000, top: 44, accel: 15, turn: 1.8, paint: 0xc8102e, shape: 'sport' },
  { id: 'hyper',  name: 'Hyper X',    price: 75000, top: 55, accel: 20, turn: 1.9, paint: 0x9cff1a, shape: 'hyper' },
];
const SPONSORS = [
  { id: 'riptide', name: 'RIPTIDE Energy', color: '#00c7c7', bonus: 0.25, cash: 1000, need: 'Win any race.',
    ok: (s) => s.wins >= 1, line: "You can actually ride. Welcome to Team Riptide. Every race you win pays 25% more." },
  { id: 'kraken', name: 'KRAKEN Fuel', color: '#ff7a1a', bonus: 0.5, cash: 3000, need: 'Win 3 races and land a backflip.',
    ok: (s) => s.wins >= 3 && s.backflip, line: "Three wins AND a backflip? Kraken wants you. Race prizes up 50% from now on." },
  { id: 'summit', name: 'SUMMIT Bikes', color: '#8a5cff', bonus: 0, cash: 5000, need: 'Win the Coastline Sprint.',
    ok: (s) => s.raceWins.coast, line: "That was the fastest coast run I've seen. Here's a Summit Pro. It's yours." },
];
const FAN_LINES = [
  ['Rosa', 'Saw that jump from across the street! Here, get yourself new grips.'],
  ['Tomás', "My kid wants to ride like you. Here's a little something."],
  ['Mr. Park', "Ha! Reminds me of my BMX days. Take this."],
  ['Ana', "You're the one from the Downtown Dash! Good luck out there."],
  ['Leo', "I run the taco stand. Lunch is on me, here's some cash."],
  ['Gabi', "Keep sending it! Here, for your bike fund."],
];

// ═══════════════════════════ renderer, scene, sky ═══════════════════════════
const $ = (id) => document.getElementById(id);
const TOUCH = matchMedia('(pointer: coarse)').matches;
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, TOUCH ? 1.3 : 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xc4d8ea, 140, 700);
const camera = new THREE.PerspectiveCamera(65, 1, 0.08, 1600);
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const SUN = new THREE.Vector3(-0.45, 0.62, 0.35).normalize();
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sunDir: { value: SUN } },
  vertexShader: 'varying vec3 vW; void main(){ vW = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform vec3 sunDir; varying vec3 vW;
    void main(){ vec3 d = normalize(vW); float h = max(d.y, 0.0);
      vec3 top = vec3(0.16,0.38,0.82), hor = vec3(0.74,0.85,0.96);
      vec3 c = mix(hor, top, pow(h, 0.5));
      if (d.y < 0.0) c = mix(hor, vec3(0.6,0.66,0.7), min(1.0, -d.y*4.0));
      float s = max(dot(d, sunDir), 0.0);
      c += vec3(1.0,0.92,0.75) * pow(s, 900.0) * 6.0 + vec3(1.0,0.85,0.6) * pow(s, 12.0) * 0.22;
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), skyMat); scene.add(sky);
{ // reflections for paint, glass and chrome come from the sky
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene();
  es.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMat));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: 0x6f7468 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -2; es.add(ground);
  scene.environment = pm.fromScene(es, 0.03).texture; scene.environmentIntensity = 0.8;
}
scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x6a5a48, 0.7));
const sun = new THREE.DirectionalLight(0xfff0d8, 3.2);
sun.castShadow = true; sun.shadow.mapSize.set(TOUCH ? 1024 : 2048, TOUCH ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 320 });
sun.shadow.camera.updateProjectionMatrix(); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
{ // clouds
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  for (let i = 0; i < 26; i++) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.save(); x.translate(40 + Math.random() * 176, 50 + Math.random() * 40); x.scale(30 + Math.random() * 30, 18 + Math.random() * 14); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore(); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  for (let i = 0; i < 28; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, fog: false, depthWrite: false, opacity: 0.85 }));
    const a = Math.random() * Math.PI * 2, r = 500 + Math.random() * 600; s.position.set(Math.cos(a) * r, 160 + Math.random() * 120, Math.sin(a) * r); s.scale.set(260, 110, 1); sky.add(s);
  }
}

// ═══════════════════════════ helpers ═══════════════════════════
const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (a) => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
const lerp = (a, b, t) => a + (b - a) * t;
const UP = new THREE.Vector3(0, 1, 0);
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...o });
function mesh(geo, mat, x = 0, y = 0, z = 0, parent, shadow = true) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; if (parent) parent.add(m); return m; }
const box = (w, h, d, mat, x, y, z, parent, shadow) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent, shadow);
function placeTube(m, a, b) { const d = new THREE.Vector3().subVectors(b, a), L = d.length() || 1e-4; m.position.copy(a).addScaledVector(d, 0.5); m.scale.set(1, L, 1); m.quaternion.setFromUnitVectors(UP, d.multiplyScalar(1 / L)); }
function tube(a, b, r, mat, parent, seg = 10) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, seg), mat); m.castShadow = true; placeTube(m, a, b); parent.add(m); return m; }
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function canvasTex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
}
function speckle(x, w, h, base, n, cols, size = 2) { x.fillStyle = base; x.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { x.fillStyle = pick(cols); x.globalAlpha = Math.random() * 0.5 + 0.1; const s = Math.random() * size + 0.5; x.fillRect(Math.random() * w, Math.random() * h, s, s); } x.globalAlpha = 1; }
const TEX = {
  asphalt: () => canvasTex(512, 512, (x, w, h) => { speckle(x, w, h, '#45474a', 26000, ['#2b2c2e', '#5d6064', '#6e6a62', '#38393b']); x.strokeStyle = 'rgba(20,20,20,.35)'; x.lineWidth = 1.5; for (let i = 0; i < 6; i++) { x.beginPath(); let px = Math.random() * w, py = Math.random() * h; x.moveTo(px, py); for (let k = 0; k < 8; k++) { px += rnd(-30, 30); py += rnd(-30, 30); x.lineTo(px, py); } x.stroke(); } }),
  road: () => canvasTex(256, 512, (x, w, h) => { speckle(x, w, h, '#424447', 9000, ['#2b2c2e', '#5d6064', '#6e6a62']); x.fillStyle = '#e8c547'; for (let y = 0; y < h; y += 128) x.fillRect(w / 2 - 4, y + 20, 8, 70); x.fillStyle = 'rgba(240,240,240,.85)'; x.fillRect(10, 0, 5, h); x.fillRect(w - 15, 0, 5, h); }),
  concrete: () => canvasTex(512, 512, (x, w, h) => { speckle(x, w, h, '#a3a29c', 18000, ['#8d8c86', '#b6b5ae', '#9a978d'], 3); x.strokeStyle = 'rgba(60,60,60,.35)'; x.lineWidth = 2; for (let i = 0; i <= 2; i++) { x.beginPath(); x.moveTo(i * w / 2, 0); x.lineTo(i * w / 2, h); x.stroke(); x.beginPath(); x.moveTo(0, i * h / 2); x.lineTo(w, i * h / 2); x.stroke(); } }),
  sidewalk: () => canvasTex(256, 256, (x, w, h) => { speckle(x, w, h, '#b9b6ad', 6000, ['#a19e95', '#c9c6bd'], 2); x.strokeStyle = 'rgba(80,80,80,.4)'; x.lineWidth = 2; x.strokeRect(1, 1, w - 2, h - 2); }),
  plywood: () => canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = '#c9a77a'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { x.strokeStyle = `rgba(${120 + Math.random() * 40},${80 + Math.random() * 30},${40 + Math.random() * 20},${0.08 + Math.random() * 0.15})`; x.lineWidth = Math.random() * 2 + 0.5; x.beginPath(); const y0 = Math.random() * h; x.moveTo(0, y0); for (let k = 0; k <= 16; k++) x.lineTo(k * w / 16, y0 + Math.sin(k * 0.7 + i) * rnd(2, 6)); x.stroke(); }
    for (let i = 0; i < 5; i++) { x.fillStyle = 'rgba(110,70,35,.35)'; x.beginPath(); x.ellipse(Math.random() * w, Math.random() * h, rnd(4, 10), rnd(2, 4), 0, 0, 7); x.fill(); }
    x.strokeStyle = 'rgba(90,60,30,.5)'; x.lineWidth = 2; x.strokeRect(0, 0, w, h); for (let i = 1; i < 4; i++) { x.fillStyle = '#7a6a55'; x.fillRect(i * w / 4, 6, 3, 3); x.fillRect(i * w / 4, h - 9, 3, 3); }
  }),
  grass: () => canvasTex(512, 512, (x, w, h) => { speckle(x, w, h, '#5c8a3c', 30000, ['#4a7a2e', '#6e9e48', '#3f6a28', '#7fae52'], 3); }),
  dirt: () => canvasTex(512, 512, (x, w, h) => { speckle(x, w, h, '#8a6342', 30000, ['#6e4c30', '#a37a55', '#7a5638', '#b48a62'], 3); }),
};
function facadeTex(style) {
  const S = [
    { wall: '#c8bba6', glass: ['#7fa6c8', '#3d5a78'], frame: '#efe9dd', bays: 4, floors: 4 },
    { wall: '#6b6f75', glass: ['#9cc2e0', '#2d4a66'], frame: '#3a3d42', bays: 5, floors: 4 },
    { wall: '#9a5a44', glass: ['#8fb0c8', '#3a4f62'], frame: '#e8e0d0', bays: 3, floors: 4 },
    { wall: '#d9d4c8', glass: ['#a6c6dc', '#466a88'], frame: '#9a958a', bays: 4, floors: 5 },
    { wall: '#2e3a46', glass: ['#b8d6ee', '#4e7ea6'], frame: '#1e252c', bays: 6, floors: 6 }, // glass tower
    { wall: '#b39a72', glass: ['#86a2b8', '#334a5e'], frame: '#5a4a36', bays: 3, floors: 3 },
  ][style];
  return canvasTex(512, 512, (x, w, h) => {
    speckle(x, w, h, S.wall, 9000, ['rgba(0,0,0,.25)', 'rgba(255,255,255,.2)'], 2);
    const bw = w / S.bays, fh = h / S.floors;
    for (let f = 0; f < S.floors; f++) {
      x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, f * fh, w, 4);
      for (let b = 0; b < S.bays; b++) {
        const px = b * bw + bw * 0.15, py = f * fh + fh * 0.18, ww = bw * 0.7, hh = fh * 0.62;
        x.fillStyle = S.frame; x.fillRect(px - 4, py - 4, ww + 8, hh + 8);
        const g = x.createLinearGradient(0, py, 0, py + hh); g.addColorStop(0, S.glass[0]); g.addColorStop(1, S.glass[1]); x.fillStyle = g; x.fillRect(px, py, ww, hh);
        if (Math.random() < 0.3) { x.fillStyle = 'rgba(255,240,210,.25)'; x.fillRect(px, py + hh * 0.5, ww, hh * 0.5); }
        x.fillStyle = 'rgba(255,255,255,.18)'; x.beginPath(); x.moveTo(px, py + hh); x.lineTo(px + ww * 0.4, py); x.lineTo(px + ww * 0.55, py); x.lineTo(px + ww * 0.15, py + hh); x.fill();
        x.fillStyle = S.frame; x.fillRect(px + ww / 2 - 2, py, 4, hh);
      }
    }
  });
}
function signTex(text, fg = '#fff', bg = '#c8102e', w = 1024, h = 256) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.font = `900 italic ${h * 0.55}px "Arial Black", Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h / 2 + 6);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function label(text, color = '#fff', scale = 1) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
  x.font = '800 54px Segoe UI, Arial, sans-serif'; const tw = x.measureText(text).width;
  x.fillStyle = 'rgba(0,0,0,.55)'; const r = 30, bx = 256 - tw / 2 - 26, bw = tw + 52; x.beginPath(); x.roundRect(bx, 24, bw, 80, r); x.fill();
  x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 256, 66);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, fog: true })); s.scale.set(4 * scale, 1 * scale, 1); return s;
}

// ═══════════════════════════ the ground: terrain + ramps = one height function ═══════════════════════════
const FLAT_R = 318, EDGE_R = 470;
function baseH(x, z) {
  const r = Math.hypot(x, z); if (r < FLAT_R) return 0;
  const t = clamp((r - FLAT_R) / 70, 0, 1), s = t * t * (3 - 2 * t);
  return s * (7 + 5 * Math.sin(x * 0.013) + 4 * Math.cos(z * 0.011 + 1.3) + 3 * Math.sin((x + z) * 0.021)) + Math.max(0, r - 400) * 0.25;
}
const ramps = [];
function addRamp(o) { // o: {type, x, z, yaw, len, w, h, deck, R}
  o.s = Math.sin(o.yaw); o.c = Math.cos(o.yaw);
  if (o.type === 'quarter') { o.len = o.len || o.R * 0.96; o.h = o.R - Math.sqrt(o.R * o.R - o.len * o.len); }
  o.total = o.type === 'box' ? o.len * 2 + o.deck : o.type === 'quarter' ? o.len + (o.deck || 0) : o.len;
  o.cx = o.x + o.s * o.total / 2; o.cz = o.z + o.c * o.total / 2; o.rad = Math.hypot(o.total / 2, o.w / 2) + 0.5;
  ramps.push(o); return o;
}
function rampH(o, x, z) {
  const dx = x - o.x, dz = z - o.z, u = dx * o.s + dz * o.c, v = dx * o.c - dz * o.s;
  if (Math.abs(v) > o.w / 2 || u < 0 || u > o.total) return -1;
  switch (o.type) {
    case 'kicker': return o.h * Math.pow(u / o.len, 1.5);
    case 'lander': return o.h * (1 - u / o.len);
    case 'deck': return o.h;
    case 'quarter': return u <= o.len ? o.R - Math.sqrt(o.R * o.R - u * u) : o.h;
    case 'box': return u < o.len ? o.h * u / o.len : u < o.len + o.deck ? o.h : o.h * (1 - (u - o.len - o.deck) / o.len);
  }
  return -1;
}
function H(x, z) {
  let h = baseH(x, z);
  for (const o of ramps) { if (Math.abs(x - o.cx) > o.rad || Math.abs(z - o.cz) > o.rad) continue; const r = rampH(o, x, z); if (r > h) h = r; }
  return h;
}
function buildRamp(o, mat, edgeMat) {
  const N = o.type === 'quarter' ? 24 : o.type === 'box' ? 3 : o.type === 'deck' ? 1 : 16;
  const us = [];
  if (o.type === 'box') us.push(0, o.len, o.len + o.deck, o.total);
  else if (o.type === 'quarter') { for (let i = 0; i <= N; i++) us.push(o.len * i / N); if (o.deck) us.push(o.total); }
  else for (let i = 0; i <= N; i++) us.push(o.total * i / N);
  const hs = us.map((u) => (o.type === 'box' ? (u <= o.len ? o.h * u / o.len : u <= o.len + o.deck ? o.h : o.h * (1 - (u - o.len - o.deck) / o.len)) : rampH(o, o.x + o.s * Math.min(u, o.total - 1e-4), o.z + o.c * Math.min(u, o.total - 1e-4))));
  const pos = [], uv = [], idx = [], W = o.w / 2;
  const P = (u, v, y) => [o.x + o.s * u + o.c * v, y, o.z + o.c * u - o.s * v];
  const quad = (a, b, c, d, ua) => { const i = pos.length / 3; pos.push(...a, ...b, ...c, ...d); uv.push(...ua); idx.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  let dist = 0;
  for (let i = 0; i < us.length - 1; i++) { // riding surface
    const seg = Math.hypot(us[i + 1] - us[i], hs[i + 1] - hs[i]);
    quad(P(us[i], -W, hs[i]), P(us[i], W, hs[i]), P(us[i + 1], W, hs[i + 1]), P(us[i + 1], -W, hs[i + 1]), [0, dist / 2.4, o.w / 2.4, dist / 2.4, o.w / 2.4, (dist + seg) / 2.4, 0, (dist + seg) / 2.4]); dist += seg;
  }
  for (const v of [-W, W]) for (let i = 0; i < us.length - 1; i++) { // sides
    quad(P(us[i], v, 0), P(us[i + 1], v, 0), P(us[i + 1], v, hs[i + 1]), P(us[i], v, hs[i]), [us[i] / 2.4, 0, us[i + 1] / 2.4, 0, us[i + 1] / 2.4, hs[i + 1] / 2.4, us[i] / 2.4, hs[i] / 2.4]);
  }
  const hEnd = hs[hs.length - 1], hStart = hs[0];
  if (hEnd > 0.01) quad(P(o.total, W, 0), P(o.total, -W, 0), P(o.total, -W, hEnd), P(o.total, W, hEnd), [0, 0, o.w / 2.4, 0, o.w / 2.4, hEnd / 2.4, 0, hEnd / 2.4]);
  if (hStart > 0.01) quad(P(0, -W, 0), P(0, W, 0), P(0, W, hStart), P(0, -W, hStart), [0, 0, o.w / 2.4, 0, o.w / 2.4, hStart / 2.4, 0, hStart / 2.4]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.material.side = THREE.DoubleSide; scene.add(m);
  if (edgeMat && (o.type === 'quarter' || o.type === 'kicker' || o.type === 'box')) { // metal coping
    const u = o.type === 'box' ? o.len : o.len;
    tube(V(...P(u, -W, o.h + 0.03)), V(...P(u, W, o.h + 0.03)), 0.04, edgeMat, scene);
  }
}

// terrain mesh
const T_GRASS = TEX.grass(); T_GRASS.repeat.set(160, 160);
{
  const g = new THREE.PlaneGeometry(1300, 1300, 200, 200); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, baseH(p.getX(i), p.getZ(i)) - 0.02);
  g.computeVertexNormals();
  const t = mesh(g, std(0xffffff, { map: T_GRASS, roughness: 0.95 }), 0, 0, 0, scene, false); t.receiveShadow = true;
  // ocean beyond the hills
  const sea = new THREE.Mesh(new THREE.RingGeometry(560, 3000, 64), new THREE.MeshStandardMaterial({ color: 0x1f5f8a, roughness: 0.15, metalness: 0.3 })); sea.rotation.x = -Math.PI / 2; sea.position.y = 1.5; scene.add(sea);
}
// trees on the hills (instanced)
{
  const trunkG = new THREE.CylinderGeometry(0.25, 0.35, 3, 6), leafG = new THREE.IcosahedronGeometry(2.4, 1);
  const n = 260, trunks = new THREE.InstancedMesh(trunkG, std(0x5a4030), n), leaves = new THREE.InstancedMesh(leafG, std(0x3f6e2c, { flatShading: true }), n);
  const o = new THREE.Object3D(); let k = 0;
  while (k < n) {
    const a = rnd(0, Math.PI * 2), r = rnd(FLAT_R + 15, 520), x = Math.cos(a) * r, z = Math.sin(a) * r, y = baseH(x, z), s = rnd(0.8, 1.6);
    o.position.set(x, y + 1.5 * s, z); o.scale.setScalar(s); o.rotation.y = rnd(0, 6); o.updateMatrix(); trunks.setMatrixAt(k, o.matrix);
    o.position.y = y + 4 * s; o.scale.set(s, s * rnd(1, 1.4), s); o.updateMatrix(); leaves.setMatrixAt(k, o.matrix); k++;
  }
  trunks.castShadow = leaves.castShadow = true; scene.add(trunks, leaves);
}

// car body shapes (side profiles: [z, y])
const PROFILES = {
  hatch:  [[-1.9, .32], [-1.95, .9], [-1.7, 1.42], [.15, 1.48], [.95, .98], [1.95, .85], [2.02, .4], [1.9, .32]],
  sedan:  [[-2.3, .32], [-2.35, .92], [-1.5, 1.0], [-.95, 1.38], [.4, 1.42], [1.15, .98], [2.3, .86], [2.38, .42], [2.25, .32]],
  sport:  [[-2.2, .28], [-2.25, .82], [-1.45, .92], [-.7, 1.2], [.3, 1.22], [1.0, .86], [2.3, .66], [2.36, .34], [2.2, .28]],
  hyper:  [[-2.25, .24], [-2.3, .72], [-1.2, .86], [-.5, 1.1], [.4, 1.12], [1.2, .74], [2.4, .52], [2.42, .3], [2.25, .24]],
  pickup: [[-2.6, .42], [-2.62, 1.12], [-.55, 1.12], [-.5, 1.75], [.85, 1.78], [1.3, 1.15], [2.5, 1.02], [2.58, .5], [2.45, .42]],
  police: [[-2.3, .32], [-2.35, .92], [-1.5, 1.0], [-.95, 1.38], [.4, 1.42], [1.15, .98], [2.3, .86], [2.38, .42], [2.25, .32]],
};
// ═══════════════════════════ collisions (buildings, poles) ═══════════════════════════
const colliders = [];
function addCol(x, z, w, d) { colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 }); }
function blocked(x, z, r) {
  if (Math.hypot(x, z) > EDGE_R) return true;
  for (const c of colliders) if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) return true;
  return false;
}

// ═══════════════════════════ the city ═══════════════════════════
const N = 5, BLOCK = 40, STREET = 16, BS = BLOCK + STREET, HALF = (N * BS - STREET) / 2; // blocks edge to edge
const blockC = (i) => -HALF + BLOCK / 2 + i * BS;       // block centre
const streetC = (k) => -HALF - STREET / 2 + k * BS;     // street centre, k = 0..N
const spots = [];  // interaction points
const M = {
  asphalt: std(0xffffff, { map: TEX.asphalt(), roughness: 0.92 }), concrete: std(0xffffff, { map: TEX.concrete(), roughness: 0.9 }),
  sidewalk: std(0xffffff, { map: TEX.sidewalk(), roughness: 0.9 }), plywood: std(0xffffff, { map: TEX.plywood(), roughness: 0.8 }),
  dirt: std(0xffffff, { map: TEX.dirt(), roughness: 1 }), steel: std(0xcfd4d8, { metalness: 0.9, roughness: 0.3 }),
  roof: std(0x55585c, { roughness: 0.9 }), black: std(0x151515, { roughness: 0.6 }),
};
M.asphalt.map.repeat.set(1, 1);
const FACADES = [0, 1, 2, 3, 4, 5].map(facadeTex);
{
  // city base and roads
  const span = N * BS + STREET;
  const base = mesh(new THREE.PlaneGeometry(span, span), M.asphalt.clone(), 0, 0.01, 0, scene, false); base.rotation.x = -Math.PI / 2; base.material.map = TEX.asphalt(); base.material.map.repeat.set(span / 12, span / 12);
  const roadTex = TEX.road();
  for (let k = 0; k <= N; k++) {
    const s = streetC(k);
    for (const vertical of [true, false]) {
      const t = roadTex.clone(); t.needsUpdate = true; t.repeat.set(1, span / 16);
      const m = mesh(new THREE.PlaneGeometry(STREET, span), std(0xffffff, { map: t, roughness: 0.9 }), vertical ? s : 0, vertical ? 0.03 : 0.035, vertical ? 0 : s, scene, false);
      m.rotation.x = -Math.PI / 2; if (!vertical) m.rotation.z = Math.PI / 2;
    }
  }
  // roads out to the edge and the coast ring
  const outTex = TEX.road(); outTex.repeat.set(1, (FLAT_R - HALF) / 16);
  for (const [x, z, rz] of [[0, 0, 0]]) {}
  for (const dir of [0, 1, 2, 3]) {
    const L = FLAT_R - 12 - (HALF + STREET), mid = HALF + STREET + L / 2;
    const m = mesh(new THREE.PlaneGeometry(STREET, L), std(0xffffff, { map: outTex, roughness: 0.9 }), 0, 0.03, 0, scene, false); m.rotation.x = -Math.PI / 2;
    const ang = dir * Math.PI / 2; m.position.set(Math.sin(ang) * mid, 0.03, Math.cos(ang) * mid); m.rotation.z = ang;
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(FLAT_R - 20, FLAT_R - 4, 160, 1), std(0xffffff, { map: TEX.asphalt(), roughness: 0.92 })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; ring.receiveShadow = true; scene.add(ring);
  ring.material.map.repeat.set(30, 30);
  const dash = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.3, 4), new THREE.MeshStandardMaterial({ color: 0xe8c547 }), 240); const o = new THREE.Object3D();
  for (let i = 0; i < 240; i++) { const a = i / 240 * Math.PI * 2; o.position.set(Math.cos(a) * (FLAT_R - 12), 0.045, Math.sin(a) * (FLAT_R - 12)); o.rotation.set(-Math.PI / 2, 0, -a); o.updateMatrix(); dash.setMatrixAt(i, o.matrix); }
  scene.add(dash);
}
// special lots: [i, j, lot] → building type
const SPECIAL = { '1,2,3': 'garage', '3,2,0': 'bank', '2,1,1': 'bikeshop', '2,3,2': 'dealer' };
const treeG = new THREE.IcosahedronGeometry(1.8, 1), trunkG = new THREE.CylinderGeometry(0.18, 0.25, 2.6, 6);
const treeM = std(0x4a7a32, { flatShading: true }), trunkM = std(0x5a4030);
function streetTree(x, z) { mesh(trunkG, trunkM, x, 1.3, z, scene); const t = mesh(treeG, treeM, x, 3.6, z, scene); t.scale.set(1, 1.2, 1); addCol(x, z, 0.6, 0.6); }
function lamp(x, z, yaw) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = yaw; scene.add(g);
  tube(V(0, 0, 0), V(0, 7, 0), 0.09, M.steel, g); tube(V(0, 7, 0), V(0, 7.2, 1.6), 0.06, M.steel, g);
  box(0.35, 0.12, 0.7, M.black, 0, 7.15, 1.7, g); addCol(x, z, 0.4, 0.4);
}
for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
  const cx = blockC(i), cz = blockC(j);
  addRamp({ type: 'deck', x: cx, z: cz - BLOCK / 2, yaw: 0, len: BLOCK, w: BLOCK, h: 0.18 });
  const sw = mesh(new THREE.BoxGeometry(BLOCK, 0.18, BLOCK), M.sidewalk.clone(), cx, 0.09, cz, scene, false); sw.material.map = TEX.sidewalk(); sw.material.map.repeat.set(BLOCK / 3, BLOCK / 3);
  for (const [tx, tz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { if (Math.random() < 0.6) streetTree(cx + tx * (BLOCK / 2 - 1.5), cz + tz * (BLOCK / 2 - 6)); }
  lamp(cx - BLOCK / 2 + 1, cz, Math.PI / 2 * 3); lamp(cx + BLOCK / 2 - 1, cz + 8, Math.PI / 2);
  if (i === 2 && j === 2) { // plaza with a fountain
    const f = mesh(new THREE.CylinderGeometry(5, 5.4, 0.8, 32), M.concrete, cx, 0.4, cz, scene);
    mesh(new THREE.CylinderGeometry(4.5, 4.5, 0.1, 32), new THREE.MeshStandardMaterial({ color: 0x4a90b8, roughness: 0.1, metalness: 0.2 }), cx, 0.75, cz, scene, false);
    mesh(new THREE.CylinderGeometry(0.4, 0.6, 3, 12), M.concrete, cx, 1.5, cz, scene); addCol(cx, cz, 10, 10);
    for (let k = 0; k < 8; k++) streetTree(cx + Math.cos(k * 0.785) * 13, cz + Math.sin(k * 0.785) * 13);
    continue;
  }
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([lx, lz], lot) => {
    const x = cx + lx * 10, z = cz + lz * 10, kind = SPECIAL[`${i},${j},${lot}`];
    if (kind) return specialBuilding(kind, x, z, lx, lz);
    const edge = i === 0 || j === 0 || i === N - 1 || j === N - 1;
    const h = rnd(10, edge ? 34 : 60) * (Math.random() < 0.15 ? 1.6 : 1), w = rnd(15, 18), d = rnd(15, 18), style = Math.floor(Math.random() * 6);
    const f = FACADES[style].clone(); f.needsUpdate = true; f.repeat.set(Math.round(w / 15), Math.max(1, Math.round(h / 14)));
    const fm = std(0xffffff, { map: f, roughness: style === 4 ? 0.25 : 0.7, metalness: style === 4 ? 0.5 : 0.05, envMapIntensity: style === 4 ? 1.2 : 0.5 });
    const b = mesh(new THREE.BoxGeometry(w, h, d), [fm, fm, M.roof, M.roof, fm, fm], x, h / 2 + 0.18, z, scene);
    addCol(x, z, w, d);
    if (Math.random() < 0.6) box(rnd(2, 4), 1.4, rnd(2, 4), std(0x8a8f94, { metalness: 0.5 }), x + rnd(-4, 4), h + 0.9, z + rnd(-4, 4), scene);
  });
}
function specialBuilding(kind, x, z, lx, lz) {
  const face = Math.abs(lx) > 0 ? [lx, 0] : [0, lz];
  const fx = lx, fz = 0; // doors face east/west streets
  const out = { x: x + fx * 10.5, z };
  const yaw = Math.atan2(fx, fz);
  const cfg = {
    garage: { h: 9, wall: 0x7a8088, sign: 'HOME GARAGE', fg: '#111', bg: '#ffcc00', color: '#ffcc00', label: 'Garage' },
    bank: { h: 22, wall: 0xd8d2c2, sign: 'CITY BANK', fg: '#f5e6b8', bg: '#1d3557', color: '#7dff7a', label: 'City Bank' },
    bikeshop: { h: 10, wall: 0x3a3f46, sign: 'SPOKES BIKES', fg: '#fff', bg: '#c8102e', color: '#ff5a5a', label: 'Spokes Bike Shop' },
    dealer: { h: 9, wall: 0xe8e8e8, sign: 'VELOCITY MOTORS', fg: '#fff', bg: '#111', color: '#5ab0ff', label: 'Velocity Motors' },
  }[kind];
  const g = new THREE.Group(); g.position.set(x, 0.18, z); g.rotation.y = yaw; scene.add(g);
  const wall = std(cfg.wall, { roughness: 0.6 });
  if (kind === 'dealer') { // glass showroom
    box(17, 0.4, 17, wall, 0, cfg.h, 0, g);
    const glass = new THREE.MeshStandardMaterial({ color: 0x9fc4dc, roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.35 });
    box(17, cfg.h, 0.2, glass, 0, cfg.h / 2, 8.4, g, false); box(0.2, cfg.h, 17, glass, 8.4, cfg.h / 2, 0, g, false); box(0.2, cfg.h, 17, glass, -8.4, cfg.h / 2, 0, g, false); box(17, cfg.h, 0.4, wall, 0, cfg.h / 2, -8.4, g);
    for (let k = 0; k < 4; k++) { const c = buildCar(CARS[k + 1]); c.root.position.set(-4 + (k % 2) * 8, 0.05, -3 + Math.floor(k / 2) * 7); c.root.rotation.y = 0.6; g.add(c.root); }
  } else {
    box(17, cfg.h, 17, wall, 0, cfg.h / 2, 0, g);
    if (kind === 'bank') { for (let k = -3; k <= 3; k++) mesh(new THREE.CylinderGeometry(0.5, 0.55, 14, 16), std(0xeeeae0), k * 2.4, 7, 9.2, g); box(18, 2, 3, wall, 0, 15, 9.4, g); }
    if (kind === 'garage') box(8, 5, 0.3, std(0x9aa0a6, { metalness: 0.6, roughness: 0.4 }), 0, 2.5, 8.6, g);
    else box(4, 3.4, 0.3, std(0x223344, { metalness: 0.5, roughness: 0.2 }), 0, 1.7, 8.6, g);
  }
  const s = new THREE.Mesh(new THREE.PlaneGeometry(12, 3), new THREE.MeshBasicMaterial({ map: signTex(cfg.sign, cfg.fg, cfg.bg) }));
  s.position.set(0, Math.min(cfg.h - 1.5, 7.5), 8.75); g.add(s);
  addCol(x, z, 17.2, 17.2);
  const sp = { kind, x: out.x, z: out.z, label: cfg.label, color: cfg.color }; spots.push(sp); return sp;
}

// ═══════════════════════════ skatepark and dirt track ═══════════════════════════
const SP = { x: -205, z: 105 }, DT = { x: 205, z: -105 };
{
  const pad = mesh(new THREE.BoxGeometry(84, 0.1, 84), M.concrete.clone(), SP.x, 0.05, SP.z, scene, false); pad.material.map = TEX.concrete(); pad.material.map.repeat.set(10, 10);
  const R = (o) => addRamp({ ...o, x: SP.x + o.x, z: SP.z + o.z });
  const q = [
    R({ type: 'quarter', x: -14, z: 36 - 4.3, yaw: 0, R: 4.5, len: 4.3, w: 28, deck: 3 }),
    R({ type: 'quarter', x: 14, z: -36 + 4.3, yaw: Math.PI, R: 4.5, len: 4.3, w: 28, deck: 3 }),
    R({ type: 'quarter', x: 36 - 4.3, z: -10, yaw: Math.PI / 2, R: 4, len: 3.8, w: 22, deck: 3 }),
    R({ type: 'quarter', x: -36 + 4.3, z: 10, yaw: -Math.PI / 2, R: 4, len: 3.8, w: 22, deck: 3 }),
    R({ type: 'box', x: -6, z: -4, yaw: Math.PI / 2, len: 4, deck: 6, w: 8, h: 1.4 }),
    R({ type: 'kicker', x: -24, z: -22, yaw: 0, len: 4, w: 4, h: 1.4 }),
    R({ type: 'kicker', x: 18, z: 10, yaw: -Math.PI / 2, len: 4.5, w: 4.5, h: 1.8 }),
    R({ type: 'kicker', x: 6, z: 18, yaw: Math.PI / 2, len: 5, w: 5, h: 2.2 }),
    R({ type: 'lander', x: 6 + 5 + 3.2, z: 18, yaw: Math.PI / 2, len: 7, w: 6, h: 2.0 }),
    R({ type: 'kicker', x: -20, z: 4, yaw: Math.PI, len: 3, w: 3, h: 0.9 }),
  ];
  q.forEach((o) => buildRamp(o, M.plywood, M.steel));
  // fence and benches
  for (let k = -42; k <= 42; k += 4) for (const [a, b] of [[k, -42], [k, 42], [-42, k], [42, k]]) { if (Math.abs(k) < 6 && b === 42 && a === k) continue; tube(V(SP.x + a, 0, SP.z + b), V(SP.x + a, 2, SP.z + b), 0.05, M.steel, scene, 6); }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(16, 3), new THREE.MeshBasicMaterial({ map: signTex('SEND IT PARK', '#111', '#ffcc00'), side: THREE.DoubleSide }));
  sign.position.set(SP.x, 6, SP.z - 44); scene.add(sign); tube(V(SP.x - 7, 0, SP.z - 44), V(SP.x - 7, 7.5, SP.z - 44), 0.15, M.steel, scene); tube(V(SP.x + 7, 0, SP.z - 44), V(SP.x + 7, 7.5, SP.z - 44), 0.15, M.steel, scene);
}
{
  const pad = mesh(new THREE.BoxGeometry(96, 0.1, 64), M.dirt.clone(), DT.x, 0.05, DT.z, scene, false); pad.material.map = TEX.dirt(); pad.material.map.repeat.set(12, 8);
  const dirt = std(0xffffff, { map: TEX.dirt(), roughness: 1 }); dirt.map.repeat.set(2, 2);
  for (const [x0, yaw] of [[-24, Math.PI / 2], [6, Math.PI / 2]]) { // south straight, heading east
    const k = addRamp({ type: 'kicker', x: DT.x + x0, z: DT.z - 20, yaw, len: 3.6, w: 5, h: 1.6 });
    const l = addRamp({ type: 'lander', x: DT.x + x0 + 3.6 + 4.5, z: DT.z - 20, yaw, len: 5.5, w: 6, h: 1.5 });
    buildRamp(k, dirt); buildRamp(l, dirt);
  }
  for (const [x0, yaw] of [[24, -Math.PI / 2], [-6, -Math.PI / 2]]) { // north straight, heading west
    const k = addRamp({ type: 'kicker', x: DT.x + x0, z: DT.z + 20, yaw, len: 3.6, w: 5, h: 1.6 });
    const l = addRamp({ type: 'lander', x: DT.x + x0 - 3.6 - 4.5, z: DT.z + 20, yaw, len: 5.5, w: 6, h: 1.5 });
    buildRamp(k, dirt); buildRamp(l, dirt);
  }
  // hay bales on the corners
  for (const [a, b] of [[-44, -28], [44, -28], [44, 28], [-44, 28]]) for (let k = 0; k < 3; k++) { box(1.6, 1, 1, std(0xd8b85a, { roughness: 1 }), DT.x + a + k * 1.7 * Math.sign(-a), 0.5, DT.z + b, scene); }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(16, 3), new THREE.MeshBasicMaterial({ map: signTex('DIRT KINGS', '#fff', '#5a3a1a'), side: THREE.DoubleSide }));
  sign.position.set(DT.x, 6, DT.z + 34); sign.rotation.y = Math.PI; scene.add(sign);
}

// ═══════════════════════════ bikes and riders ═══════════════════════════
const WR = 0.255;
function buildWheel(rimMat) {
  const g = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.TorusGeometry(WR - 0.03, 0.032, 10, 36), std(0x161616, { roughness: 0.9 })); tire.rotation.y = Math.PI / 2; tire.castShadow = true; g.add(tire);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(WR - 0.065, 0.012, 6, 36), rimMat); rim.rotation.y = Math.PI / 2; g.add(rim);
  const pts = []; for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2, side = i % 2 ? 0.035 : -0.035; pts.push(side, 0, 0, 0, Math.cos(a) * (WR - 0.07), Math.sin(a) * (WR - 0.07)); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.add(new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: 0x9aa0a6 })));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.1, 10), rimMat); hub.rotation.z = Math.PI / 2; g.add(hub);
  return g;
}
const SKIN = [0xe2b18c, 0xc68e64, 0x9a6844, 0x6e4a30];
function buildRider(shirt = 0xf2f2f2, skin = SKIN[1], pants = 0x2a3f6a, hair = 0x3a2616, helmet = null) {
  const shirtM = std(shirt, { roughness: 0.9 }), skinM = std(skin, { roughness: 0.7 }), pantsM = std(pants, { roughness: 0.95 }), shoeM = std(0xf4f4f4, { roughness: 0.6 });
  const cyl = (r, m) => { const x = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.92, 1, 10), m); x.castShadow = true; return x; };
  const sph = (r, m) => { const x = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), m); x.castShadow = true; return x; };
  const R = {
    g: new THREE.Group(), shirtM, skinM,
    torso: new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.36, 6, 12), shirtM), pelvis: sph(0.15, pantsM),
    neck: cyl(0.05, skinM), head: new THREE.Group(),
    thighL: cyl(0.075, pantsM), thighR: cyl(0.075, pantsM), shinL: cyl(0.058, pantsM), shinR: cyl(0.058, pantsM), kneeL: sph(0.07, pantsM), kneeR: sph(0.07, pantsM),
    footL: new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.27), shoeM), footR: new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.27), shoeM),
    uArmL: cyl(0.055, shirtM), uArmR: cyl(0.055, shirtM), fArmL: cyl(0.042, skinM), fArmR: cyl(0.042, skinM), elbL: sph(0.05, shirtM), elbR: sph(0.05, shirtM),
    handL: sph(0.045, skinM), handR: sph(0.045, skinM),
  };
  R.torso.castShadow = true;
  const face = sph(0.115, skinM); face.scale.set(0.92, 1.08, 1); R.head.add(face);
  const hairM = std(hair, { roughness: 1 }); const hm = new THREE.Mesh(new THREE.SphereGeometry(0.122, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairM); hm.rotation.x = -0.25; hm.position.set(0, 0.02, -0.01); R.head.add(hm);
  if (helmet) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), std(helmet, { roughness: 0.3, metalness: 0.2 })); h.position.y = 0.03; R.head.add(h); }
  const eyeM = new THREE.MeshBasicMaterial({ color: 0x1a1a1a }); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), eyeM); e.position.set(s * 0.04, 0.02, 0.105); R.head.add(e); }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.04, 6), skinM); nose.rotation.x = Math.PI / 2; nose.position.set(0, -0.01, 0.12); R.head.add(nose);
  for (const k of Object.keys(R)) if (R[k].isObject3D && k !== 'g') R.g.add(R[k]);
  return R;
}
// two-bone IK: returns the joint position
const _d = new THREE.Vector3(), _p = new THREE.Vector3();
function ik(a, t, l1, l2, pole, out) {
  _d.subVectors(t, a); let d = _d.length(); const max = l1 + l2 - 1e-3; if (d > max) { _d.multiplyScalar(max / d); t = a.clone().add(_d); d = max; }
  _d.normalize(); const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  _p.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
  out.copy(a).addScaledVector(_d, along).addScaledVector(_p, h); return t;
}
const _j = new THREE.Vector3();
function limb(upper, lower, jointM, a, target, l1, l2, pole) {
  const t = ik(a, target, l1, l2, pole, _j); placeTube(upper, a, _j); placeTube(lower, _j, t); jointM.position.copy(_j); return t;
}
const POLE_KNEE = V(0, 0.2, 1), POLE_ELB_L = V(-0.6, -0.3, -1), POLE_ELB_R = V(0.6, -0.3, -1);
function poseRider(R, P) { // P: {pedalL, pedalR, gripL, gripR, hip, chest, head, lean}
  const hip = P.hip, chest = P.chest;
  R.pelvis.position.copy(hip);
  placeTube(R.torso, hip.clone().lerp(chest, 0.15), chest); R.torso.scale.set(1, 1, 1);
  R.torso.position.copy(hip).lerp(chest, 0.55);
  const sh = chest.clone(); R.neck.position.copy(chest); placeTube(R.neck, chest, P.head.clone().lerp(chest, 0.45));
  R.head.position.copy(P.head);
  const hipL = hip.clone().add(V(-0.1, 0, 0)), hipR = hip.clone().add(V(0.1, 0, 0));
  const fL = limb(R.thighL, R.shinL, R.kneeL, hipL, P.pedalL, 0.46, 0.45, POLE_KNEE);
  const fR = limb(R.thighR, R.shinR, R.kneeR, hipR, P.pedalR, 0.46, 0.45, POLE_KNEE);
  R.footL.position.copy(fL).add(V(0, 0.03, 0.03)); R.footR.position.copy(fR).add(V(0, 0.03, 0.03));
  const shL = sh.clone().add(V(-0.19, -0.03, 0)), shR = sh.clone().add(V(0.19, -0.03, 0));
  const hL = limb(R.uArmL, R.fArmL, R.elbL, shL, P.gripL, 0.3, 0.29, POLE_ELB_L);
  const hR = limb(R.uArmR, R.fArmR, R.elbR, shR, P.gripR, 0.3, 0.29, POLE_ELB_R);
  R.handL.position.copy(hL); R.handR.position.copy(hR);
}
function buildBike(def, shirt) {
  const root = new THREE.Group(); // origin on the ground between the wheels, +z forward
  const body = new THREE.Group(); root.add(body);
  const frameM = def.glow ? new THREE.MeshStandardMaterial({ color: def.frame, emissive: def.frame, emissiveIntensity: 0.6, metalness: 0.3, roughness: 0.3 })
    : std(def.frame, { metalness: def.chrome ? 1 : 0.5, roughness: def.chrome ? 0.15 : 0.35 });
  const chrome = std(0xd8dde2, { metalness: 1, roughness: 0.18 }), blackM = std(0x111111, { roughness: 0.5 });
  const HT = 0.38; // head tube z
  const whip = new THREE.Group(); whip.position.set(0, 0, HT); body.add(whip); // frame + rear wheel spin around the head tube
  const fr = new THREE.Group(); fr.position.set(0, 0, -HT); whip.add(fr);
  const BB = V(0, 0.3, -0.06), SEAT = V(0, 0.6, -0.22), HTt = V(0, 0.66, HT - 0.02), HTb = V(0, 0.5, HT + 0.03), RA = V(0, WR, -0.48);
  tube(BB, HTb, 0.022, frameM, fr); tube(SEAT, HTt, 0.02, frameM, fr); tube(BB, SEAT.clone().add(V(0, 0.04, 0)), 0.02, frameM, fr);
  for (const s of [-0.055, 0.055]) { tube(BB.clone().add(V(s, 0, 0)), RA.clone().add(V(s * 1.3, 0, 0)), 0.013, frameM, fr); tube(SEAT.clone().add(V(s * 0.5, -0.02, 0)), RA.clone().add(V(s * 1.3, 0, 0)), 0.012, frameM, fr); }
  const seat = box(0.1, 0.05, 0.24, blackM, 0, 0.66, -0.24, fr); seat.rotation.x = 0.15;
  tube(SEAT, V(0, 0.66, -0.23), 0.014, chrome, fr);
  const rear = buildWheel(chrome); rear.position.copy(RA); fr.add(rear);
  const sprocket = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.01, 18), chrome); sprocket.rotation.z = Math.PI / 2; sprocket.position.set(0.07, 0.3, -0.06); fr.add(sprocket);
  const cranks = new THREE.Group(); cranks.position.copy(BB); fr.add(cranks);
  const crankL = new THREE.Group(), crankR = new THREE.Group(); cranks.add(crankL, crankR);
  box(0.02, 0.175, 0.03, chrome, -0.09, -0.0875, 0, crankL); box(0.02, 0.175, 0.03, chrome, 0.09, -0.0875, 0, crankR); crankR.rotation.x = Math.PI;
  box(0.1, 0.02, 0.07, blackM, -0.14, -0.175, 0, crankL); box(0.1, 0.02, 0.07, blackM, 0.14, -0.175, 0, crankR);
  // front end: fork, bars, front wheel (turns with steering)
  const front = new THREE.Group(); front.position.set(0, 0, HT); body.add(front);
  const FA = V(0, WR, 0.52 - HT);
  for (const s of [-0.05, 0.05]) tube(V(s, 0.5, 0.03), FA.clone().add(V(s, 0, 0)), 0.014, chrome, front);
  tube(V(0, 0.5, 0.03), V(0, 0.8, -0.03), 0.02, chrome, front);
  tube(V(-0.34, 0.92, -0.06), V(0.34, 0.92, -0.06), 0.013, chrome, front);
  tube(V(-0.13, 0.8, -0.03), V(-0.15, 0.92, -0.06), 0.012, chrome, front); tube(V(0.13, 0.8, -0.03), V(0.15, 0.92, -0.06), 0.012, chrome, front);
  tube(V(-0.13, 0.8, -0.03), V(0.13, 0.8, -0.03), 0.012, chrome, front);
  for (const s of [-1, 1]) { const gr = mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.12, 8), blackM, s * 0.3, 0.92, -0.06, front); gr.rotation.z = Math.PI / 2; }
  const fw = buildWheel(chrome); fw.position.copy(FA); front.add(fw);
  const rider = buildRider(shirt); root.add(rider.g);
  return { root, body, whip, front, rear, fw, cranks, crankL, crankR, rider, frameM, def, crank: 0 };
}
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3();
function animateBike(b, { speed = 0, steer = 0, air = false, noHand = 0, whipOff = 0, dt = 0.016, crouch = 0, lean = 0 }) {
  b.rear.rotation.x += speed / WR * dt; b.fw.rotation.x += speed / WR * dt;
  if (!air || Math.abs(speed) > 0.1) b.crank += (air ? 0 : speed) * dt * 1.8;
  b.cranks.rotation.x = b.crank;
  b.front.rotation.y = steer * 0.5;
  const R = b.rider;
  // pedal positions in bike space (they live inside the whip group, so compute from crank angle)
  const ca = b.crank, BBy = 0.3, BBz = -0.06;
  const pedal = (side, ang) => V(side * 0.14, BBy - Math.cos(ang) * 0.175, BBz - Math.sin(ang) * 0.175);
  let pL = pedal(-1, ca), pR = pedal(1, ca + Math.PI);
  if (whipOff) { pL = V(-0.32, 0.55, -0.1); pR = V(0.32, 0.55, -0.1); }
  const bob = air ? 0 : Math.sin(ca) * 0.015;
  const hip = V(0, 0.98 - crouch * 0.18 + bob, -0.2 + crouch * 0.05);
  const chest = V(lean * 0.08, 1.42 - crouch * 0.22, 0.06 + crouch * 0.06);
  const head = chest.clone().add(V(0, 0.27, 0.08));
  const steerY = steer * 0.5, cs = Math.cos(steerY), sn = Math.sin(steerY);
  const grip = (s) => { const lx = s * 0.3, lz = -0.06; return V(lx * cs + lz * sn, 0.92, 0.38 - lx * sn + lz * cs); };
  let gL = grip(-1), gR = grip(1);
  if (noHand) { gL = V(-0.75, 1.35, -0.05).lerp(gL, 1 - noHand); gR = V(0.75, 1.35, -0.05).lerp(gR, 1 - noHand); }
  poseRider(R, { pedalL: pL, pedalR: pR, gripL: gL, gripR: gR, hip, chest, head });
  R.head.rotation.set(0.15, 0, 0);
}

// ═══════════════════════════ cars ═══════════════════════════
function buildCar(def, police = false) {
  const root = new THREE.Group(), prof = PROFILES[police ? 'police' : def.shape];
  const shape = new THREE.Shape(); prof.forEach(([z, y], i) => (i ? shape.lineTo(z, y) : shape.moveTo(z, y)));
  const W = def.shape === 'pickup' ? 1.95 : 1.85;
  const geo = new THREE.ExtrudeGeometry(shape, { depth: W - 0.16, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 4, curveSegments: 4 });
  geo.rotateY(-Math.PI / 2); geo.translate((W - 0.16) / 2, 0, 0); // profile z → world z, extrude along x
  const paint = new THREE.MeshPhysicalMaterial({ color: police ? 0xf2f2f2 : def.paint, metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 });
  const body = new THREE.Mesh(geo, paint); body.castShadow = body.receiveShadow = true; root.add(body);
  // glass: a slightly inset copy of the cabin
  const top = prof.filter(([, y]) => y > 0.95); if (top.length >= 2) {
    const zs = top.map((p) => p[0]), zmin = Math.min(...zs), zmax = Math.max(...zs), ymax = Math.max(...top.map((p) => p[1]));
    const gs = new THREE.Shape(); gs.moveTo(zmin + 0.12, 0.98); gs.lineTo(zmax - 0.1, 0.98); gs.lineTo(zmax - 0.42, ymax - 0.06); gs.lineTo(zmin + 0.42, ymax - 0.06); gs.lineTo(zmin + 0.12, 0.98);
    const gg = new THREE.ExtrudeGeometry(gs, { depth: W + 0.005, bevelEnabled: false }); gg.rotateY(-Math.PI / 2); gg.translate((W + 0.005) / 2, 0, 0);
    const glass = new THREE.Mesh(gg, new THREE.MeshPhysicalMaterial({ color: 0x0c1218, metalness: 0.2, roughness: 0.05, clearcoat: 1 })); root.add(glass);
  }
  if (police) { // black lower doors and the light bar
    const lower = new THREE.Mesh(new THREE.BoxGeometry(W + 0.02, 0.4, 2.6), std(0x111111, { roughness: 0.4, metalness: 0.4 })); lower.position.set(0, 0.62, -0.1); root.add(lower);
    const red = new THREE.MeshBasicMaterial({ color: 0xff1a1a }), blue = new THREE.MeshBasicMaterial({ color: 0x1a4dff });
    root.userData.lights = [box(0.5, 0.13, 0.24, red, -0.3, 1.5, -0.3, root, false), box(0.5, 0.13, 0.24, blue, 0.3, 1.5, -0.3, root, false)];
  }
  const wheels = [], len = prof[prof.length - 2][0], back = prof[0][0];
  const tireM = std(0x111111, { roughness: 0.85 }), rimM = std(0xc8ccd0, { metalness: 1, roughness: 0.2 });
  for (const [x, z] of [[-W / 2, len - 0.75], [W / 2, len - 0.75], [-W / 2, back + 0.75], [W / 2, back + 0.75]]) {
    const w = new THREE.Group(); w.position.set(x, 0.36, z); root.add(w);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 20), tireM); t.rotation.z = Math.PI / 2; t.castShadow = true; w.add(t);
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.27, 10), rimM); r.rotation.z = Math.PI / 2; w.add(r);
    wheels.push(w);
  }
  const hl = new THREE.MeshBasicMaterial({ color: 0xfffbe8 }), tl = new THREE.MeshBasicMaterial({ color: 0xcc1010 });
  const fy = prof[prof.length - 3][1] - 0.15;
  box(0.4, 0.12, 0.05, hl, -0.6, fy, len + 0.06, root, false); box(0.4, 0.12, 0.05, hl, 0.6, fy, len + 0.06, root, false);
  box(0.4, 0.12, 0.05, tl, -0.6, prof[1][1] - 0.12, back - 0.1, root, false); box(0.4, 0.12, 0.05, tl, 0.6, prof[1][1] - 0.12, back - 0.1, root, false);
  return { root, wheels, def, paint };
}

// ═══════════════════════════ save data ═══════════════════════════
const SAVE = 'send-it-save-v1';
const fresh = () => ({ money: 250, bikes: ['street'], cars: [], ride: { kind: 'bike', id: 'street' }, sponsors: [], wins: 0, raceWins: {}, backflip: false, shirt: 0xf2f2f2, robberies: 0, best: 0 });
let S = fresh();
function save() { try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch (e) {} }
function load() { try { const s = JSON.parse(localStorage.getItem(SAVE) || 'null'); return s ? { ...fresh(), ...s } : null; } catch (e) { return null; } }
const bonus = () => 1 + S.sponsors.reduce((a, id) => a + (SPONSORS.find((s) => s.id === id).bonus || 0), 0);

// ═══════════════════════════ the player's ride ═══════════════════════════
const P = { x: 0, y: 0, z: -streetC(1) + 10, yaw: Math.PI, speed: 0, vy: 0, air: false, lastVy: 0, hz: 0, steer: 0,
  spin: 0, flip: 0, whip: 0, whipGoal: 0, noHand: 0, vert: false, airT: 0, crash: 0, crouch: 0, pitch: 0, roll: 0, hop: false, trickPts: 0 };
let ride = null; // {kind, def, model}
function setRide(kind, id) {
  if (ride) scene.remove(ride.model.root);
  const def = (kind === 'bike' ? BIKES : CARS).find((d) => d.id === id);
  const model = kind === 'bike' ? buildBike(def, S.shirt) : buildCar(def);
  model.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  scene.add(model.root); ride = { kind, def, model }; S.ride = { kind, id }; save(); hud();
}
function rideDef() { return ride.def; }

// ═══════════════════════════ sound (all made in code) ═══════════════════════════
let AC = null, roll = null, rollGain = null, siren = null, sirenGain = null;
function audio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  // tyre / engine hum
  const buf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  roll = AC.createBufferSource(); roll.buffer = buf; roll.loop = true; const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; rollGain = AC.createGain(); rollGain.gain.value = 0; roll.connect(f).connect(rollGain).connect(AC.destination); roll.start(); roll.filter = f;
  siren = AC.createOscillator(); siren.type = 'triangle'; sirenGain = AC.createGain(); sirenGain.gain.value = 0; siren.connect(sirenGain).connect(AC.destination); siren.start();
}
function tone(freq, dur, type = 'sine', vol = 0.15, slide = 0) {
  if (!AC) return; const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = freq;
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), AC.currentTime + dur);
  g.gain.setValueAtTime(vol, AC.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + dur); o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + dur);
}
const sfx = {
  land: () => tone(90, 0.15, 'sine', 0.3, -40), cash: () => { tone(1320, 0.08, 'square', 0.06); setTimeout(() => tone(1760, 0.14, 'square', 0.06), 70); },
  bail: () => { tone(160, 0.3, 'sawtooth', 0.15, -100); }, beep: (f = 660) => tone(f, 0.15, 'square', 0.1), go: () => tone(990, 0.4, 'square', 0.12),
  win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.15), i * 110)),
  crash: () => tone(70, 0.3, 'sawtooth', 0.2, -30),
};

// ═══════════════════════════ HUD ═══════════════════════════
const fmt = (n) => '$' + Math.round(n).toLocaleString('en-US');
function hud() {
  $('money').innerHTML = `${fmt(S.money)}<small>${S.sponsors.length ? S.sponsors.map((id) => SPONSORS.find((s) => s.id === id).name.split(' ')[0]).join(' · ') : 'NO SPONSOR YET'}</small>`;
  const w = $('wanted'); w.classList.toggle('hide', !G.wanted); w.textContent = '★'.repeat(G.wanted) + '☆'.repeat(Math.max(0, 3 - G.wanted));
  const b = $('bag'); b.classList.toggle('hide', !G.bag); b.textContent = `💰 ${fmt(G.bag)} in the bag · get it to your garage`;
}
function feed(t) { const d = document.createElement('div'); d.textContent = t; $('feed').appendChild(d); setTimeout(() => d.remove(), 3000); }
function banner(t, sub = '', ms = 2200, color = '#fff') { const b = $('banner'); b.innerHTML = `${t}${sub ? `<small>${sub}</small>` : ''}`; b.style.color = color; b.style.opacity = 1; clearTimeout(banner.h); banner.h = setTimeout(() => (b.style.opacity = 0), ms); }
function trickPop(pts, name, bail = false) {
  const t = $('trick'); $('tPts').textContent = bail ? 'BAIL' : pts; $('tNm').textContent = name; t.classList.toggle('bail', bail); t.classList.remove('hide');
  clearTimeout(trickPop.h); trickPop.h = setTimeout(() => t.classList.add('hide'), 1800);
}
function earn(n, why) { S.money += n; if (why) feed(`+${fmt(n)} ${why}`); sfx.cash(); hud(); save(); }

// ═══════════════════════════ game state ═══════════════════════════
const G = { mode: 'title', cam: 0, wanted: 0, bag: 0, race: null, talk: null, menu: false, hold: 0, bankCd: 0, heat: 0, busted: 0, camDrag: 0 };
const CAMS = ['CHASE', 'FIRST PERSON', 'SIDE', 'FAR'];

// ═══════════════════════════ races ═══════════════════════════
const circle = (r, n, a0 = 0) => Array.from({ length: n }, (_, i) => [Math.cos(a0 + i / n * Math.PI * 2) * r, Math.sin(a0 + i / n * Math.PI * 2) * r]);
const s1 = streetC(1), s4 = streetC(4), s2 = streetC(2), s3 = streetC(3);
const RACES = [
  { id: 'downtown', name: 'Downtown Dash', prize: [600, 300, 150], laps: 1, ai: [11.2, 11.6, 12.0], start: [streetC(3), s1],
    path: [[streetC(3), s1], [s4, s1], [s4, s3], [s2, s3], [s2, s4], [s1 + 0.01, s4], [s1, s1], [streetC(3), s1]] },
  { id: 'dirt', name: 'Dirt Kings', prize: [1200, 600, 300], laps: 2, ai: [12.0, 12.5, 13.0], start: [DT.x - 38, DT.z - 20],
    path: [[DT.x - 38, DT.z - 20], [DT.x + 38, DT.z - 20], [DT.x + 40, DT.z + 20], [DT.x - 38, DT.z + 20], [DT.x - 40, DT.z - 18]] },
  { id: 'coast', name: 'Coastline Sprint', prize: [2500, 1200, 600], laps: 1, ai: [14.0, 14.6, 15.2], start: [FLAT_R - 12, 0],
    path: [...circle(FLAT_R - 12, 24), [FLAT_R - 12, 0.01]] },
  { id: 'jam', name: 'Park Jam', jam: true, time: 60, targets: [[3000, 600], [7000, 1500]], start: [SP.x, SP.z - 20] },
];
RACES.forEach((r) => {
  if (!r.path) return;
  r.cum = [0]; for (let i = 1; i < r.path.length; i++) r.cum.push(r.cum[i - 1] + Math.hypot(r.path[i][0] - r.path[i - 1][0], r.path[i][1] - r.path[i - 1][1]));
  r.len = r.cum[r.cum.length - 1];
});
function pathAt(r, s) {
  s = ((s % r.len) + r.len) % r.len;
  for (let i = 1; i < r.path.length; i++) if (s <= r.cum[i]) { const t = (s - r.cum[i - 1]) / (r.cum[i] - r.cum[i - 1]), a = r.path[i - 1], b = r.path[i]; return { x: lerp(a[0], b[0], t), z: lerp(a[1], b[1], t), yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) }; }
  return { x: r.path[0][0], z: r.path[0][1], yaw: 0 };
}
RACES.forEach((r) => spots.push({ kind: 'race', race: r, x: r.start[0] + (r.jam ? 0 : 0), z: r.start[1], label: r.name, color: '#ffcc00' }));

const AI_LOOK = [[0xe63946, 0xffd166, 'Dash'], [0x2a9d8f, 0x264653, 'Kai'], [0x6a4c93, 0xf4a261, 'Nova']];
const aiRiders = AI_LOOK.map(([shirt, frame, name]) => {
  const b = buildBike({ frame, chrome: false }, shirt); b.root.visible = false; scene.add(b.root);
  const tag = label(name, '#fff', 0.6); tag.position.y = 2.3; b.root.add(tag); return { b, name, s: 0, done: 0 };
});
const gates = new THREE.Group(); scene.add(gates);
function makeGate(x, z, yaw, last) {
  const g = new THREE.Group(); g.position.set(x, H(x, z), z); g.rotation.y = yaw;
  const m = new THREE.MeshStandardMaterial({ color: last ? 0xffffff : 0xffcc00, emissive: last ? 0x444444 : 0x553c00, roughness: 0.4 });
  tube(V(-6, 0, 0), V(-6, 5, 0), 0.18, m, g); tube(V(6, 0, 0), V(6, 5, 0), 0.18, m, g);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(12.4, 1.2), new THREE.MeshBasicMaterial({ map: signTex(last ? 'FINISH' : 'CHECKPOINT', last ? '#111' : '#111', last ? '#fff' : '#ffcc00', 1024, 100), side: THREE.DoubleSide })); top.position.y = 5; top.rotation.y = Math.PI; g.add(top);
  gates.add(g); return g;
}
function startRace(r) {
  if (G.wanted) return banner('Lose the cops first', '', 1600, '#ffcc00');
  closeTalk();
  const st = r.jam ? { x: r.start[0], z: r.start[1], yaw: 0 } : pathAt(r, 0.5);
  P.x = st.x; P.z = st.z; P.y = H(st.x, st.z); P.yaw = r.jam ? 0 : st.yaw; P.speed = 0; P.air = false; P.crash = 0; G.camDrag = 0;
  if (ride.kind !== 'bike') setRide('bike', S.bikes.includes(S.ride.id) ? S.ride.id : (S.bikes[S.bikes.length - 1] || 'street'));
  G.race = { r, t: -3, cp: 1, lap: 0, done: false, score: 0, beeps: 3 };
  gates.clear();
  if (!r.jam) {
    const sx = Math.cos(P.yaw), sz = -Math.sin(P.yaw);
    aiRiders.forEach((a, i) => { a.s = 0.5 - (i + 1) * 0.01; a.done = 0; a.y = undefined; a.vy = 0; a.side = (i - 1) * 2.6 + (i >= 1 ? 2.6 : 0); a.b.root.visible = true; a.off = [-3, 3, -1.5][i]; });
    showGate();
  }
  $('race').classList.remove('hide'); banner('3', r.name, 900, '#ffcc00'); sfx.beep();
}
function showGate() {
  gates.clear(); const R = G.race, r = R.r;
  const idx = R.cp, p = r.path[idx % r.path.length], q = r.path[(idx + r.path.length - 1) % r.path.length];
  const last = R.lap === r.laps - 1 && idx === r.path.length - 1;
  makeGate(p[0], p[1], Math.atan2(p[0] - q[0], p[1] - q[1]), last);
}
function endRace(place) {
  const R = G.race, r = R.r; R.done = true;
  aiRiders.forEach((a) => (a.b.root.visible = false)); gates.clear(); $('arrow').classList.add('hide');
  if (r.jam) {
    const won = r.targets.filter(([need]) => R.score >= need).pop();
    if (won) { const pay = Math.round(won[1] * bonus()); earn(pay, `${r.name} prize`); banner('JAM COMPLETE', `${R.score} points · ${fmt(pay)}`, 3500, '#7dff7a'); S.wins++; S.raceWins[r.id] = true; sfx.win(); }
    else banner('TIME', `${R.score} points. Need ${r.targets[0][0]} to place.`, 3500, '#ffcc00');
  } else {
    const pay = Math.round(r.prize[place - 1] * bonus() || 0);
    const names = ['1ST', '2ND', '3RD', '4TH'];
    if (pay) earn(pay, `${r.name}, ${names[place - 1]} place`);
    if (place === 1) { S.wins++; S.raceWins[r.id] = true; sfx.win(); }
    banner(`${names[place - 1]} PLACE`, pay ? `${fmt(pay)}${bonus() > 1 ? ' (with sponsor bonus)' : ''}` : 'No prize this time. Upgrade and come back.', 3500, place === 1 ? '#7dff7a' : '#fff');
  }
  save(); setTimeout(() => { G.race = null; $('race').classList.add('hide'); }, 300);
}
function updateRace(dt) {
  const R = G.race; if (!R || R.done) return; const r = R.r;
  const prevT = R.t; R.t += dt;
  if (R.t < 0) { // countdown: freeze the rider
    P.speed = 0; if (Math.ceil(R.t) !== Math.ceil(prevT)) { banner(String(Math.ceil(-R.t) || 'GO'), r.name, 800, '#ffcc00'); sfx.beep(); }
    if (r.jam) $('race').innerHTML = `<b>${r.time}</b><br>PARK JAM · land tricks`; return;
  }
  if (prevT < 0) { banner('GO!', '', 700, '#7dff7a'); sfx.go(); }
  if (r.jam) {
    const left = Math.max(0, r.time - R.t); $('race').innerHTML = `<b>${Math.ceil(left)}</b>s · ${R.score} pts<br>${r.targets.map(([n, p]) => `${n} → ${fmt(p)}`).join(' · ')}`;
    if (left <= 0) endRace(1); return;
  }
  // checkpoints
  const p = r.path[R.cp];
  if (Math.hypot(P.x - p[0], P.z - p[1]) < 9) {
    sfx.beep(880); R.cp++;
    if (R.cp >= r.path.length) { R.lap++; R.cp = 1; if (R.lap >= r.laps) { const place = 1 + aiRiders.filter((a) => a.done).length; return endRace(place); } feed(`Lap ${R.lap + 1}/${r.laps}`); }
    showGate();
  }
  // AI riders: follow the path, a little rubber band so it stays close
  const playerS = R.lap * r.len + r.cum[R.cp - 1] + (r.cum[R.cp] - r.cum[R.cp - 1]) - Math.hypot(P.x - p[0], P.z - p[1]);
  aiRiders.forEach((a, i) => {
    if (a.done) return;
    const gap = clamp((playerS - a.s) / 40, -1, 1), sp = r.ai[i] * (1 + 0.12 * gap) * (R.t < 1.2 ? R.t / 1.2 : 1);
    a.s += sp * dt;
    if (a.s >= r.len * r.laps) { a.done = R.t; feed(`${a.name} finished`); }
    const q = pathAt(r, a.s), nx = q.x + Math.cos(q.yaw) * a.off, nz = q.z - Math.sin(q.yaw) * a.off;
    const gy = H(nx, nz); a.vy = a.vy || 0; a.y = a.y === undefined ? gy : a.y;
    if (gy >= a.y - 0.05) { a.vy = Math.max(0, (gy - a.y) / dt); a.y = gy; } else { a.vy -= G_ACC * dt; a.y = Math.max(gy, a.y + a.vy * dt); }
    a.b.root.position.set(nx, a.y, nz); a.b.root.rotation.y = lerp(a.b.root.rotation.y, a.b.root.rotation.y + wrap(q.yaw - a.b.root.rotation.y), Math.min(1, dt * 6));
    animateBike(a.b, { speed: sp, dt, steer: 0, crouch: 0.2 });
  });
  const ahead = aiRiders.filter((a) => a.done || a.s > playerS).length;
  $('race').innerHTML = `<b>${['1ST', '2ND', '3RD', '4TH'][ahead]}</b> · ${r.name}${r.laps > 1 ? ` · lap ${R.lap + 1}/${r.laps}` : ''}<br>${R.t.toFixed(1)}s`;
  // arrow to next gate
  const ang = Math.atan2(p[0] - P.x, p[1] - P.z) - camYaw(); const a = $('arrow'); a.classList.remove('hide'); a.style.transform = `rotate(${-ang}rad)`;
}

// ═══════════════════════════ people: fans and sponsors ═══════════════════════════
const people = [];
function buildPerson(shirt, skin) {
  const R = buildRider(shirt, skin, pick([0x2a3f6a, 0x333333, 0x5a4a3a, 0x7a7a7a]), pick([0x2a1a10, 0x6a4a2a, 0x111111, 0xd8b060]));
  poseRider(R, { pedalL: V(-0.12, 0.02, 0), pedalR: V(0.12, 0.02, 0), hip: V(0, 0.92, 0), chest: V(0, 1.42, 0), head: V(0, 1.7, 0.02), gripL: V(-0.24, 0.85, 0.08), gripR: V(0.24, 0.85, 0.08) });
  return R;
}
function addPerson(kind, x, z, yaw, data) {
  const R = buildPerson(data.shirt || pick([0xd62828, 0x2a9d8f, 0xf4a261, 0x457b9d, 0xffffff, 0x8338ec]), pick(SKIN));
  R.g.position.set(x, H(x, z), z); R.g.rotation.y = yaw; scene.add(R.g);
  const tag = label(data.tag, data.tagColor || '#fff', 0.7); tag.position.y = 2.25; R.g.add(tag);
  const p = { kind, x, z, R, ...data, cd: 0 }; people.push(p);
  spots.push({ kind, person: p, x, z, label: data.tag, color: data.tagColor || '#fff', r: 3 });
}
SPONSORS.forEach((s, i) => {
  const where = [[SP.x + 30, SP.z - 34], [DT.x + 44, DT.z], [streetC(2) + 4, blockC(1) - 6]][i];
  addPerson('sponsor', where[0], where[1], Math.PI / 2, { sponsor: s, tag: `★ ${s.name}`, tagColor: s.color, shirt: parseInt(s.color.slice(1), 16) });
});
FAN_LINES.forEach(([name, line], i) => {
  const bi = [0, 1, 3, 4, 1, 3][i], bj = [1, 3, 0, 2, 4, 3][i];
  addPerson('fan', blockC(bi) + BLOCK / 2 - 0.8, blockC(bj) + rnd(-12, 12), -Math.PI / 2, { name, line, tag: `${name} 💬` });
});
function talkTo(p) {
  if (p.kind === 'fan') {
    if (p.cd > 0) return openTalk(p.name, "Already gave you something. Go win a race!");
    const amt = Math.round(rnd(30, 120) / 5) * 5; p.cd = 150; openTalk(p.name, `${p.line} (+${fmt(amt)})`); earn(amt, `from ${p.name}`);
  } else {
    const s = p.sponsor;
    if (S.sponsors.includes(s.id)) return openTalk(s.name, "You're on the team. Keep winning, we're watching.");
    if (s.ok(S)) {
      S.sponsors.push(s.id); earn(s.cash, `${s.name} signing bonus`);
      if (s.id === 'summit' && !S.bikes.includes('summit')) S.bikes.push('summit');
      openTalk(s.name, s.line); banner('SPONSORED!', s.name, 3000, s.color); sfx.win(); save();
    } else openTalk(s.name, `Want a sponsor? ${s.need} Then come see me.`);
  }
}
function openTalk(who, text) { const t = $('talk'); t.innerHTML = `<b>${who}</b>${text}`; t.classList.remove('hide'); G.talk = 4.5; }
function closeTalk() { $('talk').classList.add('hide'); G.talk = null; }

// ═══════════════════════════ the bank and the cops ═══════════════════════════
const cops = [];
function spawnCop() {
  for (let k = 0; k < 40; k++) {
    const a = rnd(0, Math.PI * 2), d = rnd(55, 85), x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d;
    if (blocked(x, z, 2)) continue;
    const c = buildCar({ shape: 'police' }, true); c.root.position.set(x, H(x, z), z); scene.add(c.root);
    cops.push({ c, x, z, yaw: Math.atan2(P.x - x, P.z - z), speed: 0, stuck: 0, close: 0 }); return;
  }
}
function clearCops() { cops.forEach((c) => scene.remove(c.c.root)); cops.length = 0; }
function robBank() {
  G.bag += 2500 + Math.min(4, S.robberies) * 500; S.robberies++; G.wanted = 3; G.heat = 0; G.bankCd = 120;
  banner('VAULT CRACKED', 'The cops are coming. Get the cash to your garage!', 3000, '#7dff7a'); sfx.win();
  for (let i = 0; i < 3; i++) spawnCop(); hud(); save();
}
function updateCops(dt) {
  if (!G.wanted) { if (cops.length) clearCops(); if (sirenGain) sirenGain.gain.value = 0; return; }
  const want = G.wanted + 1; if (cops.length < want && Math.random() < dt * 0.4) spawnCop();
  const pTop = ride.kind === 'bike' ? rideDef().top : rideDef().top;
  let nearest = 1e9;
  for (const c of cops) {
    const dx = P.x - c.x, dz = P.z - c.z, d = Math.hypot(dx, dz); nearest = Math.min(nearest, d);
    const want = Math.atan2(dx, dz); c.yaw += clamp(wrap(want - c.yaw), -1, 1) * dt * 2.2;
    const vmax = ride.kind === 'bike' ? Math.max(15, pTop * 1.08) : Math.min(34, pTop * 0.92);
    c.speed = lerp(c.speed, d < 8 ? Math.min(vmax, d * 1.5) : vmax, dt * 1.5);
    const nx = c.x + Math.sin(c.yaw) * c.speed * dt, nz = c.z + Math.cos(c.yaw) * c.speed * dt;
    if (!blocked(nx, nz, 1.4)) { c.x = nx; c.z = nz; c.stuck = 0; }
    else { c.stuck += dt; c.yaw += (Math.random() < 0.5 ? 1 : -1) * dt * 3; c.speed *= 0.5; if (c.stuck > 2.5) { scene.remove(c.c.root); c.dead = true; } }
    c.c.root.position.set(c.x, H(c.x, c.z), c.z); c.c.root.rotation.y = c.yaw;
    c.c.wheels.forEach((w) => (w.children[0].rotation.x += c.speed * dt / 0.36));
    const flash = Math.floor(performance.now() / 180) % 2; c.c.root.userData.lights[0].visible = !!flash; c.c.root.userData.lights[1].visible = !flash;
    // busted?
    if (d < 3.4) { c.close += dt; if (c.close > 0.9) return busted(); } else c.close = 0;
  }
  for (let i = cops.length - 1; i >= 0; i--) if (cops[i].dead) cops.splice(i, 1);
  if (sirenGain) { sirenGain.gain.value = clamp(0.06 * (1 - nearest / 120), 0, 0.06); siren.frequency.value = 700 + Math.sin(performance.now() / 300) * 200; }
  // lose them: get far away for a while
  if (nearest > 75) { G.heat += dt; if (G.heat > 9) { G.wanted--; G.heat = 0; feed(G.wanted ? 'The cops are losing you…' : 'You lost the cops!'); if (!G.wanted) { banner('LOST THEM', G.bag ? 'Now get the cash to your garage' : '', 2200, '#7dff7a'); } hud(); } }
  else G.heat = Math.max(0, G.heat - dt * 0.5);
}
function busted() {
  const fine = Math.min(S.money, 200);
  banner('BUSTED', G.bag ? `The cash went back to the bank. Fine: ${fmt(fine)}` : `Fine: ${fmt(fine)}`, 3000, '#ff5a5a');
  S.money -= fine; G.bag = 0; G.wanted = 0; G.heat = 0; clearCops(); P.speed = 0; sfx.crash(); hud(); save();
}

// ═══════════════════════════ menus: garage, bike shop, car dealer ═══════════════════════════
function openMenu(title, sub, items) {
  G.menu = true; $('mTitle').textContent = title; $('mSub').innerHTML = sub; const box = $('mItems'); box.innerHTML = '';
  items.forEach((it) => {
    const d = document.createElement('div'); d.className = 'it';
    d.innerHTML = `<div class="sw" style="background:${it.swatch}"></div><div><div class="nm">${it.name}</div><div class="st">${it.stats}</div></div>`;
    const bt = document.createElement('div'); bt.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end';
    it.buttons.forEach((b) => { const e = document.createElement('button'); e.className = 'sbtn' + (b.on ? ' on' : ''); e.textContent = b.label; e.disabled = !!b.disabled; e.onclick = () => { b.fn(); }; bt.appendChild(e); });
    d.appendChild(bt); box.appendChild(d);
  });
  $('menu').classList.remove('hide'); document.exitPointerLock && document.exitPointerLock();
}
function closeMenu() { $('menu').classList.add('hide'); G.menu = false; }
$('mClose').onclick = closeMenu;
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const bikeStats = (b) => `Speed ${Math.round(b.top * 3.6)} km/h · Jump ${b.hop.toFixed(1)} · Spin ${b.spin.toFixed(1)}`;
const carStats = (c) => `Top speed ${Math.round(c.top * 3.6)} km/h · Accel ${c.accel}`;
function garageMenu() {
  if (G.bag) { const b = G.bag; G.bag = 0; earn(b, 'stashed at the garage'); banner('CASH STASHED', fmt(b), 2500, '#7dff7a'); G.wanted = 0; clearCops(); hud(); }
  const items = [];
  S.bikes.forEach((id) => { const b = BIKES.find((x) => x.id === id); items.push({ swatch: hex(b.frame), name: '🚲 ' + b.name, stats: bikeStats(b), buttons: [{ label: S.ride.id === id ? 'Riding' : 'Ride', on: S.ride.id === id, fn: () => { setRide('bike', id); garageMenu(); } }] }); });
  S.cars.forEach((id) => { const c = CARS.find((x) => x.id === id); items.push({ swatch: hex(c.paint), name: '🚗 ' + c.name, stats: carStats(c), buttons: [{ label: S.ride.id === id ? 'Driving' : 'Drive', on: S.ride.id === id, fn: () => { setRide('car', id); garageMenu(); } }] }); });
  const shirts = [[0xf2f2f2, 'White tee'], [0x111111, 'Black tee'], [0xd62828, 'Red tee'], ...S.sponsors.map((id) => { const s = SPONSORS.find((x) => x.id === id); return [parseInt(s.color.slice(1), 16), `${s.name} jersey`]; })];
  items.push({ swatch: 'linear-gradient(90deg,' + shirts.map((s) => hex(s[0])).join(',') + ')', name: '👕 Your shirt', stats: 'Sponsors give you their jersey.', buttons: shirts.map(([c, n]) => ({ label: n, on: S.shirt === c, fn: () => { S.shirt = c; save(); if (ride.kind === 'bike') setRide('bike', S.ride.id); garageMenu(); } })) });
  openMenu('HOME GARAGE', `Pick your ride. You have <b>${fmt(S.money)}</b>. Race wins: ${S.wins}.`, items);
}
function bikeShop() {
  openMenu('SPOKES BIKES', `"Best bikes in the city." You have <b>${fmt(S.money)}</b>.`, BIKES.filter((b) => b.price >= 0).map((b) => {
    const own = S.bikes.includes(b.id);
    return { swatch: hex(b.frame), name: b.name, stats: bikeStats(b), buttons: [own ? { label: S.ride.id === b.id ? 'Riding' : 'Ride it', on: S.ride.id === b.id, fn: () => { setRide('bike', b.id); bikeShop(); } } : { label: `Buy ${fmt(b.price)}`, disabled: S.money < b.price, fn: () => { S.money -= b.price; S.bikes.push(b.id); setRide('bike', b.id); sfx.win(); save(); bikeShop(); } }] };
  }).concat([{ swatch: hex(0x8a5cff), name: 'Summit Pro', stats: bikeStats(BIKES[5]) + ' · not for sale: a sponsor gives it to you', buttons: [S.bikes.includes('summit') ? { label: S.ride.id === 'summit' ? 'Riding' : 'Ride it', on: S.ride.id === 'summit', fn: () => { setRide('bike', 'summit'); bikeShop(); } } : { label: 'Sponsor only', disabled: true, fn: () => {} }] }]));
}
function dealer() {
  openMenu('VELOCITY MOTORS', `Cars are fast but can't do tricks or enter races. You have <b>${fmt(S.money)}</b>.`, CARS.map((c) => {
    const own = S.cars.includes(c.id);
    return { swatch: hex(c.paint), name: c.name, stats: carStats(c), buttons: [own ? { label: S.ride.id === c.id ? 'Driving' : 'Drive it', on: S.ride.id === c.id, fn: () => { setRide('car', c.id); dealer(); } } : { label: `Buy ${fmt(c.price)}`, disabled: S.money < c.price, fn: () => { S.money -= c.price; S.cars.push(c.id); setRide('car', c.id); sfx.win(); save(); dealer(); } }] };
  }));
}

// interaction markers
const markers = [];
for (const sp of spots) {
  if (sp.kind === 'fan' || sp.kind === 'sponsor') continue;
  const col = new THREE.Color(sp.color);
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.6, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(sp.x, H(sp.x, sp.z) + 0.12, sp.z); scene.add(ring);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 14, 24, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }));
  beam.position.set(sp.x, 7, sp.z); scene.add(beam);
  const t = label(sp.label, sp.color, 1.1); t.position.set(sp.x, 4.2, sp.z); scene.add(t);
  markers.push({ ring, beam, sp });
}
function nearSpot() { let best = null, bd = 1e9; for (const s of spots) { const d = Math.hypot(P.x - s.x, P.z - s.z); if (d < (s.r || 3.5) && d < bd) { best = s; bd = d; } } return best; }
function use() {
  if (G.mode !== 'play' || G.menu) return;
  if (G.talk) return closeTalk();
  const s = nearSpot(); if (!s) return;
  if (G.race && s.kind !== 'race') return;
  if (s.kind === 'garage') garageMenu();
  else if (s.kind === 'bikeshop') bikeShop();
  else if (s.kind === 'dealer') dealer();
  else if (s.kind === 'race') { if (!G.race) startRace(s.race); }
  else if (s.kind === 'fan' || s.kind === 'sponsor') talkTo(s.person);
}

// ═══════════════════════════ input ═══════════════════════════
const keys = new Set();
addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  const k = e.key.toLowerCase(); if (!e.repeat) keys.add(k);
  if (G.mode !== 'play') return;
  if (e.key === 'Escape') { if (G.menu) closeMenu(); else pause(); return; }
  if (G.menu) return;
  if (k === 'c') cycleCam();
  if (k === 'e') use();
  if (k === ' ') jump();
  if (k === 'z') tailwhip();
  if (k === 'r') resetRide();
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
$('camBtn').onclick = () => cycleCam();
// drag the mouse to look around the rider
let drag = null;
canvas.addEventListener('pointerdown', (e) => { if (!TOUCH) { drag = e.clientX; audio(); } });
addEventListener('pointerup', () => (drag = null));
addEventListener('pointermove', (e) => { if (drag !== null) { G.camDrag += (e.clientX - drag) * 0.006; drag = e.clientX; } });
const stick = { x: 0, y: 0, id: null }, touchBtn = { flip: false, whip: false };
if (TOUCH) {
  $('keys').innerHTML = 'Left stick: ride and steer (in the air: spin)<br><b>JUMP</b> to hop · hold <b>FLIP</b> in the air for a backflip · <b>WHIP</b> for a tailwhip<br><b>E</b> to talk, race, shop · 📷 changes the camera';
  const st = $('stick'), nub = $('nub');
  const mv = (t) => { const r = st.getBoundingClientRect(); let dx = t.clientX - r.left - r.width / 2, dy = t.clientY - r.top - r.height / 2; const m = Math.hypot(dx, dy), mx = 55; if (m > mx) { dx *= mx / m; dy *= mx / m; } stick.x = dx / mx; stick.y = dy / mx; nub.style.transform = `translate(${dx}px,${dy}px)`; };
  st.addEventListener('touchstart', (e) => { e.preventDefault(); audio(); stick.id = e.changedTouches[0].identifier; mv(e.changedTouches[0]); }, { passive: false });
  st.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === stick.id) mv(t); }, { passive: false });
  const end = (e) => { for (const t of e.changedTouches) if (t.identifier === stick.id) { stick.id = null; stick.x = stick.y = 0; nub.style.transform = ''; } };
  st.addEventListener('touchend', end); st.addEventListener('touchcancel', end);
  const btn = (id, down, up) => { const b = $(id); b.addEventListener('touchstart', (e) => { e.preventDefault(); audio(); down(); }, { passive: false }); if (up) { b.addEventListener('touchend', up); b.addEventListener('touchcancel', up); } };
  btn('tJump', jump); btn('tTrick', tailwhip); btn('tUse', () => { touchBtn.use = true; use(); }, () => (touchBtn.use = false)); btn('tFlip', () => (touchBtn.flip = true), () => (touchBtn.flip = false));
}

// ═══════════════════════════ riding ═══════════════════════════
const G_ACC = 9.8;
function jump() {
  if (G.mode !== 'play' || G.menu) return;
  if (ride.kind !== 'bike' || P.air || P.crash > 0) return;
  P.air = true; P.vy = rideDef().hop; P.hz = P.speed; P.vert = false; P.hop = true; startAir();
}
function tailwhip() { if (P.air && ride.kind === 'bike' && P.whip >= P.whipGoal - 0.01) P.whipGoal = P.whip + Math.PI * 2; }
function startAir() { P.spin = 0; P.flip = 0; P.whip = 0; P.whipGoal = 0; P.noHandT = 0; P.airT = 0; P.takeoffPitch = P.pitch; }
function resetRide() { P.crash = 0; P.air = false; P.speed = 0; P.y = H(P.x, P.z); P.spin = P.flip = P.whip = P.whipGoal = 0; }

function land() {
  P.air = false; const bike = ride.kind === 'bike';
  if (!bike) { P.vert = false; sfx.land(); return; }
  const spinTarget = P.vert ? Math.PI : 0, spinErr = Math.abs(wrap(P.spin - spinTarget)), flipErr = Math.abs(wrap(P.flip)), whipErr = Math.abs(wrap(P.whip));
  const deep = H(P.x, P.z) - P.y > 0.6; // cased the landing
  if ((spinErr > 0.75 && Math.abs(wrap(P.spin - spinTarget - Math.PI)) > 0.6) || flipErr > 0.95 || whipErr > 0.9 || P.whipGoal - P.whip > 0.9 || keys.has('x') || deep) return bail();
  // revert: landed backwards → spin the bike around
  const spins = Math.round(Math.abs(P.spin - spinTarget) / Math.PI), flips = Math.round(Math.abs(P.flip) / (Math.PI * 2)), whips = Math.round(P.whip / (Math.PI * 2));
  if (P.vert) { P.yaw += Math.PI; P.speed = Math.max(4, P.vertSpeed * 0.85); }
  else { P.speed = P.hz * (spinErr < 0.75 ? 1 : 0.7); }
  const names = []; let pts = 0;
  if (spins) { names.push(String(spins * 180)); pts += spins * 180; }
  if (flips) { const back = P.flip > 0; names.push((flips > 1 ? `DOUBLE ` : '') + (back ? 'BACKFLIP' : 'FRONTFLIP')); pts += flips * (back ? 1000 : 1200); if (back) S.backflip = true; }
  if (whips) { names.push(whips > 1 ? `${whips}X TAILWHIP` : 'TAILWHIP'); pts += whips * 500; }
  if (P.noHandT > 0.3) { names.push('NO-HANDER'); pts += 300; }
  const air = Math.round(P.airT * 80);
  if (!names.length && P.hop) { names.push('BUNNY HOP'); pts += 20; }
  else if (P.airT > 0.7) { names.push(P.vert ? 'AIR' : 'BIG AIR'); pts += air; }
  P.hop = false; P.vert = false; sfx.land();
  if (!pts) return;
  trickPop(pts, names.join(' + '));
  if (G.race && G.race.r.jam && G.race.t >= 0) G.race.score += pts;
  else if (!G.race) { const cash = Math.floor(pts / 20); if (cash >= 1) { S.money += cash; hud(); save(); } }
  if (pts > S.best) { S.best = pts; save(); }
  // fans nearby cheer and sometimes tip
  for (const p of people) if (p.kind === 'fan' && pts >= 500 && Math.hypot(p.x - P.x, p.z - P.z) < 25 && p.cd <= 0 && Math.random() < 0.5) { p.cd = 60; earn(Math.round(pts / 50) * 5, `tip from ${p.name}`); }
}
function bail() { P.crash = 1.6; P.speed = 0; P.vert = false; P.hop = false; trickPop(0, 'BAIL', true); sfx.bail(); }

function updateRide(dt) {
  const d = rideDef(), bike = ride.kind === 'bike';
  let thr = 0, steer = 0, flipIn = 0;
  if (keys.has('arrowup') || keys.has('w')) thr += 1;
  if (keys.has('arrowdown') || keys.has('s')) thr -= 1;
  if (keys.has('arrowleft') || keys.has('a')) steer += 1;
  if (keys.has('arrowright') || keys.has('d')) steer -= 1;
  if (TOUCH && (stick.x || stick.y)) { thr += -stick.y * 1.2; steer += -stick.x; }
  thr = clamp(thr, -1, 1); steer = clamp(steer, -1, 1);
  if (P.air) { flipIn = (keys.has('arrowdown') || keys.has('s') || touchBtn.flip ? 1 : 0) - (keys.has('arrowup') || keys.has('w') ? 1 : 0); }
  if (G.race && G.race.t < 0) thr = Math.max(0, thr) * 0;
  P.steer = lerp(P.steer, steer, Math.min(1, dt * 8));

  if (P.crash > 0) { P.crash -= dt; if (P.crash <= 0) resetRide(); return; }
  const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
  if (!P.air) {
    const slope = (H(P.x + fx * 0.45, P.z + fz * 0.45) - H(P.x - fx * 0.45, P.z - fz * 0.45)) / 0.9;
    const cos = 1 / Math.sqrt(1 + slope * slope), sin = slope * cos;
    const top = d.top * (G.race && G.race.r.jam ? 0.85 : 1);
    if (thr > 0) P.speed += d.accel * thr * dt * (1 - Math.max(0, P.speed) / top);
    else if (thr < 0) P.speed += (P.speed > 0.5 ? -14 : -4) * dt * -thr;
    P.speed -= G_ACC * sin * dt * (bike ? 1 : 0.6);
    P.speed -= P.speed * (bike ? 0.12 : 0.18) * dt + Math.sign(P.speed) * 0.25 * dt;
    P.speed = clamp(P.speed, bike ? -3 : -8, top * 1.4);
    const turn = (bike ? 2.4 - Math.min(1.2, Math.abs(P.speed) * 0.06) : d.turn * (1 - Math.min(0.5, Math.abs(P.speed) / 80)));
    P.yaw += P.steer * turn * dt * clamp(P.speed / 3, -1, 1);
    const hz = P.speed * cos, nx = P.x + Math.sin(P.yaw) * hz * dt, nz = P.z + Math.cos(P.yaw) * hz * dt;
    const r = bike ? 0.5 : 1.5, hn = H(nx, nz);
    if (blocked(nx, nz, r) || hn - P.y > 0.45) { // wall or the side of a ramp
      if (Math.abs(P.speed) > 9) { sfx.crash(); if (bike && Math.abs(P.speed) > 11) return bail(); }
      P.speed *= -0.25;
    } else {
      P.x = nx; P.z = nz;
      // vertical speed from the slope just behind the wheel: it drops sharply at a lip, which is what launches you
      const sb = (hn - H(nx - Math.sin(P.yaw) * 0.1, nz - Math.cos(P.yaw) * 0.1)) / 0.1, gvy = P.speed * sb / Math.sqrt(1 + sb * sb);
      P.climbT = gvy > 1.5 ? (P.climbT || 0) + dt : 0;
      if (P.lastVy - gvy > 2.5 && P.lastVy > 2.5 && P.climbPrev > 0.12) { // ramp lip: take off (curbs are too short to count)
        P.air = true; P.vy = P.lastVy; P.hz = P.lastHz || hz; P.vert = bike && P.lastSlope > 1.6; P.hop = false;
        if (P.vert) { P.vertSpeed = Math.abs(P.speed); P.hz = -0.6; }
        startAir();
      } else if (hn < P.y - 0.35) { P.air = true; P.vy = Math.min(P.lastVy, 0); P.hz = hz; P.vert = false; P.hop = false; startAir(); }
      else { P.climbPrev = P.climbT; P.y = hn; P.lastVy = gvy; P.lastHz = P.speed / Math.sqrt(1 + sb * sb); P.lastSlope = sb; }
    }
    // pitch and lean on the ground
    const hf = H(P.x + fx * 0.5, P.z + fz * 0.5), hb = H(P.x - fx * 0.5, P.z - fz * 0.5);
    P.pitch = lerp(P.pitch, Math.atan2(hf - hb, 1), Math.min(1, dt * 14));
    P.roll = lerp(P.roll, -P.steer * clamp(P.speed / 14, 0, 1) * (bike ? 0.35 : 0.06), Math.min(1, dt * 6));
    P.crouch = lerp(P.crouch, thr > 0 ? 0.15 : 0.05, dt * 4);
  } else {
    P.airT += dt; P.vy -= G_ACC * dt; P.y += P.vy * dt;
    const nx = P.x + Math.sin(P.yaw) * P.hz * dt, nz = P.z + Math.cos(P.yaw) * P.hz * dt;
    if (!blocked(nx, nz, bike ? 0.5 : 1.5)) { P.x = nx; P.z = nz; } else P.hz *= -0.3;
    if (bike) {
      P.spin += steer * d.spin * dt * 1.3;
      if (P.vert) P.spin += Math.PI * dt / Math.max(0.6, 2 * Math.abs(P.vertSpeed) * 0.95 / G_ACC); // auto turn at the top of a quarter pipe
      P.flip += flipIn * 5.2 * dt;
      if (P.whip < P.whipGoal) P.whip = Math.min(P.whipGoal, P.whip + 13 * dt);
      const nh = keys.has('x') ? 1 : 0; P.noHand = lerp(P.noHand, nh, dt * 10); if (nh) P.noHandT += dt;
      P.pitch = lerp(P.pitch, 0, dt * 1.5); P.crouch = lerp(P.crouch, 0.35, dt * 5);
    } else P.pitch = lerp(P.pitch, -0.1, dt);
    const g = H(P.x, P.z); if (P.y <= g && P.vy < 0) { P.y = g; P.lastVy = 0; land(); }
  }
  if (!P.air) P.noHand = lerp(P.noHand, 0, dt * 10);
}
function drawRide(dt) {
  const m = ride.model, root = m.root;
  root.position.set(P.x, P.y, P.z);
  if (P.crash > 0) { root.rotation.set(0, P.yaw, lerp(root.rotation.z, 1.35, dt * 8), 'YXZ'); return; }
  root.rotation.set(-(P.pitch + P.flip), P.yaw + (P.air ? P.spin : 0), P.roll, 'YXZ');
  if (ride.kind === 'bike') {
    m.whip.rotation.y = P.whip;
    animateBike(m, { speed: P.speed, steer: P.air ? 0 : P.steer, air: P.air, noHand: P.noHand, whipOff: P.whip < P.whipGoal - 0.05 ? 1 : 0, dt, crouch: P.crouch, lean: P.roll });
    m.rider.head.visible = G.cam !== 1;
  } else {
    m.wheels.forEach((w, i) => { w.children[0].rotation.x += P.speed * dt / 0.36; if (i < 2) w.rotation.y = P.steer * 0.4; });
  }
}

// ═══════════════════════════ cameras ═══════════════════════════
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
function cycleCam() { G.cam = (G.cam + 1) % CAMS.length; $('camBtn').textContent = '📷 ' + CAMS[G.cam]; }
const camYaw = () => P.yaw + G.camDrag;
function updateCamera(dt, snap) {
  const bike = ride.kind === 'bike', root = ride.model.root;
  if (drag === null) G.camDrag = lerp(G.camDrag, 0, dt * 1.5);
  if (G.cam === 1) { // first person: from the rider's eyes (or the driver's seat)
    root.updateMatrixWorld();
    const eye = bike ? V(0, 1.7 - P.crouch * 0.2, 0.2) : V(-0.38, 1.2, 0.1);
    camera.position.copy(eye.applyMatrix4(root.matrixWorld));
    const fwd = V(0, bike ? -0.25 : -0.05, 1).applyQuaternion(root.quaternion).applyAxisAngle(UP, G.camDrag);
    camera.up.set(0, 1, 0).applyQuaternion(root.quaternion);
    camera.lookAt(camera.position.clone().add(fwd));
    camPos.copy(camera.position); camLook.copy(camera.position).add(fwd);
    return;
  }
  camera.up.set(0, 1, 0);
  const yaw = camYaw() + (G.cam === 2 ? Math.PI / 2 : 0);
  const dist = G.cam === 3 ? (bike ? 9 : 13) : G.cam === 2 ? (bike ? 5 : 8) : (bike ? 4.2 : 7.5);
  const hgt = G.cam === 3 ? (bike ? 4.5 : 6) : G.cam === 2 ? 1.6 : (bike ? 1.9 : 2.8);
  const want = V(P.x - Math.sin(yaw) * dist, P.y + hgt, P.z - Math.cos(yaw) * dist);
  const gh = H(want.x, want.z) + 0.8; if (want.y < gh) want.y = gh;
  const look = V(P.x + Math.sin(P.yaw) * (G.cam === 2 ? 0 : 2), P.y + (bike ? 1.1 : 1.2), P.z + Math.cos(P.yaw) * (G.cam === 2 ? 0 : 2));
  const k = snap ? 1 : Math.min(1, dt * 5);
  camPos.lerp(want, k); camLook.lerp(look, Math.min(1, dt * 8) || 1);
  if (snap) camLook.copy(look);
  camera.position.copy(camPos); camera.lookAt(camLook);
}

// ═══════════════════════════ minimap ═══════════════════════════
const mini = $('miniCv').getContext('2d');
function drawMini() {
  const S2 = 320, sc = S2 / 260;
  mini.clearRect(0, 0, S2, S2); mini.save(); mini.beginPath(); mini.arc(S2 / 2, S2 / 2, S2 / 2, 0, 7); mini.clip();
  mini.fillStyle = '#3d5a2e'; mini.fillRect(0, 0, S2, S2);
  mini.translate(S2 / 2, S2 / 2); mini.rotate(camYaw() - Math.PI); mini.translate(-P.x * sc, -P.z * sc);
  mini.fillStyle = '#8a8a86'; mini.fillRect((-HALF - STREET) * sc, (-HALF - STREET) * sc, (2 * HALF + 2 * STREET) * sc, (2 * HALF + 2 * STREET) * sc);
  mini.fillStyle = '#5c5f63'; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) mini.fillRect((blockC(i) - BLOCK / 2) * sc, (blockC(j) - BLOCK / 2) * sc, BLOCK * sc, BLOCK * sc);
  mini.strokeStyle = '#8a8a86'; mini.lineWidth = 16 * sc; mini.beginPath(); mini.arc(0, 0, (FLAT_R - 12) * sc, 0, 7); mini.stroke();
  mini.beginPath(); mini.moveTo(0, -FLAT_R * sc); mini.lineTo(0, FLAT_R * sc); mini.moveTo(-FLAT_R * sc, 0); mini.lineTo(FLAT_R * sc, 0); mini.stroke();
  mini.fillStyle = '#b8b5ad'; mini.fillRect((SP.x - 42) * sc, (SP.z - 42) * sc, 84 * sc, 84 * sc); mini.fillStyle = '#8a6342'; mini.fillRect((DT.x - 48) * sc, (DT.z - 32) * sc, 96 * sc, 64 * sc);
  const dot = (x, z, c, r = 7) => { mini.fillStyle = c; mini.beginPath(); mini.arc(x * sc, z * sc, r, 0, 7); mini.fill(); mini.strokeStyle = '#000'; mini.lineWidth = 2; mini.stroke(); };
  for (const s of spots) if (s.kind !== 'fan') dot(s.x, s.z, s.color, s.kind === 'race' ? 8 : 7);
  if (!G.race && !G.wanted) { const bank = spots.find((s) => s.kind === 'bankdoor'); if (bank) dot(bank.x, bank.z, '#7dff7a', 9); }
  for (const c of cops) dot(c.x, c.z, Math.floor(performance.now() / 250) % 2 ? '#ff3030' : '#3060ff', 8);
  if (G.race && !G.race.r.jam) { const p = G.race.r.path[G.race.cp]; dot(p[0], p[1], '#fff', 10); aiRiders.forEach((a) => a.b.root.visible && dot(a.b.root.position.x, a.b.root.position.z, '#ff9f1c', 6)); }
  mini.restore();
  mini.fillStyle = '#fff'; mini.beginPath(); mini.moveTo(S2 / 2, S2 / 2 - 14); mini.lineTo(S2 / 2 - 9, S2 / 2 + 9); mini.lineTo(S2 / 2 + 9, S2 / 2 + 9); mini.fill();
}

// the bank's vault door is its own spot (hold E)
const bankSpot = spots.find((s) => s.kind === 'bank'); bankSpot.kind = 'bankdoor'; bankSpot.label = 'City Bank';

// ═══════════════════════════ screens ═══════════════════════════
function show(id) { for (const s of ['sTitle', 'sPause']) $(s).classList.toggle('hide', s !== id); $('credits').classList.toggle('hide', id !== 'sTitle'); }
function pause() { G.mode = 'paused'; show('sPause'); }
$('bResume').onclick = () => { show(null); G.mode = 'play'; };
$('bTitle').onclick = () => { G.mode = 'title'; $('hud').classList.add('hide'); $('touch').classList.add('hide'); show('sTitle'); refreshTitle(); };
function refreshTitle() { const s = load(); $('bNew').classList.toggle('hide', !s); $('bPlay').textContent = s ? 'Keep riding' : 'Ride'; }
$('bPlay').onclick = () => { audio(); S = load() || fresh(); begin(); };
$('bNew').onclick = () => { audio(); try { localStorage.removeItem(SAVE); } catch (e) {} S = fresh(); begin(); };
function begin() {
  show(null); $('hud').classList.remove('hide'); $('touch').classList.toggle('hide', !TOUCH);
  const r = S.ride; setRide(r.kind, (r.kind === 'bike' ? S.bikes : S.cars).includes(r.id) ? r.id : 'street');
  const g = spots.find((s) => s.kind === 'garage'); P.x = g.x + 7.5; P.z = g.z - 6; P.y = 0; P.yaw = 0; G.cam = 0; P.speed = 0; P.air = false; P.crash = 0;
  G.mode = 'play'; G.wanted = 0; G.bag = 0; clearCops(); updateCamera(0, true); hud();
  banner('SEND IT', S.wins ? `${S.wins} race wins so far` : 'Find a yellow race marker, or hit the skatepark', 3000, '#ffcc00');
}
refreshTitle();

// ═══════════════════════════ main loop ═══════════════════════════
const clock = new THREE.Clock(); let miniT = 0;
function frame() {
  const dt = Math.min(0.05, clock.getDelta()), T = clock.elapsedTime;
  if (G.mode === 'play' && ride) {
    if (!G.menu) { updateRide(dt); updateRace(dt); updateCops(dt); }
    drawRide(dt); updateCamera(dt);
    // people idle, cooldowns
    for (const p of people) { p.cd = Math.max(0, p.cd - dt); p.R.head.rotation.y = Math.sin(T * 0.7 + p.x) * 0.4; const d = Math.hypot(p.x - P.x, p.z - P.z); if (d < 12) p.R.g.rotation.y = lerp(p.R.g.rotation.y, p.R.g.rotation.y + wrap(Math.atan2(P.x - p.x, P.z - p.z) - p.R.g.rotation.y), dt * 3); }
    markers.forEach((m, i) => { m.ring.material.opacity = 0.6 + Math.sin(T * 3 + i) * 0.25; m.beam.visible = !(G.race && m.sp.kind === 'race'); });
    if (G.talk) { G.talk -= dt; if (G.talk <= 0) closeTalk(); }
    G.bankCd = Math.max(0, G.bankCd - dt);
    // prompts and the bank hold
    const s = nearSpot(), pr = $('prompt'), KEY = TOUCH ? 'Tap E' : 'E';
    let txt = '';
    if (s && !G.menu && !(G.race && s.kind !== 'race')) {
      if (s.kind === 'race') txt = G.race ? '' : s.race.jam ? `${KEY}: Park Jam · score tricks in 60s` : `${KEY}: ${s.race.name} · win ${fmt(s.race.prize[0] * bonus())}`;
      else if (s.kind === 'bankdoor') txt = G.bankCd > 0 ? `Bank vault is locked down (${Math.ceil(G.bankCd)}s)` : G.bag ? '' : `Hold ${KEY} to crack the vault`;
      else if (s.kind === 'fan' || s.kind === 'sponsor') txt = `${KEY}: talk to ${s.kind === 'fan' ? s.person.name : s.person.sponsor.name}`;
      else txt = `${KEY}: ${s.label}`;
    }
    pr.textContent = txt; pr.classList.toggle('hide', !txt);
    const holding = (keys.has('e') || touchBtn.use) && s && s.kind === 'bankdoor' && G.bankCd <= 0 && !G.bag && !G.race && !G.menu;
    G.hold = holding ? G.hold + dt : 0; $('hold').classList.toggle('hide', !holding); $('holdBar').style.width = `${Math.min(100, G.hold / 3 * 100)}%`;
    if (G.hold >= 3) { G.hold = 0; robBank(); }
    // home garage clears the bag automatically
    if (G.bag && s && s.kind === 'garage' && !G.menu) garageMenu();
    $('speed').textContent = `${Math.round(Math.abs(P.speed) * 3.6)} km/h · ${ride.def.name}${S.best ? ` · best trick ${S.best}` : ''}`;
    miniT -= dt; if (miniT <= 0) { drawMini(); miniT = 0.08; }
    if (rollGain) { rollGain.gain.value = clamp(Math.abs(P.speed) / 40, 0, ride.kind === 'bike' ? 0.08 : 0.16) * (P.air ? 0.2 : 1); roll.filter.frequency.value = ride.kind === 'bike' ? 400 + Math.abs(P.speed) * 40 : 120 + Math.abs(P.speed) * 12; }
  } else if (G.mode === 'title') {
    const t = T * 0.04; camera.up.set(0, 1, 0); camera.position.set(SP.x + Math.sin(t) * 55, 22, SP.z + Math.cos(t) * 55); camera.lookAt(SP.x, 0, SP.z);
  }
  // sun and shadows follow the action
  const fx = G.mode === 'play' ? P.x : SP.x, fz = G.mode === 'play' ? P.z : SP.z;
  sun.position.set(fx + SUN.x * 150, SUN.y * 150, fz + SUN.z * 150); sun.target.position.set(fx, 0, fz);
  sky.position.copy(camera.position);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
