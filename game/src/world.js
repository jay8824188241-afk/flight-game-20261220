// Deterministic Amber Valley: river, city, pine ridges and snow peaks.
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export function riverCenterX(z) { return 620 * Math.sin(z / 980) - 260; }
export function groundHeight(x, z) {
  const ridge = Math.max(0, Math.abs(x) - 1750) * 0.16;
  const north = Math.max(0, z - 4300) * 0.10;
  return Math.min(420, ridge + north);
}
export function buildWorld() {
  const rnd = seeded(20261220);
  const buildings = [], trees = [], peaks = [], clouds = [], lamps = [];
  // Port Amber: a compact harbour city east of the river bend.
  for (let i = 0; i < 150; i++) {
    const gx = 760 + (i % 15) * 58 + rnd() * 22;
    const gz = 1450 + Math.floor(i / 15) * 92 + rnd() * 34;
    buildings.push({ x: gx, z: gz, w: 30 + rnd() * 24, d: 30 + rnd() * 24,
      h: 45 + rnd() * 150, tone: rnd(), lit: rnd() });
  }
  for (let i = 0; i < 420; i++) {
    const x = -2600 + rnd() * 5200, z = -700 + rnd() * 5600;
    if (Math.abs(x) < 150 && z > -450 && z < 900) continue;
    if (Math.abs(x - riverCenterX(z)) < 95) continue;
    if (x > 680 && x < 1750 && z > 1350 && z < 2500) continue;
    trees.push({ x, z, s: 0.75 + rnd() * 1.15, tone: rnd() });
  }
  for (let i = 0; i < 34; i++) {
    const side = i % 2 ? 1 : -1;
    peaks.push({ x: side * (2150 + rnd() * 950), z: -500 + i * 175 + rnd() * 120,
      r: 520 + rnd() * 520, h: 520 + rnd() * 560, tone: rnd() });
  }
  for (let i = 0; i < 42; i++) clouds.push({
    x: -2800 + rnd() * 5600, y: 620 + rnd() * 420, z: -600 + rnd() * 5600, s: 90 + rnd() * 190
  });
  for (let z = -240; z <= 620; z += 86) { lamps.push({ x: -52, z }); lamps.push({ x: 52, z }); }
  return { buildings, trees, peaks, clouds, lamps };
}
export function nearestObstacle(world, p) {
  for (const b of world.buildings) {
    if (Math.abs(p.x - b.x) < b.w / 2 + 7 && Math.abs(p.z - b.z) < b.d / 2 + 7 && p.y < b.h + 6)
      return 'You clipped a Port Amber rooftop.';
  }
  for (const m of world.peaks) {
    const d = Math.hypot(p.x - m.x, p.z - m.z);
    if (d < m.r * 0.55 && p.y < m.h * (1 - d / m.r) + 8) return 'You flew into the pine ridge.';
  }
  return '';
}
