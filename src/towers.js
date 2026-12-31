import { V, clamp } from './land.js';
import { capital, camps } from './world.js';
import { plans } from './cities.js';

// One shared footprint for the terrain collider, lookout, bow and projectile.
export const emplacements = [capital, ...camps].map(site => {
  const wall = plans.find(c => c.site === site);
  const main = site === capital;
  const x = main ? -21 : site.x - (wall?.w ?? (site.id < 6 ? 17 : 20));
  const z = main ? -12 : wall?.front ?? site.z + (site.id < 6 ? 16 : 19);
  const w = wall?.w ?? 20, back = wall?.back ?? site.z - 19, front = wall?.front ?? site.z + 19;
  return { id: site.id, x, z, left: site.x-w, right: site.x+w, back, front };
});

const location = u => u.pos || u.p;
export const floorHeight = 8.4;

export function createTowers(g, arrows, audio, blockedPath) {
  const posts = emplacements.map((site, index) => ({
    ...site, pos: V(site.x, floorHeight + 1.54, site.z), index, yaw: 0, last: -10, ready: 0,
    victim: null, owned: null, observed: V()
  }));
  function reset() {
    for (const p of posts) {
      p.owned = p.victim = null;
      p.last = -10;
      p.ready = 0;
    }
  }
  function valid(p, u) {
    if (g.parley?.active && (u===g || g.parley.held(u))) return false;
    if (!u?.health || u.dueling || (u === g && (g.dead || g.duel?.state || g.transfer))) return false;
    if (Boolean(u.enemy) !== p.owned) return false;
    const { x, z } = location(u);
    // Measure from the perimeter, including the broad streets of Chang'an.
    return Math.max(0,p.left-x,x-p.right)**2 + Math.max(0,p.back-z,z-p.front)**2 <= 14**2;
  }
  function aim(p, u, lead) {
    const end = location(u).clone();
    const duration = clamp(p.pos.distanceTo(end) / 42, .36, 3.2);
    if (lead) {
      const velocity = end.clone().sub(p.observed).multiplyScalar(1/Math.max(.1,g.time-p.drew));
      velocity.clampLength(0,14);
      end.addScaledVector(velocity, .83 * duration);
    }
    end.y = u === g ? (g.ride ? 1.85 : 1.12) : (u.kind === 'horse' || u.officer || u.kind === 'boss' ? 1.72 : 1.12);
    const lift = 1.22 * duration ** 2;
    const dx = end.x-p.x, dz = end.z-p.z;
    // Loose the arrow from the facing parapet so close shots clear the deck.
    const offset = 2.16 / Math.max(2.16, Math.abs(dx), Math.abs(dz));
    const start = V(p.x + dx*offset, p.pos.y, p.z + dz*offset);
    if (blockedPath?.(start,end,lift)) return null;
    return { start, end, duration, lift, angle: Math.atan2(dx,dz) };
  }
  function step() {
    if (!g.realm) return;
    const now = g.time;
    for (const p of posts) {
      const town = g.realm.towns[p.id];
      if (!town) { p.owned = p.victim = null; continue; }
      if (town.owned !== p.owned) {
        p.owned = town.owned;
        p.victim = null;
        p.ready = now + .025 * p.index;
      }
      if (now < p.ready) continue;
      if (!p.victim) {
        // Scan the opposing force twice per second, staggered across cities.
        const team = p.owned ? g.enemies : g.army.allies;
        let best = Infinity;
        for (let i = p.owned ? 0 : -1; i < team.length; i++) {
          const u = i < 0 ? g : team[i];
          if (!valid(p,u)) continue;
          const d = p.pos.distanceToSquared(location(u));
          if (d >= best || !aim(p,u,false)) continue;
          best = d;
          p.victim = u;
        }
        if (p.victim) {
          p.observed.copy(location(p.victim));
          p.yaw = Math.atan2(p.observed.x-p.x,p.observed.z-p.z);
          p.drew = now;
        }
        p.ready = now + .55;
        continue;
      }
      const target = p.victim;
      p.victim = null;
      p.ready = now + .22;
      if (!valid(p,target)) continue;
      const shot = aim(p,target,true) || aim(p,target,false);
      if (!shot) continue;
      p.last = now;
      p.yaw = shot.angle;
      p.ready = now + 2.25;
      arrows.push({ ...shot, at: now, shooter: p, target, tower: p.id, side: p.owned });
      if (p.pos.distanceToSquared(g.p) < 65**2) audio.play('arrows');
    }
  }
  return { posts, step, reset };
}
