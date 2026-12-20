// Chase-camera renderer: projected valley, city, runway, rings and the Emberwing.
import { VIEW, RING_ROUTE, RUNWAY, clamp } from './config.js';
import { riverCenterX, groundHeight } from './world.js';

export class Projector {
  constructor(plane) {
    this.h = plane.heading; this.sin = Math.sin(this.h); this.cos = Math.cos(this.h);
    this.camX = plane.x - this.sin * 46; this.camZ = plane.z - this.cos * 46;
    this.camY = plane.y + 16; this.horizon = 322 + plane.pitch * 300 + Math.abs(plane.bank) * 18;
  }
  point(x, y, z) {
    const dx = x - this.camX, dz = z - this.camZ;
    const f = dx * this.sin + dz * this.cos;
    const r = dx * this.cos - dz * this.sin;
    if (f < 8) return null;
    return { x: VIEW.width / 2 + r / f * VIEW.focal,
             y: this.horizon - (y - this.camY) / f * VIEW.focal, f, scale: VIEW.focal / f };
  }
  depth(x, z) { return (x - this.camX) * this.sin + (z - this.camZ) * this.cos; }
}
function poly(ctx, pts, fill) {
  if (pts.some(p => !p)) return;
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
function hash2(a, b) { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); }

export function drawScene(ctx, state, time) {
  const p = state.plane, pr = new Projector(p), dusk = state.mission.id === 'dusk';
  drawSky(ctx, p, dusk, time);
  drawPeaks(ctx, state, pr);
  drawGround(ctx, state, pr);
  drawRunway(ctx, pr, time);
  drawObjects(ctx, state, pr);
  drawRings(ctx, state, pr, time);
  drawClouds(ctx, state, pr);
  drawAircraft(ctx, state, time);
  const v = ctx.createRadialGradient(640, 360, 330, 640, 360, 780);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(2,12,20,.34)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}
