// main.js — Lantern Bay Kart GP: boot, keyboard, the race state machine
// (title → countdown → racing → results), particles and event fanfare.
import { buildTrack, renderWorld, TOTAL_LAPS } from './track.js';
import { makeRacers, placeOnGrid, updatePlayer, updateRival, updateProgress, collideKarts } from './racers.js';
import { makeItemBoxes, updateItems, useItem, rivalItemBrain, ITEMS } from './items.js';
import { render, VIEW } from './render.js';
import { KartAudio } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const audio = new KartAudio();

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  canvas.width = VIEW.w; canvas.height = VIEW.h;
  canvas.style.width = `${VIEW.w * scale}px`;
  canvas.style.height = `${VIEW.h * scale}px`;
  canvas.style.left = `${(window.innerWidth - VIEW.w * scale) / 2}px`;
  canvas.style.top = `${(window.innerHeight - VIEW.h * scale) / 2}px`;
  canvas.style.position = 'fixed';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const track = buildTrack();
const state = {
  track,
  worldCanvas: renderWorld(track),
  racers: makeRacers(),
  boxes: makeItemBoxes(track),
  peels: [], pearls: [], particles: [], floaters: [],
  order: [], phase: 'title', time: 0, countdown: 0,
  message: '', messageUntil: 0, finishTime: 0, muted: false,
};
placeOnGrid(track, state.racers);
state.order = [...state.racers];

const input = { up: false, down: false, left: false, right: false, drift: false };
const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'drift', ShiftRight: 'drift',
};

function announce(text) { status.textContent = text; }
function say(text, seconds = 2.4) {
  state.message = text;
  state.messageUntil = state.time + seconds;
  announce(text);
}

function startRace() {
  placeOnGrid(track, state.racers);
  state.boxes = makeItemBoxes(track);
  state.peels = []; state.pearls = []; state.particles = []; state.floaters = [];
  state.order = [...state.racers];
  state.time = 0; state.finishTime = 0;
  state.phase = 'countdown';
  state.countdown = 3.6;
  state.lastBeep = 4;
  say('ON THE GRID — 8 KARTS, 3 LAPS', 3.4);
}

function burst(x, y, colour, count = 16, speed = 190) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random());
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.45 + Math.random() * 0.55, colour, size: 3.5 + Math.random() * 5,
    });
  }
}

function handleEvents(events) {
  const player = state.racers[0];
  for (const e of events) {
    if (e.type === 'pickup') {
      burst(e.x, e.y, '#ffd166', 18);
      if (e.racer.isPlayer) {
        audio.pickup();
        state.floaters.push({ x: player.x, y: player.y - 34, text: `+ ${ITEMS[e.item].label}`, colour: ITEMS[e.item].colour, life: 1.4 });
        announce(`Picked up ${ITEMS[e.item].label}. Press Space to use it.`);
      }
    } else if (e.type === 'use') {
      if (e.racer.isPlayer) {
        if (e.item === 'ember') audio.boost();
        else if (e.item === 'bubble') audio.block();
        else audio.pickup();
      }
      if (e.item === 'ember') burst(e.racer.x, e.racer.y, '#ff8a3d', 14, 150);
    } else if (e.type === 'pad') {
      if (e.racer.isPlayer) audio.boost();
    } else if (e.type === 'miniturbo') {
      burst(e.racer.x, e.racer.y, '#ffb03a', 12, 140);
      if (e.racer.isPlayer) {
        audio.boost();
        state.floaters.push({ x: player.x, y: player.y - 34, text: 'MINI-TURBO!', colour: '#ffb03a', life: 1.2 });
      }
    } else if (e.type === 'spin') {
      burst(e.racer.x, e.racer.y, '#ffd166', 20);
      if (e.racer.isPlayer) { audio.spin(); say(e.cause === 'pearl' ? 'TIDE PEARL HIT YOU!' : 'COCONUT PEEL! YOU SPIN!'); }
      else if (e.cause) say(`${e.racer.name} SPINS OUT!`, 1.8);
    } else if (e.type === 'shieldblock') {
      burst(e.racer.x, e.racer.y, '#6fd3ff', 16);
      if (e.racer.isPlayer) { audio.block(); say('BUBBLE SHIELD SAVED YOU!'); }
    } else if (e.type === 'lap' && e.racer.isPlayer) {
      if (e.lap === TOTAL_LAPS) { say('🏁 FINAL LAP!'); audio.lap(true); }
      else if (e.lap <= TOTAL_LAPS) { say(`LAP ${e.lap}/${TOTAL_LAPS}`); audio.lap(false); }
    }
  }
}

