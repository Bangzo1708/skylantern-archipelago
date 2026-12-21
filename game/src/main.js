// Skylantern Archipelago — Ring Runner.
// A golden-hour chase-view flight game over a hand-built island chain: thread the
// glowing sky-rings in order, skim the lighthouse village and the sleeping volcano,
// then bring the little red prop-plane home to the island runway before dusk.
// Everything is drawn with Canvas 2D from a tiny software 3D projector — no assets,
// no libraries, no network. Keyboard and mouse both fly the plane.

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot') || '';
const SEED = Number(params.get('seed') || 7) >>> 0;

// ---------- deterministic rng (same seed, same archipelago, every run) ----------
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry(SEED * 2654435761);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;

// ---------- the archipelago ----------
// x = east, z = south (so heading 0 flies toward -z, "north"), y = up, metres-ish.
const ISLANDS = [
  { x: 0,     z: -420,  r: 520, h: 46,  name: 'home' },     // runway island
  { x: -640,  z: -1150, r: 460, h: 88,  name: 'village' },  // lighthouse + houses
  { x: 620,   z: -1500, r: 540, h: 120, name: 'terraces' },
  { x: -180,  z: -2250, r: 700, h: 330, name: 'volcano' },  // the sleeping giant
  { x: 980,   z: -2600, r: 480, h: 96,  name: 'palm' },
  { x: -1150, z: -2900, r: 560, h: 140, name: 'ridge' },
  { x: 240,   z: -3400, r: 640, h: 110, name: 'far' },
  { x: -1500, z: -700,  r: 380, h: 64,  name: 'west' },
  { x: 1450,  z: -800,  r: 420, h: 72,  name: 'east' },
  { x: 700,   z: 500,   r: 460, h: 58,  name: 'behind' },
  { x: -900,  z: 350,   r: 400, h: 66,  name: 'behind2' },
];
const RUNWAY = { x: 0, z: -420, len: 560, wid: 46, y: 47 };

function terrainHeight(x, z) {
  let h = 0;
  for (const isl of ISLANDS) {
    const dx = x - isl.x, dz = z - isl.z;
    const d = Math.sqrt(dx * dx + dz * dz) / isl.r;
    if (d >= 1.25) continue;
    let v;
    if (isl.name === 'volcano') {
      v = isl.h * Math.pow(Math.max(0, 1 - d), 1.35);
      if (d < 0.16) v -= (0.16 - d) * 420; // crater dip
    } else if (isl.name === 'home') {
      v = isl.h * Math.pow(Math.max(0, 1 - d * d), 0.7);
      // flatten the runway plateau
      const rd = Math.max(Math.abs(x - RUNWAY.x) / 130, Math.abs(z - RUNWAY.z) / 380);
      if (rd < 1) v = lerp(RUNWAY.y - 1, v, rd * rd);
    } else {
      v = isl.h * Math.pow(Math.max(0, 1 - d * d), 1.15);
    }
    v += Math.sin(x * 0.011 + z * 0.007) * 3.2 * Math.min(1, v / 30);
    if (v > h) h = v;
  }
  return h;
}

// ring course: a slalom north over village, terraces and volcano, then home
const RINGS = [
  { x: 0,    y: 150, z: -760 },
  { x: -330, y: 185, z: -1080 },
  { x: -640, y: 215, z: -1420 },
  { x: -60,  y: 250, z: -1700 },
  { x: 520,  y: 265, z: -1960 },
  { x: 180,  y: 330, z: -2280 },
  { x: -260, y: 420, z: -2560 },  // over the crater
  { x: 420,  y: 300, z: -2860 },
  { x: 120,  y: 215, z: -2350 },  // the turn for home (course doubles back)
  { x: -80,  y: 165, z: -1500 },
  { x: 0,    y: 128, z: -980 },
];
const RING_R = 50;

// scattered dressing, placed once from the seed
const TREES = [], HOUSES = [], BOATS = [], BALLOONS = [], CLOUDS = [], BIRDS = [];
for (let i = 0; i < 900; i++) {
  const isl = ISLANDS[Math.floor(rng() * ISLANDS.length)];
  const a = rng() * TAU, rr = Math.sqrt(rng()) * isl.r * 0.92;
  const x = isl.x + Math.cos(a) * rr, z = isl.z + Math.sin(a) * rr;
  const y = terrainHeight(x, z);
  if (y > 6 && y < 190 && Math.abs(x - RUNWAY.x) > 70) TREES.push({ x, y, z, s: 0.7 + rng() * 0.9, pine: rng() < 0.45 });
}
for (let i = 0; i < 46; i++) {
  const a = rng() * TAU, rr = 90 + rng() * 240;
  const x = -640 + Math.cos(a) * rr, z = -1150 + Math.sin(a) * rr * 0.8;
  const y = terrainHeight(x, z);
  if (y > 5) HOUSES.push({ x, y, z, s: 0.8 + rng() * 0.7, hue: Math.floor(rng() * 5) });
}
for (let i = 0; i < 14; i++) {
  const x = (rng() - 0.5) * 3400, z = -rng() * 3400 + 300;
  if (terrainHeight(x, z) < 1) BOATS.push({ x, z, a: rng() * TAU, s: 0.8 + rng() * 0.8 });
}
for (let i = 0; i < 7; i++) BALLOONS.push({ x: (rng() - 0.5) * 2600, y: 300 + rng() * 220, z: -600 - rng() * 2600, hue: Math.floor(rng() * 6), ph: rng() * TAU });
for (let i = 0; i < 42; i++) CLOUDS.push({ x: (rng() - 0.5) * 5600, y: 430 + rng() * 340, z: 400 - rng() * 5000, s: 42 + rng() * 88, ph: rng() * TAU });
for (let i = 0; i < 26; i++) BIRDS.push({ x: (rng() - 0.5) * 1800, y: 170 + rng() * 160, z: -400 - rng() * 2400, ph: rng() * TAU });

// ---------- flight state ----------
const plane = { x: 0, y: 150, z: 260, heading: 0, pitch: 0, bank: 0, speed: 62, throttle: 0.62 };
let mode = 'title';           // title | flying | paused | won | crashed
let ringIndex = 0, score = 0, combo = 0, timeLeft = 210, elapsed = 0;
let popup = null, flash = 0, shake = 0, propAngle = 0;
const keys = new Set();
let mouseX = 0, mouseY = 0, mouseSeen = false;
const trail = [];

