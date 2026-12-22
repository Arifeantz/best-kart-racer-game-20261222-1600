// shots.js — deterministic scenes for screenshots (?shot=grid|race|item|
// finish): the same game code, posed at the moments a player would brag
// about — the grid, a drifting corner fight, an item grab, the finish.
import { wrapIndex } from './track.js';

function pose(state, idx, lane, speed, lap, place, item) {
  const p = state.racers[0];
  const pt = state.track.pts[wrapIndex(state.track, idx)];
  p.x = pt.x + pt.nx * lane; p.y = pt.y + pt.ny * lane;
  p.heading = pt.angle; p.idx = wrapIndex(state.track, idx);
  p.vx = Math.cos(pt.angle) * speed; p.vy = Math.sin(pt.angle) * speed;
  p.speed = speed; p.lap = lap; p.place = place; p.item = item;
  p.progress = (lap - 1) * state.track.pts.length + idx;
  return p;
}

function scatterRivals(state, centreIdx, gaps) {
  const n = state.track.pts.length;
  state.racers.slice(1).forEach((r, i) => {
    const idx = wrapIndex(state.track, centreIdx + gaps[i]);
    const pt = state.track.pts[idx];
    const lane = [-46, 38, -18, 52, -54, 22, -30][i];
    r.x = pt.x + pt.nx * lane; r.y = pt.y + pt.ny * lane;
    r.heading = pt.angle; r.idx = idx; r.speed = 430;
    r.vx = Math.cos(pt.angle) * 430; r.vy = Math.sin(pt.angle) * 430;
    r.lap = state.racers[0].lap;
    r.progress = state.racers[0].progress + gaps[i];
    r.item = [null, 'ember', null, 'bubble', null, 'coconut', null][i];
    void n;
  });
  state.order = [...state.racers].sort((a, b) => b.progress - a.progress);
  state.order.forEach((r, i) => { r.place = i + 1; });
}

export function applyShot(state, shot) {
  const n = state.track.pts.length;
  state.time = 74.6;
  if (shot === 'grid') {
    state.phase = 'countdown';
    state.countdown = 2.4;
    state.time = 0;
    state.camZoom = 0.78;
    state.camAnchorY = 0.44;
    return true;
  }
  if (shot === 'race') {
    // Mid-race, lap 2, drifting through the eastern hairpin in a pack.
    const idx = Math.floor(n * 0.245);
    const p = pose(state, idx, -12, 505, 2, 3, 'ember');
    p.drift = 1; p.driftCharge = 0.92; p.boost = 0;
    p.heading += 0.38;
    scatterRivals(state, idx, [64, 30, -38, -84, -140, -205, -290]);
    state.phase = 'racing';
    state.message = 'LAP 2/3 — DRIFT FOR MINI-TURBO!';
    state.messageUntil = state.time + 99;
    for (let i = 0; i < 26; i++) {
      state.particles.push({
        x: p.x - Math.cos(p.heading) * (24 + i * 3) + (Math.random() - .5) * 30,
        y: p.y - Math.sin(p.heading) * (24 + i * 3) + (Math.random() - .5) * 30,
        vx: 0, vy: 0, life: 0.5 + Math.random() * 0.6,
        colour: i % 3 ? 'rgba(240,240,240,.9)' : '#ffb03a', size: 5 + Math.random() * 8,
      });
    }
    return true;
  }
  if (shot === 'item') {
    // Just grabbed a Tide Pearl from a lantern row, shield up, boosting.
    const row = state.track.itemRows[1];
    const p = pose(state, row - 30, -19, 640, 2, 5, 'pearl');
    p.boost = 1.1; p.shield = 6;
    scatterRivals(state, row - 30, [230, 150, 86, 44, -70, -150, -240]);
    state.phase = 'racing';
    state.message = 'TIDE PEARL — SPACE TO FIRE!';
    state.messageUntil = state.time + 99;
    state.floaters.push({ x: p.x, y: p.y - 30, text: '+ TIDE PEARL', colour: '#ff8fab', life: 1.3 });
    return true;
  }
  if (shot === 'finish') {
    // Crossing the line first on the final lap, confetti in the air.
    const p = pose(state, -3, -16, 590, 3, 1, 'bubble');
    p.boost = 0.9; p.bestLap = 41.8;
    scatterRivals(state, -3, [-72, -150, -235, -330, -440, -560, -700]);
    state.racers.forEach(r => { if (!r.bestLap) r.bestLap = 42.4 + r.id * 0.9; });
    state.phase = 'racing';
    state.message = '🏁 FINAL LAP — YOU LEAD!';
    state.messageUntil = state.time + 99;
    const cols = ['#ff5d73', '#ffd166', '#4dc9ff', '#7be495', '#c792ff'];
    for (let i = 0; i < 90; i++) {
      state.particles.push({
        x: p.x + (Math.random() - .5) * 560, y: p.y + (Math.random() - .5) * 420,
        vx: 0, vy: 0, life: 0.6 + Math.random() * 0.8,
        colour: cols[i % cols.length], size: 4 + Math.random() * 6,
      });
    }
    return true;
  }
  return false;
}
