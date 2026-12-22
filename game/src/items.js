// items.js — floating lantern boxes and what falls out of them: an Ember
// Boost, a Bubble Shield, a dropped Coconut Peel and a homing Tide Pearl.
// Trailing racers draw stronger items, so last place is never hopeless.
import { wrapIndex } from './track.js';

export const ITEMS = {
  ember: { label: 'EMBER BOOST', icon: 'flame', colour: '#ff8a3d' },
  bubble: { label: 'BUBBLE SHIELD', icon: 'bubble', colour: '#6fd3ff' },
  coconut: { label: 'COCONUT PEEL', icon: 'coconut', colour: '#b5854c' },
  pearl: { label: 'TIDE PEARL', icon: 'pearl', colour: '#ff8fab' },
};

export function makeItemBoxes(track) {
  const boxes = [];
  for (const row of track.itemRows) {
    for (const lane of [-57, -19, 19, 57]) {
      const p = track.pts[wrapIndex(track, row)];
      boxes.push({ x: p.x + p.nx * lane, y: p.y + p.ny * lane, taken: 0, phase: lane * 0.05 });
    }
  }
  return boxes;
}

export function drawItemFor(place) {
  const roll = Math.random();
  if (place <= 2) return roll < 0.45 ? 'coconut' : roll < 0.8 ? 'bubble' : 'ember';
  if (place <= 5) return roll < 0.4 ? 'ember' : roll < 0.65 ? 'bubble' : roll < 0.85 ? 'pearl' : 'coconut';
  return roll < 0.5 ? 'ember' : roll < 0.85 ? 'pearl' : 'bubble';
}

export function updateItems(state, dt, events) {
  for (const box of state.boxes) if (box.taken > 0) box.taken -= dt;
  for (const r of state.racers) {
    if (!r.item) {
      for (const box of state.boxes) {
        if (box.taken > 0) continue;
        if (Math.hypot(box.x - r.x, box.y - r.y) < 46) {
          box.taken = 6;
          r.item = drawItemFor(r.place);
          r.itemTimer = 1.2 + Math.random() * 2.4;
          events.push({ type: 'pickup', racer: r, item: r.item, x: box.x, y: box.y });
          break;
        }
      }
    }
    // Boost pads reward the brave line through the fast corners.
    for (const idx of state.track.boostPads) {
      let d = Math.abs(r.idx - idx);
      d = Math.min(d, state.track.pts.length - d);
      if (d < 4 && Math.abs(r.speed) > 60) {
        if (r.boost < 0.7) events.push({ type: 'pad', racer: r });
        r.boost = Math.max(r.boost, 0.85);
      }
    }
  }
  // Coconut peels wait on the asphalt; a shield eats one hit, else you spin.
  for (const peel of state.peels) {
    peel.age += dt;
    for (const r of state.racers) {
      if (peel.dead || r.spin > 0 || Math.hypot(peel.x - r.x, peel.y - r.y) > 40) continue;
      peel.dead = true;
      if (r.shield > 0) { r.shield = 0; events.push({ type: 'shieldblock', racer: r }); }
      else { r.spin = 1.15; events.push({ type: 'spin', racer: r, cause: 'coconut' }); }
    }
  }
  state.peels = state.peels.filter(p => !p.dead && p.age < 45);
  // Tide Pearls hunt the kart ahead of whoever threw them.
  for (const pearl of state.pearls) {
    pearl.age += dt;
    const target = state.order.find(r => r.place === pearl.fromPlace - 1) || pearl.target;
    if (target && !target.finished) {
      const want = Math.atan2(target.y - pearl.y, target.x - pearl.x);
      let d = want - pearl.heading;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      pearl.heading += Math.max(-2.6 * dt, Math.min(2.6 * dt, d));
      if (Math.hypot(target.x - pearl.x, target.y - pearl.y) < 44) {
        pearl.dead = true;
        if (target.shield > 0) { target.shield = 0; events.push({ type: 'shieldblock', racer: target }); }
        else { target.spin = 1.3; events.push({ type: 'spin', racer: target, cause: 'pearl' }); }
      }
    }
    pearl.x += Math.cos(pearl.heading) * 640 * dt;
    pearl.y += Math.sin(pearl.heading) * 640 * dt;
  }
  state.pearls = state.pearls.filter(p => !p.dead && p.age < 7);
}

export function useItem(state, r, events) {
  if (!r.item || r.spin > 0) return;
  const item = r.item;
  r.item = null;
  if (item === 'ember') r.boost = Math.max(r.boost, 1.5);
  else if (item === 'bubble') r.shield = 9;
  else if (item === 'coconut') {
    state.peels.push({
      x: r.x - Math.cos(r.heading) * 48, y: r.y - Math.sin(r.heading) * 48,
      age: 0, dead: false,
    });
  } else if (item === 'pearl') {
    state.pearls.push({
      x: r.x + Math.cos(r.heading) * 52, y: r.y + Math.sin(r.heading) * 52,
      heading: r.heading, age: 0, dead: false, fromPlace: r.place,
      target: state.order.find(o => o.place === r.place - 1) || null,
    });
  }
  events.push({ type: 'use', racer: r, item });
}

export function rivalItemBrain(state, r, dt, events) {
  if (!r.item) return;
  r.itemTimer -= dt;
  if (r.itemTimer > 0) return;
  const ahead = state.order.find(o => o.place === r.place - 1);
  const closeAhead = ahead && Math.hypot(ahead.x - r.x, ahead.y - r.y) < 520;
  if (r.item === 'pearl' && !closeAhead) { r.itemTimer = 0.8; return; }
  if (r.item === 'coconut' && r.place === 8) { r.itemTimer = 1.4; return; }
  useItem(state, r, events);
}