function resetFlight() {
  plane.x = 0; plane.y = 150; plane.z = 260;
  plane.heading = 0; plane.pitch = 0; plane.bank = 0;
  plane.speed = 62; plane.throttle = 0.62;
  ringIndex = 0; score = 0; combo = 0; timeLeft = 210; elapsed = 0;
  popup = null; trail.length = 0;
}

// ---------- tiny software 3D projector ----------
let cam = { x: 0, y: 160, z: 300 };
let fwd = { x: 0, y: 0, z: -1 }, right = { x: 1, y: 0, z: 0 }, up = { x: 0, y: 1, z: 0 };
const FOCAL = 760;
function updateCamera() {
  const sh = Math.sin(plane.heading), ch = Math.cos(plane.heading);
  const cp = Math.cos(plane.pitch), sp = Math.sin(plane.pitch);
  fwd = { x: sh * cp, y: sp, z: -ch * cp };
  right = { x: ch, y: 0, z: sh };
  up = { x: -sh * sp, y: cp, z: ch * sp };
  cam = {
    x: plane.x - fwd.x * 34,
    y: plane.y - fwd.y * 34 + 10.5,
    z: plane.z - fwd.z * 34,
  };
}
function project(x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const cz = dx * fwd.x + dy * fwd.y + dz * fwd.z;
  if (cz < 4) return null;
  const cx = dx * right.x + dy * right.y + dz * right.z;
  const cy = dx * up.x + dy * up.y + dz * up.z;
  return { x: W / 2 + (cx / cz) * FOCAL, y: H * 0.52 - (cy / cz) * FOCAL, z: cz, s: FOCAL / cz };
}
function poly(pts, fill) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}
const hash2 = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

// ---------- scenery painting ----------
function paintSky(t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2a1a5e');
  g.addColorStop(0.34, '#7a2e6d');
  g.addColorStop(0.52, '#e85d75');
  g.addColorStop(0.63, '#ff9e5e');
  g.addColorStop(0.72, '#ffd98a');
  g.addColorStop(1, '#2e7f86');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // low sun, slightly left of the course, with a halo
  const sun = project(cam.x + fwd.x * 4000 - right.x * 380, 230, cam.z + fwd.z * 4000 - right.z * 380);
  if (sun) {
    const halo = ctx.createRadialGradient(sun.x, sun.y, 10, sun.x, sun.y, 340);
    halo.addColorStop(0, 'rgba(255,236,180,0.95)');
    halo.addColorStop(0.18, 'rgba(255,190,110,0.55)');
    halo.addColorStop(1, 'rgba(255,160,90,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sun.x - 340, sun.y - 340, 680, 680);
    ctx.beginPath(); ctx.arc(sun.x, sun.y, 52, 0, TAU);
    ctx.fillStyle = '#fff3c4'; ctx.fill();
  }
  // early stars up top
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 90; i++) {
    const sx = hash2(i, 3) * W, sy = hash2(i, 9) * H * 0.3;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.4 + i));
    ctx.globalAlpha = tw * (1 - sy / (H * 0.32));
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function groundColour(h, x, z, slope) {
  if (h < 1.2) { // sea: teal with a sunset glitter lane
    const glint = hash2(Math.floor(x / 30), Math.floor(z / 30));
    if (glint > 0.965) return '#f7b267';
    if (glint > 0.93) return '#4d9aa0';
    return h < 0.2 ? '#1d6f7d' : '#2b8a8f';
  }
  if (h < 5) return '#f2d492';                       // sand
  if (h > 255) return slope > 0.55 ? '#8d7d8c' : '#f6ecf2'; // volcano snow cap
  if (h > 185) return slope > 0.5 ? '#7a5c66' : '#9c7a72';  // bare rock
  if (h > 120) return slope > 0.55 ? '#5d6b4a' : '#4e7d46'; // high pasture
  const patch = hash2(Math.floor(x / 90), Math.floor(z / 90));
  if (patch > 0.84) return '#c9a653';                // wheat field
  if (patch > 0.68) return '#6da34e';                // meadow
  return slope > 0.5 ? '#3c6b3f' : '#4c8a45';        // island green
}

function paintTerrain() {
  const COLS = 58, ROWS = 46, FAR = 3200;
  const rows = [];
  for (let r = 0; r <= ROWS; r++) {
    const d = 26 + Math.pow(r / ROWS, 1.7) * FAR;
    const half = 60 + d * 1.25;
    const row = [];
    for (let c = 0; c <= COLS; c++) {
      const lat = -half + (2 * half * c) / COLS;
      const wx = cam.x + fwd.x * d + right.x * lat;
      const wz = cam.z + fwd.z * d + right.z * lat;
      const wy = terrainHeight(wx, wz);
      row.push({ wx, wy, wz, p: project(wx, wy, wz) });
    }
    rows.push(row);
  }
  for (let r = ROWS - 1; r >= 0; r--) {
    for (let c = 0; c < COLS; c++) {
      const a = rows[r][c], b = rows[r][c + 1], d2 = rows[r + 1][c + 1], e = rows[r + 1][c];
      if (!a.p || !b.p || !d2.p || !e.p) continue;
      const h = (a.wy + b.wy + d2.wy + e.wy) / 4;
      const slope = Math.abs(b.wy - a.wy) / 60 + Math.abs(e.wy - a.wy) / 60;
      // warm haze with distance
      poly([a.p, b.p, d2.p, e.p], groundColour(h, a.wx, a.wz, slope));
      if (r > ROWS * 0.62) {
        ctx.fillStyle = `rgba(255,170,120,${(r / ROWS - 0.62) * 0.55})`;
        ctx.beginPath();
        ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y); ctx.lineTo(d2.p.x, d2.p.y); ctx.lineTo(e.p.x, e.p.y);
        ctx.closePath(); ctx.fill();
      }
    }
  }
}