function stepRace(dt) {
  const events = [];
  state.time += dt;
  updatePlayer(state, dt, input, events);
  for (const r of state.racers.slice(1)) {
    updateRival(state, r, dt, events);
    rivalItemBrain(state, r, dt, events);
  }
  collideKarts(state);
  updateItems(state, dt, events);
  updateProgress(state, dt, events);
  handleEvents(events);

  const player = state.racers[0];
  if (player.smoke && player.drift) {
    player.smoke = 0;
    state.particles.push({
      x: player.x - Math.cos(player.heading) * 26 + (Math.random() - .5) * 24,
      y: player.y - Math.sin(player.heading) * 26 + (Math.random() - .5) * 24,
      vx: -player.vx * 0.12, vy: -player.vy * 0.12,
      life: 0.55, colour: player.driftCharge > 0.55 ? '#ffb03a' : 'rgba(240,240,240,.9)',
      size: 6 + Math.random() * 7,
    });
  }
  // Finish: the player crossing after the final lap ends the race; rivals
  // who already finished keep their places, the rest rank by progress.
  for (const r of state.racers) {
    if (!r.finished && r.lap > TOTAL_LAPS) {
      r.finished = state.time;
      if (r.isPlayer) {
        state.finishTime = state.time;
        state.phase = 'results';
        audio.fanfare();
        burst(player.x, player.y, '#ffd166', 60, 320);
        announce(`Finished ${player.place} of 8. Press R to race again.`);
      }
    }
  }
}

function stepFx(dt) {
  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= Math.pow(0.2, dt); p.vy *= Math.pow(0.2, dt);
    p.life -= dt;
  }
  state.particles = state.particles.filter(p => p.life > 0);
  for (const f of state.floaters) f.life -= dt;
  state.floaters = state.floaters.filter(f => f.life > 0);
}

const shot = new URLSearchParams(location.search).get('shot');
const shotMode = shot ? applyShot(state, shot) : false;

window.addEventListener('keydown', e => {
  audio.unlock();
  if (KEYMAP[e.code]) { input[KEYMAP[e.code]] = true; e.preventDefault(); }
  if (e.code === 'Space') {
    e.preventDefault();
    if (state.phase === 'title') startRace();
    else if (state.phase === 'racing') {
      const events = [];
      useItem(state, state.racers[0], events);
      handleEvents(events);
    }
  }
  if (e.code === 'Enter' && state.phase === 'title') startRace();
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (state.phase === 'racing') state.phase = 'paused';
    else if (state.phase === 'paused') state.phase = 'racing';
  }
  if (e.code === 'KeyR' && state.phase !== 'title') startRace();
  if (e.code === 'KeyM') state.muted = audio.toggleMute();
});
window.addEventListener('keyup', e => {
  if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false;
});
canvas.addEventListener('pointerdown', () => {
  audio.unlock();
  if (state.phase === 'title' || state.phase === 'results') startRace();
});

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (shotMode) {
    // Screenshot scenes hold still so every render is the posed moment,
    // with only the lantern bob and glow breathing.
    state.time += dt * 0.25;
    render(ctx, state);
    return;
  }
  if (state.phase === 'title') {
    state.time += dt;
    // Attract mode: rivals parade the circuit behind the title.
    const events = [];
    for (const r of state.racers) { r.item = null; updateRival(state, r, dt * 0.85, events); }
    updateProgress(state, dt, events);
  } else if (state.phase === 'countdown') {
    state.countdown -= dt;
    const n = Math.ceil(state.countdown);
    if (n < state.lastBeep && n >= 1) { state.lastBeep = n; audio.beep(false); }
    if (state.countdown <= 0) {
      state.phase = 'racing';
      state.time = 0;
      state.racers.forEach(r => { r.lapStart = 0; });
      say('GO! 🏁', 1.4);
      audio.beep(true);
    }
  } else if (state.phase === 'racing') {
    // Fixed substeps keep kart collisions stable at any refresh rate.
    const steps = 2;
    for (let i = 0; i < steps; i++) stepRace(dt / steps);
  }
  if (state.phase !== 'paused') stepFx(dt);
  const player = state.racers[0];
  audio.setEngine(state.phase === 'racing' ? Math.abs(player.speed) / 700 : 0, player.boost > 0);
  render(ctx, state);
}
requestAnimationFrame(frame);
announce('Lantern Bay Kart GP. Press Enter to start the race.');
