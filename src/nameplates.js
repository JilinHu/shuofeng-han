import { V, abs, min, max, clamp } from './land.js';

// Test the camera-to-head segment, so the same wall can hide a unit at
// street level but leave it visible from the tactical camera.
function behindCover(walls, eye, p, head) {
  const ix = 1 / (p.x - eye.x || 1e-8),
    iz = 1 / (p.z - eye.z || 1e-8);
  for (const o of walls) {
    if (o.h < min(head, eye.y) || o.disabled) continue;
    const x1 = (o.x - o.w - eye.x) * ix,
      x2 = (o.x + o.w - eye.x) * ix,
      z1 = (o.z - o.d - eye.z) * iz,
      z2 = (o.z + o.d - eye.z) * iz;
    const near = max(0, min(x1, x2), min(z1, z2)),
      far = min(1, max(x1, x2), max(z1, z2));
    if (near < far && eye.y + (head - eye.y) * (head < eye.y ? far : near) < o.h) return true;
  }
  return false;
}

export function createNameplates(g, level, hud) {
  const layer = document.createElement('div');
  layer.id = 'unitPlates';
  hud.prepend(layer);
  // Keep the market stalls in this list. They can become solid after capture.
  const walls = level.obstacles.filter((o) => o.h >= 1.25 || o.disabled);
  const point = V(), plates = new Map(), queue = [], drawn = [];
  let frame = 0;

  function collect(units, eye, cam, width, height) {
    for (const u of units) {
      if (!u.health || u.hidden || u.visible === false || u.mode === 'hidden') continue;
      if (g.duel?.state && !u.dueling) continue;
      const p = u.pos,
        d2 = (p.x - g.p.x) ** 2 + (p.z - g.p.z) ** 2;
      const boss = u.kind === 'boss',
        named = boss || u.courtGeneral || (u.campaign && u.commander) || u.officer || u === g.realm.imperialLead,
        target = !g.tactical && g.target?.unit === u;
      if (!u.dueling && d2 > (named ? (g.tactical ? 64 : 42) : g.tactical ? 47 : 28) ** 2) continue;
      // Full-health troops need bars only up close or in combat.
      if (!named && !target && !u.active && !u.alert && u.health === u.maxHP &&
          d2 > (u.enemy ? 81 : 25)) continue;
      const mounted = named || u.kind === 'horse';
      if (!u.enemy && !u.dueling && !g.tactical && eye.y < 4) {
        // Match the friendly units concealed by the third-person camera in ranks.js.
        const dx = g.p.x - eye.x, dz = g.p.z - eye.z, len = dx * dx + dz * dz;
        const x = p.x - eye.x, z = p.z - eye.z, dot = x * dx + z * dz;
        if (len > 0.2 && dot > -0.12 * len && dot < 0.86 * len &&
            (x * dz - z * dx) ** 2 < len * (mounted ? 1.05 : 0.5)) continue;
      }
      const y = p.y + (mounted ? (u.officer ? 3.17 : named ? 3.26 : 2.96) : named ? 2.32 : 2.05);
      point.set(p.x, y, p.z).project(cam);
      if (point.z < 0 || point.z > 1 || abs(point.x) > 0.995 || abs(point.y) > 0.98 ||
          behindCover(walls, eye, p, y - 0.5)) continue;
      let plate = plates.get(u);
      if (!plate) {
        const el = document.createElement('div');
        el.innerHTML = '<i></i><b></b>';
        layer.appendChild(el);
        plate = { el, u };
        plates.set(u, plate);
      }
      plate.name = boss ? u.name : u.officer || u.courtGeneral || u.campaign && u.commander ? u.commander : named ? '汉武帝' : '';
      plate.target = target;
      const margin = named ? 40 : 28;
      plate.x = clamp(Math.round(width * (0.5 + 0.5 * point.x)), margin, width - margin);
      plate.y = Math.round(height * (0.5 - 0.5 * point.y));
      plate.rank = u.dueling ? -1 : (target ? 0 : named ? 1 : 2) * 10000 + d2;
      plate.frame = frame;
      queue.push(plate);
    }
  }
  return function update(cam) {
    frame++;
    queue.length = drawn.length = 0;
    if (!g.portrait) {
      const width = innerWidth, height = innerHeight;
      collect(g.army.allies, cam.position, cam, width, height);
      collect(g.enemies, cam.position, cam, width, height);
    }
    // The formation and its indices can change on recruitment, death and load.
    for (const [unit, plate] of plates) if (plate.frame !== frame) {
      plate.el.remove();
      plates.delete(unit);
    }
    queue.sort((a, b) => a.rank - b.rank);
    for (const plate of queue) {
      const { u, el, name, target, x } = plate;
      const blocking = u.enemy && u.mode === 'guard',
        alert = u.enemy && u.alert && !blocking;
      const extent = name ? (g.tactical ? 26 : 32) : blocking || alert ? 27 : 8;
      const halfWidth = name ? (g.tactical ? 32 : 38) : g.tactical ? 16 : 28;
      plate.left = x - halfWidth - (target ? 16 : 0);
      plate.right = x + halfWidth + (name && (alert || blocking) ? 28 : 0);
      let y = max(extent, plate.y);
      // Keep adjacent names legible. A rank-and-file bar yields to a general.
      let down = false;
      for (let i = 0; i < drawn.length; i++) {
        const other = drawn[i];
        if (plate.left > other.right || plate.right < other.left) continue;
        if (y - extent > other.y + 5 || y + 5 < other.top) continue;
        y = down ? other.y + extent + 7 : other.top - 7;
        if (y < extent) {
          down = true;
          y = max(extent, plate.y);
        }
        i = -1;
      }
      el.hidden = !target && !name && abs(y - plate.y) > 10;
      if (el.hidden) continue;
      plate.y = max(extent, y);
      plate.top = plate.y - extent;
      drawn.push(plate);
      const cls = 'unitPlate ' + (u.enemy ? 'enemy' : 'ally') +
        (name ? ' named' : '') + (u.kind === 'boss' ? ' boss' : '') +
        (target ? ' focused' : '') + (blocking ? ' blocking' : alert ? ' alert' : '');
      if (el.className !== cls) el.className = cls;
      if (el.lastChild.textContent !== name) el.lastChild.textContent = name;
      el.style.transform = 'translate(' + x + 'px,' + plate.y + 'px) translate(-50%,-50%)';
      const ratio = clamp(u.health / u.maxHP, 0, 1);
      if (plate.ratio !== ratio) {
        plate.ratio = ratio;
        el.firstChild.style.transform = 'scaleX(' + ratio + ')';
      }
    }
  };
}