function paintRunway(t) {
  const { x, z, len, wid, y } = RUNWAY;
  const corners = [
    project(x - wid / 2, y, z - len / 2), project(x + wid / 2, y, z - len / 2),
    project(x + wid / 2, y, z + len / 2), project(x - wid / 2, y, z + len / 2),
  ];
  if (corners.some((p) => !p)) return;
  poly(corners, '#33313e');
  // threshold stripes + centreline dashes
  ctx.fillStyle = '#f5f0e1';
  for (let i = -2; i <= 2; i++) {
    const a = project(x + i * 8 - 2.4, y + 0.4, z + len / 2 - 6);
    const b = project(x + i * 8 + 2.4, y + 0.4, z + len / 2 - 6);
    const c = project(x + i * 8 + 2.4, y + 0.4, z + len / 2 - 44);
    const d = project(x + i * 8 - 2.4, y + 0.4, z + len / 2 - 44);
    if (a && b && c && d) poly([a, b, c, d], '#f5f0e1');
  }
  for (let i = 0; i < 9; i++) {
    const zz = z + len / 2 - 80 - i * 52;
    const a = project(x - 1.6, y + 0.4, zz), b = project(x + 1.6, y + 0.4, zz);
    const c = project(x + 1.6, y + 0.4, zz - 26), d = project(x - 1.6, y + 0.4, zz - 26);
    if (a && b && c && d) poly([a, b, c, d], '#ffd98a');
  }
  // edge lights, chasing toward the threshold
  for (let i = 0; i <= 12; i++) {
    const zz = z + len / 2 - i * (len / 12);
    for (const side of [-1, 1]) {
      const p = project(x + side * (wid / 2 + 4), y + 1.6, zz);
      if (!p) continue;
      const on = Math.sin(t * 5 - i * 0.9) > 0;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, p.s * 1.1), 0, TAU);
      ctx.fillStyle = on ? '#ffe9a8' : '#c98a4b'; ctx.fill();
    }
  }
  // little control tower + hangar beside the strip
  const tower = project(x + 86, y, z + 60);
  if (tower) {
    const s = tower.s;
    ctx.fillStyle = '#e8ddc8';
    ctx.fillRect(tower.x - 4 * s, tower.y - 34 * s, 8 * s, 34 * s);
    ctx.fillStyle = '#274b63';
    ctx.fillRect(tower.x - 7 * s, tower.y - 43 * s, 14 * s, 10 * s);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(tower.x - 6 * s, tower.y - 41 * s, 12 * s, 5 * s);
    ctx.fillStyle = '#b8433a';
    ctx.beginPath();
    ctx.moveTo(tower.x - 8 * s, tower.y - 43 * s); ctx.lineTo(tower.x, tower.y - 50 * s); ctx.lineTo(tower.x + 8 * s, tower.y - 43 * s);
    ctx.closePath(); ctx.fill();
  }
}

