// render.js — the chase camera that keeps your kart pointing up-screen,
// hand-drawn karts with drivers and spoilers, glowing item lanterns, and a
// HUD with position, lap counter, standings, minimap, speed and item slot.
import { ITEMS } from './items.js';
import { TOTAL_LAPS, WORLD } from './track.js';

export const VIEW = { w: 1280, h: 720 };
const FONT = 'system-ui, "Segoe UI", sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(13,32,48,${alpha})`;
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,.55)'; ctx.lineWidth = 2; ctx.stroke();
}

export function cameraFor(state) {
  const p = state.racers[0];
  const ahead = 95;
  return {
    cx: p.x + Math.cos(p.heading) * ahead,
    cy: p.y + Math.sin(p.heading) * ahead,
    rot: -Math.PI / 2 - p.heading,
    zoom: state.camZoom || (0.98 - Math.min(0.16, Math.abs(p.speed) / 5200)),
    ax: VIEW.w / 2, ay: VIEW.h * (state.camAnchorY || 0.62),
  };
}

export function project(cam, x, y) {
  const dx = x - cam.cx, dy = y - cam.cy;
  const c = Math.cos(cam.rot), s = Math.sin(cam.rot);
  return [cam.ax + (dx * c - dy * s) * cam.zoom, cam.ay + (dx * s + dy * c) * cam.zoom];
}

