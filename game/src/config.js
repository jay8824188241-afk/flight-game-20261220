// Emberwing Courier: shared tuning, palette and mission definitions.
export const VIEW = { width: 1280, height: 720, focal: 760 };
export const COLORS = {
  ink: '#eafcff', cyan: '#63e6ff', amber: '#ffb43a', coral: '#ff6b4a',
  panel: 'rgba(4,28,39,.78)', panelLine: 'rgba(122,231,255,.55)',
  good: '#62f2a6', warn: '#ffd23f', bad: '#ff5d5d'
};
export const MISSIONS = [
  { id: 'rings', name: '1 · RING RUNNER', brief: 'Thread 9 sky rings, then land on Runway 36.',
    fuel: 100, timeLimit: 300, ringBonus: 500, wind: 0 },
  { id: 'delivery', name: '2 · VALLEY DELIVERY', brief: 'Same valley, tighter fuel and a crosswind. Smooth hands pay.',
    fuel: 62, timeLimit: 240, ringBonus: 650, wind: 7 },
  { id: 'dusk', name: '3 · DUSK COURIER', brief: 'Low light, lean fuel, big bonuses. Bring her home gently.',
    fuel: 48, timeLimit: 210, ringBonus: 850, wind: -10 }
];
export const RING_ROUTE = [
  [0, 230, 520], [520, 310, 1320], [1240, 400, 2140], [880, 330, 3050],
  [0, 440, 3650], [-920, 350, 3050], [-1260, 290, 1850], [-520, 240, 760], [0, 185, -260]
];
export const RUNWAY = { x: 0, z0: -260, z1: 640, halfWidth: 38, heading: 0 };
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));
export const headingDeg = h => ((Math.round(h * 180 / Math.PI) % 360) + 360) % 360;