function paintDressing(t) {
  const items = [];
  for (const tr of TREES) { const p = project(tr.x, tr.y, tr.z); if (p && p.z < 2100) items.push({ z: p.z, draw: () => drawTree(p, tr) }); }
  for (const hs of HOUSES) { const p = project(hs.x, hs.y, hs.z); if (p && p.z < 2100) items.push({ z: p.z, draw: () => drawHouse(p, hs) }); }
  for (const bt of BOATS) { const p = project(bt.x, 0, bt.z); if (p && p.z < 2400) items.push({ z: p.z, draw: () => drawBoat(p, bt, t) }); }
  const lh = project(-820, terrainHeight(-820, -980), -980);
  if (lh && lh.z < 2600) items.push({ z: lh.z, draw: () => drawLighthouse(lh, t) });
  items.sort((a, b) => b.z - a.z).forEach((it) => it.draw());
}
function drawTree(p, tr) {
  const s = p.s * tr.s;
  if (s < 0.35) return;
  ctx.fillStyle = '#5d4030';
  ctx.fillRect(p.x - 0.7 * s, p.y - 5 * s, 1.4 * s, 5 * s);
  if (tr.pine) {
    ctx.fillStyle = '#2e5d3a';
    for (let i = 0; i < 3; i++) {
      const wdt = (7 - i * 1.8) * s, yy = p.y - (4 + i * 5) * s;
      ctx.beginPath();
      ctx.moveTo(p.x - wdt / 2, yy); ctx.lineTo(p.x, yy - 8 * s); ctx.lineTo(p.x + wdt / 2, yy);
      ctx.closePath(); ctx.fill();
    }
  } else {
    ctx.fillStyle = '#3f7d3a';
    ctx.beginPath(); ctx.arc(p.x, p.y - 9 * s, 5.4 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = '#57a047';
    ctx.beginPath(); ctx.arc(p.x - 2.4 * s, p.y - 11 * s, 3.6 * s, 0, TAU); ctx.fill();
  }
}
const HOUSE_WALLS = ['#f3e2c2', '#eec9a8', '#dfe8dd', '#f0d5d8', '#e8ddf0'];
const HOUSE_ROOFS = ['#b8433a', '#8a4a6b', '#c96f35', '#5d6b8a', '#a03d4e'];
function drawHouse(p, hs) {
  const s = p.s * hs.s * 1.6;
  if (s < 0.4) return;
  ctx.fillStyle = HOUSE_WALLS[hs.hue];
  ctx.fillRect(p.x - 6 * s, p.y - 7 * s, 12 * s, 7 * s);
  ctx.fillStyle = HOUSE_ROOFS[hs.hue];
  ctx.beginPath();
  ctx.moveTo(p.x - 7.5 * s, p.y - 7 * s); ctx.lineTo(p.x, p.y - 12.5 * s); ctx.lineTo(p.x + 7.5 * s, p.y - 7 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd98a'; // lamplit windows
  ctx.fillRect(p.x - 4 * s, p.y - 5 * s, 2.2 * s, 2.6 * s);
  ctx.fillRect(p.x + 1.8 * s, p.y - 5 * s, 2.2 * s, 2.6 * s);
}
function drawBoat(p, bt, t) {
  const s = p.s * bt.s * 1.7;
  if (s < 0.35) return;
  const bob = Math.sin(t * 1.3 + bt.x) * 0.8 * s;
  ctx.fillStyle = '#7a3b2e';
  ctx.beginPath();
  ctx.moveTo(p.x - 8 * s, p.y + bob); ctx.lineTo(p.x + 8 * s, p.y + bob);
  ctx.lineTo(p.x + 5 * s, p.y + 3 * s + bob); ctx.lineTo(p.x - 5 * s, p.y + 3 * s + bob);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#4a3226'; ctx.lineWidth = Math.max(1, 0.7 * s);
  ctx.beginPath(); ctx.moveTo(p.x, p.y + bob); ctx.lineTo(p.x, p.y - 15 * s + bob); ctx.stroke();
  ctx.fillStyle = '#fdf6e3';
  ctx.beginPath();
  ctx.moveTo(p.x + 0.8 * s, p.y - 15 * s + bob); ctx.lineTo(p.x + 0.8 * s, p.y - 1.5 * s + bob); ctx.lineTo(p.x + 7.5 * s, p.y - 1.5 * s + bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath();
  ctx.moveTo(p.x - 0.8 * s, p.y - 13 * s + bob); ctx.lineTo(p.x - 0.8 * s, p.y - 1.5 * s + bob); ctx.lineTo(p.x - 6 * s, p.y - 1.5 * s + bob);
  ctx.closePath(); ctx.fill();
}
function drawLighthouse(p, t) {
  const s = p.s * 2.1;
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#c63d34' : '#f7efe0';
    const wdt = (9 - i * 0.9) * s;
    ctx.fillRect(p.x - wdt / 2, p.y - (i + 1) * 11 * s, wdt, 11 * s);
  }
  ctx.fillStyle = '#26313d';
  ctx.fillRect(p.x - 4.6 * s, p.y - 60 * s, 9.2 * s, 6 * s);
  ctx.beginPath();
  ctx.moveTo(p.x - 5.6 * s, p.y - 60 * s); ctx.lineTo(p.x, p.y - 67 * s); ctx.lineTo(p.x + 5.6 * s, p.y - 60 * s);
  ctx.closePath(); ctx.fill();
  // sweeping beam
  const ang = t * 0.55;
  const bx = p.x + Math.cos(ang) * 130 * s, by = p.y - 57 * s + Math.sin(ang) * 16 * s;
  const beam = ctx.createLinearGradient(p.x, p.y - 57 * s, bx, by);
  beam.addColorStop(0, 'rgba(255,240,190,0.5)');
  beam.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 57 * s); ctx.lineTo(bx, by - 9 * s); ctx.lineTo(bx, by + 9 * s);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(p.x, p.y - 57 * s, 3 * s, 0, TAU);
  ctx.fillStyle = '#fff2bb'; ctx.fill();
}

function paintRings(t) {
  RINGS.forEach((ring, i) => {
    if (i < ringIndex) return;
    const next = i === ringIndex;
    const p = project(ring.x, ring.y, ring.z);
    if (!p || p.z > 3200) return;
    const r = RING_R * p.s;
    if (r < 3) return;
    const pulse = next ? 1 + Math.sin(t * 4) * 0.045 : 1;
    ctx.save();
    ctx.shadowColor = next ? '#ffd34d' : 'rgba(140,220,255,0.8)';
    ctx.shadowBlur = next ? 26 : 10;
    ctx.lineWidth = Math.max(2, r * 0.085);
    ctx.strokeStyle = next ? '#ffd34d' : 'rgba(150,225,255,0.75)';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * pulse, 0, TAU); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.lineWidth = Math.max(1, r * 0.03);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * pulse * 0.92, 0, TAU); ctx.stroke();
    // lantern beads around the hoop
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU + t * (next ? 0.9 : 0.3);
      const bx = p.x + Math.cos(a) * r * pulse, by = p.y + Math.sin(a) * r * pulse;
      ctx.beginPath(); ctx.arc(bx, by, Math.max(1.4, r * 0.045), 0, TAU);
      ctx.fillStyle = k % 2 ? '#ff8a5c' : '#fff0b3'; ctx.fill();
    }
    if (next) {
      ctx.fillStyle = '#fff6d8';
      ctx.font = `700 ${Math.max(13, Math.min(30, r * 0.34))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`${i + 1}`, p.x, p.y - r * pulse - 12);
    }
    ctx.restore();
  });
}

function paintSkyLife(t) {
  for (const cl of CLOUDS) {
    const p = project(cl.x + Math.sin(t * 0.05 + cl.ph) * 40, cl.y, cl.z);
    if (!p || p.z > 4200) continue;
    const s = cl.s * p.s;
    if (s < 6) continue;
    ctx.fillStyle = 'rgba(255,183,165,0.62)';
    for (const [ox, oy, rr] of [[0, 0, 1], [-0.8, 0.16, 0.7], [0.85, 0.14, 0.75], [0.2, -0.3, 0.66]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * s, p.y + oy * s * 0.42, rr * s, rr * s * 0.36, 0, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,226,196,0.55)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - s * 0.16, s * 0.8, s * 0.26, 0, 0, TAU);
    ctx.fill();
  }
  const BALLOON_COLOURS = [['#e84a5f', '#ffd34d'], ['#2ec4b6', '#f7fff7'], ['#ff8a5c', '#7a2e6d'], ['#4a7de8', '#ffd34d'], ['#c65df0', '#ffe9a8'], ['#53b04c', '#fff3c4']];
  for (const bl of BALLOONS) {
    const p = project(bl.x, bl.y + Math.sin(t * 0.4 + bl.ph) * 9, bl.z);
    if (!p || p.z > 3200 || p.z < 330) continue;
    const s = p.s * 2.4;
    if (s < 0.5) continue;
    const [c1, c2] = BALLOON_COLOURS[bl.hue];
    ctx.save();
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 15 * s, 18 * s, 0, 0, TAU); ctx.clip();
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? c1 : c2;
      ctx.fillRect(p.x - 15 * s + i * 5 * s, p.y - 18 * s, 5 * s, 36 * s);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath(); ctx.ellipse(p.x - 5 * s, p.y - 7 * s, 4.5 * s, 9 * s, 0.3, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(70,40,50,0.45)'; ctx.lineWidth = Math.max(1, 0.5 * s);
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 15 * s, 18 * s, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(60,40,30,0.8)'; ctx.lineWidth = Math.max(1, 0.5 * s);
    ctx.beginPath();
    ctx.moveTo(p.x - 6 * s, p.y + 15 * s); ctx.lineTo(p.x - 3.4 * s, p.y + 24 * s);
    ctx.moveTo(p.x + 6 * s, p.y + 15 * s); ctx.lineTo(p.x + 3.4 * s, p.y + 24 * s);
    ctx.stroke();
    ctx.fillStyle = '#8a5a34';
    ctx.fillRect(p.x - 4 * s, p.y + 24 * s, 8 * s, 6 * s);
  }
  // gulls: little flapping chevrons
  ctx.strokeStyle = 'rgba(40,26,54,0.85)';
  for (const bd of BIRDS) {
    const p = project(bd.x + Math.sin(t * 0.22 + bd.ph) * 90, bd.y + Math.sin(t * 0.9 + bd.ph) * 6, bd.z);
    if (!p || p.z > 1800) continue;
    const s = Math.max(2.2, p.s * 3.2);
    const flap = Math.sin(t * 9 + bd.ph * 7) * s * 0.55;
    ctx.lineWidth = Math.max(1.2, s * 0.22);
    ctx.beginPath();
    ctx.moveTo(p.x - s, p.y - flap); ctx.quadraticCurveTo(p.x - s * 0.3, p.y + s * 0.3, p.x, p.y);
    ctx.quadraticCurveTo(p.x + s * 0.3, p.y + s * 0.3, p.x + s, p.y - flap);
    ctx.stroke();
  }
  // volcano smoke puffs
  for (let i = 0; i < 9; i++) {
    const life = (t * 0.07 + i / 9) % 1;
    const p = project(-180 + life * 190, 330 + life * 210, -2250 - life * 60);
    if (!p) continue;
    const r = (10 + life * 38) * p.s;
    ctx.fillStyle = `rgba(238,220,228,${0.34 * (1 - life)})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
  }
}

