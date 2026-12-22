// track.js — the Lantern Bay circuit: a closed spline with a hairpin, an
// S-bend, a dirt shortcut, boost pads, item rows and a painted island world.
export const WORLD = { w: 2900, h: 2150 };
export const ROAD_HALF = 88;
export const TOTAL_LAPS = 3;

const CONTROL = [
  [520, 1560], [950, 1600], [1380, 1530], [1720, 1620], [2080, 1510],
  [2360, 1260], [2280, 950], [2460, 640], [2210, 380], [1860, 300],
  [1620, 540], [1310, 360], [1010, 300], [770, 540], [530, 430],
  [310, 660], [440, 960], [270, 1260],
];

export function seededRandom(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function buildTrack() {
  const pts = [];
  const n = CONTROL.length, per = 52;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < per; j++) {
      const t = j / per, t2 = t * t, t3 = t2 * t;
      pts.push({
        x: 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        y: 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      });
    }
  }
  let length = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
    a.nx = -Math.sin(a.angle); a.ny = Math.cos(a.angle);
    length += Math.hypot(b.x - a.x, b.y - a.y);
    a.dist = length;
  }
  const curve = pts.map((p, i) => {
    const q = pts[(i + 26) % pts.length];
    let d = q.angle - p.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d);
  });
  const itemRows = [0.16, 0.40, 0.63, 0.86].map(f => Math.floor(f * pts.length));
  const boostPads = [0.055, 0.30, 0.545, 0.755, 0.955].map(f => Math.floor(f * pts.length));
  return { pts, length, curve, itemRows, boostPads, startIndex: 0 };
}

export function wrapIndex(track, i) {
  const n = track.pts.length;
  return ((Math.round(i) % n) + n) % n;
}

