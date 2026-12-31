import { searchRoute } from './detour.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const copy = (p) => ({ x: p.x, z: p.z });

// Formation targets move every frame. Keep navigation separate from the
// permanent post / dispatch orders, and never serialize unfinished searches.
export function createColumn(g, collide) {
  const probe = { x: 0, y: 0, z: 0 };
  let states = new WeakMap(),
    paths = [],
    job,
    budget,
    gates, mixed;
  const slots = new Map();
  function reset() {
    states = new WeakMap();
    paths = [];
    job = null;
  }
  function begin() {
    mixed = Number.isFinite(g.army.marchLimit);
    const mask = g.siege?.gates.reduce((m, c) => 2 * m + Number(c.mode === 'sealed'), 0);
    if (mask !== gates) {
      reset();
      gates = mask;
    }
    if (job && (job.seen < g.time - 0.2 || !job.unit.following || !job.unit.health)) job = null;
    slots.clear();
    budget = 2;
  }
  // A point on the leader's side must be both occupiable and connected to
  // the leader. Allow a mounted escort to fan out from a footman's clearance.
  function clear(a, b, r, leader = false) {
    const len = dist(a, b),
      n = Math.max(1, Math.ceil(len / 0.36));
    for (let k = 1; k <= n; k++) {
      probe.x = a.x + ((b.x - a.x) * k) / n;
      probe.z = a.z + ((b.z - a.z) * k) / n;
      const radius = leader && k < n ? Math.min(r, 0.34 + ((len * k) / n) * 0.35) : r;
      if (collide(probe, radius, true)) return false;
    }
    return true;
  }
  // One file per cell. With a large column only compare neighbouring ranks.
  function available(dest) {
    const key = Math.floor(dest.x / 1.15) + 4096 * Math.floor(dest.z / 1.15);
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        const other = slots.get(key + i + j * 4096);
        if (other && (dest.x - other.x) ** 2 + (dest.z - other.z) ** 2 < 1.64 ** 2) return false;
      }
    return true;
  }
  function reserve(dest) {
    slots.set(Math.floor(dest.x / 1.15) + 4096 * Math.floor(dest.z / 1.15), dest);
  }
  function arrange(a, wing, r, st) {
    const width = a.officer ? Math.min(5, g.army.leadingOfficers - 5 * Math.floor(a.rank / 5)) : 5;
    const side = ((a.rank % 5) - (width - 1) / 2) * 1.85,
      // Keep the column compact when officers add a command row.
      back = (g.army.leadingOfficers ? 2.65 : 3.45) + Math.floor(a.rank / 5) * 2.18;
    const p = g.p,
      dest = a.slot;
    if (
      g.time < st.until &&
      st.rank === a.rank && st.side === side && st.back === back &&
      st.x === p.x &&
      st.z === p.z &&
      Math.abs(st.wing - wing) < 0.001 &&
      available(st.placed)
    ) {
      dest.set(st.placed.x, 0, st.placed.z);
      reserve(dest);
      return true;
    }
    // Fold obstructed files around the leader, alternating left and right.
    // Keep free files in their normal places whenever possible.
    for (const scale of [1, 0.7, 0.45, 1.25, 1.5]) {
      for (let i = 0; i < 16; i++) {
        const turn = (Math.ceil(i / 2) * (i % 2 ? 1 : -1) * (a.rank % 2 ? 1 : -1) * Math.PI) / 8;
        const c = Math.cos(wing + turn),
          s = Math.sin(wing + turn);
        dest.set(p.x + (c * side - s * back) * scale, 0, p.z - (s * side + c * back) * scale);
        if (!available(dest) || !clear(p, dest, r + 0.09, true)) continue;
        st.until = g.time + 0.5 + 0.017 * (a.i % 13);
        st.rank = a.rank;
        st.side = side;
        st.back = back;
        st.x = p.x;
        st.z = p.z;
        st.wing = wing;
        st.placed = copy(dest);
        reserve(dest);
        return true;
      }
    }
    return false;
  }
  // Reuse the clear part of an earlier soldier's path. Never send a horse
  // down a shortcut that was checked only for a narrower infantry unit.
  function shared(q, goal, r) {
    for (const path of paths) {
      if (path.radius < r || dist(path.goal, goal) > 18 || dist(q, path.goal) < 5) continue;
      const route = path.route;
      for (let i = 0; i < route.length; i++) {
        if (dist(q, route[i]) > 0.7 && dist(q, route[i]) < 26 && clear(q, route[i], r))
          return route.slice(0, i + 1);
      }
    }
  }
  function plan(a, state, r) {
    if (job && job.unit !== a) return;
    if (!job) {
      if (!state.fresh) state.route = shared(a.pos, a.slot, r);
      if (state.route) return;
      if (!budget) return;
      const start = copy(a.pos),
        goal = copy(a.slot);
      job = { unit: a, start, goal, search: searchRoute(start, goal, r, collide, true, 320) };
    }
    job.seen = g.time;
    while (budget) {
      budget--;
      const result = job.search.next();
      if (!result.done) continue;
      const { start, goal } = job;
      job = null;
      if (!result.value.length) {
        state.retry = g.time + 1.2;
        return;
      }
      if (dist(start, a.pos) > 1.5) return;
      state.fresh = false;
      state.route = result.value;
      paths.unshift({ goal, radius: r, route: state.route.slice() });
      if (paths.length > 12) paths.pop();
      return;
    }
  }
  function move(a, horse, wing, dt, steer, idle) {
    const r = horse ? 0.58 : 0.35,
      q = a.pos;
    let st = states.get(a);
    if (!st || g.time - st.seen > 0.35 || st.radius !== r) {
      st = { radius: r, check: 0, retry: 0 };
      states.set(a, st);
    }
    st.seen = g.time;
    if (g.siege?.barred(q, g.p) || !arrange(a, wing, r, st)) {
      if (job?.unit === a) job = null;
      st.route = null;
      st.check = 0;
      return idle(a);
    }
    const gap = dist(q, a.slot);
    // A crowded corner can push a unit off the planned segment. Discard
    // that route if the unit has made no net progress over several strides.
    if (!st.sample || g.time >= st.sampleAt) {
      if (st.sample && gap > 1 && dist(q, st.sample) < 0.35 && st.route) {
        st.route = null;
        st.fresh = true;
        st.check = 0;
      }
      st.sample = copy(q);
      st.sampleAt = g.time + 0.85;
    }
    if (g.time >= st.check || !st.goal || dist(st.goal, a.slot) > 2) {
      st.goal = copy(a.slot);
      st.check = g.time + 0.18 + (a.i % 6) * 0.013;
      st.direct = clear(q, a.slot, r);
      if (st.direct) {
        if (job?.unit === a) job = null;
        st.route = null;
        st.fresh = false;
        st.retry = 0;
      } else if (st.route) {
        // Skip a corner only after the whole next segment is open.
        while (st.route.length > 1 && clear(q, st.route.at(-2), r)) st.route.pop();
        // If the leader doubles back behind cover, abandon a now distant
        // destination instead of taking the whole column out the wrong gate.
        if (dist(st.route[0], a.slot) > gap + 16 || !clear(q, st.route.at(-1), r)) {
          st.route = null;
          st.fresh = true;
        }
      }
    }
    if (!st.direct) {
      if (st.route && dist(q, st.route.at(-1)) < 0.14) {
        st.route.pop();
        if (!st.route.length || !clear(q, st.route.at(-1), r)) {
          st.route = null;
          st.fresh = true;
        }
        st.check = 0;
      }
      if (!st.route && g.time >= st.retry) plan(a, st, r);
      if (!st.route) return idle(a);
    }
    const via = st.route?.at(-1);
    const d = via ? Math.max(gap, 5) : gap;
    const pace = horse && !mixed ? Math.min(15.5, 3.1 + d * 1.8) : Math.min(d > 15 ? 7.85 : 5.65, 2.25 + d * 1.65);
    if (steer(a, via || a.slot, pace, via ? 0.035 : 0.30, dt, true)) st.check = 0;
  }
  return { begin, move, reset };
}