// ---------- the little red plane (chase view, drawn big and proud) ----------
function paintPlane(t) {
  const cx = W / 2, cy = H * 0.56 - plane.pitch * 130;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.bank * 0.92);
  const S = 1.55;
  ctx.scale(S, S);
  // wingtip vapour trails
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 118, 16);
    ctx.quadraticCurveTo(side * 128, 44, side * 104, 84);
    ctx.stroke();
  }
  // main wing (cream with red tips)
  const wing = ctx.createLinearGradient(-124, 0, 124, 0);
  wing.addColorStop(0, '#c63d34'); wing.addColorStop(0.16, '#f3e2c2');
  wing.addColorStop(0.5, '#fdf3da'); wing.addColorStop(0.84, '#f3e2c2'); wing.addColorStop(1, '#c63d34');
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(-124, 6); ctx.quadraticCurveTo(-70, -8, -16, -2); ctx.lineTo(16, -2);
  ctx.quadraticCurveTo(70, -8, 124, 6); ctx.quadraticCurveTo(126, 20, 112, 22);
  ctx.quadraticCurveTo(60, 16, 14, 18); ctx.lineTo(-14, 18);
  ctx.quadraticCurveTo(-60, 16, -112, 22); ctx.quadraticCurveTo(-126, 20, -124, 6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,40,30,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
  // roundels on the wings
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.arc(side * 88, 8, 10, 0, TAU); ctx.fillStyle = '#274b63'; ctx.fill();
    ctx.beginPath(); ctx.arc(side * 88, 8, 6, 0, TAU); ctx.fillStyle = '#f7efe0'; ctx.fill();
    ctx.beginPath(); ctx.arc(side * 88, 8, 3, 0, TAU); ctx.fillStyle = '#c63d34'; ctx.fill();
  }
  // navigation lights
  const blink = Math.sin(t * 6) > 0.2;
  ctx.beginPath(); ctx.arc(-124, 12, 4, 0, TAU); ctx.fillStyle = blink ? '#ff4d4d' : '#7a2222'; ctx.fill();
  ctx.beginPath(); ctx.arc(124, 12, 4, 0, TAU); ctx.fillStyle = blink ? '#4dff88' : '#1d6b38'; ctx.fill();
  // tailplane + fin
  ctx.fillStyle = '#c63d34';
  ctx.beginPath();
  ctx.moveTo(-46, 52); ctx.quadraticCurveTo(0, 42, 46, 52); ctx.quadraticCurveTo(48, 62, 34, 63);
  ctx.lineTo(-34, 63); ctx.quadraticCurveTo(-48, 62, -46, 52);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-7, 58); ctx.quadraticCurveTo(-9, 6, 2, -16); ctx.quadraticCurveTo(13, 4, 11, 58);
  ctx.closePath();
  const fin = ctx.createLinearGradient(0, -16, 0, 58);
  fin.addColorStop(0, '#e84a5f'); fin.addColorStop(1, '#a02c28');
  ctx.fillStyle = fin; ctx.fill();
  ctx.fillStyle = '#ffd34d'; // gold star on the fin
  ctx.save(); ctx.translate(2, 22); ctx.scale(0.62, 0.62);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? 6 : 14;
    const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath(); ctx.fill(); ctx.restore();
  // fuselage
  const body = ctx.createLinearGradient(-26, 0, 26, 0);
  body.addColorStop(0, '#8a2622'); body.addColorStop(0.32, '#d6453d');
  body.addColorStop(0.55, '#f06a58'); body.addColorStop(1, '#8a2622');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -52);
  ctx.quadraticCurveTo(15, -44, 19, -18);
  ctx.quadraticCurveTo(25, 22, 20, 52);
  ctx.quadraticCurveTo(12, 68, 0, 68);
  ctx.quadraticCurveTo(-12, 68, -20, 52);
  ctx.quadraticCurveTo(-25, 22, -19, -18);
  ctx.quadraticCurveTo(-15, -44, 0, -52);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f3e2c2'; // cream cheatline
  ctx.beginPath(); ctx.ellipse(0, 34, 24, 9, 0, 0, Math.PI); ctx.fill();
  // canopy glass catching the sunset, pilot silhouette inside
  const glass = ctx.createLinearGradient(-14, -34, 14, 6);
  glass.addColorStop(0, '#ffe9a8'); glass.addColorStop(0.45, '#ff9e7a'); glass.addColorStop(1, '#5d3a6e');
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -12, 15, 24, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(60,26,40,0.7)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = 'rgba(43,26,54,0.85)';
  ctx.beginPath(); ctx.arc(0, -8, 6.4, 0, TAU); ctx.fill();           // helmet
  ctx.beginPath(); ctx.ellipse(0, 6, 9, 8, 0, Math.PI, TAU); ctx.fill(); // shoulders
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(-4, -18, 9, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke(); // glint
  // nose + spinning propeller blur
  ctx.fillStyle = '#7a1f1c';
  ctx.beginPath(); ctx.ellipse(0, -40, 13, 12, 0, 0, TAU); ctx.fill();
  ctx.save();
  ctx.translate(0, -50);
  // seen from behind, the prop is a translucent disc edge-on to the slipstream
  ctx.fillStyle = 'rgba(245,236,220,0.30)';
  ctx.beginPath(); ctx.ellipse(0, 0, 52, 9, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,248,230,0.5)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(0, 0, 52, 9, 0, 0, TAU); ctx.stroke();
  ctx.rotate(Math.sin(propAngle) * 0.16);
  ctx.fillStyle = 'rgba(70,44,34,0.55)';
  ctx.beginPath(); ctx.ellipse(0, 0, 50, 3.2, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath(); ctx.ellipse(-47, 0, 4.5, 3, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(47, 0, 4.5, 3, 0, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, -50, 5, 0, TAU); ctx.fillStyle = '#ffd34d'; ctx.fill();
  // fixed landing gear with spats
  ctx.strokeStyle = '#4a3226'; ctx.lineWidth = 3.4;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 14, 44); ctx.lineTo(side * 26, 66); ctx.stroke();
    ctx.fillStyle = '#c63d34';
    ctx.beginPath(); ctx.ellipse(side * 27, 70, 7, 10, side * 0.25, 0, TAU); ctx.fill();
    ctx.fillStyle = '#26222e';
    ctx.beginPath(); ctx.arc(side * 27, 76, 6.4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e8ddc8';
    ctx.beginPath(); ctx.arc(side * 27, 76, 2.6, 0, TAU); ctx.fill();
  }
  // exhaust puffs
  for (let i = 0; i < 4; i++) {
    const life = (t * 2.2 + i / 4) % 1;
    ctx.fillStyle = `rgba(255,244,230,${0.32 * (1 - life)})`;
    ctx.beginPath();
    ctx.arc(16 + life * 14, 40 + life * 46, 3 + life * 9, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// ---------- lit instrument panel + HUD ----------
function gauge(x, y, r, label, value, min, max, unit) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = '#141824'; ctx.fill();
  ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 2.4; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = i % 5 === 0 ? '#ffe9a8' : 'rgba(255,233,168,0.5)';
    ctx.lineWidth = i % 5 === 0 ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
    ctx.lineTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9);
    ctx.stroke();
  }
  const frac = clamp((value - min) / (max - min), 0, 1);
  const na = Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.strokeStyle = '#ff5c4d'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(na) * r * 0.74, y + Math.sin(na) * r * 0.74); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fillStyle = '#ffd34d'; ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r * 0.52);
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,233,168,0.75)';
  ctx.fillText(unit, x, y + r * 0.52 + 12);
}
function paintPanel() {
  const pw = 560, ph = 118, px = W / 2 - pw / 2, py = H - ph + 14;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 24;
  const panel = ctx.createLinearGradient(0, py, 0, H);
  panel.addColorStop(0, '#2c2438'); panel.addColorStop(1, '#171221');
  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(px, H); ctx.lineTo(px, py + 34);
  ctx.quadraticCurveTo(W / 2, py - 26, px + pw, py + 34);
  ctx.lineTo(px + pw, H); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,211,77,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  // artificial horizon
  const hx = W / 2, hy = py + 50, hr = 37;
  ctx.save();
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, TAU); ctx.clip();
  ctx.translate(hx, hy); ctx.rotate(-plane.bank);
  ctx.fillStyle = '#3a7bd5'; ctx.fillRect(-hr * 1.6, -hr * 1.6 + plane.pitch * 90, hr * 3.2, hr * 1.6);
  ctx.fillStyle = '#8a5a34'; ctx.fillRect(-hr * 1.6, plane.pitch * 90, hr * 3.2, hr * 1.6);
  ctx.fillStyle = '#fff6d8'; ctx.fillRect(-hr * 1.6, plane.pitch * 90 - 1.4, hr * 3.2, 2.8);
  ctx.restore();
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, TAU);
  ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(hx - 24, hy); ctx.lineTo(hx - 8, hy); ctx.lineTo(hx, hy + 6); ctx.lineTo(hx + 8, hy); ctx.lineTo(hx + 24, hy);
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8'; ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('HORIZON', hx, hy + hr + 15);
  const kmh = Math.round(plane.speed * 3.6);
  gauge(hx - 128, hy, 37, 'SPEED', kmh, 0, 320, 'km/h');
  gauge(hx + 128, hy, 37, 'ALT', Math.round(plane.y * 3.28), 0, 2000, 'feet');
  gauge(hx - 238, hy + 8, 31, 'THROTTLE', Math.round(plane.throttle * 100), 0, 100, '%');
  // compass strip
  const hdg = ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
  gauge(hx + 238, hy + 8, 31, 'HEADING', hdg, 0, 360, 'deg');
  // warning lamps
  const lamps = [
    ['RING', ringIndex < RINGS.length, '#4dff88'],
    ['GEAR', plane.y < 130, '#ffd34d'],
    ['STALL', plane.speed < 34, '#ff5c4d'],
  ];
  lamps.forEach(([name, on, colour], i) => {
    const lx = hx - 52 + i * 52, ly = py + 16;
    ctx.beginPath(); ctx.arc(lx, ly, 6, 0, TAU);
    ctx.fillStyle = on ? colour : 'rgba(255,255,255,0.16)'; ctx.fill();
    if (on) { ctx.shadowColor = colour; ctx.shadowBlur = 12; ctx.fill(); ctx.shadowBlur = 0; }
    ctx.fillStyle = 'rgba(255,246,216,0.85)';
    ctx.font = '700 9px system-ui, sans-serif';
    ctx.fillText(name, lx, ly - 11);
  });
  ctx.restore();
}