export function nearestIndex(track, x, y, hint) {
  const n = track.pts.length;
  let best = hint | 0, bestD = Infinity;
  for (let k = -70; k <= 70; k++) {
    const i = wrapIndex(track, hint + k), p = track.pts[i];
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  if (bestD > 420 * 420) {
    for (let i = 0; i < n; i += 6) {
      const p = track.pts[i], d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  return best;
}

// The dirt shortcut cuts the western hairpin: shorter, looser, worth learning.
export const SHORTCUT = [[452, 1010], [560, 1240], [640, 1470]];

function distToSegment(x, y, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - (a[0] + dx * t), y - (a[1] + dy * t));
}

export function surfaceAt(track, x, y, idx) {
  const p = track.pts[idx];
  const lateral = Math.abs((x - p.x) * p.nx + (y - p.y) * p.ny);
  if (lateral <= ROAD_HALF) return 'road';
  for (let i = 0; i < SHORTCUT.length - 1; i++)
    if (distToSegment(x, y, SHORTCUT[i], SHORTCUT[i + 1]) < 62) return 'dirt';
  return lateral <= ROAD_HALF + 26 ? 'kerb' : 'grass';
}

function pathOf(ctx, pts, close = true) {
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  if (close) ctx.closePath();
}

function strokeRoad(ctx, track, width, style, dash) {
  ctx.save();
  ctx.lineWidth = width; ctx.strokeStyle = style;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (dash) ctx.setLineDash(dash);
  pathOf(ctx, track.pts); ctx.stroke();
  ctx.restore();
}

function drawTree(ctx, x, y, r, rand, palm) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(20,60,40,.28)';
  ctx.beginPath(); ctx.ellipse(10, 14, r * 1.05, r * 0.55, 0, 0, 7); ctx.fill();
  if (palm) {
    ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(8, -r * 0.7, 16, -r * 1.15); ctx.stroke();
    ctx.strokeStyle = '#2e9e5b'; ctx.lineWidth = 6;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + rand();
      ctx.beginPath(); ctx.moveTo(16, -r * 1.15);
      ctx.quadraticCurveTo(16 + Math.cos(a) * r, -r * 1.15 + Math.sin(a) * r * 0.45 - 12,
        16 + Math.cos(a) * r * 1.5, -r * 1.15 + Math.sin(a) * r * 0.7 + 16);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#7a5230'; ctx.fillRect(-4, -4, 8, 16);
    for (const [ox, oy, rr, c] of [[0, -r * 0.5, r, '#2f8f57'], [-r * 0.55, -r * 0.2, r * 0.7, '#3aa765'], [r * 0.55, -r * 0.25, r * 0.72, '#27804c'], [0, -r * 0.95, r * 0.62, '#46bb74']]) {
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(ox, oy, rr, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,214,120,.8)';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc((rand() - .5) * r * 1.4, -r * (0.3 + rand() * 0.8), 3.4, 0, 7); ctx.fill(); }
  }
  ctx.restore();
}

function drawLantern(ctx, x, y, hue) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(30,30,60,.25)';
  ctx.beginPath(); ctx.ellipse(6, 8, 16, 7, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#4a3428'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(0, -34); ctx.stroke();
  const glow = ctx.createRadialGradient(0, -44, 2, 0, -44, 42);
  glow.addColorStop(0, 'rgba(255,226,150,.95)');
  glow.addColorStop(0.35, `hsla(${hue},95%,65%,.55)`);
  glow.addColorStop(1, 'rgba(255,200,100,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -44, 42, 0, 7); ctx.fill();
  ctx.fillStyle = `hsl(${hue},92%,62%)`;
  ctx.beginPath(); ctx.ellipse(0, -44, 11, 14, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(90,40,20,.55)'; ctx.lineWidth = 1.6;
  for (const o of [-7, 0, 7]) { ctx.beginPath(); ctx.ellipse(o * 0.4, -44, Math.abs(o) || 2, 14, 0, 0, 7); ctx.stroke(); }
  ctx.fillStyle = '#5a3a22'; ctx.fillRect(-6, -60, 12, 5); ctx.fillRect(-6, -31, 12, 5);
  ctx.restore();
}

function drawGrandstand(ctx, x, y, angle) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.fillStyle = 'rgba(20,40,60,.3)'; ctx.fillRect(-190, -58, 400, 140);
  ctx.fillStyle = '#e8eef4'; ctx.fillRect(-200, -78, 400, 140);
  const cols = ['#ff5d73', '#ffb84d', '#4dc9ff', '#7be495', '#c792ff', '#fff3f3'];
  const rand = seededRandom(77);
  for (let row = 0; row < 5; row++)
    for (let i = 0; i < 42; i++) {
      ctx.fillStyle = cols[(rand() * cols.length) | 0];
      ctx.beginPath(); ctx.arc(-188 + i * 9.2 + (row % 2) * 4, -58 + row * 20, 4.6, 0, 7); ctx.fill();
    }
  ctx.fillStyle = '#274b73'; ctx.fillRect(-212, -112, 424, 34);
  ctx.fillStyle = '#ffd166'; ctx.font = '900 25px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.fillText('LANTERN BAY GRAND PRIX', 0, -87);
  ctx.restore();
}

function drawLighthouse(ctx, x, y) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(20,50,70,.3)';
  ctx.beginPath(); ctx.ellipse(16, 12, 62, 24, 0, 0, 7); ctx.fill();
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#f4f6f8' : '#e6455a';
    const w0 = 34 - i * 3.4, w1 = 34 - (i + 1) * 3.4, y0 = -i * 34;
    ctx.beginPath(); ctx.moveTo(-w0, y0); ctx.lineTo(w0, y0); ctx.lineTo(w1, y0 - 34); ctx.lineTo(-w1, y0 - 34); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#22384f'; ctx.fillRect(-20, -196, 40, 28);
  ctx.fillStyle = '#ffe9a3'; ctx.fillRect(-13, -190, 26, 17);
  ctx.fillStyle = '#e6455a';
  ctx.beginPath(); ctx.moveTo(-26, -196); ctx.lineTo(26, -196); ctx.lineTo(0, -226); ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function renderWorld(track) {
  const c = document.createElement('canvas');
  c.width = WORLD.w; c.height = WORLD.h;
  const ctx = c.getContext('2d');
  const rand = seededRandom(20261223);

  const sea = ctx.createLinearGradient(0, 0, WORLD.w, WORLD.h);
  sea.addColorStop(0, '#1b7fa8'); sea.addColorStop(0.55, '#166e9e'); sea.addColorStop(1, '#0f5b8c');
  ctx.fillStyle = sea; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  ctx.strokeStyle = 'rgba(255,255,255,.20)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 260; i++) {
    const x = rand() * WORLD.w, y = rand() * WORLD.h, w = 24 + rand() * 60;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + w / 2, y - 7, x + w, y); ctx.stroke();
  }

  // Sandy island, then grass on top.
  const island = [[240, 420], [700, 170], [1400, 110], [2150, 160], [2620, 480], [2680, 1100], [2400, 1720], [1700, 1900], [900, 1920], [360, 1760], [120, 1150], [130, 640]];
  const blob = (pts, fill) => {
    ctx.fillStyle = fill; ctx.beginPath();
    pts.forEach(([x, y], i) => {
      const [nx, ny] = pts[(i + 1) % pts.length];
      const mx = (x + nx) / 2, my = (y + ny) / 2;
      if (!i) ctx.moveTo(mx, my); else ctx.quadraticCurveTo(x, y, mx, my);
    });
    ctx.closePath(); ctx.fill();
  };
  blob(island, '#f2d492');
  blob(island.map(([x, y]) => [x + (1450 - x) * 0.045, y + (1030 - y) * 0.055]), '#5dbb63');
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(20,90,40,.10)';
    ctx.beginPath(); ctx.ellipse(rand() * WORLD.w, rand() * WORLD.h, 18 + rand() * 46, 8 + rand() * 18, rand() * 3, 0, 7); ctx.fill();
  }

  // Dirt shortcut under the road edges.
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = '#c99a5e'; ctx.lineWidth = 118;
  ctx.beginPath(); SHORTCUT.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
  ctx.strokeStyle = '#b5854c'; ctx.lineWidth = 92; ctx.setLineDash([26, 34]); ctx.stroke();
  ctx.restore();

  // Kerbs in alternating bands, then asphalt, then centre dashes.
  const n = track.pts.length;
  for (let i = 0; i < n; i += 8) {
    ctx.strokeStyle = ((i / 8) | 0) % 2 ? '#e6455a' : '#f6f2ea';
    ctx.lineWidth = ROAD_HALF * 2 + 34; ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let j = 0; j <= 8; j++) { const p = track.pts[(i + j) % n]; j ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }
    ctx.stroke();
  }
  strokeRoad(ctx, track, ROAD_HALF * 2, '#3d4654');
  strokeRoad(ctx, track, ROAD_HALF * 2 - 26, '#454f5e');
  strokeRoad(ctx, track, 7, 'rgba(255,240,190,.85)', [42, 46]);
  strokeRoad(ctx, track, ROAD_HALF * 2 - 8, 'rgba(255,255,255,.0)');

  // Start / finish checker strip across the road.
  const s = track.pts[0];
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle);
  for (let r = 0; r < 4; r++) for (let col = 0; col < 12; col++) {
    ctx.fillStyle = (r + col) % 2 ? '#14181f' : '#ffffff';
    ctx.fillRect(-18 + r * 9, -ROAD_HALF + col * (ROAD_HALF * 2 / 12), 9, ROAD_HALF * 2 / 12);
  }
  ctx.restore();

  // Boost pads: glowing chevrons.
  for (const idx of track.boostPads) {
    const p = track.pts[idx];
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.fillStyle = 'rgba(255,140,40,.28)'; ctx.fillRect(-34, -58, 68, 116);
    ctx.strokeStyle = '#ffb03a'; ctx.lineWidth = 11; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const o of [-22, 4]) {
      ctx.beginPath(); ctx.moveTo(o - 14, -42); ctx.lineTo(o + 16, 0); ctx.lineTo(o - 14, 42); ctx.stroke();
    }
    ctx.restore();
  }

  drawGrandstand(ctx, 1080, 1825, 0);
  drawLighthouse(ctx, 2590, 760);

  // Houses with terracotta roofs in the infield.
  for (const [x, y, a] of [[1180, 900, .4], [1420, 1050, -.3], [900, 1120, .9], [1760, 900, .2], [2050, 1080, -.6], [680, 820, .1]]) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = 'rgba(20,50,40,.25)'; ctx.fillRect(-52, -34, 118, 86);
    ctx.fillStyle = '#fdf3df'; ctx.fillRect(-58, -42, 116, 84);
    ctx.fillStyle = '#d96b43';
    ctx.beginPath(); ctx.moveTo(-68, -42); ctx.lineTo(68, -42); ctx.lineTo(40, -78); ctx.lineTo(-40, -78); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7ec8e3'; ctx.fillRect(-40, -22, 24, 28); ctx.fillRect(16, -22, 24, 28);
    ctx.fillStyle = '#8a5a34'; ctx.fillRect(-9, 2, 18, 40);
    ctx.restore();
  }

  // Trees and palms kept clear of the racing surface.
  const clearOfRoad = (x, y, d) => track.pts.every((p, i) => i % 4 || Math.hypot(p.x - x, p.y - y) > d);
  let planted = 0, guard = 0;
  while (planted < 150 && guard++ < 4000) {
    const x = 160 + rand() * (WORLD.w - 320), y = 140 + rand() * (WORLD.h - 280);
    if (!clearOfRoad(x, y, ROAD_HALF + 78)) continue;
    drawTree(ctx, x, y, 26 + rand() * 30, rand, rand() > 0.62);
    planted++;
  }
  // Festival lanterns line the circuit.
  for (let i = 12; i < n; i += 46) {
    const p = track.pts[i], side = ((i / 46) | 0) % 2 ? 1 : -1;
    drawLantern(ctx, p.x + p.nx * side * (ROAD_HALF + 44), p.y + p.ny * side * (ROAD_HALF + 44), [18, 45, 330, 190][((i / 46) | 0) % 4]);
  }
  // Flowers sprinkled on the grass.
  for (let i = 0; i < 420; i++) {
    const x = rand() * WORLD.w, y = rand() * WORLD.h;
    if (!clearOfRoad(x, y, ROAD_HALF + 22)) continue;
    ctx.fillStyle = ['#ff8fab', '#ffd166', '#ffffff', '#c792ff'][(rand() * 4) | 0];
    ctx.beginPath(); ctx.arc(x, y, 3.6, 0, 7); ctx.fill();
  }
  return c;
}
