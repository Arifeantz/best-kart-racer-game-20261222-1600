// racers.js — eight karts: your driving physics (drift, mini-turbo, off-road
// drag) and seven rivals who pick racing lines, defend, and use their items.
import { ROAD_HALF, nearestIndex, surfaceAt, wrapIndex } from './track.js';

export const ROSTER = [
  { name: 'YOU', body: '#ffcf3f', trim: '#e6455a', helmet: '#ff5d73' },
  { name: 'MIRA', body: '#ff5d73', trim: '#ffffff', helmet: '#ffd166' },
  { name: 'KOBO', body: '#4dc9ff', trim: '#173a5e', helmet: '#ffffff' },
  { name: 'PIP', body: '#7be495', trim: '#1d6b45', helmet: '#ffcf3f' },
  { name: 'ZARA', body: '#c792ff', trim: '#4b2a73', helmet: '#ff8fab' },
  { name: 'OTTO', body: '#ff9f43', trim: '#7a3b12', helmet: '#4dc9ff' },
  { name: 'NAMI', body: '#38d6c4', trim: '#0f5b57', helmet: '#ffffff' },
  { name: 'BRAM', body: '#f2f2f2', trim: '#e6455a', helmet: '#173a5e' },
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function angleDelta(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function placeOnGrid(track, racers) {
  racers.forEach((r, i) => {
    const row = (i / 2) | 0, col = i % 2 ? 1 : -1;
    const idx = wrapIndex(track, -34 - row * 15);
    const p = track.pts[idx];
    r.x = p.x + p.nx * col * 42; r.y = p.y + p.ny * col * 42;
    r.heading = p.angle; r.vx = 0; r.vy = 0; r.speed = 0;
    r.idx = idx; r.lap = 1; r.progress = -34 - row * 15;
    r.item = null; r.boost = 0; r.shield = 0; r.spin = 0;
    r.drift = 0; r.driftCharge = 0; r.finished = 0; r.place = i + 1;
    r.lane = col * 34; r.laneTimer = 2 + i; r.itemTimer = 3 + i * 1.7;
    r.bestLap = 0; r.lapStart = 0;
  });
}

export function makeRacers() {
  return ROSTER.map((look, i) => ({
    ...look, id: i, isPlayer: i === 0,
    skill: i === 0 ? 1 : 0.90 + ((i * 37) % 10) * 0.012,
    x: 0, y: 0, vx: 0, vy: 0, heading: 0, speed: 0, idx: 0, lap: 1,
    progress: 0, place: i + 1, item: null, boost: 0, shield: 0, spin: 0,
    drift: 0, driftCharge: 0, finished: 0, lane: 0, laneTimer: 0,
    itemTimer: 0, bestLap: 0, lapStart: 0, smoke: 0,
  }));
}

function driveKart(r, dt, steer, throttle, brake, wantDrift, surface, events) {
  const offRoad = surface === 'grass';
  const dirt = surface === 'dirt' || surface === 'kerb';
  let top = 560 * r.skill;
  if (offRoad) top *= 0.46; else if (dirt) top *= 0.78;
  if (r.boost > 0) { top += 300; r.boost -= dt; }
  if (r.spin > 0) {
    r.spin -= dt;
    r.heading += dt * 11;
    r.vx *= Math.pow(0.12, dt); r.vy *= Math.pow(0.12, dt);
  } else {
    const speedRatio = clamp(Math.abs(r.speed) / 300, 0, 1);
    const drifting = wantDrift && Math.abs(steer) > 0.1 && r.speed > 230;
    if (drifting) {
      if (!r.drift) r.drift = Math.sign(steer);
      r.driftCharge = Math.min(1.6, r.driftCharge + dt);
      r.smoke = 1;
    } else if (r.drift) {
      if (r.driftCharge > 0.55) {
        r.boost = Math.max(r.boost, 0.55 + r.driftCharge * 0.55);
        events.push({ type: 'miniturbo', racer: r });
      }
      r.drift = 0; r.driftCharge = 0;
    }
    const turnRate = (drifting ? 3.1 : 2.15) * (0.45 + 0.55 * speedRatio);
    r.heading += steer * turnRate * dt * (r.speed < -5 ? -1 : 1);
    const fx = Math.cos(r.heading), fy = Math.sin(r.heading);
    const accel = throttle > 0 ? (r.boost > 0 ? 760 : 470) : 0;
    r.vx += fx * accel * throttle * dt;
    r.vy += fy * accel * throttle * dt;
    if (brake) { r.vx -= fx * 620 * dt; r.vy -= fy * 620 * dt; }
    // Grip: velocity is pulled toward the heading; drifting loosens the pull
    // so the kart slides sideways with intent instead of snapping round.
    const along = r.vx * fx + r.vy * fy;
    const latX = r.vx - fx * along, latY = r.vy - fy * along;
    const grip = Math.pow(drifting ? 0.10 : 0.0015, dt);
    r.vx = fx * along + latX * grip;
    r.vy = fy * along + latY * grip;
    const drag = Math.pow(offRoad ? 0.35 : 0.72, dt);
    r.vx *= drag; r.vy *= drag;
    const sp = Math.hypot(r.vx, r.vy);
    if (sp > top) { r.vx *= top / sp; r.vy *= top / sp; }
  }
  r.x += r.vx * dt; r.y += r.vy * dt;
  r.speed = r.vx * Math.cos(r.heading) + r.vy * Math.sin(r.heading);
  if (r.shield > 0) r.shield -= dt;
}

export function updatePlayer(state, dt, input, events) {
  const r = state.racers[0];
  const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  driveKart(r, dt, steer, input.up ? 1 : 0, input.down, input.drift,
    surfaceAt(state.track, r.x, r.y, r.idx), events);
}

export function updateRival(state, r, dt, events) {
  const track = state.track;
  r.laneTimer -= dt;
  if (r.laneTimer <= 0) {
    r.laneTimer = 2.2 + Math.random() * 3;
    r.lane = (Math.random() * 2 - 1) * (ROAD_HALF - 34);
  }
  const lookAhead = 26 + Math.abs(r.speed) * 0.055;
  const target = track.pts[wrapIndex(track, r.idx + lookAhead)];
  // Aim at the racing line: swing wide before a corner, clip the apex inside it.
  const bend = track.curve[wrapIndex(track, r.idx + 30)];
  const lane = r.lane * clamp(1 - bend * 1.6, 0.25, 1);
  const tx = target.x + target.nx * lane, ty = target.y + target.ny * lane;
  const want = Math.atan2(ty - r.y, tx - r.x);
  const steer = clamp(angleDelta(want, r.heading) * 2.4, -1, 1);
  // Rubber-banding is gentle: rivals far behind hurry, leaders ease a touch,
  // so a comeback is always on but a clean run still wins.
  const gap = state.racers[0].progress - r.progress;
  const hurry = clamp(1 + gap * 0.00016, 0.94, 1.07);
  const cornerSpeed = 560 * r.skill * hurry * clamp(1.12 - bend * 1.05, 0.52, 1);
  const throttle = r.speed < cornerSpeed ? 1 : 0;
  const brake = r.speed > cornerSpeed + 130;
  const wantDrift = bend > 0.42 && r.speed > 330 && Math.abs(steer) > 0.55;
  driveKart(r, dt, steer, throttle, brake, wantDrift,
    surfaceAt(track, r.x, r.y, r.idx), events);
}

export function updateProgress(state, dt, events) {
  const track = state.track, n = track.pts.length;
  for (const r of state.racers) {
    const prev = r.idx;
    r.idx = nearestIndex(track, r.x, r.y, r.idx);
    let step = r.idx - prev;
    if (step > n / 2) step -= n;
    if (step < -n / 2) step += n;
    r.progress += step;
    const lapNow = Math.floor(r.progress / n) + 1;
    if (lapNow > r.lap && !r.finished) {
      r.lap = lapNow;
      const lapTime = state.time - r.lapStart;
      if (r.lapStart > 0 && (!r.bestLap || lapTime < r.bestLap)) r.bestLap = lapTime;
      r.lapStart = state.time;
      events.push({ type: 'lap', racer: r, lap: lapNow });
    }
  }
  const order = [...state.racers].sort((a, b) =>
    (b.finished ? 1e9 - b.finished : b.progress) - (a.finished ? 1e9 - a.finished : a.progress));
  order.forEach((r, i) => { r.place = i + 1; });
  state.order = order;
}

export function collideKarts(state) {
  const rs = state.racers;
  for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
    const a = rs[i], b = rs[j];
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d > 0.01 && d < 52) {
      const push = (52 - d) / 2, ux = dx / d, uy = dy / d;
      a.x -= ux * push; a.y -= uy * push;
      b.x += ux * push; b.y += uy * push;
      const bump = 60;
      a.vx -= ux * bump; a.vy -= uy * bump;
      b.vx += ux * bump; b.vy += uy * bump;
    }
  }
}