function hudBox(x, y, w, label, value, accent) {
  ctx.fillStyle = 'rgba(18,14,34,0.62)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 58, 12); ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = 'rgba(255,233,168,0.8)';
  ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(label, x + 13, y + 20);
  ctx.fillStyle = '#fff6d8';
  ctx.font = '800 25px system-ui, sans-serif';
  ctx.fillText(value, x + 13, y + 48);
}
function paintHud(t) {
  const hdg = Math.round(((plane.heading * 180 / Math.PI) % 360 + 360) % 360);
  hudBox(22, 20, 148, 'ALTITUDE', `${Math.round(plane.y * 3.28)} ft`, 'rgba(255,211,77,0.65)');
  hudBox(182, 20, 148, 'SPEED', `${Math.round(plane.speed * 3.6)} km/h`, 'rgba(126,231,255,0.65)');
  hudBox(342, 20, 132, 'HEADING', `${String(hdg).padStart(3, '0')}°`, 'rgba(255,138,92,0.65)');
  const mins = Math.max(0, Math.floor(timeLeft / 60)), secs = Math.max(0, Math.floor(timeLeft % 60));
  hudBox(W - 170, 20, 148, 'SCORE', `${score}`, 'rgba(77,255,136,0.6)');
  hudBox(W - 330, 20, 148, 'DUSK IN', `${mins}:${String(secs).padStart(2, '0')}`, timeLeft < 30 ? 'rgba(255,92,77,0.9)' : 'rgba(255,233,168,0.5)');
  // ring progress pips
  for (let i = 0; i < RINGS.length; i++) {
    const px = W / 2 - (RINGS.length - 1) * 15 + i * 30;
    ctx.beginPath(); ctx.arc(px, 40, 10, 0, TAU);
    ctx.fillStyle = i < ringIndex ? '#ffd34d' : i === ringIndex ? 'rgba(255,211,77,0.35)' : 'rgba(255,255,255,0.14)';
    ctx.fill();
    ctx.strokeStyle = i === ringIndex ? '#ffd34d' : 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = i < ringIndex ? '#4a2c14' : '#fff6d8';
    ctx.font = '800 11px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(i < ringIndex ? '✓' : `${i + 1}`, px, 44);
  }
  ctx.fillStyle = '#fff6d8';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText(ringIndex < RINGS.length ? `Thread ring ${ringIndex + 1} of ${RINGS.length}` : 'All rings clear — land on the island runway!', W / 2, 72);
  // centre reticle + target direction arrow
  ctx.strokeStyle = 'rgba(255,246,216,0.85)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(W / 2, H * 0.44, 17, 0, TAU); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W / 2 - 28, H * 0.44); ctx.lineTo(W / 2 - 20, H * 0.44);
  ctx.moveTo(W / 2 + 20, H * 0.44); ctx.lineTo(W / 2 + 28, H * 0.44);
  ctx.stroke();
  const target = ringIndex < RINGS.length ? RINGS[ringIndex] : { x: RUNWAY.x, y: 90, z: RUNWAY.z + 200 };
  const tp = project(target.x, target.y, target.z);
  if (tp) {
    const dist = Math.round(Math.hypot(target.x - plane.x, target.y - plane.y, target.z - plane.z));
    const onScreen = tp.x > 60 && tp.x < W - 60 && tp.y > 90 && tp.y < H - 140;
    if (!onScreen) {
      const ang = Math.atan2(tp.y - H * 0.44, tp.x - W / 2);
      const ax = W / 2 + Math.cos(ang) * 64, ay = H * 0.44 + Math.sin(ang) * 64;
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang);
      ctx.fillStyle = '#ffd34d';
      ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -9); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '700 14px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`${dist} m`, W / 2, H * 0.44 + 42);
  }
  if (popup && t - popup.at < 1.6) {
    const age = t - popup.at;
    ctx.globalAlpha = clamp(1.6 - age, 0, 1);
    ctx.font = '900 40px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(58,26,54,0.75)';
    ctx.fillText(popup.text, W / 2 + 3, H * 0.3 - age * 34 + 3);
    ctx.fillStyle = '#ffd34d';
    ctx.fillText(popup.text, W / 2, H * 0.3 - age * 34);
    ctx.globalAlpha = 1;
  }
  if (flash > 0) { ctx.fillStyle = `rgba(255,220,140,${flash * 0.35})`; ctx.fillRect(0, 0, W, H); }
}

