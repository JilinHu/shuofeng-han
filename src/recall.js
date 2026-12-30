import { detour } from './detour.js';
import { abs, atan2, clamp, cos, hypot, max, min, sin } from './land.js';

const gap = (a, b) => hypot(b.x - a.x, b.z - a.z);
const bearing = (a, b) => atan2(b.x - a.x, b.z - a.z);

// All waypoints are on the ground. The horse never changes position except by
// taking a step from its current position, even after a failed path search.
export function createRecall(g, collide) {
  const horse = g.horse.root, pos = horse.position, player = g.p;
  const probe = { x: 0, y: 0, z: 0 };
  let route, side, speed, nextPlan, anchor, heading;
  function start(initialSpeed = 0, arriving = 0) {
    route = [];
    side = arriving;
    speed = clamp(initialSpeed, 0, 52);
    nextPlan = 0;
  }
  const offset = (across, along) => ({
    x: player.x - cos(heading) * across + sin(heading) * along,
    y: 0,
    z: player.z + sin(heading) * across + cos(heading) * along,
  });
  function blocked(q, radius) {
    return gap(q, player) < min(1.52, gap(pos, player)) || collide(q, radius, true);
  }
  // In a narrow alley the horse can walk out in line, but cannot spin on the spot.
  function exitLane(sign) {
    for (const shift of [0, 0.07, -0.07, 0.14, -0.14, 0.12, -0.12, 0.22, -0.22, 0.36, -0.36]) {
      const s = sin(horse.rotation.y + shift), c = cos(horse.rotation.y + shift);
      for (let d = 0.2; d < 28; d += 0.2) {
        const x = pos.x + sign * s * d, z = pos.z + sign * c * d;
        probe.x = x + (sign > 0 ? 0.86 : -0.75) * s;
        probe.z = z + (sign > 0 ? 0.86 : -0.75) * c;
        if (blocked(probe, 0.45)) break;
        probe.x = x;
        probe.z = z;
        if (!blocked(probe, 1.31)) return { x, y: 0, z, backing: sign < 0 };
      }
    }
    return null;
  }
  function clear(a, b, radius) {
    const n = Math.ceil(gap(a, b) / 0.3);
    for (let i = 1; i <= n; i++) {
      probe.x = a.x + (b.x - a.x) * (i / n);
      probe.z = a.z + (b.z - a.z) * (i / n);
      if (blocked(probe, radius)) return false;
    }
    return true;
  }
  function plan(arriving) {
    heading = g.facing;
    anchor = { x: player.x, z: player.z };
    const dx = pos.x - player.x, dz = pos.z - player.z;
    const along = dx * sin(heading) + dz * cos(heading);
    const nearSide = side || (dz * sin(heading) - dx * cos(heading) < 0 ? -1 : 1);
    nextPlan = g.time + 0.44;
    let searches = 0;
    const narrow = collide(pos, 1.31, true);
    const exits = narrow ? [exitLane(1), exitLane(-1)].filter(Boolean) : [pos];
    if (!exits.length) return false;
    // Nearby horses need only step to the open shoulder. Don't make them
    // run away first, or loop back behind a rider who is already alongside.
    if (!narrow && (gap(pos,player)<=9 || arriving || (along < -2 && gap(pos,player)<12))) {
      for (const advance of [.55,-.35]) for (const wing of [nearSide,-nearSide]) {
        const end = offset(wing * 1.84, advance);
        if (!clear(pos,end,1.31)) continue;
        route = [end];
        side = wing;
        return true;
      }
    }
    function path(goal) {
      for (const exit of exits) {
        if (++searches > 4) break;
        const radius = narrow ? 0.85 : 1.31;
        let way = detour(exit, goal, radius, blocked, true);
        // When a wall separates a wide plain from a walled courtyard, finding
        // the gate from inside avoids expanding the search across the plain.
        if (!way.length && !narrow && ++searches <= 4) {
          const reverse = detour(goal, exit, radius, blocked, true);
          if (reverse.length) way = [goal, ...reverse.slice(1).reverse()];
        }
        if (way.length) {
          if (narrow) way.push(exit);
          return way;
        }
      }
      return [];
    }
    // Select a free flank with a clear final run. Prefer a full run-in,
    // shortening it only when the player is backing up against scenery.
    for (const length of [4.8, 3.4, 2.4, 1.5]) {
      for (const wing of [nearSide, -nearSide]) {
        const end = offset(wing * 1.84, 0.55);
        const rear = offset(wing * (1.84 + length * 0.06), -length);
        if (collide(end, 1.31, true) || collide(rear, 1.31, true) || !clear(rear, end, 1.31)) continue;
        // Approach from outside the player's shoulder and round the bend behind them.
        // Keep the outward bend beyond mounting range, so E doesn't
        // appear briefly and disappear as the horse passes from the front.
        const bend = offset(wing * 4.65, -length * 0.7);
        const loop = length > 4 && along > -2 && clear(rear, bend, 1.31);
        const goal = loop ? bend : rear;
        const way = path(goal);
        if (!way.length) continue;
        route = loop ? [end, rear, ...way] : [end, ...way];
        side = wing;
        return true;
      }
    }
    // With a wall immediately behind the rider there may be no rear lane.
    // Approach the free shoulder from the open side without crossing the wall.
    for (const along of [0.55, 1.44, -1.44]) {
      for (const wing of [nearSide, -nearSide]) {
        const end = offset(wing * 1.82, along);
        if (collide(end, 1.31, true)) continue;
        const way = path(end);
        if (!way.length) continue;
        route = way;
        side = wing;
        return true;
      }
    }
    return false;
  }
  function step(dt) {
    const distance = gap(player, pos);
    if (!route.length || (g.time >= nextPlan &&
      (gap(anchor, player) > (distance > 38 ? 12 : 2.1) || cos(heading - g.facing) < 0.65))) {
      const arriving = route.length === 1 || (!route.length && side !== 0);
      if (!plan(arriving)) return -1;
    }
    if (route.length === 1 && gap(anchor, player) > 0.01) {
      const end = offset(side * 1.84, 0.55);
      if (clear(pos, end, 1.31)) route[0] = end;
    }
    while (route.length > 1 && gap(pos, route.at(-1)) < (route.at(-1).backing != null ? 0.006 : 0.19))
      route.pop();
    const goal = route.at(-1), left = gap(pos, goal);
    const final = route.length === 1;
    if (final && left < .32) {
      if (distance > 2.5) {
        route = [];
        return 0;
      }
      if (g.speed < .35) return null;
      // Keep pace until the rider stops or starts mounting. A moving goal
      // may never be reached exactly, even while the saddle is within reach.
      if (left < .015) return 0;
    }
    const yaw = bearing(pos, goal);
    const diff = yaw - horse.rotation.y + (goal.backing ? Math.PI : 0);
    const delta = atan2(sin(diff), cos(diff));
    const turn = clamp(delta * (1 - Math.exp(-dt * 18)), -dt * 6, dt * 6);
    horse.rotation.y += turn;
    // Gather before sharp bends, then ease down from gallop to a walk at the shoulder.
    const bend = final ? 0 : max(0, cos(bearing(goal, route.at(-2)) - yaw));
    const far = max(0, distance - 35);
    const limit = goal.backing ? 3.2 : min(52, 15 + far * .4);
    const cornerSpeed = final ? 0 : 2.1 + (limit - 2.1) * bend ** 3;
    const pace = min(limit, Math.sqrt(cornerSpeed ** 2 + 32 * left), final ? left * 4.6 + .55 : Infinity);
    speed = min(speed + dt * min(43,18 + .38*far), pace);
    const travel = min(left, speed * max(0, cos(delta - turn)) * dt);
    const x = pos.x + sin(yaw) * travel, z = pos.z + cos(yaw) * travel;
    probe.x = x;
    probe.z = z;
    if (gap(probe, player) < 1.4 && gap(probe, player) < distance) {
      route = [];
      speed = 0;
      return 0;
    }
    // Test nose and hindquarters as well as the planned center line.
    for (const reach of [-0.75, 0.86]) {
      probe.x = x + reach * sin(horse.rotation.y);
      probe.z = z + reach * cos(horse.rotation.y);
      if (collide(probe, 0.45, true)) {
        horse.rotation.y -= turn;
        return -1;
      }
    }
    pos.x = x;
    pos.z = z;
    return travel / dt;
  }
  return {
    start, step,
    get backing() { return !!route.at(-1)?.backing; },
    approach: () => route?.length === 1 ? side : 0,
  };
}
