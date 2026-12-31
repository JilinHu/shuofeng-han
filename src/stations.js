import { V } from './land.js';
import { capital, camps } from './world.js';

// Followers release their posts. Returning soldiers are assigned a free position.
// Keep the inner drill yard and the nine soldiers at the north gate free for
// replacements from the capital's own training queue.
const plans = new Map();
function plan(site) {
  if (plans.has(site)) return plans.get(site);
  const spots = [];
  const pair = (x, z) => {
    for (const s of [-1, 1]) spots.push(V(site.x + s * x, 0, site.z + z));
  };
  if (site === capital) {
    for (const z of [-15.8, -17.68]) for (let i = 0; i < 7; i++) pair(3.62 + i * 1.87, z - site.z);
    for (const z of [-6.15, -8.05, 15.1, 17.15, 19.2, 21.25])
      for (let i = 0; i < 5; i++) pair(9 + i * 1.97, z - site.z);
    for (const x of [3.62, 7.49, 11.15, 13.02, 14.89]) pair(x, -19.62 - site.z);
    for (let i = 0; i < 6; i++) pair(1.2 + i * 1.89, -22.86 - site.z);
  } else {
    // Six files in the central court. The two aisles along the stalls belong
    // to the sentries. Large relief columns form extra ranks outside the gate.
    for (let row = 0; row < 6; row++) for (const x of [1.08, 2.88, 4.68]) pair(x, 6.35 - row * 2.44);
  }
  for (let row = 0; row < 16; row++)
    for (let i = 0; i < 5; i++)
      pair(1.2 + i * 1.87, site === capital ? -25.2 - row * 2.55 - site.z : 12.15 + row * 2.55);
  plans.set(site, spots);
  return spots;
}
export function findPost(site, kind, team, collide, unit = null, preferred = null) {
  const cavalry = !!unit?.officer || kind === 'horse' || kind === 'boss';
  const clear = (p) => {
    if (collide(p, cavalry ? 0.78 : 0.54, true)) return false;
    for (const other of team) {
      if (other === unit || other.following || other.reserve || other.patrol || (!other.health && !other.watch && other.kind!=='boss')) continue;
      const dx = Math.abs(other.home.x - p.x),
        dz = Math.abs(other.home.z - p.z);
      if (dx > 2 || dz > 2.45) continue;
      const rider = !!other.officer || other.kind === 'horse' || other.kind === 'boss';
      if (
        dx * dx + dz * dz < (1.34 + 0.2 * (Number(cavalry) + Number(rider))) ** 2 ||
        (dx < 1.2 && (cavalry || rider) && dz < (cavalry && rider ? 2.42 : 1.85))
      )
        return false;
    }
    return true;
  };
  if (preferred && clear(preferred)) return preferred;
  const free = plan(site).find(clear);
  if (free) return free.clone();
  // Repeated musters can bring back more veterans than the original parade rows hold.
  for (let ring=1;ring<=30;ring++) {
    for (let i=-ring;i<=ring;i++) {
      for (const side of [-1,1]) {
        for (const [x,z] of [[i,side*ring],[side*ring,i]]) {
          const p=V(site.x+x*2.55,0,site.z+z*2.55);
          if (clear(p)) return p;
        }
      }
    }
  }
  throw Error('未找到空闲驻地');
}

// Keep the original west/east starting posts and ten beat indices for saved patrols.
export const watchPosts = [
  { name: '前门西侧', side: -1, kind: 'shield', start: 0 },
  { name: '后营东侧', side: 1, kind: 'spear', start: 5 },
  { name: '前门东侧', side: 1, kind: 'shield', start: 0 },
  { name: '后营西侧', side: -1, kind: 'spear', start: 5 },
];
const routes = camps.map((c) => {
  const edge = 9.15 + 0.22 * (c.id % 3);
  const z = 9.52 + 0.24 * ((c.id + 1) % 3);
  const back = -7.98 - 0.18 * (c.id % 2);
  function beat(s, points, startYaw, endYaw) {
    const loop = points.concat(points.slice(1, -1).reverse());
    return loop.map(([x, d], i) => ({
      x: c.x + s * x,
      z: c.z + d,
      pause: i === 0 || i === 5,
      yaw: i === 0 ? startYaw : endYaw,
    }));
  }
  // The two enemy beats span an entire flank. The four Han posts split at
  // the stalls so patrols never walk head-on down the same narrow aisle.
  const front = [
    [1.7, z],
    [5.35, z],
    [edge, z],
    [edge, 6.4],
    [edge, 3.3],
    [edge, 0.35],
  ];
  const rear = [
    [edge, -1.48],
    [6.26, -1.48],
    [6.26, -4.7],
    [6.26, back],
    [4.05, back],
    [1.85, back],
  ];
  return {
    enemy: [-1, 1].map((s) => beat(s, [front[0], front[2], rear[0], rear[1], rear[3], rear[5]], 0, Math.PI)),
    han: watchPosts.map(({ side, kind }) => {
      const outward = (side * Math.PI) / 2;
      return kind === 'shield' ? beat(side, front, 0, outward) : beat(side, rear, outward, Math.PI);
    }),
  };
});
export function watchRoute(a) {
  return (a.enemy ? routes[a.camp].enemy : routes[a.base].han)[a.watch - 1];
}