function paintBanner(title, lines, t) {
  ctx.fillStyle = 'rgba(16,10,36,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd34d';
  ctx.font = '900 64px Georgia, serif';
  ctx.fillText(title, W / 2, H * 0.3);
  ctx.fillStyle = '#fff6d8';
  ctx.font = '600 21px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, W / 2, H * 0.3 + 52 + i * 32));
  if (Math.sin(t * 3.2) > -0.25) {
    ctx.fillStyle = '#7ee7ff';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText('Press ENTER or click to fly', W / 2, H * 0.3 + 52 + lines.length * 32 + 26);
  }
}

// ---------- sound (WebAudio, starts on first interaction) ----------
let audio = null, engineOsc = null, engineGain = null, muted = false;
function startAudio() {
  if (audio || muted) return;
  try {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = audio.createOscillator();
    engineOsc.type = 'sawtooth';
    engineGain = audio.createGain();
    engineGain.gain.value = 0.035;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    engineOsc.connect(filter).connect(engineGain).connect(audio.destination);
    engineOsc.start();
  } catch { audio = null; }
}
function chime(good) {
  if (!audio || muted) return;
  const notes = good ? [880, 1174, 1568] : [220, 165];
  notes.forEach((freq, i) => {
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = 'sine'; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.14, audio.currentTime + i * 0.09);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + i * 0.09 + 0.5);
    osc.connect(gain).connect(audio.destination);
    osc.start(audio.currentTime + i * 0.09);
    osc.stop(audio.currentTime + i * 0.09 + 0.55);
  });
}

// ---------- flight model ----------
function step(dt, t) {
  if (mode !== 'flying') return;
  elapsed += dt;
  timeLeft -= dt;
  const rollIn = (keys.has('arrowleft') || keys.has('a') ? -1 : 0) + (keys.has('arrowright') || keys.has('d') ? 1 : 0)
    + (mouseSeen ? clamp((mouseX - W / 2) / (W * 0.32), -1, 1) * 0.85 : 0);
  const pitchIn = (keys.has('arrowup') || keys.has('w') ? 1 : 0) + (keys.has('arrowdown') || keys.has('s') ? -1 : 0)
    + (mouseSeen ? clamp((H * 0.44 - mouseY) / (H * 0.3), -1, 1) * 0.8 : 0);
  if (keys.has('shift')) plane.throttle = clamp(plane.throttle + dt * 0.55, 0, 1);
  if (keys.has('control')) plane.throttle = clamp(plane.throttle - dt * 0.55, 0, 1);
  const boost = keys.has(' ') ? 1.35 : 1;
  plane.bank = lerp(plane.bank, clamp(rollIn, -1, 1) * 0.85, dt * 3.2);
  plane.pitch = lerp(plane.pitch, clamp(pitchIn, -1, 1) * 0.42, dt * 2.6);
  plane.heading += Math.sin(plane.bank) * dt * 0.62 * (52 / Math.max(30, plane.speed));
  const targetSpeed = (24 + plane.throttle * 72) * boost - Math.sin(plane.pitch) * 26;
  plane.speed = lerp(plane.speed, clamp(targetSpeed, 18, 118), dt * 0.7);
  if (plane.speed < 34) plane.pitch -= dt * 0.35; // stall nose-drop
  const sh = Math.sin(plane.heading), ch = Math.cos(plane.heading);
  plane.x += sh * Math.cos(plane.pitch) * plane.speed * dt;
  plane.z += -ch * Math.cos(plane.pitch) * plane.speed * dt;
  plane.y += Math.sin(plane.pitch) * plane.speed * dt - (plane.speed < 34 ? dt * 9 : 0);
  plane.y = clamp(plane.y, 4, 640);
  plane.x = clamp(plane.x, -2600, 2600);
  plane.z = clamp(plane.z, -4200, 1400);
  propAngle += dt * (14 + plane.throttle * 46);
  flash = Math.max(0, flash - dt * 2.2);
  shake = Math.max(0, shake - dt * 2);
  if (engineOsc && !muted) engineOsc.frequency.value = 52 + plane.throttle * 78 + plane.speed * 0.35;

  // ring threading
  if (ringIndex < RINGS.length) {
    const ring = RINGS[ringIndex];
    const d = Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z);
    if (d < RING_R * 0.92) {
      combo += 1;
      const gained = 100 + combo * 25 + Math.round(clamp(RING_R - d, 0, RING_R) * 2);
      score += gained;
      popup = { text: `RING ${ringIndex + 1}  +${gained}${combo > 1 ? `  COMBO x${combo}` : ''}`, at: t };
      ringIndex += 1;
      flash = 1;
      chime(true);
      if (ringIndex >= RINGS.length) popup = { text: 'ALL RINGS CLEAR — LAND!', at: t };
    }
  } else {
    // landing: slow, low, lined up with the strip
    const overStrip = Math.abs(plane.x - RUNWAY.x) < 30 && Math.abs(plane.z - RUNWAY.z) < RUNWAY.len / 2;
    if (overStrip && plane.y < RUNWAY.y + 16 && plane.speed < 58) {
      score += 500 + Math.max(0, Math.round(timeLeft)) * 5;
      mode = 'won';
      chime(true);
    }
  }
  const ground = Math.max(terrainHeight(plane.x, plane.z), 0);
  const onRunway = Math.abs(plane.x - RUNWAY.x) < 34 && Math.abs(plane.z - RUNWAY.z) < RUNWAY.len / 2 + 30;
  if (plane.y < ground + 5 && !(onRunway && ringIndex >= RINGS.length)) {
    mode = 'crashed'; shake = 1; chime(false);
  }
  if (timeLeft <= 0 && mode === 'flying') { mode = 'crashed'; popup = { text: 'DUSK FELL', at: t }; }
}