function drawKart(ctx, r, time) {
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.rotate(r.heading);
  ctx.fillStyle = 'rgba(10,25,35,.35)';
  ctx.beginPath(); ctx.ellipse(3, 9, 34, 20, 0, 0, 7); ctx.fill();
  if (r.boost > 0) {
    const flick = 26 + Math.sin(time * 42 + r.id) * 9;
    const flame = ctx.createLinearGradient(-28, 0, -28 - flick - 22, 0);
    flame.addColorStop(0, '#fff3b0'); flame.addColorStop(0.45, '#ff9f43'); flame.addColorStop(1, 'rgba(255,80,60,0)');
    ctx.fillStyle = flame;
    for (const oy of [-11, 11]) {
      ctx.beginPath();
      ctx.moveTo(-27, oy - 6); ctx.lineTo(-30 - flick, oy); ctx.lineTo(-27, oy + 6);
      ctx.closePath(); ctx.fill();
    }
  }
  // Wheels with pale hubcaps.
  for (const [wx, wy, wr] of [[19, -21, 10], [19, 21, 10], [-19, -22, 12], [-19, 22, 12]]) {
    ctx.fillStyle = '#1b2129';
    ctx.beginPath(); ctx.arc(wx, wy, wr, 0, 7); ctx.fill();
    ctx.fillStyle = '#dfe7ee';
    ctx.beginPath(); ctx.arc(wx, wy, wr * 0.45, 0, 7); ctx.fill();
  }
  // Body: nose cone, side pods, seat and a tall rear spoiler.
  ctx.fillStyle = r.body;
  roundRect(ctx, -30, -19, 62, 38, 15); ctx.fill();
  ctx.beginPath(); ctx.moveTo(28, -13); ctx.lineTo(46, 0); ctx.lineTo(28, 13); ctx.closePath(); ctx.fill();
  ctx.fillStyle = r.trim;
  roundRect(ctx, -30, -19, 62, 6, 3); ctx.fill();
  roundRect(ctx, -30, 13, 62, 6, 3); ctx.fill();
  ctx.fillRect(-38, -26, 9, 52);
  ctx.fillStyle = 'rgba(20,30,45,.9)';
  ctx.font = `900 16px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(r.id + 1), 33, 1);
  // Driver: suit, arms to the wheel, helmet with a dark visor.
  ctx.fillStyle = '#274b73';
  ctx.beginPath(); ctx.ellipse(-8, 0, 14, 12, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#274b73'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, -11); ctx.lineTo(9, -8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-4, 11); ctx.lineTo(9, 8); ctx.stroke();
  ctx.strokeStyle = '#232a33'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(11, 0, 8, 0, 7); ctx.stroke();
  ctx.fillStyle = r.helmet;
  ctx.beginPath(); ctx.arc(-10, 0, 12.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#17324a';
  ctx.beginPath(); ctx.ellipse(-4, 0, 7, 9.5, 0, -1.25, 1.25); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.beginPath(); ctx.ellipse(-15, -6, 4.5, 3, -0.6, 0, 7); ctx.fill();
  if (r.shield > 0) {
    ctx.strokeStyle = 'rgba(111,211,255,.9)'; ctx.lineWidth = 3.5;
    ctx.fillStyle = 'rgba(111,211,255,.16)';
    ctx.beginPath(); ctx.arc(2, 0, 47 + Math.sin(time * 5) * 3, 0, 7); ctx.fill(); ctx.stroke();
  }
  if (r.spin > 0) {
    ctx.fillStyle = '#ffd166'; ctx.font = `900 19px ${FONT}`;
    for (let i = 0; i < 3; i++) {
      const a = time * 7 + i * 2.1;
      ctx.fillText('★', Math.cos(a) * 30, -26 + Math.sin(a) * 7);
    }
  }
  ctx.restore();
}

export function drawItemIcon(ctx, item, x, y, size) {
  const meta = ITEMS[item];
  ctx.save(); ctx.translate(x, y);
  if (meta.icon === 'flame') {
    ctx.fillStyle = '#ff8a3d';
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.quadraticCurveTo(size * 0.85, -size * 0.1, size * 0.55, size * 0.55);
    ctx.quadraticCurveTo(size * 0.3, size, 0, size);
    ctx.quadraticCurveTo(-size * 0.75, size * 0.8, -size * 0.6, size * 0.15);
    ctx.quadraticCurveTo(-size * 0.45, -size * 0.45, 0, -size);
    ctx.fill();
    ctx.fillStyle = '#ffe9a3';
    ctx.beginPath(); ctx.ellipse(0, size * 0.42, size * 0.32, size * 0.48, 0, 0, 7); ctx.fill();
  } else if (meta.icon === 'bubble') {
    ctx.strokeStyle = '#6fd3ff'; ctx.lineWidth = size * 0.16;
    ctx.fillStyle = 'rgba(111,211,255,.25)';
    ctx.beginPath(); ctx.arc(0, 0, size * 0.85, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.beginPath(); ctx.ellipse(-size * 0.32, -size * 0.36, size * 0.2, size * 0.12, -0.7, 0, 7); ctx.fill();
  } else if (meta.icon === 'coconut') {
    ctx.fillStyle = '#8a5a34';
    ctx.beginPath(); ctx.arc(0, size * 0.1, size * 0.78, 0, 7); ctx.fill();
    ctx.fillStyle = '#fdf3df';
    ctx.beginPath(); ctx.ellipse(0, -size * 0.42, size * 0.62, size * 0.3, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#5a3a22';
    for (const o of [-0.28, 0, 0.28]) { ctx.beginPath(); ctx.arc(o * size, size * 0.12, size * 0.1, 0, 7); ctx.fill(); }
  } else {
    const g = ctx.createRadialGradient(-size * 0.3, -size * 0.3, 2, 0, 0, size);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#ffd6e7'); g.addColorStop(1, '#ff8fab');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, size * 0.82, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,143,171,.8)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, size * 1.02, time0() % 6.3, (time0() % 6.3) + 4.2); ctx.stroke();
  }
  ctx.restore();
}
let _t = 0;
function time0() { return _t; }

function drawWorldObjects(ctx, state, cam) {
  ctx.save();
  ctx.translate(cam.ax, cam.ay);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.rotate(cam.rot);
  ctx.translate(-cam.cx, -cam.cy);
  ctx.drawImage(state.worldCanvas, 0, 0);

  // Start gantry with checkered banner over the finish line.
  const s = state.track.pts[0];
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle);
  ctx.fillStyle = '#274b73';
  ctx.fillRect(-8, -128, 16, 34); ctx.fillRect(-8, 94, 16, 34);
  ctx.fillStyle = '#173a5e'; ctx.fillRect(-13, -108, 26, 216);
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = i % 2 ? '#ffffff' : '#14181f';
    ctx.fillRect(-13, -108 + i * 15.5, 26, 15.5);
  }
  ctx.fillStyle = 'rgba(255,209,102,.95)';
  ctx.font = `900 21px ${FONT}`; ctx.textAlign = 'center';
  ctx.save(); ctx.rotate(Math.PI / 2); ctx.fillText('FINISH', 0, 7); ctx.restore();
  ctx.restore();

  // Item lanterns bob and glow until somebody grabs one.
  for (const box of state.boxes) {
    if (box.taken > 0) continue;
    const bob = Math.sin(state.time * 3 + box.phase) * 5;
    ctx.save(); ctx.translate(box.x, box.y + bob);
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 46);
    glow.addColorStop(0, 'rgba(255,230,160,.85)');
    glow.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 46, 0, 7); ctx.fill();
    ctx.rotate(Math.sin(state.time * 2 + box.phase) * 0.16);
    ctx.fillStyle = '#ffb03a';
    roundRect(ctx, -19, -23, 38, 46, 12); ctx.fill();
    ctx.strokeStyle = '#b85c1e'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#fff7e0';
    ctx.font = `900 30px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.fillStyle = '#7a3b12'; ctx.fillRect(-11, -30, 22, 7); ctx.fillRect(-11, 23, 22, 7);
    ctx.restore();
  }
  for (const peel of state.peels) {
    ctx.save(); ctx.translate(peel.x, peel.y); ctx.rotate(peel.age);
    ctx.fillStyle = '#8a5a34'; ctx.beginPath(); ctx.arc(0, 0, 17, 0, 7); ctx.fill();
    ctx.fillStyle = '#fdf3df'; ctx.beginPath(); ctx.ellipse(0, -6, 13, 7, 0, 0, 7); ctx.fill();
    ctx.restore();
  }
  for (const pearl of state.pearls) {
    const g = ctx.createRadialGradient(pearl.x - 6, pearl.y - 6, 2, pearl.x, pearl.y, 24);
    g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#ff8fab');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(pearl.x, pearl.y, 19, 0, 7); ctx.fill();
  }
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const sorted = [...state.racers].sort((a, b) => a.y - b.y);
  for (const r of sorted) drawKart(ctx, r, state.time);
  ctx.restore();

  // Name plates stay upright in screen space.
  ctx.font = `800 15px ${FONT}`; ctx.textAlign = 'center';
  for (const r of state.racers) {
    const [x, y] = project(cam, r.x, r.y);
    if (x < -60 || x > VIEW.w + 60 || y < -60 || y > VIEW.h + 60) continue;
    const label = r.isPlayer ? '▼ YOU' : `${r.place}. ${r.name}`;
    const w = ctx.measureText(label).width + 18;
    ctx.fillStyle = r.isPlayer ? 'rgba(230,69,90,.92)' : 'rgba(13,32,48,.78)';
    roundRect(ctx, x - w / 2, y - 66, w, 24, 12); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y - 53);
  }
  ctx.font = `900 24px ${FONT}`;
  for (const f of state.floaters) {
    const [x, y] = project(cam, f.x, f.y);
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.strokeStyle = 'rgba(13,32,48,.85)'; ctx.lineWidth = 5;
    ctx.strokeText(f.text, x, y - (1.4 - f.life) * 46);
    ctx.fillStyle = f.colour;
    ctx.fillText(f.text, x, y - (1.4 - f.life) * 46);
  }
  ctx.globalAlpha = 1;
}