function drawSky(ctx, p, dusk, time) {
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  if (dusk) { g.addColorStop(0, '#1c2b5e'); g.addColorStop(.48, '#8b4a78'); g.addColorStop(.72, '#ff9a52'); }
  else { g.addColorStop(0, '#2d7fc4'); g.addColorStop(.45, '#79c7e8'); g.addColorStop(.72, '#ffe0ae'); }
  g.addColorStop(1, '#5d8f5a'); ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 720);
  const sunX = 640 - Math.sin(p.heading - .7) * 430, sunY = dusk ? 292 : 128;
  const sg = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 150);
  sg.addColorStop(0, 'rgba(255,246,190,.98)'); sg.addColorStop(.22, 'rgba(255,190,80,.75)');
  sg.addColorStop(1, 'rgba(255,160,60,0)'); ctx.fillStyle = sg;
  ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
  ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(sunX, sunY, dusk ? 34 : 27, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  for (let i = 0; i < 7; i++) {
    const x = ((i * 263 - p.heading * 180 - time * 3) % 1500 + 1500) % 1500 - 110;
    const y = 62 + (i % 3) * 48;
    ctx.beginPath(); ctx.ellipse(x, y, 74, 17, 0, 0, 7); ctx.ellipse(x + 42, y + 6, 52, 13, 0, 0, 7); ctx.fill();
  }
}
function drawPeaks(ctx, state, pr) {
  const sorted = [...state.world.peaks].sort((a, b) => pr.depth(b.x, b.z) - pr.depth(a.x, a.z));
  for (const m of sorted) {
    const l = pr.point(m.x - m.r, 0, m.z), r = pr.point(m.x + m.r, 0, m.z), t = pr.point(m.x, m.h, m.z);
    if (!l || !r || !t || t.f > 6500) continue;
    poly(ctx, [l, t, r], m.tone > .5 ? '#466f7d' : '#527f83');
    const sl = { x: t.x + (l.x - t.x) * .30, y: t.y + (l.y - t.y) * .30 };
    const sr = { x: t.x + (r.x - t.x) * .30, y: t.y + (r.y - t.y) * .30 };
    poly(ctx, [sl, t, sr], '#f4fbff');
    ctx.strokeStyle = 'rgba(20,55,60,.35)'; ctx.beginPath();
    ctx.moveTo(t.x, t.y); ctx.lineTo((l.x + r.x) / 2, Math.max(l.y, r.y)); ctx.stroke();
  }
}
function drawGround(ctx, state, pr) {
  const p = state.plane, cell = 210;
  const cells = [];
  const cx = Math.round(p.x / cell), cz = Math.round(p.z / cell);
  for (let ix = cx - 15; ix <= cx + 15; ix++) for (let iz = cz - 4; iz <= cz + 24; iz++) {
    const x = ix * cell, z = iz * cell, f = pr.depth(x, z);
    if (f > 30 && f < 5200) cells.push({ ix, iz, x, z, f });
  }
  cells.sort((a, b) => b.f - a.f);
  for (const c of cells) {
    const pts = [[c.x, c.z], [c.x + cell, c.z], [c.x + cell, c.z + cell], [c.x, c.z + cell]]
      .map(([x, z]) => pr.point(x, groundHeight(x, z), z));
    if (pts.some(q => !q)) continue;
    const midX = c.x + cell / 2, midZ = c.z + cell / 2, h = hash2(c.ix, c.iz);
    let fill;
    if (Math.abs(midX - riverCenterX(midZ)) < 105) fill = h > .5 ? '#1d8fc1' : '#27a6cf';
    else if (midX > 680 && midX < 1750 && midZ > 1350 && midZ < 2500) fill = '#77808a';
    else if (Math.abs(midX) < 170 && midZ > -520 && midZ < 980) fill = '#6fae57';
    else fill = ['#6cab57', '#77b45f', '#86ba64', '#a9bd6d', '#639f52'][Math.floor(h * 5)];
    poly(ctx, pts, fill);
    ctx.strokeStyle = 'rgba(35,80,45,.20)'; ctx.stroke();
  }
}
function drawRunway(ctx, pr, time) {
  const hw = RUNWAY.halfWidth;
  const corners = [[-hw, RUNWAY.z0], [hw, RUNWAY.z0], [hw, RUNWAY.z1], [-hw, RUNWAY.z1]]
    .map(([x, z]) => pr.point(x, 1, z));
  poly(ctx, corners, '#30363d');
  for (let z = RUNWAY.z0 + 26; z < RUNWAY.z1 - 20; z += 72) {
    poly(ctx, [[-3, z], [3, z], [3, z + 38], [-3, z + 38]].map(([x, zz]) => pr.point(x, 2, zz)), '#f7fbff');
  }
  for (const sx of [-24, -12, 0, 12, 24])
    poly(ctx, [[sx - 3, RUNWAY.z0 + 8], [sx + 3, RUNWAY.z0 + 8], [sx + 3, RUNWAY.z0 + 58], [sx - 3, RUNWAY.z0 + 58]]
      .map(([x, z]) => pr.point(x, 2, z)), '#ffffff');
  const label = pr.point(0, 3, RUNWAY.z0 + 118);
  if (label && label.f < 2400) {
    ctx.save(); ctx.translate(label.x, label.y); ctx.scale(label.scale * .055, label.scale * .055);
    ctx.fillStyle = '#fff'; ctx.font = '900 54px Verdana'; ctx.textAlign = 'center'; ctx.fillText('36', 0, 0); ctx.restore();
  }
  // Amber threshold lamps and a cyan approach beacon.
  for (let z = RUNWAY.z0; z <= RUNWAY.z1; z += 86) for (const x of [-52, 52]) {
    const q = pr.point(x, 5, z); if (!q || q.f > 3200) continue;
    ctx.fillStyle = Math.floor(time * 2 + z) % 2 ? '#ffd23f' : '#ff9a3d';
    ctx.beginPath(); ctx.arc(q.x, q.y, clamp(q.scale * 2.4, 1.2, 5), 0, 7); ctx.fill();
  }
}
function drawObjects(ctx, state, pr) {
  const items = [];
  for (const b of state.world.buildings) items.push({ kind: 'b', o: b, f: pr.depth(b.x, b.z) });
  for (const t of state.world.trees) items.push({ kind: 't', o: t, f: pr.depth(t.x, t.z) });
  items.filter(i => i.f > 35 && i.f < 4300).sort((a, b) => b.f - a.f).forEach(i => {
    if (i.kind === 'b') drawBuilding(ctx, pr, i.o); else drawTree(ctx, pr, i.o);
  });
}
function drawBuilding(ctx, pr, b) {
  const hw = b.w / 2, hd = b.d / 2;
  const c = [[-hw,-hd],[hw,-hd],[hw,hd],[-hw,hd]].map(([dx,dz]) => pr.point(b.x+dx, 0, b.z+dz));
  const t = [[-hw,-hd],[hw,-hd],[hw,hd],[-hw,hd]].map(([dx,dz]) => pr.point(b.x+dx, b.h, b.z+dz));
  if ([...c, ...t].some(q => !q)) return;
  const base = ['#8fa3b8','#c7a17a','#7e93a8','#b8c4cc','#a88f7d'][Math.floor(b.tone * 5)];
  poly(ctx, [c[0], c[1], t[1], t[0]], base);
  poly(ctx, [c[1], c[2], t[2], t[1]], '#5d7184');
  poly(ctx, [t[0], t[1], t[2], t[3]], '#d8e2e8');
  if (t[0].f < 1900) {
    ctx.fillStyle = b.lit > .45 ? 'rgba(255,214,110,.92)' : 'rgba(190,235,255,.85)';
    const w = Math.abs(t[1].x - t[0].x), hgt = Math.abs(c[0].y - t[0].y);
    const cols = Math.max(2, Math.floor(w / 13)), rows = Math.max(2, Math.floor(hgt / 17));
    for (let ix = 0; ix < cols; ix++) for (let iy = 0; iy < rows; iy++) {
      if (hash2(b.x + ix * 7, b.z + iy * 11) < .38) continue;
      ctx.fillRect(t[0].x + (ix + .25) * w / cols, t[0].y + (iy + .3) * hgt / rows, Math.max(1.5, w / cols * .42), 3);
    }
  }
}
function drawTree(ctx, pr, t) {
  const base = pr.point(t.x, groundHeight(t.x, t.z), t.z);
  const top = pr.point(t.x, groundHeight(t.x, t.z) + 42 * t.s, t.z);
  if (!base || !top) return;
  const w = clamp(base.scale * 13 * t.s, 1, 34);
  ctx.strokeStyle = '#5a3d24'; ctx.lineWidth = Math.max(1, w * .12);
  ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(base.x, base.y - w * .5); ctx.stroke();
  poly(ctx, [{x:base.x-w,y:base.y-w*.35},{x:top.x,y:top.y},{x:base.x+w,y:base.y-w*.35}],
    t.tone > .5 ? '#1f6b43' : '#2b7d4a');
  poly(ctx, [{x:base.x-w*.68,y:base.y-w*1.05},{x:top.x,y:top.y-w*.25},{x:base.x+w*.68,y:base.y-w*1.05}], '#35945a');
}
function drawRings(ctx, state, pr, time) {
  RING_ROUTE.forEach((ring, i) => {
    if (i < state.ringIndex || i > state.ringIndex + 2) return;
    const q = pr.point(ring[0], ring[1], ring[2]);
    if (!q || q.f > 5200) return;
    const done = i < state.ringIndex, next = i === state.ringIndex;
    const r = clamp(58 * q.scale, 7, 250) * (next ? 1 + Math.sin(time * 4) * .035 : 1);
    const ground = pr.point(ring[0], 0, ring[2]);
    if (ground && next) {
      ctx.strokeStyle = 'rgba(99,230,255,.35)'; ctx.setLineDash([7, 9]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(q.x, q.y + r); ctx.lineTo(ground.x, ground.y); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.lineWidth = clamp(r * .13, 3, 22);
    ctx.strokeStyle = done ? 'rgba(98,242,166,.55)' : next ? '#ffb43a' : 'rgba(99,230,255,.78)';
    ctx.shadowColor = next ? '#ffb43a' : '#63e6ff'; ctx.shadowBlur = next ? 24 : 10;
    ctx.beginPath(); ctx.ellipse(q.x, q.y, r, r * .92, 0, 0, 7); ctx.stroke();
    ctx.shadowBlur = 0; ctx.lineWidth = Math.max(2, r * .045); ctx.strokeStyle = '#fff7dd';
    ctx.beginPath(); ctx.ellipse(q.x, q.y, r * .88, r * .81, 0, 0, 7); ctx.stroke();
    if (r > 24) {
      ctx.fillStyle = '#ffffff'; ctx.font = `900 ${clamp(r * .34, 15, 42)}px Verdana`;
      ctx.textAlign = 'center'; ctx.fillText(done ? '✓' : String(i + 1), q.x, q.y - r - 10);
    }
  });
}
function drawClouds(ctx, state, pr) {
  for (const c of state.world.clouds) {
    const q = pr.point(c.x, c.y, c.z); if (!q || q.f > 5600 || q.f < 180) continue;
    const w = clamp(c.s * q.scale, 18, 300);
    ctx.fillStyle = 'rgba(255,255,255,.72)';
    ctx.beginPath(); ctx.ellipse(q.x, q.y, w, w * .20, 0, 0, 7);
    ctx.ellipse(q.x + w * .38, q.y + w * .05, w * .62, w * .16, 0, 0, 7); ctx.fill();
  }
}
function drawAircraft(ctx, state, time) {
  const p = state.plane;
  const x = 640 + Math.sin(p.bank) * 26, y = 468 - p.pitch * 95;
  ctx.save(); ctx.translate(x, y); ctx.rotate(-p.bank * .58); ctx.scale(.9, .9);
  // Exhaust shimmer and wingtip trails.
  ctx.strokeStyle = 'rgba(255,255,255,.38)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (const sx of [-188, 188]) { ctx.beginPath(); ctx.moveTo(sx, 18); ctx.quadraticCurveTo(sx * 1.12, 72, sx * .92, 128); ctx.stroke(); }
  // Main wing with amber tips and teal courier stripes.
  poly(ctx, [{x:-218,y:34},{x:-58,y:-4},{x:58,y:-4},{x:218,y:34},{x:196,y:62},{x:48,y:34},{x:-48,y:34},{x:-196,y:62}], '#0f7f8c');
  poly(ctx, [{x:-218,y:34},{x:-166,y:20},{x:-158,y:48},{x:-196,y:62}], '#ffb43a');
  poly(ctx, [{x:218,y:34},{x:166,y:20},{x:158,y:48},{x:196,y:62}], '#ffb43a');
  ctx.fillStyle = '#eafcff'; ctx.font = '900 17px Verdana'; ctx.textAlign = 'center';
  ctx.fillText('EMBERWING', -112, 43); ctx.fillText('COURIER', 112, 43);
  if (p.flaps) { ctx.fillStyle = '#ffb43a'; ctx.fillRect(-150, 52, 92, 10); ctx.fillRect(58, 52, 92, 10); }
  // Fuselage, canopy and tail.
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, '#d96f2e'); body.addColorStop(.48, '#ffb43a'); body.addColorStop(1, '#c95d27');
  poly(ctx, [{x:-34,y:72},{x:-42,y:8},{x:-24,y:-76},{x:0,y:-112},{x:24,y:-76},{x:42,y:8},{x:34,y:72},{x:0,y:88}], body);
  poly(ctx, [{x:-25,y:-18},{x:-18,y:-70},{x:0,y:-88},{x:18,y:-70},{x:25,y:-18},{x:0,y:-4}], '#173f57');
  ctx.fillStyle = 'rgba(160,235,255,.72)';
  ctx.beginPath(); ctx.ellipse(-8, -48, 9, 27, -.18, 0, 7); ctx.fill();
  poly(ctx, [{x:-8,y:58},{x:-92,y:96},{x:-82,y:116},{x:-10,y:88}], '#0f7f8c');
  poly(ctx, [{x:8,y:58},{x:92,y:96},{x:82,y:116},{x:10,y:88}], '#0f7f8c');
  poly(ctx, [{x:-7,y:42},{x:0,y:-2},{x:9,y:42},{x:16,y:92},{x:-16,y:92}], '#ffb43a');
  ctx.fillStyle = '#173f57'; ctx.font = '900 19px Verdana'; ctx.fillText('EW', 0, 78);
  // Propeller disc at the nose and blinking nav lights.
  ctx.strokeStyle = 'rgba(240,255,255,.55)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(0, -112, 66, 13, Math.sin(time * 31) * .08, 0, 7); ctx.stroke();
  const blink = Math.floor(time * 2) % 2 === 0;
  ctx.fillStyle = blink ? '#ff4040' : '#7d1d1d'; ctx.beginPath(); ctx.arc(-214, 38, 7, 0, 7); ctx.fill();
  ctx.fillStyle = blink ? '#38ff88' : '#17663a'; ctx.beginPath(); ctx.arc(214, 38, 7, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 88, blink ? 5 : 3, 0, 7); ctx.fill();
  if (p.gear) {
    ctx.strokeStyle = '#26313a'; ctx.lineWidth = 7;
    for (const sx of [-52, 52]) { ctx.beginPath(); ctx.moveTo(sx, 48); ctx.lineTo(sx * 1.18, 96); ctx.stroke();
      ctx.fillStyle = '#141a20'; ctx.beginPath(); ctx.ellipse(sx * 1.18, 104, 13, 18, 0, 0, 7); ctx.fill(); }
    ctx.beginPath(); ctx.moveTo(0, 62); ctx.lineTo(0, 100); ctx.stroke();
  }
  ctx.restore();
}