function render(t) {
  updateCamera();
  ctx.save();
  if (shake > 0) ctx.translate((rng() - 0.5) * shake * 14, (rng() - 0.5) * shake * 10);
  paintSky(t);
  paintTerrain();
  paintRunway(t);
  paintDressing(t);
  paintRings(t);
  paintSkyLife(t);
  paintPlane(t);
  ctx.restore();
  paintPanel();
  paintHud(t);
  if (mode === 'title') {
    paintBanner('SKYLANTERN ARCHIPELAGO', [
      'Thread 11 glowing rings over the lighthouse village and the sleeping volcano,',
      'then land on the island runway before dusk.',
      'Steer: mouse or A/D + W/S  ·  Throttle: Shift / Ctrl  ·  Boost: Space  ·  Pause: P  ·  Mute: M',
    ], t);
  } else if (mode === 'paused') {
    paintBanner('PAUSED', ['The archipelago waits for you.'], t);
  } else if (mode === 'won') {
    paintBanner('PERFECT LANDING!', [
      `Final score ${score} — every ring threaded, home before dark.`,
      'Press ENTER to fly the course again.',
    ], t);
  } else if (mode === 'crashed') {
    paintBanner('INTO THE SEA…', [
      `Score ${score} · rings ${ringIndex} of ${RINGS.length}. The lighthouse keeper fishes you out.`,
      'Press ENTER to try again.',
    ], t);
  }
  // controls footer, always visible
  ctx.fillStyle = 'rgba(255,246,216,0.78)';
  ctx.font = '600 13px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('Mouse/WASD steer · Shift/Ctrl throttle · Space boost', 22, H - 16);
  ctx.textAlign = 'right';
  ctx.fillText('Skylantern Archipelago', W - 22, H - 16);
}

// ---------- input ----------
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  keys.add(k);
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (k === 'enter' && mode !== 'flying') { startAudio(); resetFlight(); mode = 'flying'; }
  if (k === 'r') { resetFlight(); mode = 'flying'; }
  if (k === 'p') mode = mode === 'paused' ? 'flying' : mode === 'flying' ? 'paused' : mode;
  if (k === 'm') { muted = !muted; if (engineGain) engineGain.gain.value = muted ? 0 : 0.035; }
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  mouseX = ((e.clientX - rect.left) / rect.width) * W;
  mouseY = ((e.clientY - rect.top) / rect.height) * H;
  mouseSeen = true;
});
canvas.addEventListener('click', () => {
  startAudio();
  if (mode !== 'flying') { resetFlight(); mode = 'flying'; }
});

// ---------- screenshot poses: real renders of this same code, frozen mid-flight ----------
function applyShotPose() {
  resetFlight();
  mode = 'flying';
  if (SHOT === 'start') {
    // cover shot: runway island + first rings ahead, village and volcano beyond
    plane.x = 112; plane.y = 158; plane.z = -40; plane.heading = -0.1; plane.bank = -0.14; plane.pitch = 0.03;
    plane.speed = 66; plane.throttle = 0.66; score = 0; timeLeft = 205;
  } else if (SHOT === 'play') {
    // banking through ring 3 above the lighthouse village
    ringIndex = 2; score = 475; combo = 2; timeLeft = 168;
    plane.x = -585; plane.y = 218; plane.z = -1310; plane.heading = -0.22; plane.bank = 0.52; plane.pitch = 0.06;
    plane.speed = 74; plane.throttle = 0.78;
    popup = { text: 'RING 2  +225  COMBO x2', at: 11.4 };
  } else if (SHOT === 'volcano') {
    // climbing over the crater, balloons and smoke, ring 7 dead ahead
    ringIndex = 6; score = 1650; combo = 4; timeLeft = 121;
    plane.x = 340; plane.y = 384; plane.z = -1820; plane.heading = -0.66; plane.bank = -0.3; plane.pitch = -0.03;
    plane.speed = 58; plane.throttle = 0.92;
    popup = { text: 'OVER THE CRATER', at: 11.5 };
  } else if (SHOT === 'landing') {
    // final approach at dusk: strip lights chasing, tower lit, gear down
    ringIndex = RINGS.length; score = 2900; combo = 6; timeLeft = 64;
    plane.x = 118; plane.y = 88; plane.z = 70; plane.heading = -0.16; plane.bank = 0.06; plane.pitch = -0.1;
    plane.speed = 44; plane.throttle = 0.34;
    popup = { text: 'ALL RINGS CLEAR — LAND!', at: 11.3 };
  }
}

if (SHOT) {
  applyShotPose();
  propAngle = 0.7;
  render(12);
  document.title = 'shot-ready';
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    step(dt, now / 1000);
    render(now / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
