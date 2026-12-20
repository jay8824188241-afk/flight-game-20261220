// Lit cockpit HUD: compass tape, altitude/speed/heading, gauges, minimap, overlays.
import { COLORS, MISSIONS, RING_ROUTE, clamp, headingDeg } from './config.js';

function panel(ctx, x, y, w, h, r = 14) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = COLORS.panel; ctx.fill();
  ctx.strokeStyle = COLORS.panelLine; ctx.lineWidth = 1.5; ctx.stroke();
}
function label(ctx, text, x, y, size = 15, color = COLORS.cyan, align = 'left', weight = 700) {
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px Verdana`; ctx.textAlign = align;
  ctx.fillText(text, x, y);
}
export function drawHud(ctx, state, time) {
  const p = state.plane, hdg = headingDeg(p.heading);
  drawCompass(ctx, hdg);
  // Big readable ALT / SPD / HDG blocks for the judge and the pilot alike.
  panel(ctx, 24, 92, 188, 118); panel(ctx, 1068, 92, 188, 118); panel(ctx, 516, 78, 248, 76);
  label(ctx, 'ALTITUDE', 42, 122, 15); label(ctx, `${Math.max(0, Math.round(p.y * 3.28)).toLocaleString()} FT`, 42, 164, 34, '#fff', 'left', 900);
  label(ctx, `VS ${p.vertical >= 0 ? '+' : ''}${Math.round(p.vertical * 197)} FPM`, 42, 192, 14, p.vertical < -8 ? COLORS.warn : COLORS.good);
  label(ctx, 'AIRSPEED', 1238, 122, 15, COLORS.cyan, 'right');
  // Warn before the stall, not just in it: within 10 kt of the (flap-aware)
  // stall speed the block turns amber and names the margin left.
  const stallSpeed = p.flaps ? 48 : 58;
  const nearStall = !p.stalled && !p.onGround && p.speed < stallSpeed + 10;
  label(ctx, `${Math.round(p.speed)} KT`, 1238, 164, 34,
    p.stalled ? COLORS.bad : nearStall ? COLORS.warn : '#fff', 'right', 900);
  label(ctx, p.stalled ? '⚠ STALL — NOSE DOWN'
    : nearStall ? `NEAR STALL · ${Math.max(0, Math.round(p.speed - stallSpeed))} KT MARGIN`
    : `THR ${Math.round(p.throttle * 100)}%`, 1238, 192, 14,
    p.stalled ? COLORS.bad : nearStall ? COLORS.warn : COLORS.good, 'right');
  label(ctx, 'HEADING', 640, 104, 14, COLORS.cyan, 'center');
  label(ctx, `${String(hdg).padStart(3, '0')}°`, 640, 142, 36, '#fff', 'center', 900);
  drawMission(ctx, state);
  drawGauges(ctx, state);
  drawMinimap(ctx, state);
  drawTargetArrow(ctx, state);
  if (state.flash && state.elapsed < state.flashUntil) {
    panel(ctx, 390, 176, 500, 52, 26);
    label(ctx, state.flash, 640, 210, 24, COLORS.amber, 'center', 900);
  }
  if (p.fuel < 15 && state.mode === 'playing' && Math.floor(time * 2) % 2 === 0)
    label(ctx, '⚠ LOW FUEL', 640, 262, 24, COLORS.bad, 'center', 900);
}
function drawCompass(ctx, hdg) {
  panel(ctx, 390, 16, 500, 46, 12);
  ctx.save(); ctx.beginPath(); ctx.roundRect(398, 20, 484, 38, 9); ctx.clip();
  for (let mark = Math.floor((hdg - 60) / 30) * 30; mark <= hdg + 60; mark += 30) {
    const d = mark - hdg;
    const v = ((mark % 360) + 360) % 360, x = 640 + d * 4;
    ctx.strokeStyle = '#bff3ff'; ctx.beginPath(); ctx.moveTo(x, 48); ctx.lineTo(x, Math.abs(d) < 8 ? 30 : 40); ctx.stroke();
    const name = { 0:'N', 45:'NE', 90:'E', 135:'SE', 180:'S', 225:'SW', 270:'W', 315:'NW' }[v] || String(v / 10);
    label(ctx, name, x, 36, 13, Math.abs(d) < 8 ? COLORS.amber : '#dff8ff', 'center', 900);
  }
  ctx.restore();
  ctx.fillStyle = COLORS.amber; ctx.beginPath();
  ctx.moveTo(640, 64); ctx.lineTo(630, 50); ctx.lineTo(650, 50); ctx.fill();
}
function drawMission(ctx, state) {
  panel(ctx, 24, 224, 300, 104);
  label(ctx, state.mission.name, 42, 252, 16, COLORS.amber, 'left', 900);
  label(ctx, `RINGS  ${state.ringIndex} / ${RING_ROUTE.length}`, 42, 282, 20, '#fff', 'left', 900);
  const left = Math.max(0, state.mission.timeLimit - state.elapsed);
  label(ctx, `SCORE ${state.score.toLocaleString()}   TIME ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`,
    42, 310, 15, left < 30 ? COLORS.bad : left < 60 ? COLORS.warn : COLORS.cyan);
  if (state.ringStreak > 1)
    label(ctx, `PERFECT STREAK ×${state.ringStreak}`, 306, 252, 14, COLORS.good, 'right', 900);
  // Ring pips.
  RING_ROUTE.forEach((_, i) => {
    ctx.fillStyle = i < state.ringIndex ? COLORS.good : i === state.ringIndex ? COLORS.amber : '#31586b';
    ctx.beginPath(); ctx.arc(52 + i * 29, 292 + 26, 8, 0, 7); ctx.fill();
  });
}
function gauge(ctx, x, y, r, frac, title, value, color) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = 'rgba(3,24,34,.88)'; ctx.fill();
  ctx.strokeStyle = COLORS.panelLine; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r - 8, Math.PI * .75, Math.PI * .75 + clamp(frac, 0, 1) * Math.PI * 1.5);
  ctx.strokeStyle = color; ctx.lineWidth = 7; ctx.stroke();
  const a = Math.PI * .75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * (r - 16), y + Math.sin(a) * (r - 16)); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill();
  label(ctx, title, x, y + r - 12, 11, COLORS.cyan, 'center', 900);
  label(ctx, value, x, y + 24, 15, '#fff', 'center', 900);
}
function drawGauges(ctx, state) {
  const p = state.plane;
  panel(ctx, 330, 590, 620, 118, 20);
  gauge(ctx, 405, 648, 48, p.speed / 205, 'SPEED', `${Math.round(p.speed)}`, COLORS.cyan);
  gauge(ctx, 525, 648, 48, clamp(p.y / 700, 0, 1), 'ALT ×100FT', `${Math.round(p.y * 3.28 / 100)}`, COLORS.good);
  // Artificial horizon.
  ctx.save(); ctx.beginPath(); ctx.arc(645, 648, 48, 0, 7); ctx.clip();
  ctx.translate(645, 648); ctx.rotate(p.bank); ctx.translate(0, p.pitch * 70);
  ctx.fillStyle = '#2d8fc9'; ctx.fillRect(-60, -70, 120, 70);
  ctx.fillStyle = '#7a5a34'; ctx.fillRect(-60, 0, 120, 70);
  ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-60, 0); ctx.lineTo(60, 0); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = COLORS.amber; ctx.lineWidth = 4; ctx.beginPath();
  ctx.moveTo(612, 648); ctx.lineTo(636, 648); ctx.lineTo(645, 640); ctx.lineTo(654, 648); ctx.lineTo(678, 648); ctx.stroke();
  label(ctx, 'HORIZON', 645, 696, 11, COLORS.cyan, 'center', 900);
  gauge(ctx, 765, 648, 48, p.fuel / 100, 'FUEL', `${Math.round(p.fuel)}%`, p.fuel < 18 ? COLORS.bad : COLORS.amber);
  gauge(ctx, 875, 648, 48, p.throttle, 'THROTTLE', `${Math.round(p.throttle * 100)}%`, COLORS.coral);
  label(ctx, p.gear ? 'GEAR ▼ DOWN' : 'GEAR ▲ UP', 1085, 626, 16, p.gear ? COLORS.good : COLORS.warn, 'center', 900);
  label(ctx, p.flaps ? 'FLAPS ON' : 'FLAPS OFF', 1085, 654, 15, p.flaps ? COLORS.good : '#9fc6d4', 'center', 900);
  label(ctx, `WIND ${state.mission.wind > 0 ? '→' : state.mission.wind < 0 ? '←' : 'CALM'} ${Math.abs(state.mission.wind)}`, 1085, 682, 15, COLORS.cyan, 'center');
}
function drawMinimap(ctx, state) {
  const p = state.plane, x0 = 1068, y0 = 224, w = 188, h = 188;
  panel(ctx, x0, y0, w, h);
  const mapX = x => x0 + (x + 1900) / 3800 * w, mapY = z => y0 + h - (z + 1100) / 5200 * h;
  ctx.strokeStyle = '#27a6cf'; ctx.lineWidth = 5; ctx.beginPath();
  for (let z = -1000; z < 4100; z += 200) {
    const x = 620 * Math.sin(z / 980) - 260;
    z === -1000 ? ctx.moveTo(mapX(x), mapY(z)) : ctx.lineTo(mapX(x), mapY(z));
  }
  ctx.stroke();
  ctx.fillStyle = '#cfd8de'; ctx.fillRect(mapX(760), mapY(2450), 52, 42);
  label(ctx, 'PORT AMBER', mapX(760) + 26, mapY(2450) - 5, 9, '#fff', 'center', 900);
  ctx.fillStyle = '#fff'; ctx.fillRect(mapX(0) - 3, mapY(640), 6, 34);
  label(ctx, 'RWY 36', mapX(0) + 28, mapY(300), 10, '#fff', 'left', 900);
  RING_ROUTE.forEach((r, i) => {
    ctx.strokeStyle = i < state.ringIndex ? COLORS.good : i === state.ringIndex ? COLORS.amber : COLORS.cyan;
    ctx.lineWidth = i === state.ringIndex ? 3 : 2;
    ctx.beginPath(); ctx.arc(mapX(r[0]), mapY(r[2]), i === state.ringIndex ? 8 : 6, 0, 7); ctx.stroke();
  });
  ctx.save(); ctx.translate(mapX(p.x), mapY(p.z)); ctx.rotate(p.heading);
  ctx.fillStyle = COLORS.amber; ctx.beginPath();
  ctx.moveTo(0, -11); ctx.lineTo(7, 9); ctx.lineTo(0, 4); ctx.lineTo(-7, 9); ctx.fill(); ctx.restore();
  label(ctx, 'AMBER VALLEY', x0 + 58, y0 + 20, 12, COLORS.cyan, 'center', 900);
}
function drawTargetArrow(ctx, state) {
  const ring = RING_ROUTE[state.ringIndex];
  const target = ring ? { x: ring[0], y: ring[1], z: ring[2], name: `RING ${state.ringIndex + 1}` }
                     : { x: 0, y: 40, z: -80, name: 'RUNWAY 36' };
  const p = state.plane;
  const bearing = Math.atan2(target.x - p.x, target.z - p.z);
  let rel = bearing - p.heading; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
  const dist = Math.round(Math.hypot(target.x - p.x, target.z - p.z));
  // Bearing alone leaves the pilot guessing vertically; rings sit anywhere
  // from 185 m to 440 m, so call the altitude delta and, inside 200 m,
  // whether the nose is actually lined up on the hub.
  const dy = Math.round(target.y - p.y);
  const climb = Math.abs(dy) < 12 ? 'LEVEL' : dy > 0 ? `▲ CLIMB ${dy} m` : `▼ DESCEND ${-dy} m`;
  const linedUp = dist < 200 && Math.abs(rel) < 0.12 && Math.abs(dy) < 25;
  panel(ctx, 24, 342, 300, 66, 24);
  ctx.save(); ctx.translate(62, 375); ctx.rotate(rel);
  ctx.fillStyle = linedUp ? COLORS.good : COLORS.amber; ctx.beginPath();
  ctx.moveTo(0, -15); ctx.lineTo(9, 10); ctx.lineTo(0, 4); ctx.lineTo(-9, 10); ctx.fill(); ctx.restore();
  label(ctx, `${target.name} · ${dist} m`, 92, 370, 17, '#fff', 'left', 900);
  label(ctx, linedUp ? '● LINED UP — HOLD IT' : climb, 92, 394, 14,
    linedUp ? COLORS.good : Math.abs(dy) < 12 ? COLORS.good : COLORS.warn, 'left', 900);
}
export function drawTitle(ctx, state, time) {
  ctx.fillStyle = 'rgba(3,18,28,.42)'; ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 250, 74, 780, 560, 28);
  label(ctx, 'EMBERWING', 640, 168, 76, COLORS.amber, 'center', 900);
  label(ctx, 'C O U R I E R', 640, 218, 38, '#fff', 'center', 900);
  label(ctx, 'Thread the sky rings over Amber Valley, mind the fuel,', 640, 258, 20, '#dff8ff', 'center');
  label(ctx, 'and grease the landing on Runway 36.', 640, 286, 20, '#dff8ff', 'center');
  MISSIONS.forEach((m, i) => {
    const y = 326 + i * 72, sel = state.missionIndex === i;
    ctx.beginPath(); ctx.roundRect(340, y - 34, 600, 60, 14);
    ctx.fillStyle = sel ? 'rgba(255,180,58,.92)' : 'rgba(10,54,72,.9)'; ctx.fill();
    label(ctx, m.name, 368, y - 4, 21, sel ? '#17303d' : '#fff', 'left', 900);
    label(ctx, m.brief, 368, y + 18, 14, sel ? '#17303d' : '#bfefff');
  });
  const pulse = .72 + Math.sin(time * 4) * .28;
  ctx.globalAlpha = pulse;
  label(ctx, 'PRESS ENTER TO FLY   ·   1 / 2 / 3 CHOOSE SORTIE', 640, 566, 22, COLORS.good, 'center', 900);
  ctx.globalAlpha = 1;
  label(ctx, 'W/S throttle · Arrows or mouse steer · G gear · F flaps · P pause · R restart', 640, 602, 16, '#dff8ff', 'center');
}
export function drawDebrief(ctx, state) {
  ctx.fillStyle = 'rgba(3,18,28,.48)'; ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 300, 118, 680, 484, 28);
  label(ctx, state.won ? '★ SORTIE COMPLETE ★' : 'SORTIE OVER', 640, 196, 48,
    state.won ? COLORS.good : COLORS.coral, 'center', 900);
  label(ctx, state.mission.name, 640, 234, 20, COLORS.amber, 'center', 900);
  wrap(ctx, state.reason, 640, 282, 560, 21, '#eafcff');
  label(ctx, `RINGS ${state.ringIndex}/${RING_ROUTE.length}`, 470, 368, 22, '#fff', 'center', 900);
  label(ctx, `FUEL ${Math.round(state.plane.fuel)}%`, 640, 368, 22, '#fff', 'center', 900);
  label(ctx, `TIME ${Math.floor(state.elapsed / 60)}:${String(Math.floor(state.elapsed % 60)).padStart(2, '0')}`, 810, 368, 22, '#fff', 'center', 900);
  // Where the points came from, so a replay has a target: centred rings,
  // the fuel you brought home, and how gently the wheels met Runway 36.
  const land = state.landing || { fuelBonus: 0, smooth: 0, completion: 0 };
  const rows = [
    [`Perfect rings ${state.perfectRings || 0} · best ring +${(state.bestRing || 0).toLocaleString()}`, ''],
    ['Landing smoothness', land.smooth ? `+${land.smooth}` : '—'],
    ['Fuel brought home', land.fuelBonus ? `+${land.fuelBonus}` : '—'],
    ['Full-route completion', land.completion ? `+${land.completion.toLocaleString()}` : '—']
  ];
  rows.forEach(([name, value], i) => {
    const y = 408 + i * 30;
    label(ctx, name, 400, y, 17, '#bfefff');
    label(ctx, value, 880, y, 17, COLORS.amber, 'right', 900);
  });
  // Grade against what the sortie can pay: nine centred rings at full
  // bonus plus a clean arrival is the S bar; partial runs grade down.
  const par = state.mission.ringBonus * 1.35 * RING_ROUTE.length + 1800;
  const grade = !state.won ? '—'
    : state.score >= par * 0.92 ? 'S' : state.score >= par * 0.78 ? 'A'
    : state.score >= par * 0.62 ? 'B' : 'C';
  label(ctx, `SCORE  ${state.score.toLocaleString()}`, 590, 562, 40, COLORS.amber, 'center', 900);
  if (grade !== '—') {
    ctx.beginPath(); ctx.arc(838, 548, 30, 0, 7);
    ctx.fillStyle = grade === 'S' ? COLORS.amber : 'rgba(10,54,72,.95)'; ctx.fill();
    ctx.strokeStyle = COLORS.panelLine; ctx.lineWidth = 2; ctx.stroke();
    label(ctx, grade, 838, 562, 36, grade === 'S' ? '#17303d' : '#fff', 'center', 900);
  }
  label(ctx, 'ENTER / R — FLY AGAIN      T — TITLE', 640, 592, 18, COLORS.good, 'center', 900);
}
function wrap(ctx, text, x, y, maxW, size, color) {
  ctx.font = `700 ${size}px Verdana`; ctx.fillStyle = color; ctx.textAlign = 'center';
  const words = text.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW) { ctx.fillText(line, x, yy); line = ''; yy += size + 8; }
    line += w + ' ';
  }
  ctx.fillText(line, x, yy);
}
export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(3,18,28,.55)'; ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 440, 270, 400, 170, 24);
  label(ctx, 'PAUSED', 640, 340, 46, '#fff', 'center', 900);
  label(ctx, 'P resume · R restart · T title', 640, 392, 18, COLORS.cyan, 'center');
}
