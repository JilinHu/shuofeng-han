// A short, bounded A* search for a way around a tent, a cart or a wall.
// Called on obstruction only. Return waypoints as a stack, nearest at the end.
const step = 0.86;
const directions = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
export function detour(from, to, radius, collide, complete = false) {
  return searchRoute(from, to, radius, collide, complete).next().value;
}
// A following column can spread one long search over several AI ticks.
export function* searchRoute(from, to, radius, collide, complete = false, slice = Infinity) {
  const distance = (x, z) => Math.hypot(to.x - x, to.z - z);
  const initial = distance(from.x, from.z);
  const root = { x: from.x, z: from.z, i: 0, j: 0, cost: 0 };
  const open = [root],
    visited = new Set([0]),
    probe = { x: 0, y: 0, z: 0 };
  // A node must be reachable without cutting through a corner.
  const clear = (a, b) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.34);
    for (let k = 1; k <= n; k++) {
      probe.x = a.x + ((b.x - a.x) * k) / n;
      probe.z = a.z + ((b.z - a.z) * k) / n;
      if (collide(probe, radius, true)) return false;
    }
    return true;
  };
  // A recalled mount needs a complete path, including gates that require
  // travelling away from the player. Other units keep their short local search.
  if (complete && clear(from, to)) return [to];
  const limit = complete ? 8500 : 2500, range = complete ? 3800 : 48;
  for (let expanded = 0; open.length && expanded < limit; expanded++) {
    if (expanded && expanded % slice === 0) yield;
    const a = open.pop();
    const left = distance(a.x, a.z);
    if ((left < 8 && clear(a, to)) || (!complete && left < initial - 13)) {
      const route = complete ? [to] : [];
      for (let v = a; v.parent; ) {
        route.push({ x: v.x, z: v.z });
        let prev = v.parent;
        while (prev.parent && (!complete || v.cost - prev.cost < 25) && clear(v, prev.parent))
          prev = prev.parent;
        v = prev;
      }
      return route;
    }
    for (const [di, dj] of directions) {
      const i = a.i + di,
        j = a.j + dj,
        key = i * 8192 + j;
      if (visited.has(key) || Math.abs(i) > range || Math.abs(j) > range) continue;
      const x = from.x + i * step,
        z = from.z + j * step;
      probe.x = x;
      probe.z = z;
      if (collide(probe, radius + 0.14, true)) {
        visited.add(key);
        continue;
      }
      const cost = a.cost + step * (di * dj ? Math.SQRT2 : 1);
      const node = { x, z, i, j, parent: a, cost, f: cost + distance(x, z) * 1.25 };
      if ((di * dj || a === root) && !clear(a, node)) continue;
      visited.add(key);
      let lo = 0,
        hi = open.length;
      while (lo < hi) {
        const m = (lo + hi) >>> 1;
        if (open[m].f > node.f) lo = m + 1;
        else hi = m;
      }
      open.splice(lo, 0, node);
    }
  }
  return [];
}
