// Emberwing Courier entry point: game state, demo poses for screenshots, main loop.
import { MISSIONS, RING_ROUTE } from './config.js';
import { buildWorld } from './world.js';
import { freshPlane, stepFlight } from './physics.js';
import { drawScene } from './render.js';
import { drawHud, drawTitle, drawDebrief, drawPaused } from './hud.js';
import { Input } from './input.js';
import { FlightAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = new FlightAudio();
const state = {
  world: buildWorld(), missionIndex: 0, mission: MISSIONS[0], mode: 'title',
  plane: null, ringIndex: 0, score: 0, elapsed: 0, flash: '', flashUntil: 0,
  won: false, reason: '', events: [], demo: false, stallBeep: 0, fuelBeep: 0,
  ringStreak: 0, perfectRings: 0, bestRing: 0, touchdown: null, landing: null, lastDt: 0.016
};
state.plane = freshPlane(state.mission);

function reset(missionIndex = state.missionIndex, mode = 'playing') {
  state.missionIndex = missionIndex; state.mission = MISSIONS[missionIndex];
  state.plane = freshPlane(state.mission); state.ringIndex = 0; state.score = 0;
  state.elapsed = 0; state.flash = 'FOLLOW THE AMBER RING'; state.flashUntil = 3;
  state.won = false; state.reason = ''; state.mode = mode;
  state.ringStreak = 0; state.perfectRings = 0; state.bestRing = 0;
  state.touchdown = null; state.landing = null; state.events.length = 0;
}
function onAction(code) {
  audio.start();
  if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3') {
    const i = Number(code.slice(-1)) - 1;
    if (state.mode === 'title') { state.missionIndex = i; state.mission = MISSIONS[i]; state.plane = freshPlane(state.mission); }
    return;
  }
  if (code === 'Enter' || code === 'Space' || code === 'Pointer') {
    if (state.mode === 'title' || state.mode === 'debrief') reset();
    return;
  }
  if (code === 'KeyR' && state.mode !== 'title') reset();
  if (code === 'KeyT') { reset(state.missionIndex, 'title'); }
  if (code === 'KeyP' && (state.mode === 'playing' || state.mode === 'paused'))
    state.mode = state.mode === 'playing' ? 'paused' : 'playing';
  if (state.mode !== 'playing') return;
  if (code === 'KeyG') { state.plane.gear = !state.plane.gear; audio.event('gear');
    state.flash = state.plane.gear ? 'GEAR DOWN' : 'GEAR UP'; state.flashUntil = state.elapsed + 1.6; }
  if (code === 'KeyF') { state.plane.flaps = !state.plane.flaps;
    state.flash = state.plane.flaps ? 'FLAPS ON — SLOWER STALL' : 'FLAPS OFF'; state.flashUntil = state.elapsed + 1.6; }
}
const input = new Input(canvas, onAction);

// Screenshot / demo poses: the game's own renderer, posed mid-sortie (?shot=flight etc.).
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  state.demo = true;
  if (shot === 'title') { reset(0, 'title'); pose(0, 215, -620, 0, .02, -.12, 118); }
  if (shot === 'flight') {
    reset(0, 'playing'); pose(-160, 268, 760, .87, .05, -.26, 128);
    state.ringIndex = 1; state.score = 740; state.elapsed = 38;
    state.ringStreak = 1; state.perfectRings = 1; state.bestRing = 740;
    state.flash = 'PERFECT RING 1/9  +740'; state.flashUntil = 99;
  }
  if (shot === 'city') {
    reset(1, 'playing'); pose(430, 355, 1500, .62, .02, .30, 136);
    state.ringIndex = 2; state.score = 1690; state.elapsed = 74; state.plane.fuel = 44;
    state.flash = 'PORT AMBER BELOW — RING 3 AHEAD'; state.flashUntil = 99;
  }
  if (shot === 'landing') {
    reset(0, 'playing'); pose(-14, 74, -760, .02, -.07, .05, 84);
    state.ringIndex = RING_ROUTE.length; state.score = 6120; state.elapsed = 168;
    state.plane.gear = true; state.plane.flaps = true; state.plane.throttle = .34; state.plane.fuel = 31;
    state.flash = 'ALL RINGS CLEAR — LAND ON RUNWAY 36'; state.flashUntil = 99;
  }
  if (shot === 'debrief') {
    reset(0, 'debrief'); pose(0, 150, -420, 0, .03, -.08, 104);
    state.ringIndex = RING_ROUTE.length; state.score = 7845; state.elapsed = 191;
    state.won = true; state.reason = 'Textbook arrival. Fuel bonus 558, smoothness 512.';
    state.perfectRings = 4; state.bestRing = 800;
    state.touchdown = { vertical: -1.6, offset: 3, speed: 82 };
    state.landing = { fuelBonus: 558, smooth: 512, completion: 1200 };
    state.plane.fuel = 31; state.plane.gear = true;
  }
}
function pose(x, y, z, heading, pitch, bank, speed) {
  Object.assign(state.plane, { x, y, z, heading, pitch, bank, speed, vertical: Math.sin(pitch) * speed * .514 });
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  const time = now / 1000;
  if (state.mode === 'playing' && !state.demo) {
    stepFlight(state, input.read(), dt);
    for (const e of state.events.splice(0)) audio.event(e);
    audio.setEngine(state.plane.throttle, state.plane.speed);
    if (state.plane.stalled && time - state.stallBeep > .8) { state.stallBeep = time; audio.event('stall'); }
    // The HUD already flashes LOW FUEL; give it a voice every few seconds
    // so eyes stay outside the cockpit on final approach.
    if (state.plane.fuel < 15 && time - state.fuelBeep > 4) { state.fuelBeep = time; audio.event('lowfuel'); }
  } else if (state.demo) {
    // Gentle living backdrop behind title/debrief poses.
    state.plane.bank += Math.sin(time * .7) * .0006;
  }
  drawScene(ctx, state, time);
  if (state.mode !== 'title') drawHud(ctx, state, time);
  if (state.mode === 'title') drawTitle(ctx, state, time);
  if (state.mode === 'debrief') drawDebrief(ctx, state);
  if (state.mode === 'paused') drawPaused(ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