function formatTime(t) {
  if (!t) return '--:--.-';
  const m = (t / 60) | 0, s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function drawMinimap(ctx, state) {
  const x = VIEW.w - 252, y = 18, w = 234, h = 176;
  panel(ctx, x, y, w, h, 0.66);
  const sx = w / WORLD.w, sy = h / WORLD.h, sc = Math.min(sx, sy) * 0.94;
  const ox = x + (w - WORLD.w * sc) / 2, oy = y + (h - WORLD.h * sc) / 2;
  ctx.strokeStyle = '#f6f2ea'; ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.beginPath();
  state.track.pts.forEach((p, i) => i % 6 ? ctx.lineTo(ox + p.x * sc, oy + p.y * sc) : (i === 0 && ctx.moveTo(ox + p.x * sc, oy + p.y * sc)));
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#3d4654'; ctx.lineWidth = 4; ctx.stroke();
  const s = state.track.pts[0];
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(ox + s.x * sc - 3, oy + s.y * sc - 8, 6, 16);
  for (const r of state.racers) {
    ctx.fillStyle = r.body;
    ctx.strokeStyle = r.isPlayer ? '#ffffff' : 'rgba(0,0,0,.5)';
    ctx.lineWidth = r.isPlayer ? 3 : 1.5;
    ctx.beginPath(); ctx.arc(ox + r.x * sc, oy + r.y * sc, r.isPlayer ? 7 : 5, 0, 7); ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = '#ffffff'; ctx.font = `800 13px ${FONT}`; ctx.textAlign = 'left';
  ctx.fillText('LANTERN BAY', x + 14, y + 22);
}

function drawHud(ctx, state) {
  const p = state.racers[0];
  panel(ctx, 18, 18, 238, 104);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd166'; ctx.font = `900 58px ${FONT}`;
  const ord = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][p.place - 1];
  ctx.fillText(ord, 36, 82);
  ctx.fillStyle = '#ffffff'; ctx.font = `800 24px ${FONT}`;
  ctx.fillText(`LAP ${Math.min(p.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 150, 58);
  ctx.font = `700 19px ${FONT}`; ctx.fillStyle = '#bfe3f5';
  ctx.fillText(formatTime(state.time), 150, 88);

  // Live standings with coloured kart chips.
  panel(ctx, 18, 138, 196, 8 * 27 + 16, 0.58);
  ctx.font = `800 17px ${FONT}`;
  state.order.forEach((r, i) => {
    const y = 168 + i * 27;
    ctx.fillStyle = r.body;
    roundRect(ctx, 32, y - 14, 26, 17, 5); ctx.fill();
    ctx.fillStyle = r.isPlayer ? '#ffd166' : '#ffffff';
    ctx.fillText(`${i + 1}. ${r.name}`, 68, y);
    if (r.item) { ctx.fillStyle = ITEMS[r.item].colour; ctx.beginPath(); ctx.arc(192, y - 6, 6, 0, 7); ctx.fill(); }
  });

  drawMinimap(ctx, state);

  // Speedometer and item slot, bottom right.
  panel(ctx, VIEW.w - 252, VIEW.h - 132, 234, 114);
  const kmh = Math.round(Math.abs(p.speed) * 0.24);
  ctx.fillStyle = '#ffffff'; ctx.font = `900 52px ${FONT}`; ctx.textAlign = 'right';
  ctx.fillText(String(kmh), VIEW.w - 92, VIEW.h - 62);
  ctx.font = `800 18px ${FONT}`; ctx.fillStyle = '#bfe3f5';
  ctx.fillText('km/h', VIEW.w - 36, VIEW.h - 62);
  ctx.fillStyle = 'rgba(255,255,255,.18)';
  roundRect(ctx, VIEW.w - 232, VIEW.h - 48, 196, 13, 7); ctx.fill();
  ctx.fillStyle = p.boost > 0 ? '#ff8a3d' : '#4dc9ff';
  roundRect(ctx, VIEW.w - 232, VIEW.h - 48, 196 * Math.min(1, Math.abs(p.speed) / 860), 13, 7); ctx.fill();
  ctx.textAlign = 'left'; ctx.font = `800 15px ${FONT}`; ctx.fillStyle = '#ffd166';
  ctx.fillText(p.boost > 0 ? 'BOOST!' : 'SPEED', VIEW.w - 232, VIEW.h - 96);

  panel(ctx, VIEW.w - 392, VIEW.h - 132, 122, 114, p.item ? 0.85 : 0.55);
  ctx.fillStyle = '#ffd166'; ctx.font = `800 14px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillText('ITEM · SPACE', VIEW.w - 331, VIEW.h - 104);
  if (p.item) {
    drawItemIcon(ctx, p.item, VIEW.w - 331, VIEW.h - 70, 24);
    ctx.fillStyle = '#ffffff'; ctx.font = `900 14px ${FONT}`;
    ctx.fillText(ITEMS[p.item].label, VIEW.w - 331, VIEW.h - 30);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.font = `900 34px ${FONT}`;
    ctx.fillText('?', VIEW.w - 331, VIEW.h - 60);
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('grab a lantern', VIEW.w - 331, VIEW.h - 30);
  }

  if (p.driftCharge > 0.08) {
    const w = 300, x = (VIEW.w - w) / 2, y = VIEW.h - 58;
    panel(ctx, x - 14, y - 34, w + 28, 58, 0.6);
    ctx.fillStyle = '#ffffff'; ctx.font = `900 16px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(p.driftCharge > 0.55 ? 'MINI-TURBO READY — RELEASE SHIFT!' : 'DRIFTING…', VIEW.w / 2, y - 12);
    ctx.fillStyle = 'rgba(255,255,255,.2)';
    roundRect(ctx, x, y, w, 14, 7); ctx.fill();
    ctx.fillStyle = p.driftCharge > 0.55 ? '#ff8a3d' : '#4dc9ff';
    roundRect(ctx, x, y, w * Math.min(1, p.driftCharge / 1.2), 14, 7); ctx.fill();
  }

  ctx.fillStyle = 'rgba(13,32,48,.55)';
  roundRect(ctx, 14, VIEW.h - 42, 560, 30, 15); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.font = `700 15px ${FONT}`; ctx.textAlign = 'left';
  ctx.fillText('↑ drive · ←→ steer · SHIFT drift · SPACE item · P pause · R restart · M mute', 28, VIEW.h - 22);

  if (state.message && state.messageUntil > state.time && state.phase === 'racing') {
    ctx.textAlign = 'center';
    ctx.font = `900 42px ${FONT}`;
    ctx.strokeStyle = 'rgba(13,32,48,.9)'; ctx.lineWidth = 9;
    ctx.strokeText(state.message, VIEW.w / 2, 66);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(state.message, VIEW.w / 2, 66);
  }
}

function drawTitle(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, 'rgba(10,38,64,.30)');
  g.addColorStop(1, 'rgba(10,38,64,.78)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.font = `900 92px ${FONT}`;
  ctx.strokeStyle = 'rgba(13,32,48,.95)'; ctx.lineWidth = 16;
  ctx.strokeText('LANTERN BAY', VIEW.w / 2, 150);
  ctx.fillStyle = '#ffd166'; ctx.fillText('LANTERN BAY', VIEW.w / 2, 150);
  ctx.font = `900 64px ${FONT}`;
  ctx.strokeText('KART GP', VIEW.w / 2, 222);
  ctx.fillStyle = '#ff5d73'; ctx.fillText('KART GP', VIEW.w / 2, 222);
  ctx.fillStyle = '#ffffff'; ctx.font = `800 25px ${FONT}`;
  ctx.fillText('8 karts · 3 laps · drift for mini-turbo · lantern items · one dirt shortcut', VIEW.w / 2, 272);
  panel(ctx, VIEW.w / 2 - 330, 308, 660, 176, 0.82);
  ctx.font = `700 23px ${FONT}`; ctx.fillStyle = '#eaf6ff';
  const lines = [
    '↑ / W  drive        ↓ / S  brake & reverse',
    '← → / A D  steer     SHIFT  hold to drift, release for boost',
    'SPACE  use item      P pause · R restart · M mute',
    'Grab glowing lanterns: Ember Boost, Bubble Shield,',
    'Coconut Peel and the homing Tide Pearl.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.w / 2, 348 + i * 31));
  const pulse = 1 + Math.sin(state.time * 4) * 0.03;
  ctx.save(); ctx.translate(VIEW.w / 2, 566); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#e6455a'; roundRect(ctx, -190, -36, 380, 72, 36); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = `900 32px ${FONT}`;
  ctx.fillText('▶  START RACE', 0, 11);
  ctx.restore();
  ctx.font = `700 18px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.fillText('or press ENTER — cross the finish first!', VIEW.w / 2, 640);
}

function drawResults(ctx, state) {
  ctx.fillStyle = 'rgba(10,32,52,.62)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, VIEW.w / 2 - 320, 92, 640, 520, 0.92);
  const p = state.racers[0];
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166'; ctx.font = `900 58px ${FONT}`;
  ctx.fillText(p.place === 1 ? '🏆 YOU WIN!' : `FINISHED ${['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][p.place - 1]}`, VIEW.w / 2, 168);
  ctx.fillStyle = '#ffffff'; ctx.font = `800 21px ${FONT}`;
  ctx.fillText(`Race time ${formatTime(state.finishTime || state.time)} · best lap ${formatTime(p.bestLap)}`, VIEW.w / 2, 204);
  ctx.font = `800 23px ${FONT}`; ctx.textAlign = 'left';
  state.order.forEach((r, i) => {
    const y = 258 + i * 40;
    if (r.isPlayer) { ctx.fillStyle = 'rgba(255,209,102,.22)'; roundRect(ctx, VIEW.w / 2 - 282, y - 28, 564, 36, 10); ctx.fill(); }
    ctx.fillStyle = r.body; roundRect(ctx, VIEW.w / 2 - 262, y - 22, 40, 24, 7); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${i + 1}.  ${r.name}`, VIEW.w / 2 - 206, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#bfe3f5';
    ctx.fillText(r.bestLap ? `best ${formatTime(r.bestLap)}` : '', VIEW.w / 2 + 262, y);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffd166'; ctx.font = `900 26px ${FONT}`;
  ctx.fillText('Press R or click to race again', VIEW.w / 2, 586);
}

export function render(ctx, state) {
  _t = state.time;
  const cam = cameraFor(state);
  ctx.fillStyle = '#166e9e';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawWorldObjects(ctx, state, cam);
  if (state.phase !== 'title') drawHud(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'countdown') {
    const n = Math.ceil(state.countdown);
    ctx.textAlign = 'center';
    ctx.font = `900 170px ${FONT}`;
    ctx.strokeStyle = 'rgba(13,32,48,.92)'; ctx.lineWidth = 22;
    const label = state.countdown > 0.15 ? String(Math.min(3, n)) : 'GO!';
    ctx.strokeText(label, VIEW.w / 2, 238);
    ctx.fillStyle = label === 'GO!' ? '#7be495' : '#ffd166';
    ctx.fillText(label, VIEW.w / 2, 238);
    ctx.font = `900 30px ${FONT}`; ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(13,32,48,.85)'; ctx.lineWidth = 7;
    ctx.strokeText('ON THE GRID — 8 KARTS, 3 LAPS', VIEW.w / 2, 292);
    ctx.fillText('ON THE GRID — 8 KARTS, 3 LAPS', VIEW.w / 2, 292);
  }
  if (state.phase === 'paused') {
    ctx.fillStyle = 'rgba(10,32,52,.6)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = `900 64px ${FONT}`;
    ctx.fillText('PAUSED', VIEW.w / 2, 340);
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText('Press P to keep racing', VIEW.w / 2, 392);
  }
  if (state.phase === 'results') drawResults(ctx, state);
  if (state.muted) {
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.font = `800 16px ${FONT}`; ctx.textAlign = 'right';
    ctx.fillText('🔇 muted (M)', VIEW.w - 22, VIEW.h - 20);
  }
}
