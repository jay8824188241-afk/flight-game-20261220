// Flight model: throttle, bank-to-turn, stall, fuel, rings and landing judgement.
import { RING_ROUTE, RUNWAY, clamp, wrapAngle } from './config.js';
import { groundHeight, nearestObstacle } from './world.js';

export function freshPlane(mission) {
  return { x: 0, y: 205, z: -980, heading: 0, pitch: 0.03, bank: 0,
    speed: 112, throttle: 0.62, fuel: mission.fuel, damage: 0, gear: false,
    flaps: false, vertical: 0, stalled: false, onGround: false };
}
export function stepFlight(state, input, dt) {
  const p = state.plane, m = state.mission;
  state.lastDt = dt; // ground handling below brakes against real frame time
  if (input.throttleUp) p.throttle = clamp(p.throttle + dt * 0.55, 0, 1);
  if (input.throttleDown) p.throttle = clamp(p.throttle - dt * 0.55, 0, 1);
  const bankTarget = clamp(input.bank * 1.05, -1.05, 1.05);
  const pitchTarget = clamp(input.pitch * 0.42, -0.42, 0.42);
  p.bank += (bankTarget - p.bank) * Math.min(1, dt * 3.4);
  p.pitch += (pitchTarget - p.pitch) * Math.min(1, dt * 2.6);
  const stallSpeed = p.flaps ? 48 : 58;
  p.stalled = p.speed < stallSpeed && !p.onGround;
  if (p.stalled) p.pitch -= dt * 0.55;
  const thrust = p.fuel > 0 ? p.throttle * 58 : 0;
  const drag = 0.0016 * p.speed * p.speed + (p.gear ? 7 : 0) + (p.flaps ? 5 : 0);
  p.speed = clamp(p.speed + (thrust - drag - Math.sin(p.pitch) * 46) * dt, 0, 205);
  if (p.fuel > 0) p.fuel = Math.max(0, p.fuel - dt * (0.55 + p.throttle * 1.55));
  const turn = Math.tan(p.bank) * clamp(p.speed / 115, 0.25, 1.35) * 0.34;
  p.heading = wrapAngle(p.heading + turn * dt);
  const metresPerSecond = p.speed * 0.514;
  p.x += (Math.sin(p.heading) * metresPerSecond + m.wind) * dt;
  p.z += Math.cos(p.heading) * metresPerSecond * dt;
  p.vertical = Math.sin(p.pitch) * metresPerSecond * (p.stalled ? 0.35 : 1) - (p.stalled ? 13 : 0);
  p.y += p.vertical * dt;
  state.elapsed += dt;
  checkRing(state);
  checkGround(state);
  if (state.elapsed > m.timeLimit && state.mode === 'playing')
    finish(state, false, 'The valley light faded before the courier run was done.');
}
function checkRing(state) {
  const p = state.plane, ring = RING_ROUTE[state.ringIndex];
  if (!ring) return;
  const d = Math.hypot(p.x - ring[0], p.y - ring[1], p.z - ring[2]);
  if (d < 58) {
    const centred = Math.max(0, 1 - d / 58);
    // Threading the middle of the hoop is the skill shot: a centred pass
    // (within ~14 m of the hub) starts/continues a streak worth up to +100,
    // an off-centre clip resets it. The flash names the tier so the pilot
    // learns what "good" felt like instead of just watching the score tick.
    const perfect = centred >= 0.75;
    state.ringStreak = perfect ? (state.ringStreak || 0) + 1 : 0;
    if (perfect) state.perfectRings = (state.perfectRings || 0) + 1;
    const streakBonus = Math.min(100, state.ringStreak * 25);
    const gained = Math.round(state.mission.ringBonus * (0.65 + centred * 0.7)) + streakBonus;
    state.score += gained; state.ringIndex++;
    state.bestRing = Math.max(state.bestRing || 0, gained);
    const tier = perfect ? 'PERFECT' : centred >= 0.4 ? 'CLEAN' : 'CLIPPED';
    state.flash = `${tier} RING ${state.ringIndex}/${RING_ROUTE.length}  +${gained}`
      + (state.ringStreak > 1 ? `  STREAK ×${state.ringStreak}` : '');
    state.flashUntil = state.elapsed + 2.2;
    state.events.push(perfect ? 'perfect' : 'ring');
    if (state.ringIndex >= RING_ROUTE.length) state.flash = 'ALL RINGS CLEAR — LAND ON RUNWAY 36';
  }
}
function checkGround(state) {
  const p = state.plane;
  const hit = nearestObstacle(state.world, p);
  if (hit) return finish(state, false, hit);
  const floor = groundHeight(p.x, p.z);
  if (p.y > floor + 7) { p.onGround = false; return; }
  const onRunway = Math.abs(p.x - RUNWAY.x) < RUNWAY.halfWidth && p.z > RUNWAY.z0 && p.z < RUNWAY.z1;
  const aligned = Math.abs(wrapAngle(p.heading)) < 0.22 || Math.abs(Math.abs(wrapAngle(p.heading)) - Math.PI) < 0.22;
  if (onRunway && aligned && p.gear && p.speed < 98 && p.vertical > -9 && Math.abs(p.bank) < 0.28) {
    // Snapshot the touchdown itself on first contact: pitch (and therefore
    // vertical speed) decays during the rollout, so judging smoothness at
    // taxi speed would flatter every arrival. Score what the wheels felt.
    if (!p.onGround) {
      state.touchdown = { vertical: p.vertical, offset: p.x, speed: p.speed };
      state.events.push('touchdown');
    }
    p.y = floor + 7; p.onGround = true; p.pitch *= 0.9;
    // Rollout braking in knots/second against real dt (the old fixed
    // per-frame step made stopping distance depend on frame rate), and
    // easing off the throttle genuinely shortens the roll.
    const dt = state.lastDt || 0.016;
    p.speed = Math.max(0, p.speed - (10 + (1 - p.throttle) * 18) * dt);
    if (p.speed < 18) {
      const ringsDone = state.ringIndex >= RING_ROUTE.length;
      const fuelBonus = Math.round(p.fuel * 18);
      const td = state.touchdown || { vertical: p.vertical, offset: p.x };
      const smooth = Math.round(clamp(600 - Math.abs(td.vertical) * 45 - Math.abs(td.offset) * 6, 80, 600));
      state.landing = { fuelBonus, smooth, completion: ringsDone ? 1200 : 0 };
      state.score += fuelBonus + smooth + (ringsDone ? 1200 : 0);
      finish(state, ringsDone, ringsDone
        ? `Textbook arrival. Fuel bonus ${fuelBonus}, smoothness ${smooth}.`
        : `Safe landing, but ${RING_ROUTE.length - state.ringIndex} ring(s) still hung in the sky.`);
    }
    return;
  }
  if (p.y <= floor + 7) {
    const why = !p.gear ? 'Belly landing: the gear was still tucked away.'
      : p.speed >= 98 ? 'Too hot: you floated past the safe touchdown speed.'
      : p.vertical <= -9 ? 'Hard arrival: the descent rate broke the airframe.'
      : !onRunway ? 'Off-runway touchdown in the Amber Valley scrub.'
      : 'The approach was not aligned with Runway 36.';
    p.damage = 100; finish(state, false, why);
  }
}
export function finish(state, won, reason) {
  if (state.mode === 'debrief') return;
  state.mode = 'debrief'; state.won = won; state.reason = reason;
  state.events.push(won ? 'win' : 'crash');
}
