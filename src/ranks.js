import * as T from 'three';
import { camps } from './world.js';
import { allyCapacity, enemyCapacity } from './army.js';
import { createHorse } from './horse.js';

const { sin, cos, PI, abs, min, max, sqrt } = Math;
const clamp = (x) => min(1, max(0, x));
function ease(x) {
  x = clamp(x);
  return x * x * (3 - 2 * x);
}
const vec = (x, y, z) => new T.Vector3(x, y, z);
const down = vec(0, -1, 0),
  up = vec(0, 1, 0);

// Paint the skin, eyelids and lacquer in a single atlas at startup. The faces
// use local millimetres, matching the cheek and nose profiles on the mesh.
function costumeAtlas() {
  if (typeof document === 'undefined') return null;
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = 1024;
  const ctx = sheet.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 1024, 1024);
  const fill = (tone, d) => {
    ctx.fillStyle = tone;
    ctx.fill(new Path2D(d));
  };
  function spot(x, y, w, h, tone) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(w, h);
    const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    shade.addColorStop(0, tone);
    shade.addColorStop(1, tone.slice(0, 7) + '00');
    ctx.fillStyle = shade;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  function dot(x, y, r, tone) {
    ctx.fillStyle = tone;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * PI);
    ctx.fill();
  }
  for (let j = 0; j < 3; j++) {
    const foe = j === 1,
      officer = j === 2;
    ctx.save();
    ctx.translate(256 + (j % 2) * 512, 320 + Math.floor(j / 2) * 512);
    ctx.scale(2, -2);
    ctx.beginPath();
    ctx.rect(-128, -96, 256, 256);
    ctx.clip();
    const tone = ctx.createLinearGradient(0, -50, 0, 105);
    for (const [a, c] of [
      [0, '#86442d'],
      [0.18, '#c47e54'],
      [0.45, '#d58a5d'],
      [0.61, '#f0a974'],
      [0.75, '#d79269'],
      [0.83, '#e8a275'],
      [1, '#855038'],
    ])
      tone.addColorStop(a, c);
    ctx.fillStyle = tone;
    ctx.fillRect(-128, -96, 256, 256);
    spot(0, -31, 32, 15, '#ffe5ac7c');
    spot(0, -20, 21, 8, '#562b1ece');
    spot(0, 22, 15, 11, '#ffd697cc');
    spot(0, 47, 10, 28, '#ffd69791');
    spot(0, 9, 20, 6, '#642c1daf');
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      spot(93, 37, 39, 140, '#793f29de');
      spot(42, 55, 35, 18, '#733623de');
      spot(49, 25, 35, 21, '#bd50294c');
      spot(46, 35, 27, 11, '#ffc5908d');
      spot(20, 26, 12, 28, '#90472686');
      spot(10, 16, 8, 6, '#984b34ad');
      fill('#613228', 'M5 14Q11 20 15 15Q11 16 5 13Z');
      fill('#ffe1a981', 'M1 22Q5 22 7 20Q4 21 1 20Z');
      fill('#74393060', 'M17 17 Q25 11 32 -6 Q26 6 17 14Z');
      fill('#824533ae', 'M18 54 Q39 76 63 60 Q38 72 18 54Z');
      fill('#74392d9d', 'M21 48 Q39 36 58 48 Q38 39 21 48Z');
      fill('#ffdaabac', 'M23 49 Q37 41 56 49 Q40 39 23 49Z');
      const eye = new Path2D('M19 51 Q35 65 60 55 Q52 49 41 48 Q29 47 19 51Z');
      ctx.save();
      ctx.clip(eye);
      const white = ctx.createLinearGradient(0, 48, 0, 59);
      white.addColorStop(0, '#ffe7c7');
      white.addColorStop(1, '#a58569');
      ctx.fillStyle = white;
      ctx.fillRect(16, 44, 51, 23);
      dot(37, 54, 8.3, '#211413');
      dot(37, 54, 7, '#583622');
      dot(37, 54, 5.1, '#170f11');
      dot(34, 55, 1.4, '#fff2d3');
      ctx.restore();
      fill('#321c16', 'M18 50 Q33 66 57 58 L62 57 L58 54 Q38 62 18 50Z');
      fill('#673524', 'M61 56 Q48 42 21 49 Q46 44 61 56Z');
      ctx.translate(0, foe ? -1 : 0);
      fill(
        '#2b1c1a',
        officer || foe
          ? 'M9 72L15 64Q31 66 50 74L72 73Q57 82 49 82Q21 74 9 72Z'
          : 'M10 72L16 66Q29 67 47 73L69 73Q56 80 46 79L10 72Z',
      );
      fill('#58331f', 'M20 73L49 78L31 73Z');
      if (officer || foe) {
        fill('#271b17', 'M2 6 C15 12 40 -2 55 -2 Q33 -8 2 0Z');
        fill('#352219bd', 'M16 -40Q58 -30 80 30L93 25L67 -39L9 -56Z');
      }
      ctx.restore();
    }
    fill('#9c4834', 'M-32 -12L-7 -5L0 -7L7 -5L32 -12Q0 -9 -32 -12Z');
    fill('#ad5640', 'M-27 -11 Q0 -22 27 -11Z');
    fill(
      '#52251d',
      'M-31 -13 Q-30 -8 -21 -9 Q0 -10 21 -9 Q30 -8 31 -13 Q27 -11 20 -11 Q0 -13 -20 -11 Q-27 -11 -31 -13Z',
    );
    fill('#ffb58f7c', 'M-14 -13Q0 -16 14 -13Q0 -14 -14 -13Z');
    ctx.restore();
  }
  // Stitched rim, contact shadow, a polished edge and two brass fasteners.
  ctx.save();
  ctx.translate(512, 512);
  const finish = ctx.createLinearGradient(0, 8, 0, 248);
  for (const [v, t] of [
    [0, '#73564a'],
    [0.11, '#afa09c'],
    [0.36, '#f5eeeb'],
    [0.8, '#c6b8b1'],
    [0.89, '#aa8e80'],
    [0.93, '#fff0cc'],
    [1, '#7a5a49'],
  ])
    finish.addColorStop(v, t);
  ctx.fillStyle = finish;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#5238279c';
  ctx.lineWidth = 5;
  ctx.strokeRect(14, 14, 228, 226);
  ctx.strokeStyle = '#fffffec7';
  ctx.lineWidth = 4;
  ctx.strokeRect(19, 21, 217, 211);
  for (const x of [52, 204]) {
    dot(x, 56, 16, '#553c30');
    dot(x, 59, 12, '#edbd96');
    dot(x - 3, 56, 7, '#fffff4');
  }
  for (let k = 0; k < 21; k++) {
    const x = 25 + ((k * 73) % 195),
      y = 70 + ((k * 123) % 142);
    ctx.fillStyle = k % 2 ? '#ffffff36' : '#37262035';
    ctx.fillRect(x, y, 7 + (k % 9), 1.5);
  }
  ctx.restore();
  // The other half of the metalwork patch carries a scalloped edge, two
  // punched rivets and the reflection on a single curved barding scale.
  ctx.save();
  ctx.translate(776, 520);
  const plate = ctx.createLinearGradient(9, 0, 94, 211);
  for (const [y, shade] of [
    [0, '#a2826b'], [0.11, '#e7d3b7'], [0.37, '#fff5e6'], [0.56, '#ffffff'],
    [0.8, '#e5c7a6'], [0.87, '#fff9de'], [1, '#916853'],
  ]) plate.addColorStop(y, shade);
  ctx.fillStyle = plate;
  ctx.fillRect(-3, -3, 230, 230);
  for (const [inset, shade] of [[5, '#5c3b2d99'], [10, '#fff9df'], [16, '#9a684e99']]) {
    ctx.strokeStyle = shade;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(inset, 0);
    ctx.lineTo(inset, 170 - inset);
    ctx.quadraticCurveTo(112, 245 - inset, 224 - inset, 170 - inset);
    ctx.lineTo(224 - inset, 0);
    ctx.stroke();
  }
  for (const x of [45, 179]) {
    dot(x, 40, 14, '#7c5738');
    dot(x, 38, 11, '#ffedc3');
    dot(x - 3, 35, 7, '#ffffff');
  }
  ctx.restore();
  const map = new T.CanvasTexture(sheet);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

// A joint owns a single indexed, vertex-coloured geometry. Both sides of
// the body and all the troops share the same limb buffers.
function equipment(team) {
  const foe = team === 1 || team === 2,
    chief = team === 2,
    court = team >= 3,
    guard = team === 3,
    imperial = team === 5,
    officer = team >= 4;
  const red = chief ? 0x956635 : foe ? 0x254268 : 0xb1291f,
    scarlet = chief ? 0xe7b653 : foe ? 0x45788a : court ? 0xfb3823 : 0xd64221,
    dark = chief ? 0x231b1b : foe ? 0x172339 : guard ? 0x4a1913 : court ? 0x151622 : 0x641813,
    iron = chief ? 0x4d3826 : foe ? 0x172335 : guard ? 0xf0ae35 : court ? 0x22232e : 0x313236,
    steel = chief ? 0xad7735 : foe ? 0x466177 : guard ? 0xffcf60 : court ? 0x475065 : 0x47505a,
    gold = chief ? 0xffcc69 : foe ? 0xacbfd3 : guard ? 0xffe699 : court ? 0xffda7a : 0xd29a50,
    bronze = chief ? 0xe5a73f : foe ? 0x62798c : guard ? 0xbb6412 : court ? 0xe89736 : 0x9e5a2c,
    hide = court ? 0x290f14 : 0x3d241c,
    cloth = foe ? 0x161d29 : court ? 0x4a0e1a : 0x282329,
    hair = 0x201b19,
    skin = imperial ? 0xd98e62 : officer ? 0xc27f58 : foe ? 0xbc8258 : court ? 0xdb9264 : 0xcb885f,
    wood = court ? 0x3f1213 : 0x814025;
  const pieces = {};
  // Only parts with decals need texture coordinates. Other vertices sample
  // the white portion of the atlas and keep their original vertex colours.
  let patches = [];
  let p = [],
    n = [],
    c = [],
    i = [];
  function flush(name) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    if (patches.length) {
      const uv = new Float32Array((2 * p.length) / 3).fill(0.875);
      for (let j = 1; j < uv.length; j += 2) uv[j] = 0.125;
      for (const [v, u, t] of patches) {
        uv[2 * v] = u / 1024;
        uv[2 * v + 1] = 1 - t / 1024;
      }
      g.setAttribute('uv', new T.BufferAttribute(uv, 2));
      patches = [];
    }
    g.setIndex(i);
    pieces[name] = g;
    p = [];
    n = [];
    c = [];
    i = [];
  }
  function add(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (rx || ry || rz) g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)));
    const base = p.length / 3,
      tint = new T.Color(color),
      a = g.attributes.position,
      b = g.attributes.normal;
    for (let j = 0; j < a.count; j++) {
      p.push(a.getX(j) + x, a.getY(j) + y, a.getZ(j) + z);
      n.push(b.getX(j), b.getY(j), b.getZ(j));
      const l = 0.96 + 0.13 * b.getY(j);
      c.push(tint.r * l, tint.g * l, tint.b * l);
    }
    for (const j of g.index.array) i.push(j + base);
  }
  function face(color, pts, indices) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pts.flat(), 3));
    g.setIndex(indices || [0, 1, 2, 0, 2, 3]);
    g.computeVertexNormals();
    add(g, color);
  }
  const box = (color, x, y, z, w, h, d, rx, ry, rz) =>
    add(new T.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz);
  const oval = (color, x, y, z, w, h, d, rx, ry, rz) =>
    add(new T.SphereGeometry(1, 8, 5).scale(w, h, d), color, x, y, z, rx, ry, rz);
  const ring = (color, y, w, h, d, ratio = 1, z = 0, j = 10) =>
    add(new T.CylinderGeometry(ratio, 1, h, j).scale(w, 1, d), color, 0, y, z);
  const strap = (color, r, pts) =>
    add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((x) => vec(...x))), pts.length + 1, r, 5), color);
  // A chased sun boss, repeated at the breast, shield and horse's chest.
  function boss(x, y, z, size, stone = scarlet, tilt = 0) {
    const base = p.length;
    for (let k = 0; k < 12; k++) {
      const a = (k * PI) / 6;
      const pt = (angle, r) => [x + size * r * sin(angle), y + size * r * cos(angle), z];
      face(
        k % 2 ? bronze : gold,
        [pt(a + 0.22, 0.67), pt(a, k % 3 ? 1 : 1.12), pt(a - 0.22, 0.67)],
        [0, 1, 2],
      );
    }
    add(
      new T.CylinderGeometry(0.68 * size, 0.84 * size, 0.12 * size, 12),
      bronze,
      x,
      y,
      z + 0.046 * size,
      PI / 2,
    );
    add(new T.TorusGeometry(size * 0.62, size * 0.075, 5, 12), gold, x, y, z + size * 0.11);
    oval(stone, x, y, z + size * 0.11, size * 0.49, size * 0.49, size * 0.29);
    if (tilt)
      for (let k = base; k < p.length; k += 3) {
        const point = vec(p[k] - x, p[k + 1] - y, p[k + 2] - z).applyAxisAngle(vec(1, 0, 0), tilt);
        p[k + 1] = point.y + y;
        p[k + 2] = point.z + z;
        vec()
          .fromArray(n, k)
          .applyAxisAngle(vec(1, 0, 0), tilt)
          .toArray(n, k);
      }
  }
  function plates(y, w, d, h, rows, count) {
    const at = (a, b, r) => [w * r * sin(a), b, d * r * cos(a)];
    for (let j = 0; j < rows; j++)
      for (let k = 0; k < count; k++) {
        const l = y + j * h,
          u = l + h * 0.95,
          a = (2 * PI * (k + 0.03)) / count,
          b = (2 * PI * (k + 0.97)) / count;
        const tint = (
          court
            ? guard
              ? j === 0 ? [0xb8650d, 0xbf7117, 0xdd891c, 0xaf630d]
                : [0xffbf37, 0xfcb027, 0xffd35b, 0xe79918]
              : imperial && j > 0
              ? [0xab1217, 0xd32418, 0x921318, 0xc12716]
              : j === 0 || (officer && j % 3 === 2)
                ? [0xf4b24c, 0xe89930, 0xc47624, 0xebac44]
                : [0x171925, 0x30313a, 0x262832, 0x1d202a]
            : chief
              ? [0xb68139, 0x91612e, 0xc89248, 0x9e7233]
              : foe
                ? [0x334964, 0x355678, 0x27415a, 0x395059]
                : [0x9f251c, 0xab3025, 0x87211b, 0x98261a]
        )[(k + 3 * j) % 4];
        const v = p.length / 3;
        face(tint, [at(a, l, 1.07), at(b, l, 1.07), at(b, u, 1.028), at(a, u, 1.028)]);
        patches.push([v, 520, 760], [v + 1, 760, 760], [v + 2, 760, 520], [v + 3, 520, 520]);
        for (let q = v * 3; q < c.length; q++) c[q] *= 1.56;
        if (court) {
          const mid = (a + b) * 0.5;
          face(j % 2 ? bronze : gold, [
            at(a, l, 1.072),
            at(b, l, 1.072),
            at(b, l + 0.005, 1.07),
            at(a, l + 0.005, 1.07),
          ]);
          const dw = 0.006 / w;
          face(j === 0 ? dark : gold, [
            at(mid - dw, l + 0.022, 1.084),
            at(mid, l + 0.014, 1.084),
            at(mid + dw, l + 0.022, 1.084),
            at(mid, l + 0.03, 1.084),
          ]);
        } else if (j % 2 === 0) {
          const mid = (a + b) / 2,
            t = 0.006 / w;
          face(gold, [
            at(mid - t, l + 0.012, 1.07),
            at(mid + t, l + 0.012, 1.07),
            at(mid + t, l + 0.021, 1.07),
            at(mid - t, l + 0.021, 1.07),
          ]);
        }
      }
  }
  // Cinnabar lacquered lamellar cuirass over dark padded cloth.
  ring(cloth, 0.177, 0.178, 0.494, 0.12, 1.16);
  ring(iron, 0.262, 0.196, 0.386, 0.137, 1.04);
  plates(0.079, 0.203, 0.144, 0.059, 6, 18);
  ring(bronze, 0.434, 0.215, 0.018, 0.147);
  ring(hide, 0.061, 0.211, 0.069, 0.154);
  ring(gold, 0.034, 0.214, 0.008, 0.156);
  box(gold, 0, 0.065, 0.16, 0.084, 0.064, 0.014);
  box(hide, 0, 0.065, 0.168, 0.038, 0.038, 0.01, 0, 0, PI / 4);
  for (const s of [-1, 1]) {
    strap(hide, 0.018, [
      [s * 0.148, 0.278, 0.112],
      [s * 0.161, 0.471, 0.092],
      [s * 0.149, 0.494, -0.014],
      [s * 0.156, 0.429, -0.105],
      [s * 0.118, 0.159, -0.139],
    ]);
    oval(gold, s * 0.155, 0.383, 0.119, 0.022, 0.022, 0.014);
  }
  ring(skin, 0.518, 0.074, 0.122, 0.068);
  ring(dark, 0.468, 0.168, 0.065, 0.124, 0.84);
  ring(scarlet, 0.497, 0.153, 0.031, 0.117, 0.9);
  if (!court) {
    // Overlapping collar folds and leather cross-belt following the chest.
    for (const side of [-1, 1]) {
      strap(side < 0 ? red : scarlet, 0.014, [
        [side * 0.14, 0.481, 0.025],
        [side * 0.098, 0.468, 0.103],
        [side * 0.038, 0.45, 0.14],
        [-side * 0.034, 0.44, 0.144],
      ]);
      box(bronze, 0.128 * side, 0.061, 0.13, 0.019, 0.052, 0.008, 0, side * 0.54);
      box(steel, 0.151 * side, 0.357, 0.126, 0.034, 0.043, 0.021, 0, side * 0.49);
    }
    const edge = (u, y, depth) => [0.208 * cos(u * 1.67 + 0.736), y, 0.156 * sin(u * 1.67 + 0.736) + depth];
    for (let j = 0; j < 7; j++) {
      const a = j / 7,
        b = (j + 1) / 7;
      function belt(low, high, shade, offset) {
        const ya = 0.441 - 0.327 * a,
          yb = 0.441 - 0.327 * b;
        face(shade, [
          edge(a, ya + low, offset),
          edge(a, ya + high, offset),
          edge(b, yb + high, offset),
          edge(b, yb + low, offset),
        ]);
      }
      belt(-0.032, 0.031, hide, 0.009);
      belt(-0.023, -0.019, bronze, 0.01);
      belt(0.018, 0.022, bronze, 0.01);
    }
    box(gold, 0, 0.277, 0.169, 0.063, 0.063, 0.009, 0, 0, 0.777);
    box(iron, 0, 0.277, 0.175, 0.046, 0.046, 0.007, 0, 0, 0.777);
    box(bronze, 0, 0.277, 0.18, 0.023, 0.023, 0.006, 0, 0, 0.777);
  }
  box(scarlet, 0.052, 0.414, -0.161, 0.066, 0.177, 0.024, 0.03, 0.01, 0.32);
  box(red, -0.026, 0.394, -0.162, 0.063, 0.202, 0.022, 0.06, 0.05, -0.1);
  box(bronze, 0, 0.274, -0.169, 0.112, 0.112, 0.014, 0, 0, PI / 4);
  box(dark, 0, 0.274, -0.18, 0.088, 0.088, 0.014, 0, 0, PI / 4);
  box(gold, 0, 0.274, -0.19, 0.039, 0.039, 0.009, 0, 0, PI / 4);
  if (court) {
    ring(scarlet, 0.079, 0.228, 0.027, 0.166, 1, 0, 18);
    ring(gold, 0.092, 0.228, 0.006, 0.166, 1, 0, 18);
    for (const s of [-1, 1]) {
      strap(gold, 0.009, [
        [0.151 * s, 0.456, 0.087],
        [0.137 * s, 0.414, 0.125],
        [0.088 * s, 0.356, 0.16],
        [0, 0.316, 0.169],
      ]);
      strap(scarlet, 0.013, [
        [0.145 * s, 0.447, 0.09],
        [0.133 * s, 0.397, 0.126],
        [0.085 * s, 0.344, 0.157],
        [0, 0.303, 0.16],
      ]);
      box(bronze, 0.144 * s, 0.406, 0.135, 0.065, 0.065, 0.012, 0, s * 0.53, 0.785);
      oval(gold, 0.144 * s, 0.406, 0.15, 0.023, 0.024, 0.013);
      box(scarlet, 0.153 * s, 0.346, 0.151, 0.025, 0.063, 0.017, 0, 0.6 * s, 0.11 * s);
    }
    boss(
      0,
      0.296,
      0.18,
      imperial ? 0.139 : officer ? 0.121 : 0.091,
      imperial ? 0x920a0b : officer ? 0x3cb491 : 0xac160d,
    );
    if (imperial) {
      boss(0, 0.297, 0.237, 0.048, 0x67d4a9);
      for (const s of [-1, 1]) {
        strap(gold, 0.019, [
          [0.19 * s, 0.49, 0.064],
          [0.168 * s, 0.328, 0.135],
          [0.121 * s, 0.105, 0.15],
        ]);
        strap(dark, 0.012, [
          [0.205 * s, 0.49, 0.064],
          [0.184 * s, 0.328, 0.135],
          [0.138 * s, 0.105, 0.15],
        ]);
        oval(gold, s * 0.193, 0.469, 0, 0.109, 0.053, 0.142);
      }
    }
    box(bronze, 0, 0.064, 0.174, 0.064, 0.064, 0.008, 0, 0, 0.785);
    box(iron, 0, 0.064, 0.18, 0.042, 0.042, 0.008, 0, 0, 0.785);
    box(gold, 0, 0.064, 0.186, 0.021, 0.021, 0.008, 0, 0, 0.785);
  }
  flush('body');
  // Low iron cap with side lappets and a swept horsehair plume.
  if (!imperial) {
    // A continuous loft from chin to hairline. The narrower samples down the
    // centre shape the bridge, tip of the nose, upper lip and chin in profile.
    const profile = [
      [-50, 22, 85, 0],
      [-43, 44, 113, 0],
      [-31, 59, 121, 0],
      [-21, 69, 119, 0],
      [-14, 75, 123, 0],
      [-10, 78, 124, 0],
      [-6, 81, 124, 0],
      [3, 85, 122, 0],
      [11, 90, 121, 3],
      [16, 92, 121, 21],
      [22, 95, 122, 27],
      [29, 97, 123, 22],
      [40, 99, 123, 14],
      [49, 100, 120, 13],
      [58, 101, 120, 9],
      [68, 102, 125, 6],
      [79, 103, 126, 3],
      [97, 105, 122, 0],
      [120, 102, 116, 0],
      [142, 96, 107, 0],
    ];
    const cross = [
      -1, -0.93, -0.76, -0.59, -0.43, -0.26, -0.145, -0.082, -0.046, 0, 0.046, 0.082, 0.145, 0.26, 0.43, 0.59,
      0.76, 0.93, 1,
    ];
    const coords = [],
      indices = [],
      cols = cross.length;
    const base = p.length / 3;
    const tileX = foe ? 768 : 256,
      tileY = officer ? 832 : 320;
    for (const [row, [y, w, d, ridge]] of profile.entries()) {
      for (const [col, side] of cross.entries()) {
        const x = w * side;
        const cheek = 5 * Math.exp(-(((y - 33) / 16) ** 2 + ((abs(x) - 49) / 21) ** 2));
        const wing = 9 * Math.exp(-(((y - 17) / 5) ** 2 + ((abs(x) - 12) / 5) ** 2));
        const z = 22 + (d - 22) * sqrt(1 - side * side) + cheek + wing + ridge * Math.exp(-((x / 9.7) ** 2));
        const v = coords.length / 3;
        coords.push(x * 0.001 * (officer ? 1.035 : 1), y * 0.001, z * 0.001);
        patches.push([base + v, tileX + 2 * x, tileY - 2 * y]);
        if (row && col) indices.push(v - cols - 1, v - cols, v, v - cols - 1, v, v - 1);
      }
    }
    const visage = new T.BufferGeometry();
    visage.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
    visage.setIndex(indices);
    visage.computeVertexNormals();
    add(visage, foe ? 0xe7e6dc : officer ? 0xf9eada : 0xffffff);
    add(new T.SphereGeometry(1, 7, 4).scale(0.102, 0.108, 0.093), hair, 0, 0.054, -0.017);
  } else {
    // The dais reuses this head in a vertex-colour-only material.
    oval(skin, 0, 0.062, 0.014, 0.112, 0.135, 0.116);
    ring(skin, 0.009, 0.081, 0.105, 0.091, 1.24, 0.025);
    oval(0xce8457, 0, 0.041, 0.13, 0.015, 0.033, 0.014);
    oval(0xd69970, 0, 0.021, 0.138, 0.018, 0.012, 0.016);
    oval(0x9d5140, 0, -0.01, 0.121, 0.039, 0.012, 0.012);
    box(0x512921, 0, -0.007, 0.134, 0.064, 0.005, 0.005);
    oval(0xc16a56, 0, -0.014, 0.131, 0.021, 0.004, 0.005);
  }
  if (foe) oval(hair, 0, -0.039, 0.104, 0.043, 0.014, 0.022);
  for (const s of [-1, 1]) {
    if (imperial) {
      oval(0x542e23, 0.042 * s, 0.055, 0.124, 0.029, 0.012, 0.007, 0, 0.33 * s, 0.095 * s);
      oval(0xffedce, 0.042 * s, 0.054, 0.128, 0.025, 0.009, 0.007, 0, 0.33 * s, 0.095 * s);
      oval(0x26180f, 0.041 * s, 0.054, 0.135, 0.009, 0.009, 0.004, 0, 0.33 * s);
      oval(0xfff4cf, 0.038 * s, 0.057, 0.139, 0.0025, 0.0025, 0.0025);
      box(hair, 0.041 * s, 0.078, 0.122, 0.064, 0.016, 0.008, 0, 0.32 * s, 0.234 * s);
    }
    if (officer) {
      strap(hair, 0.009, [
        [0.008 * s, 0.005, 0.135],
        [0.027 * s, 0.004, 0.138],
        [0.053 * s, -0.006, 0.128],
        [0.065 * s, 0.001, 0.108],
      ]);
      if (imperial)
        strap(0x894633, 0.0024, [
          [0.02 * s, 0.04, 0.133],
          [0.04 * s, 0.036, 0.129],
          [0.064 * s, 0.042, 0.114],
        ]);
      strap(hair, 0.012, [
        [0.074 * s, 0.01, 0.071],
        [0.068 * s, -0.016, 0.086],
        [0.045 * s, -0.032, 0.104],
        [0.024 * s, -0.039, 0.118],
      ]);
    }
    if (imperial) oval(0x7a3927, 0.009 * s, 0.018, 0.15, 0.0038, 0.003, 0.003);

    if (imperial) {
      oval(skin, s * 0.104, 0.029, 0, 0.019, 0.039, 0.023);
      box(hair, s * 0.1, 0.06, 0.045, 0.016, 0.093, 0.024, 0.16);
      continue;
    }
    box(iron, 0.092 * s, 0.021, -0.012, 0.036, 0.174, 0.168, 0.01, -0.09 * s, 0.08 * s);
    box(bronze, 0.098 * s, -0.049, -0.012, 0.038, 0.011, 0.165);
    oval(gold, 0.101 * s, 0.067, 0.057, 0.012, 0.012, 0.013);
    if (!court) {
      for (let k = 0; k < 3; k++) {
        box(
          k === 2 ? iron : steel,
          0.111 * s,
          0.041 - k * 0.039,
          -0.008,
          0.013,
          0.034,
          0.152,
          -0.05,
          0,
          0.026 * s,
        );
        box(bronze, 0.119 * s, 0.028 - k * 0.039, -0.008, 0.004, 0.004, 0.15, -0.05);
      }
      strap(bronze, 0.004, [
        [0.109 * s, 0.058, 0.076],
        [0.108 * s, -0.028, 0.081],
        [0.099 * s, -0.056, 0.067],
      ]);
      strap(hide, 0.006, [
        [0.098 * s, 0.032, 0.072],
        [0.069 * s, -0.025, 0.089],
        [0.027 * s, -0.049, 0.102],
        [0, -0.051, 0.105],
      ]);
    }
  }
  if (imperial) {
    // The 12 pendants at each end clear the eyes. This is a single indexed
    // head, shared by the stationary court model and the articulated rider.
    const jade = 0x5cdcb5,
      ivory = 0xfff4cf;
    oval(hair, 0, 0.074, -0.05, 0.12, 0.133, 0.107);
    ring(hair, -0.073, 0.037, 0.091, 0.023, 1.54, 0.126, 9);
    ring(hair, -0.139, 0.009, 0.081, 0.012, 3.81, 0.136, 9);
    ring(bronze, -0.106, 0.04, 0.009, 0.026, 1, 0.127);
    const lacquer = 0x171620;
    ring(gold, 0.11, 0.131, 0.032, 0.153, 1, 0, 14);
    ring(lacquer, 0.197, 0.133, 0.158, 0.151, 0.79, 0, 14);
    for (const y of [0.132, 0.245, 0.269])
      ring(gold, y, y < 0.15 ? 0.136 : 0.119, 0.011, y < 0.15 ? 0.153 : 0.134, 1, 0, 14);
    boss(0, 0.19, 0.151, 0.058, jade);
    for (const s of [-1, 1]) {
      box(gold, s * 0.109, 0.209, 0, 0.225, 0.017, 0.018);
      oval(gold, s * 0.218, 0.209, 0, 0.023, 0.022, 0.022);
      box(scarlet, s * 0.193, 0.13, 0, 0.011, 0.151, 0.011);
      oval(jade, s * 0.193, 0.054, 0, 0.014, 0.035, 0.014);
      strap(scarlet, 0.012, [
        [s * 0.127, 0.116, -0.035],
        [s * 0.128, 0.03, -0.094],
        [s * 0.109, -0.071, -0.112],
        [s * 0.163, -0.14, -0.179],
      ]);
      strap(gold, 0.007, [
        [s * 0.034, 0.128, 0.148],
        [s * 0.091, 0.18, 0.098],
        [s * 0.088, 0.229, 0.077],
      ]);
    }
    const tilt = 0.081;
    box(0x73101b, 0, 0.286, 0, 0.377, 0.025, 0.551, tilt);
    box(gold, 0, 0.299, 0, 0.393, 0.018, 0.562, tilt);
    box(lacquer, 0, 0.313, 0, 0.377, 0.021, 0.55, tilt);
    for (const s of [-1, 1]) {
      box(bronze, s * 0.169, 0.324, 0, 0.009, 0.004, 0.536, tilt);
      const z = s * 0.26,
        top = 0.282 - z * tilt;
      for (let j = 0; j < 12; j++) {
        const x = (j - 5.5) * 0.0318;
        const len = s > 0 ? 0.112 + 0.1 * (abs(x) / 0.175) ** 2 : 0.244;
        box(bronze, x, top - len / 2, z, 0.004, len, 0.004);
        for (let bead = 0; bead < 7; bead++) {
          const shade = bead === 6 ? jade : bead === 4 ? scarlet : bead % 2 ? gold : ivory;
          const size = bead === 6 ? 0.011 : 0.007;
          add(new T.SphereGeometry(size, 5, 3), shade, x, top - (len * (bead + 1)) / 7, z);
        }
      }
    }
    flush('head');
    ring(skin, 0.045, 0.106, 0.166, 0.109, 1.1, 0.018, 8);
    ring(lacquer, 0.181, 0.139, 0.2, 0.155, 0.8, 0, 8);
    ring(gold, 0.103, 0.141, 0.029, 0.157, 1, 0, 8);
    box(gold, 0, 0.281, 0, 0.405, 0.038, 0.556, tilt);
    box(lacquer, 0, 0.31, 0, 0.38, 0.027, 0.541, tilt);
    for (const s of [-1, 1]) box(gold, s * 0.176, 0.177, 0.255, 0.018, 0.174, 0.018);
    flush('helmet');
    // Gilt rays woven into the folds of a vermilion traveling cloak.
    const clothAt = (u, v) => [
      (u - 0.5) * (0.53 + 0.41 * v),
      -v * 1.09,
      0.048 * cos(u * 8 * PI) * (0.31 + v) - 0.158 * v * v,
    ];
    for (let j = 0; j < 20; j++) {
      const u = j / 20,
        t = u + 0.05;
      function panel(a, b, tone, c = a, d = b) {
        const pts = [clothAt(u, a), clothAt(t, c), clothAt(t, d), clothAt(u, b)];
        face(tone, pts);
        face(tone, pts.reverse());
      }
      const edge = min(j, 19 - j);
      const edgeAt = (k) => 0.217 + (k % 2 ? 0.14 : 0.026) + min(k, 20 - k) * 0.021;
      const v = edgeAt(j),
        w = edgeAt(j + 1);
      panel(0, v, edge === 0 ? gold : edge === 1 ? bronze : lacquer, 0, w);
      panel(v, v + 0.027, gold, w, w + 0.027);
      panel(
        v + 0.027,
        0.904,
        edge === 0 ? gold : edge === 1 ? lacquer : j % 2 ? 0xab1213 : 0xcb2013,
        w + 0.027,
        0.904,
      );
      panel(0.904, 0.942, gold);
      panel(0.942, 0.981, lacquer);
      panel(0.981, 1, bronze);
    }
    flush('mantle');
    // Pendant saddle panels, one per flank. Their rigid band follows the
    // moving barrel of the imperial mount, with the lower lobes clear of the legs.
    for (const s of [-1, 1]) {
      for (const z of [-0.588, -0.337, 0.297]) {
        const x = s * (z < -0.5 ? 0.408 : 0.417);
        const shape = (size, offset, tint) => {
          const points = [[0.14, 0.12], [0.145, -0.153], [0, -0.295], [-0.145, -0.153], [-0.14, 0.12]]
            .map(([u, v]) => [x + s * offset, 0.855 + v * size, z + u * size]);
          if (s < 0) points.reverse();
          face(tint, points, [0, 1, 2, 0, 2, 3, 0, 3, 4]);
        };
        shape(1, 0, lacquer);
        shape(0.95, 0.003, gold);
        shape(0.86, 0.006, 0xbf1716);
        for (const [k, tint] of [[0.132, gold], [0.096, lacquer], [0.062, gold], [0.032, jade]])
          box(tint, x + s * (0.023 - k * 0.1), 0.785, z, 0.006, k, k, PI / 4);
        for (let j = -2; j <= 2; j++) {
          const length = 0.108 - abs(j) * 0.017;
          const y = 0.565 + abs(j) * 0.031;
          box(j % 2 ? gold : bronze, x, y - 0.5 * length, z + j * 0.03, 0.012, length, 0.019);
          oval(gold, x, y - length, z + j * 0.03, 0.012, 0.013, 0.013);
        }
      }
    }
    boss(0, 1.07, 0.923, 0.173, jade);
    flush('imperialBarrel');
    // A gilded fan above the brow and a jade-set crest distinguish his horse
    // from the smaller red tassels on the guards' mounts.
    for (const s of [-1, 1]) {
      for (let j = 0; j < 5; j++) {
        const x = s * (0.115 + j * 0.046), y = 2.348 - j * 0.044;
        const pts = [[0.02*s, 2.046, 1.175], [x*0.85, y-0.058, 1.116],
          [x, y, 1.038], [x*0.48, y-0.144, 1.153]];
        const colour = j % 2 ? 0xf2a72f : gold;
        face(colour, pts);
        face(colour, pts.reverse());
      }
      strap(gold, 0.016, [[0, 2.063, 1.166], [s*0.081, 2.178, 1.127], [s*0.095, 2.265, 1.085]]);
      oval(jade, s*0.092, 2.259, 1.106, 0.018, 0.03, 0.018);
    }
    boss(0, 1.917, 1.311, 0.082, jade, -0.666);
    flush('imperialHead');
    pieces.imperialHead.translate(0, -1.909, -1.002);
    distantFigures();
    return pieces;
  }
  box(iron, 0, 0.012, -0.082, 0.17, 0.176, 0.07, -0.08);
  add(new T.SphereGeometry(1, 16, 6, 0, 2 * PI, 0, 1.72).scale(0.125, 0.132, 0.144), iron, 0, 0.126, 0);
  ring(steel, 0.113, 0.135, 0.043, 0.153, 0.94, 0, 16);
  ring(gold, 0.096, 0.137, 0.011, 0.157, 1, 0, 16);
  box(bronze, 0, 0.129, 0.15, 0.033, 0.033, 0.014, 0, 0, PI / 4);
  ring(bronze, 0.254, 0.036, 0.04, 0.036, 0.72);
  if (!court) {
    for (let k = 0; k < 3; k++) {
      box(k === 1 ? steel : iron, 0, 0.051 - k * 0.046, -0.131, 0.171, 0.052, 0.032, 0.06);
      box(bronze, 0, 0.035 - k * 0.046, -0.148, 0.168, 0.006, 0.004, 0.06);
    }
    ring(bronze, 0.136, 0.128, 0.009, 0.146, 1, 0, 16);
    ring(steel, 0.247, 0.065, 0.018, 0.074, 0.6, 0, 12);
    for (let k = 0; k < 8; k++) {
      const a = (k * PI) / 4;
      const point = (t, v) => [0.127 * cos(t) * sin(v), 0.126 + 0.134 * sin(t), 0.146 * cos(t) * cos(v)];
      for (let j = 0; j < 5; j++) {
        const t = 0.09 + j * 0.262;
        face(k % 2 ? steel : bronze, [
          point(t, a - 0.035),
          point(t, a + 0.035),
          point(t + 0.262, a + 0.035),
          point(t + 0.262, a - 0.035),
        ]);
      }
      const ang = a + PI / 8;
      add(new T.SphereGeometry(0.006, 5, 3), gold, 0.127 * sin(ang), 0.115, 0.145 * cos(ang));
    }
    box(gold, 0, 0.135, 0.155, 0.033, 0.033, 0.01, 0, 0, PI / 4);
    box(dark, 0, 0.135, 0.161, 0.017, 0.017, 0.007, 0, 0, PI / 4);
    ring(gold, 0.26, 0.036, 0.008, 0.036);
  }
  if (court) {
    // Stepped visor, cheek scales, flared wings and a swept horsehair crest.
    const plume = officer ? 0xfff2d7 : 0xfe3219;
    ring(officer ? bronze : iron, 0.18, 0.133, 0.091, 0.151, 0.76, 0, 12);
    ring(bronze, 0.138, 0.138, 0.021, 0.158, 1, 0, 12);
    ring(gold, 0.224, 0.112, 0.017, 0.129, 1, 0, 12);
    ring(guard ? dark : iron, 0.247, 0.093, 0.043, 0.105, 0.59);
    ring(gold, 0.279, 0.047, 0.041, 0.054, 0.72);
    box(gold, 0, 0.146, 0.155, 0.077, 0.077, 0.012, 0, 0, PI / 4);
    box(guard ? dark : iron, 0, 0.146, 0.163, 0.059, 0.059, 0.009, 0, 0, PI / 4);
    oval(officer ? 0x48b990 : scarlet, 0, 0.146, 0.17, 0.019, 0.023, 0.009);
    for (const s of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        box(
          j === 2 ? bronze : iron,
          0.109 * s,
          0.039 - j * 0.045,
          -0.013,
          0.022,
          0.046,
          0.162,
          0.07,
          0,
          0.075 * s,
        );
        box(gold, 0.121 * s, 0.019 - j * 0.045, -0.013, 0.005, 0.006, 0.16, 0.07);
      }
      strap(gold, 0.007, [
        [0.116 * s, 0.055, 0.081],
        [0.116 * s, -0.046, 0.079],
        [0.112 * s, -0.071, 0.056],
      ]);
      strap(bronze, 0.009, [
        [0.045 * s, 0.148, 0.152],
        [0.103 * s, 0.185, 0.103],
        [0.134 * s, 0.202, 0.057],
        [0.147 * s, 0.25, -0.028],
      ]);
      if (officer) {
        for (let j = 0; j < 3; j++) {
          const x = s * (0.202 - j * 0.013);
          const points = [
            [s * 0.064, 0.145, 0.128],
            [x, 0.194 + j * 0.045, -0.043],
            [x + s * 0.04, 0.283 + j * 0.051, -0.142],
            [s * 0.094, 0.2 + j * 0.018, 0.054],
          ];
          face(j % 2 ? bronze : gold, points);
          face(j % 2 ? bronze : gold, points.reverse());
        }
      }
    }
    for (let j = -2; j <= 2; j++) {
      const x = 0.018 * j;
      const h = (officer ? 0.55 : 0.455) - abs(j) * 0.017;
      const len = officer ? 0.61 : 0.461;
      // Taper the strands down the back of the helmet.
      const path = new T.CatmullRomCurve3(
        [
          [x * 0.4, 0.267, 0],
          [x, 0.361, 0.012],
          [x * 1.22, h - 0.023, -0.068],
          [x * 1.4, h, -0.158],
          [x * 1.43, h - 0.082, -len * 0.61],
          [x * 1.28, h - 0.234, -len * 0.86],
          [x * 1.21, h - 0.351 + 0.041 * j, -len],
        ].map((p) => vec(...p)),
      );
      const segments = 16;
      const ribbon = new T.TubeGeometry(path, segments, 0.033, 6);
      const pos = ribbon.attributes.position;
      for (let k = 0; k <= segments; k++) {
        const pivot = path.getPointAt(k / segments);
        for (let side = 0; side <= 6; side++) {
          const index = k * 7 + side;
          const pt = vec()
            .fromBufferAttribute(pos, index)
            .lerp(pivot, (k / segments) ** 4 * 0.95);
          pos.setXYZ(index, pt.x, pt.y, pt.z);
        }
      }
      ribbon.computeVertexNormals();
      add(ribbon, j % 2 ? (officer ? 0xe1ba6c : 0xb41513) : plume);
    }
    if (officer) {
      ring(hair, -0.062, 0.028, 0.066, 0.019, 1.72, 0.12, 7);
      ring(0x2e2120, -0.117, 0.009, 0.069, 0.009, 2.96, 0.131, 7);
      box(gold, 0, -0.087, 0.149, 0.045, 0.009, 0.009);
    }
  } else {
    for (let k = -1; k <= 1; k++) {
      const sweep = new T.CatmullRomCurve3([
        vec(k * 0.011, 0.27, 0),
        vec(k * 0.019, 0.329, -0.013),
        vec(k * 0.024, 0.349 - 0.012 * abs(k), -0.096),
        vec(k * 0.021, 0.283, -0.194),
        vec(k * 0.03, 0.184 + 0.02 * k, -0.239 - 0.014 * k),
      ]);
      const spray = new T.TubeGeometry(sweep, 10, 0.023, 4);
      const pos = spray.attributes.position;
      for (let j = 0; j <= 10; j++) {
        const axis = sweep.getPointAt(j / 10);
        for (let t = 0; t < 5; t++) {
          const v = 5 * j + t,
            pt = vec()
              .fromBufferAttribute(pos, v)
              .lerp(axis, 0.98 * (j / 10) ** 3);
          pos.setXYZ(v, pt.x, pt.y, pt.z);
        }
      }
      add(spray, k === 0 ? scarlet : red);
    }
  }
  if (chief) {
    // Gilt crown, double pheasant crest, dark beard and cheek guards.
    ring(gold, 0.195, 0.123, 0.079, 0.142, 0.81);
    ring(iron, 0.192, 0.128, 0.023, 0.147, 0.91);
    box(gold, 0, 0.178, 0.149, 0.084, 0.084, 0.019, 0, 0, PI / 4);
    box(0x9f280d, 0, 0.178, 0.162, 0.049, 0.049, 0.014, 0, 0, PI / 4);
    ring(hair, -0.067, 0.038, 0.142, 0.047, 1.88, 0.081, 7);
    for (const s of [-1, 1]) {
      box(hair, s * 0.052, -0.015, 0.124, 0.054, 0.014, 0.012, 0, 0.38 * s, -0.64 * s);
      strap(gold, 0.013, [
        [0, 0.206, 0.139],
        [s * 0.069, 0.259, 0.084],
        [s * 0.141, 0.306, 0.029],
        [s * 0.215, 0.391, -0.094],
      ]);
      for (let j = 0; j < 3; j++) {
        let dx = s * (j - 1) * 0.013;
        strap(j === 0 ? gold : j === 1 ? 0x201921 : 0x7e241b, 0.019, [
          [0, 0.245, 0],
          [s * 0.093 + dx, 0.439, -0.062],
          [s * 0.172 + dx, 0.614, -0.241],
          [s * 0.222 + dx, 0.681, -0.468],
          [s * 0.26 + dx, 0.58, -0.714],
          [s * 0.286 + dx, 0.334, -0.923],
          [s * 0.291 + dx, 0.115, -0.994],
        ]);
      }
    }
  }
  flush('head');
  // At formation distances the eyes and individual helmet plates are sub-pixel.
  if (!chief) {
    ring(skin, 0.049, 0.087, 0.178, 0.104, 1.14, 0.015, 8);
    ring(iron, 0.141, 0.135, 0.137, 0.149, 0.74, 0, 8);
    ring(gold, 0.093, 0.136, 0.015, 0.152, 1, 0, 8);
    ring(iron, 0.221, 0.104, 0.082, 0.116, 0.35, 0, 8);
    for (const s of [-1, 1]) box(iron, s * 0.094, 0.01, -0.005, 0.034, 0.176, 0.156);
    strap(officer ? 0xfff2d7 : scarlet, court ? 0.05 : 0.028, [
      [0, 0.229, 0],
      [0, court ? 0.391 : 0.31, -0.04],
      [0, court ? 0.411 : 0.3, -0.14],
      [0, court ? 0.213 : 0.23, court ? -0.36 : -0.19],
    ]);
    flush('helmet');
  }
  if (officer) {
    distantFigures();
    return pieces;
  }
  // Pressed folds in the sleeves. Longitudinal ridges gather at the elbow.
  const sleeve = new T.CylinderGeometry(0.086, 0.075, 0.186, 8, 4, true);
  const knots = sleeve.attributes.position;
  for (let j = 0; j < knots.count; j++) {
    const x = knots.getX(j),
      y = knots.getY(j),
      z = knots.getZ(j);
    const hem = Math.floor(j / 9);
    const width = 1 + 0.034 * sin((3 * (j % 9) * PI) / 4) + (hem % 2 ? -0.07 : 0.055);
    knots.setXYZ(j, x * width, y + x * 0.16 * (hem % 2 ? 1 : -1), z * width * 1.08);
  }
  sleeve.computeVertexNormals();
  add(sleeve, red, 0, -0.211);
  ring(iron, -0.064, 0.108, 0.175, 0.118, 0.88);
  plates(-0.144, 0.105, 0.115, 0.055, 3, 10);
  ring(gold, -0.143, 0.113, 0.012, 0.123);
  oval(iron, 0, 0.012, 0, 0.099, 0.06, 0.106);
  if (court) {
    ring(bronze, 0.019, 0.117, 0.039, 0.124, 0.82);
    ring(gold, 0.004, 0.121, 0.014, 0.127);
    ring(red, 0.045, 0.098, 0.02, 0.106, 0.67);
    ring(gold, -0.161, 0.112, 0.008, 0.125);
  }
  flush('arm');
  ring(red, -0.101, 0.063, 0.211, 0.072, 1.16, 0, 8);
  ring(hide, -0.166, 0.061, 0.153, 0.061, 1.15, 0, 8);
  ring(bronze, -0.23, 0.066, 0.021, 0.066, 1, 0, 8);
  ring(wood, -0.087, 0.079, 0.013, 0.081, 1, 0, 8);
  ring(hide, -0.192, 0.071, 0.027, 0.071, 1, 0, 8);
  oval(skin, 0, -0.293, 0, 0.051, 0.058, 0.051);
  for (let k = 0; k < 4; k++) {
    const width = k === 3 ? 0.034 : 0.041;
    add(
      new T.SphereGeometry(1, 6, 4).scale(width, 0.021, 0.015),
      skin,
      0,
      -0.338 + (k === 3 ? 0.006 : 0),
      0.035 - 0.023 * k,
      0,
      0,
      0.072,
    );
  }
  add(new T.SphereGeometry(1, 6, 4).scale(0.022, 0.036, 0.018), skin, 0.035, -0.31, 0.033, 0.63);
  if (court) {
    ring(iron, -0.149, 0.069, 0.131, 0.073, 1.14);
    for (const y of [-0.211, -0.186, -0.096]) ring(gold, y, 0.078, 0.012, 0.08);
  }
  flush('forearm');
  ring(cloth, -0.195, 0.073, 0.42, 0.084, 1.28, 0, 8);
  ring(dark, -0.089, 0.116, 0.294, 0.132, 0.84);
  plates(-0.219, 0.11, 0.123, 0.072, 3, 10);
  ring(bronze, -0.226, 0.119, 0.014, 0.134);
  flush('thigh');
  ring(cloth, -0.184, 0.061, 0.421, 0.07, 1.31, 0, 8);
  ring(hide, -0.251, 0.061, 0.304, 0.065, 1.3, 0, 8);
  ring(wood, -0.129, 0.081, 0.031, 0.087, 1, 0, 8);
  ring(wood, -0.331, 0.069, 0.021, 0.072, 1, 0, 8);
  if (court) {
    ring(iron, -0.223, 0.072, 0.234, 0.076, 1.16, 0, 8);
    ring(gold, -0.34, 0.073, 0.016, 0.078);
    ring(bronze, -0.112, 0.085, 0.023, 0.09);
    oval(iron, 0, -0.042, 0.056, 0.068, 0.081, 0.043);
    box(gold, 0, -0.042, 0.103, 0.042, 0.042, 0.012, 0, 0, 0.785);
  }
  flush('shin');
  oval(hide, 0, -0.031, 0.045, 0.069, 0.061, 0.134);
  ring(cloth, -0.085, 0.073, 0.029, 0.143, 1, 0.043);
  flush('foot');
  // Bronze-edged shield with four mirrored hooked motifs and a raised boss.
  const outline = [
    [-0.19, -0.438],
    [0.19, -0.438],
    [0.252, -0.326],
    [0.252, 0.321],
    [0.165, 0.421],
    [0, 0.485],
    [-0.165, 0.421],
    [-0.252, 0.321],
    [-0.252, -0.326],
  ];
  function panel(k, z, d, color) {
    const pts = outline.map(([x, y]) => [x * k, y * k, z]);
    const back = pts.map(([x, y]) => [x, y, z - d]);
    const fan = [];
    for (let j = 2; j < pts.length; j++) fan.push(0, j - 1, j);
    face(color, pts, fan);
    face(hide, back, fan.slice().reverse());
    for (let j = 0; j < pts.length; j++) {
      const next = (j + 1) % pts.length;
      face(color, [back[j], back[next], pts[next], pts[j]]);
    }
  }
  panel(1, 0.098, 0.049, court ? gold : bronze);
  panel(0.943, 0.104, 0.009, court ? scarlet : iron);
  if (court) panel(0.887, 0.107, 0.006, bronze);
  panel(0.857, 0.109, 0.006, dark);
  function motif(x, y, u, v, width = 0.015) {
    box(
      gold,
      (x + u) * 0.5,
      (y + v) * 0.5,
      0.121,
      sqrt((x - u) ** 2 + (y - v) ** 2) + width * 0.76,
      width,
      0.008,
      0,
      0,
      Math.atan2(y - v, x - u),
    );
  }
  box(wood, 0, 0, 0.034, 0.051, 0.757, 0.036);
  for (const side of [-1, 1]) {
    box(wood, 0.155 * side, 0, 0.037, 0.031, 0.675, 0.027);
    box(hide, 0, 0.165 * side, 0.012, 0.318, 0.041, 0.04);
    for (const end of [-1, 1]) {
      const x = 0.099 * side,
        y = 0.233 * end;
      if (!court) box(red, x, y, 0.114, 0.124, 0.194, 0.009, 0, 0, 0.24 * side * end);
      const scroll = [
        [0.014, 0.328],
        [0.068, 0.366],
        [0.192, 0.314],
        [0.192, 0.231],
        [0.091, 0.231],
        [0.091, 0.285],
        [0.142, 0.285],
      ];
      for (let k = 1; k < scroll.length; k++) {
        motif(side * scroll[k - 1][0], end * scroll[k - 1][1], side * scroll[k][0], end * scroll[k][1]);
      }
      motif(0.19 * side, 0.195 * end, 0.049 * side, 0.195 * end, 0.011);
      motif(0.046 * side, 0.194 * end, 0.046 * side, 0.142 * end, 0.011);
      box(gold, 0.191 * side, 0.109 * end, 0.121, 0.038, 0.038, 0.01, 0, 0, PI / 4);
      oval(gold, 0.226 * side, 0.308 * end, 0.112, 0.012, 0.012, 0.01);
    }
  }
  if (court) {
    // A paired beast mask in high relief over cinnabar and lacquer.
    for (const s of [-1, 1]) {
      for (const y of [-0.198, -0.094, 0, 0.094, 0.198]) oval(gold, 0.231 * s, y, 0.109, 0.01, 0.01, 0.006);
      strap(bronze, 0.022, [
        [s * 0.032, 0.076, 0.141],
        [s * 0.09, 0.14, 0.143],
        [s * 0.16, 0.124, 0.136],
        [s * 0.184, 0.151, 0.133],
      ]);
      strap(gold, 0.014, [
        [s * 0.027, 0.063, 0.153],
        [s * 0.073, 0.1, 0.154],
        [s * 0.151, 0.081, 0.141],
        [s * 0.201, 0.117, 0.138],
      ]);
      oval(bronze, s * 0.086, 0.03, 0.149, 0.063, 0.043, 0.018, 0, 0, 0.28 * s);
      oval(iron, s * 0.086, 0.03, 0.166, 0.048, 0.028, 0.016, 0, 0, 0.28 * s);
      oval(scarlet, s * 0.08, 0.031, 0.183, 0.018, 0.018, 0.009);
      strap(gold, 0.016, [
        [s * 0.185, 0.056, 0.131],
        [s * 0.157, -0.044, 0.137],
        [s * 0.094, -0.075, 0.153],
        [s * 0.063, -0.056, 0.163],
      ]);
      add(new T.CylinderGeometry(0.018, 0.001, 0.096, 6), gold, s * 0.093, -0.09, 0.145, 0, 0, -0.31 * s);
      strap(scarlet, 0.009, [
        [s * 0.16, -0.112, 0.133],
        [s * 0.129, -0.136, 0.141],
        [s * 0.073, -0.128, 0.151],
        [0, -0.174, 0.145],
      ]);
      strap(0xc59845, 0.0075, [
        [s * 0.131, 0.257, 0.126],
        [s * 0.072, 0.31, 0.126],
        [s * 0.036, 0.256, 0.126],
        [s * 0.038, 0.186, 0.126],
      ]);
      for (let j = 0; j < 2; j++) box(gold, s * (0.022 + j * 0.039), -0.098, 0.154, 0.026, 0.03, 0.016);
    }
    box(gold, 0, 0.125, 0.147, 0.065, 0.065, 0.017, 0, 0, 0.785);
    box(red, 0, 0.125, 0.159, 0.042, 0.042, 0.014, 0, 0, 0.785);
    box(bronze, 0, 0.012, 0.166, 0.052, 0.124, 0.046);
    oval(gold, 0, -0.043, 0.183, 0.067, 0.034, 0.035);
    for (const s of [-1, 1]) oval(iron, 0.031 * s, -0.049, 0.215, 0.011, 0.009, 0.006);
  } else {
    box(gold, 0, 0, 0.121, 0.201, 0.201, 0.025, 0, 0, PI / 4);
    box(iron, 0, 0, 0.136, 0.166, 0.166, 0.02, 0, 0, PI / 4);
    oval(gold, 0, 0, 0.15, 0.074, 0.074, 0.052);
  }
  flush('shield');
  ring(wood, 0.323, 0.021, 2.514, 0.021, 1, 0, 7);
  ring(hide, -0.897, 0.023, 0.101, 0.023, 1, 0, 7);
  ring(hide, 0, 0.024, 0.26, 0.024, 1, 0, 7);
  ring(bronze, 1.547, 0.032, 0.091, 0.032, 1, 0, 7);
  if (court) {
    // Long iron ji. A tapered ridge runs along the blade, with a hooked
    // lateral edge and small counterweight behind the socket.
    for (const y of [-0.897, -0.824, -0.163, 0.163, 0.892, 1.037, 1.305, 1.5])
      ring(gold, y, 0.028, 0.037, 0.028, 1, 0, 8);
    ring(iron, 1.621, 0.034, 0.196, 0.034, 1.1, 0, 8);
    for (const y of [1.564, 1.681, 1.708]) ring(gold, y, 0.044, 0.017, 0.044, 1, 0, 8);
    const ridge = (pts, pivot) => {
      for (let j = 0; j < pts.length; j++) {
        const u = pts[j],
          v = pts[(j + 1) % pts.length];
        const front = [...pivot],
          back = [...pivot];
        back[2] *= -1;
        const tint = [0xfff5c2, 0xe3ad3e, 0xb87a22, 0xffcc58, 0xffed9b][j % 5];
        face(tint, [u, v, front], [0, 1, 2]);
        face(tint, [v, u, back], [0, 1, 2]);
      }
    };
    ridge(
      [
        [-0.024, 1.7, 0],
        [0.024, 1.7, 0],
        [0.079, 1.797, 0],
        [0, 2.112, 0],
        [-0.079, 1.797, 0],
      ],
      [0, 1.806, 0.041],
    );
    ridge(
      [
        [0.012, 1.57, 0],
        [0.142, 1.601, 0],
        [0.307, 1.791, 0],
        [0.128, 1.699, 0],
        [0.016, 1.692, 0],
      ],
      [0.125, 1.641, 0.027],
    );
    ridge(
      [
        [-0.032, 1.573, 0],
        [-0.029, 1.684, 0],
        [-0.113, 1.646, 0],
        [-0.158, 1.541, 0],
      ],
      [-0.084, 1.619, 0.019],
    );
    boss(0, 1.622, 0.041, 0.055, scarlet);
    ring(red, 1.433, 0.062, 0.169, 0.06, 0.5);
    for (const s of [-1, 1])
      strap(scarlet, 0.012, [
        [0, 1.503, 0],
        [s * 0.047, 1.44, -0.054],
        [s * 0.069, 1.308, -0.088],
        [s * 0.041, 1.206, -0.139],
      ]);
  } else {
    ring(steel, 1.631, 0.025, 0.126, 0.021, 2, 0, 4);
    ring(0xd6dae0, 1.808, 0.054, 0.249, 0.041, 0.014, 0, 4);
    ring(red, 1.437, 0.063, 0.176, 0.052, 0.34, 0, 7);
  }
  flush('spear');

  // At long range a single low-detail body replaces each articulated figure.
  function distantFigures() {
    ring(cloth, 0.39, 0.138, 0.71, 0.107, 1.21, 0, 6);
    ring(dark, 0.79, 0.25, 0.38, 0.17, 0.81, 0, 7);
    ring(court ? iron : red, 1.203, 0.211, 0.49, 0.16, 1.16, 0, 8);
    if (court) ring(bronze, 1.326, 0.243, 0.064, 0.17, 1, 0, 8);
    ring(gold, 0.983, 0.214, 0.05, 0.161, 1, 0, 8);
    ring(skin, 1.559, 0.118, 0.194, 0.11, 1.12, 0, 6);
    ring(iron, 1.701, 0.153, 0.206, 0.155, 0.54, 0, 8);
    if (imperial) box(gold, 0, 1.812, 0, 0.406, 0.066, 0.558, 0.08);
    else
      ring(scarlet, 1.843, court ? 0.075 : 0.035, court ? 0.338 : 0.182, court ? 0.127 : 0.061, 0.54, 0, 4);
    for (const s of [-1, 1]) box(red, 0.242 * s, 1.205, 0.088, 0.108, 0.34, 0.159, -0.32);
    add(new T.CylinderGeometry(0.021, 0.021, 2.58, 4), wood, -0.329, 1.547, 0.459, 0.253);
    add(new T.CylinderGeometry(0, 0.057, 0.228, 4), steel, -0.329, 2.897, 0.805, 0.253);
    flush('distantFoot');
    const coat = imperial ? 0xffbd4d : guard ? 0xd19636 : foe ? 0x412825 : 0x7f3d28;
    oval(coat, 0, 1.095, 0, 0.347, 0.359, 0.846);
    oval(coat, 0, 1.546, 0.712, 0.206, 0.593, 0.252, 0.547);
    oval(coat, 0, 1.816, 1.099, 0.139, 0.177, 0.371, 0.74);
    for (const s of [-1, 1]) {
      for (const k of [-1, 1]) box(hide, 0.168 * s, 0.519, 0.504 * k, 0.112, 1.03, 0.136, 0.065 * s * k);
      box(cloth, 0.351 * s, 1.265, 0, 0.124, 0.672, 0.182);
    }
    ring(court ? iron : red, 1.793, 0.223, 0.598, 0.164, 1.1, 0, 8);
    if (court) {
      ring(bronze, 1.925, 0.249, 0.063, 0.171, 1, 0, 8);
      ring(imperial ? gold : iron, 1.124, 0.353, 0.411, 0.416, 1, 0.451, 8);
      ring(gold, 0.931, 0.355, 0.036, 0.418, 1, 0.451, 8);
    }
    ring(iron, 2.21, 0.143, 0.255, 0.136, 0.846, 0, 8);
    if (imperial) box(gold, 0, 2.394, 0, 0.406, 0.066, 0.558, 0.08);
    else
      ring(scarlet, 2.376, court ? 0.075 : 0.041, court ? 0.338 : 0.187, court ? 0.127 : 0.038, 0.54, 0, 4);
    add(new T.CylinderGeometry(0.022, 0.022, 2.75, 4), wood, -0.439, 2.079, 0.6, 0.421);
    flush('distantHorse');
  }
  distantFigures();

  if (team === 0 || court) {
    // Recurve bow with recurved tips and separate moving nock.
    for (const s of [-1, 1]) {
      strap(wood, 0.021, [
        [0, 0, 0],
        [0, s * 0.158, 0],
        [0, s * 0.305, 0.042],
        [0, s * 0.492, -0.007],
        [0, s * 0.665, -0.16],
      ]);
      strap(gold, 0.018, [
        [0, s * 0.6, -0.102],
        [0, s * 0.69, -0.185],
        [0, s * 0.751, -0.16],
      ]);
      if (court) {
        strap(iron, 0.032, [
          [0, s * 0.091, 0],
          [0, s * 0.266, 0.039],
          [0, s * 0.411, 0.032],
          [0, s * 0.518, -0.026],
          [0, s * 0.63, -0.134],
        ]);
        for (const side of [-1, 1]) {
          strap(gold, 0.008, [
            [side * 0.023, s * 0.1, 0],
            [side * 0.027, s * 0.263, 0.04],
            [side * 0.028, s * 0.406, 0.036],
            [side * 0.026, s * 0.517, -0.031],
            [side * 0.025, s * 0.626, -0.131],
          ]);
        }
        strap(scarlet, 0.035, [
          [0, s * 0.089, 0],
          [0, s * 0.118, 0.004],
          [0, s * 0.163, 0.014],
        ]);
        strap(bronze, 0.035, [
          [0, s * 0.4, 0.033],
          [0, s * 0.43, 0.022],
          [0, s * 0.462, 0.009],
        ]);
        strap(scarlet, 0.023, [
          [0, s * 0.597, -0.109],
          [0, s * 0.656, -0.158],
          [0, s * 0.688, -0.179],
        ]);
        oval(gold, 0, 0.719 * s, -0.177, 0.025, 0.019, 0.025);
      }
    }
    ring(hide, 0, 0.032, 0.19, 0.031);
    flush('bow');
    ring(0xf7cea0, 0.5, 0.0055, 1, 0.0055, 1, 0, 4);
    flush('string');
    ring(wood, 0.43, 0.012, 0.86, 0.012, 1, 0, 5);
    ring(0xabbcc8, 0.889, 0.032, 0.115, 0.024, 0, 0, 4);
    box(0xe5be7b, 0, 0.096, 0, 0.065, 0.14, 0.008);
    flush('arrow');
    ring(hide, -0.042, 0.081, 0.592, 0.086, 1.28, 0, 9);
    ring(bronze, 0.241, 0.113, 0.035, 0.117);
    ring(bronze, -0.318, 0.09, 0.024, 0.093);
    if (court) {
      ring(red, -0.031, 0.093, 0.5, 0.094, 1.1);
      for (const y of [-0.261, -0.218, 0.178, 0.219]) ring(gold, y, 0.103, 0.015, 0.103);
      for (const s of [-1, 1]) box(gold, 0, -0.031, s * 0.102, 0.09, 0.09, 0.013, 0, 0, 0.785);
    }
    for (let j = 0; j < 5; j++) {
      let x = 0.027 * ((j % 3) - 1),
        y = 0.468 + 0.022 * (j % 2),
        z = (j < 3 ? 1 : -1) * 0.041;
      box(0xebc488, x, 0.37, z, 0.017, 0.258, 0.017);
      box(0xf0ac5e, x, y, z, 0.028, 0.112, 0.028);
    }
    flush('quiver');
    // Fluted mantle with a woven gold hem. Local down follows -Y.
    for (let j = 0; j < 10; j++) {
      let u = j / 10,
        h = (k, v) => [
          (k - 0.5) * (0.47 + 0.341 * v),
          -v,
          0.064 * cos(k * PI * 8) * (0.24 + 0.76 * v) - 0.11 * v * v,
        ];
      for (let [a, b, tone] of [
        [0, 0.905, court ? (j % 2 ? 0xb3141c : 0xc0211b) : j % 2 ? 0x171622 : 0x221d28],
        [0.905, 0.928, 0xd7a14f],
        [0.928, 0.956, court ? 0x190f12 : 0x821d1d],
        [0.956, 0.97, 0xe2ab52],
        [0.97, 1, 0x131828],
      ]) {
        const p = [h(u, a), h(u + 0.1, a), h(u + 0.1, b), h(u, b)];
        face(tone, p);
        face(tone, p.slice().reverse());
      }
      if (court) {
        const at = (v, t) => {
          const a = h(u, t),
            b = h(u + 0.1, t);
          return a.map((x, index) => x * (1 - v) + b[index] * v);
        };
        for (const side of [-1, 1]) {
          const pts = [at(0.1, 0.796), at(0.5, 0.754), at(0.9, 0.796), at(0.5, 0.838)];
          for (const p of pts) p[2] += side * 0.008;
          face(gold, side === 1 ? pts : pts.reverse());
        }
      }
    }
    flush('mantle');
    if (court) {
      // Each sheet follows one rigid section of the horse. Keep the neck
      // scales and chamfron separate so they follow the animated bridle.
      function barding(at, columns, rows) {
        const patch = (tone, u, v, U, V, h = 0) =>
          face(tone, [at(u, v, h), at(U, v, h), at(U, V, h), at(u, V, h)]);
        for (let j = 0; j < columns; j++) {
          const l = j / columns,
            r = (j + 1) / columns;
          for (let k = 0; k < rows; k++) {
            const lo = k / rows,
              hi = (k + 1) / rows;
            const start = p.length / 3;
            patch([0xfbbb32, 0xffcd4b, 0xffd458, 0xf9c449][(k + 3 * j) % 4], l, lo, r, hi);
            patches.push([start, 776, 744], [start + 1, 1000, 744], [start + 2, 1000, 520], [start + 3, 776, 520]);
            for (let q = start * 3; q < c.length; q++) c[q] *= 1.4;
            patch(k === 0 ? scarlet : bronze, l, lo, r, lo + (k === 0 ? 0.39 : 0.048) / rows, 0.004);
            patch(0x6d330f, l, lo, l + 0.04 / columns, hi, 0.004);
            const u = (l + r) / 2,
              v = lo + 0.69 / rows;
            patch(gold, u - 0.048 / columns, v - 0.061 / rows, u + 0.048 / columns, v + 0.06 / rows, 0.005);
          }
        }
        for (const v of [0, 1])
          strap(
            gold,
            0.012,
            Array.from({ length: columns + 1 }, (_, j) => at(j / columns, v, 0.007)),
          );
      }
      const chest = (u, v, h) => {
        const angle = (u - 0.5) * PI;
        return [
          (0.352 - 0.055 * v * v + h) * sin(angle),
          0.827 + 0.481 * v - 0.055 * cos(angle),
          0.404 + (0.457 + 0.038 * v + h) * cos(angle),
        ];
      };
      barding(chest, 14, 5);
      boss(0, 1.07, 0.898, 0.137);
      for (const s of [-1, 1]) {
        const flank = (u, v, h) => {
          const z = -0.207 - 1.334 * (u - 0.5) * s;
          const edge = max(0, -z - 0.58);
          return [
            s * (0.404 - 0.99 * edge * edge - 0.042 * v * v + h),
            0.821 + 0.498 * v - 0.035 * cos(z * 5.5),
            z,
          ];
        };
        barding(flank, 14, 5);
        for (const u of [0.08, 0.22, 0.34, 0.66, 0.78, 0.92]) {
          const [x, y, z] = flank(u, 0, 0.007);
          box(scarlet, x, y - 0.043, z, 0.023, 0.09, 0.046);
          box(gold, x, y - 0.021, z, 0.026, 0.014, 0.049);
        }
        strap(bronze, 0.019, [
          [s * 0.309, 1.245, -0.811],
          [s * 0.22, 1.389, -0.664],
          [s * 0.087, 1.491, -0.558],
          [0, 1.514, -0.545],
        ]);
      }
      flush('horseBarrel');
      barding(
        (u, v, h) => {
          const angle = (u - 0.5) * 3.94;
          return [
            (0.298 - 0.104 * v + h) * sin(angle),
            1.237 + 0.54 * v,
            0.625 + 0.173 * v + (0.321 - 0.093 * v + h) * cos(angle),
          ];
        },
        12,
        6,
      );
      flush('horseNeck');
      pieces.horseNeck.translate(0, -1.344, -0.49);
      const nasal = (u, v, h) => {
        const a = (u - 0.5) * 1.56;
        return [
          (0.095 + 0.079 * v + h) * sin(a),
          1.661 + 0.331 * v,
          1.441 - 0.179 * v - 0.047 * v * v - (1 - cos(a)) * 0.181 + h,
        ];
      };
      for (let j = 0; j < 6; j++) {
        const a = j / 6,
          b = (j + 1) / 6;
        face(j === 0 || j === 5 ? bronze : iron, [
          nasal(a, 0, 0),
          nasal(b, 0, 0),
          nasal(b, 1, 0),
          nasal(a, 1, 0),
        ]);
      }
      for (const u of [0, 0.5, 1])
        strap(gold, 0.009, [nasal(u, 0, 0.007), nasal(u, 0.5, 0.007), nasal(u, 1, 0.007)]);
      boss(0, 1.914, 1.288, 0.075, scarlet, -0.666);
      for (const s of [-1, 1]) {
        strap(gold, 0.01, [
          [0, 1.971, 1.248],
          [0.116 * s, 1.966, 1.194],
          [0.142 * s, 1.962, 1.088],
        ]);
        box(gold, 0.167 * s, 1.803, 1.127, 0.018, 0.084, 0.084, PI / 4);
        box(scarlet, 0.179 * s, 1.803, 1.127, 0.013, 0.058, 0.058, PI / 4);
        strap(scarlet, 0.034, [
          [0, 2.045, 1.121],
          [s * 0.037, 2.151, 1.102],
          [s * 0.033, 2.193, 1.043],
          [s * 0.049, 2.166, 0.964],
          [s * 0.052, 2.097, 0.901],
        ]);
      }
      ring(gold, 2.073, 0.045, 0.06, 0.053, 1, 1.113);
      flush('horseHead');
      pieces.horseHead.translate(0, -1.909, -1.002);
      return pieces;
    }
    ring(0x63311c, 0.397, 0.027, 2.698, 0.027, 1, 0, 8);
    ring(0xe7b048, 1.674, 0.057, 0.194, 0.045, 0.93, 0, 8);
    ring(0xffda88, 1.918, 0.083, 0.456, 0.057, 0.07, 0, 4);
    for (let s of [-1, 1])
      strap(0xf0b859, 0.026, [
        [0, 1.592, 0],
        [0.106 * s, 1.667, 0],
        [0.136 * s, 1.793, 0],
        [0.126 * s, 1.873, 0],
      ]);
    ring(0x882619, 1.497, 0.134, 0.264, 0.111, 0.369, 0, 9);
    flush('halberd');
  }
  return pieces;
}

// Faction totals include their specialists. Regular soldiers can also occupy
// unfilled slots. The emperor and his officers share the guard's equipment.
let royalKit;
const regalia = () => (royalKit ??= equipment(5));
export function crownedHead() {
  const { head, helmet } = regalia();
  return { head, helmet };
}
const teamCapacity = [allyCapacity, enemyCapacity, camps.filter(c=>c.boss).length, 12, 16, 1];
const capacity = teamCapacity[0] + teamCapacity[1];
const courtCapacity = teamCapacity[3] + teamCapacity[4];
const stride = 1.85; // Same distance per infantry cycle as army.js.
const stance = 0.4;
const doubled = new Set(['arm', 'forearm', 'thigh', 'shin', 'foot']);
export function createRanks(scene) {
  const group = new T.Group();
  group.name = 'Expedition troops';
  scene.add(group);

  const kits = [],
    all = [],
    gilded = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.235, roughness: 0.48 }),
    material = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.14, roughness: 0.69 });
  const map = costumeAtlas();
  const painted = material.clone(),
    brocade = gilded.clone();
  painted.map = brocade.map = map;
  function batch(name, geometry, mat, count) {
    const mesh = new T.InstancedMesh(geometry, mat, count);
    mesh.name = 'Infantry ' + name;
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.receiveShadow = mat === material || mat === gilded || mat === painted || mat === brocade;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    all.push(mesh);
    group.add(mesh);
    return mesh;
  }
  const shared = new Set(['string', 'arrow']);
  const ranged = new Set(['bow', 'quiver']);
  const chiefOnly = new Set(['mantle', 'halberd']);
  for (let team = 0; team < teamCapacity.length; team++) {
    const kit = (kits[team] = { ...(team >= 4 ? kits[3] : kits[0]) });
    for (const [name, geo] of Object.entries(team === 5 ? regalia() : equipment(team))) {
      if (team === 3 && shared.has(name)) continue;
      const count =
        team === 3
          ? courtCapacity
          : shared.has(name) || ranged.has(name)
            ? capacity
            : chiefOnly.has(name)
              ? teamCapacity[2]
              : teamCapacity[team];
      const copies = doubled.has(name) || name === 'string' ? 2 : 1;
      if (team === 2 && ['shield', 'spear', 'distantFoot', 'distantHorse'].includes(name)) continue;
      const key =
        team === 0 && (chiefOnly.has(name) || shared.has(name) || ranged.has(name)) ? name : team + name;
      const mat = geo.attributes.uv ? (team >= 3 ? brocade : painted) : team >= 3 ? gilded : material;
      kit[name] = batch(key, geo, mat, copies * count);
    }
  }
  // Project a small set of capsules to the ground instead of drawing
  // the full armour again. The stencil mask is shared with the rider.
  const caster = batch(
    'shadows',
    new T.CircleGeometry(1, 10),
    new T.ShaderMaterial({
      vertexShader:
        'void main(){gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
      fragmentShader: 'void main(){gl_FragColor=vec4(.105,.066,.052,.40);}',
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: T.NotEqualStencilFunc,
      stencilZPass: T.ReplaceStencilOp,
    }),
    capacity * 32,
  );
  caster.renderOrder = 1;
  const contacts = batch(
    'contact',
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      vertexShader:
        'varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec2 v;void main(){gl_FragColor=vec4(.078,.054,.033,.43*(1.-smoothstep(.04,.5,length(v))));}',
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    }),
    capacity,
  );
  contacts.renderOrder = 2;
  const m = new T.Matrix4(),
    world = m.clone(),
    torso = m.clone(),
    shadow = m.clone();
  const euler = new T.Euler(),
    q = new T.Quaternion();
  const a = vec(),
    b = vec(),
    joint = vec(),
    axis = vec(),
    pole = vec(),
    start = vec(),
    end = vec();
  const one = vec(1, 1, 1),
    stretch = vec(1, 1, 1);
  let near = true;
  function cast(matrix, y1, y2, width) {
    if (!near) return;
    start.set(0, y1, 0).applyMatrix4(matrix);
    end.set(0, y2, 0).applyMatrix4(matrix);
    const x = start.x + 0.857 * start.y,
      z = start.z + 1.16 * start.y;
    const dx = end.x + 0.857 * end.y - x,
      dz = end.z + 1.16 * end.y - z;
    const len = sqrt(dx * dx + dz * dz) + 0.000001,
      k = width / len;
    shadow.set(
      dx * (0.5 + k),
      -dz * k,
      0,
      x + dx * 0.5,
      0,
      0,
      1,
      0.004,
      dz * (0.5 + k),
      dx * k,
      0,
      z + dz * 0.5,
      0,
      0,
      0,
      1,
    );
    caster.setMatrixAt(caster.count++, shadow);
  }
  function place(name, matrix) {
    const mesh = kits[team][name];
    mesh.setMatrixAt(mesh.count++, matrix);
  }
  function limb(name, from, to, length, radius) {
    axis.subVectors(to, from);
    stretch.y = axis.length() / length;
    q.setFromUnitVectors(down, axis.normalize());
    m.compose(from, q, stretch).premultiply(world);
    place(name, m);
    cast(m, 0, -length, radius);
  }
  // Two-link arms and legs use a bend pole. This pins the shield and
  // spear to the hands while keeping boots planted in the contact phase.
  function solve(x, y, z, upper, lower) {
    axis.subVectors(b, a);
    const len = max(0.0001, axis.length());
    axis.multiplyScalar(1 / len);
    const s = (upper * upper - lower * lower + len * len) / (2 * len);
    pole.set(x, y, z);
    pole.addScaledVector(axis, -axis.dot(pole)).normalize();
    joint
      .copy(a)
      .addScaledVector(axis, s)
      .addScaledVector(pole, sqrt(max(0, upper * upper - s * s)));
  }

  // Evaluate one articulated horse rig repeatedly and upload the resulting
  // transforms to a shared set of instanced body, leg and hoof meshes.
  const horse = createHorse(),
    horseParts = [];
  horse.root.traverse((o) => {
    if (!o.isMesh) return;
    const part = batch('horse' + horseParts.length, o.geometry, material, capacity);
    const name = o.parent.name;
    const armour = { barrel: 'horseBarrel', neck: 'horseNeck', head: 'horseHead' }[name];
    horseParts.push({ node: o, part, name, armour });
  });
  const colours = [
    0xffffff, 0xd9b8a4, 0xc09781, 0xb2aca3, 0xb8a393, 0x817668, 0x7e6559, 0x494559, 0x574f67, 0xd9947e,
    0xffedcd,
  ].map((c) => new T.Color(c));
  // Coat multipliers operate in linear RGB over the chestnut vertex colours.
  colours[10].setRGB(3.08, 5.35, 3.1);
  const finishes = [new T.Color(1, 1, 1), new T.Color(0.30, 0.26, 0.37), new T.Color(1.2, 1.28, 1.38)];
  const roll = m.clone(),
    mountedWorld = m.clone(),
    rider = m.clone();
  function steed(speed, phase, now, i, hit, dead, t) {
    const seat = horse.pose(speed, phase, now + i * 0.674, hit);
    horse.root.updateMatrixWorld(true);
    mountedWorld.copy(world);
    if (dead) {
      const k = ease((t - 0.08) / 0.76);
      // Roll around the barrel, settle on the shoulder and let the rider fall clear.
      roll
        .makeRotationZ(k * 1.53)
        .setPosition(0.22 * k + 1.1 * sin(k * 1.53), -0.68 * k + 1.1 * (1 - cos(k * 1.53)), 0);
      mountedWorld.multiply(roll);
    }
    const colour = colours[team >= 2 ? 5 + team : team * 3 + (i % 3)];
    for (const { node, part, name, armour } of horseParts) {
      m.multiplyMatrices(mountedWorld, node.matrixWorld);
      if (team >= 3 && armour) {
        // One batch for all three ranks. Apply the finish per instance.
        const sheet = kits[team][armour];
        sheet.setColorAt(sheet.count, finishes[team - 3]);
        place(armour, m);
        if (team === 5 && name === 'head') place('imperialHead', m);
        if (team === 5 && name === 'barrel') place('imperialBarrel', m);
      }
      part.setColorAt(part.count, colour);
      part.setMatrixAt(part.count++, m);
      if (name === 'neck') cast(m, -0.21, 0.58, 0.253);
      else if (name === 'head') cast(m, -0.34, 0.12, 0.145);
      else if (name === 'cannon' || name.includes('hind') || name.includes('fore')) cast(m, -0.436, 0, 0.078);
    }
    for (let j = -1; j <= 1; j++) {
      m.makeTranslation(0, 1.111, j * 0.496).premultiply(mountedWorld);
      cast(m, -0.28, 0.28, 0.325);
    }
    return seat;
  }
  const bow = m.clone(),
    grip = vec(),
    nock = vec(),
    stringPoint = vec(),
    shaft = m.clone(),
    otherHand = vec();
  function drawBow(hip, ready, pull, fall, back, load, mounted, stowed) {
    grip.set(
      (mounted ? 0.472 - 0.301 * ready : 0.31 - 0.2 * ready) + 0.22 * fall,
      hip + 0.13 + 0.427 * ready - 0.19 * fall,
      0.305 + 0.417 * ready - 0.275 * back,
    );
    // Cant a horseman's bow so its lower limb clears the horse's neck.
    // Carry it slung over the quiver while both hands are using a lance.
    if (stowed) bow.makeRotationZ(-0.84).setPosition(0.075, 0.255, -0.274).premultiply(torso);
    else bow
      .makeRotationFromEuler(euler.set(-0.29 * ready - 0.89 * back, 0,
        (mounted ? 0.24 + 0.372 * ready : 0.424 * (1 - ready)) + 0.52 * fall))
      .setPosition(grip);
    m.multiplyMatrices(world, bow);
    place('bow', m);
    cast(m, -0.734, 0.734, 0.024);
    nock.set(-0.1 * pull, 0, -0.194 - 0.51 * pull).applyMatrix4(bow);
    for (let side = -1; side <= 1; side += 2) {
      stringPoint.set(0, side * 0.751, -0.16).applyMatrix4(bow);
      axis.subVectors(stringPoint, nock);
      stretch.set(1, axis.length(), 1);
      q.setFromUnitVectors(up, axis.normalize());
      m.compose(nock, q, stretch).premultiply(world);
      place('string', m);
    }
    if (load) {
      axis.subVectors(grip, nock).normalize();
      q.setFromUnitVectors(up, axis);
      m.compose(nock, q, one).premultiply(world);
      place('arrow', m);
    }
    m.makeRotationZ(0.285).setPosition(-0.131, 0.247, -0.209).premultiply(torso).premultiply(world);
    place('quiver', m);
  }
  const sphere = new T.Sphere(vec(), 4.8),
    view = new T.Frustum(),
    vp = m.clone(),
    states = new WeakMap();
  let team = 0;
  function draw(dt, g, camera) {
    const now = g.time;
    const eye = camera?.position || g.p;
    if (camera) {
      camera.updateMatrixWorld();
      view.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    }
    for (const mesh of all) mesh.count = 0;
    function drawSide(units, foe) {
      for (let i = 0; i < units.length; i++) {
        const s = units[i],
          mode = s.mode === 'train' ? 'thrust' : s.mode,
          kind = s.kind || 'shield';
        if (s.hidden || s.visible === false || mode === 'hidden') continue;
        const chief = kind === 'boss',
          duel = !!s.dueling,
          horseman = chief || kind === 'horse' || s.officer || s === g.realm?.imperialLead,
          shield = kind === 'shield',
          archer = kind === 'bow' && !duel;
        const t = max(0, now - s.since),
          dead = mode === 'dead' || s.health <= 0;
        const imperial = !foe && !dead && s === g.realm?.imperialLead;
        team = chief ? 2 : foe ? 1 : imperial ? 5 : s.officer === true || s.courtGeneral ? 4 : s.elite === true ? 3 : 0;
        if (dead && t > 4) continue;
        const d = eye ? s.pos.distanceToSquared(eye) : 0;
        if (d > 152 * 152) continue;
        // Keep troops directly between the third-person camera and the player out of the lens.
        if (camera && g.p && !g.tactical && eye.y < 4 && !foe && !duel) {
          const dx = g.p.x - eye.x,
            dz = g.p.z - eye.z,
            len = dx * dx + dz * dz;
          const px = s.pos.x - eye.x,
            pz = s.pos.z - eye.z,
            f = (dx * px + dz * pz) / len;
          if (len > 0.2 && f > -0.12 && f < 0.86 && (px * dz - pz * dx) ** 2 < len * (horseman ? 1.05 : 0.5))
            continue;
        }
        if (camera) {
          sphere.center.copy(s.pos);
          sphere.center.y += 1.32;
          if (!view.intersectsSphere(sphere)) continue;
        }
        near = d < 34 * 34 || (g.tactical && d < 51 * 51);
        let state = states.get(s);
        if (!state) {
          state = {
            gait: 0,
            pitch: 0.14,
            kick: 0,
            guard: 0,
            ready: 0,
            scale: chief ? 1.125 : (team === 4 ? 1.071 : team === 3 ? 1.036 : 1) + 0.018 * sin(i * 2.8 + 0.7),
            last: now,
          };
          states.set(s, state);
        }
        const frame = min(0.18, max(dt, now - state.last));
        state.last = now;
        const phase = s.phase || 0,
          rawSpeed = abs(s.speed || 0);
        const fall = dead ? ease(t / 0.67) : 0,
          back = dead ? ease((t - 0.21) / 0.48) : 0;
        world
          .makeRotationY(s.yaw)
          .scale(stretch.setScalar(imperial ? 1.103 : state.scale))
          .setPosition(s.pos);
        if (d > (g.tactical ? 52 * 52 : 40 * 40) && !chief && !dead) {
          world.elements[13] += 0.026 * sin(2 * phase);
          place(horseman ? 'distantHorse' : 'distantFoot', world);
          continue;
        }
        m.makeRotationX(-PI / 2)
          .scale(stretch.set(horseman ? 1.26 : 0.96, horseman ? 2.58 : 0.77 + fall, 1))
          .setPosition(0, 0.006, 0)
          .premultiply(world);
        contacts.setMatrixAt(contacts.count++, m);
        stretch.set(1, 1, 1);
        const thrust = mode === 'thrust' ? ease((t - 0.087) / 0.18) * (1 - ease((t - 0.346) / 0.326)) : 0;
        const drawBack = mode === 'thrust' ? ease(t / 0.103) * (1 - ease((t - 0.118) / 0.126)) : 0;
        const hit = mode === 'hit' ? ease(t / 0.073) * (1 - ease((t - 0.095) / 0.182)) : 0;
        const k = 1 - Math.exp(-frame * 17);
        const walking = (mode === 'walk' || (duel && rawSpeed > 0.05)) && !dead;
        state.gait += ((walking ? clamp(rawSpeed / 1.65) : 0) - state.gait) * k;
        state.kick += (thrust - state.kick) * (1 - Math.exp(-frame * 42));
        state.guard += ((mode === 'guard' ? 1 : 0) - state.guard) * (1 - Math.exp(-frame * 25));
        state.ready += ((mode === 'draw' ? 1 - ease((t - 0.677) / 0.194) : 0) - state.ready) * k;
        const guard = state.guard * (1 - fall),
          ready = state.ready * (1 - fall);
        const pull = mode === 'draw' ? ease((t - 0.1) / 0.51) * (1 - ease((t - 0.638) / 0.052)) : 0;
        const gait = state.gait * (1 - fall),
          lunge = state.kick;
        const step = clamp(rawSpeed / (horseman ? 9 : 4.6));
        const pitch =
          mode === 'thrust'
            ? horseman
              ? duel ? (chief ? 1.608 : 1.537) : 1.86
              : 1.456
            : walking && g.army.charging(s) ? 1.69
            : walking
              ? 0.65 + 0.48 * step
              : horseman
                ? 0.56
                : 0.114;
        state.pitch += (pitch - state.pitch) * k;
        const breath = sin(now * 2.37 + i * 1.18) * (1 - fall);
        let hip =
          0.887 -
          0.71 * fall -
          0.055 * lunge -
          0.047 * hit -
          0.042 * gait -
          0.026 * gait * cos(phase * 2) -
          0.11 * guard;
        let shift = 0.117 * lunge - 0.055 * drawBack;
        if (horseman) {
          const seat = steed(walking ? rawSpeed : 0, phase, now, i, hit, dead, t);
          hip = (seat + 0.128 + 0.021 * gait * sin(phase)) * (1 - fall) + 0.158 * fall;
          shift = -0.045;
          if (dead) {
            rider.makeTranslation(-0.98 * ease(t / 0.48), 0, 0.084 * fall);
            world.multiply(rider);
          }
        }
        const bend =
          0.035 +
          0.135 * gait +
          0.205 * lunge -
          0.19 * hit -
          1.614 * back +
          0.0058 * breath +
          0.08 * guard +
          (horseman ? 0.055 + 0.106 * step : 0);
        const twist = -0.108 * lunge + 0.089 * gait * cos(phase) + 0.076 * drawBack - 0.911 * ready;
        torso.makeRotationFromEuler(euler.set(bend, twist, 0.05 * hit)).setPosition(0, hip, shift);
        m.multiplyMatrices(world, torso);
        place('body', m);
        cast(m, -0.042, 0.44, 0.244);
        if (chief || team >= 4) {
          m.makeRotationFromEuler(
            euler.set(
              (horseman ? 0.96 : 0.245) + (archer ? 0.26 : 0) + 0.39 * step + 0.076 * sin(phase) - bend,
              0.042 * sin(now * 2),
              0.105 * sin(now * 3),
            ),
          );
          m.setPosition(0, 0.478, -0.157).premultiply(torso).premultiply(world);
          place('mantle', m);
        }
        m.makeRotationFromEuler(
          euler.set(-0.65 * bend * (1 - back), -0.92 * twist + 0.038 * breath, 0.073 * hit),
        );
        m.setPosition(0, 0.562, 0.016).premultiply(torso).premultiply(world);
        place(!chief && d > (team >= 3 ? 27 * 27 : 18 * 18) ? 'helmet' : 'head', m);
        cast(m, 0.003, chief || team >= 3 ? 0.476 : 0.189, 0.137);
        if (kind === 'bow')
          drawBow(hip, ready, pull, fall, back, mode === 'draw' && t < 0.64, horseman, duel);
        for (let side = -1; side <= 1; side += 2) {
          const walk = phase + (side === 1 ? PI : 0);
          // Center each swing over a quarter cycle. The planted boot travels
          // backwards at walking speed, cancelling the unit's forward motion.
          const cycle = walk / (2 * PI) + (0.5 - stance) / 2;
          const f = cycle - Math.floor(cycle);
          const swing = f < 1 - stance;
          const u = swing ? f / (1 - stance) : (f - (1 - stance)) / stance;
          const lift = swing ? sin(PI * u) * gait : 0;
          const sweep = swing ? ease(u) - 0.5 : 0.5 - u;
          const seat = horseman ? 1 - fall : 0;
          const footZ =
            side * (0.081 * (1 - gait) + 0.183 * lunge + 0.134 * guard) +
            (stride * stance * sweep * gait * (s.speed < 0 ? -1 : 1)) / state.scale +
            0.756 * fall;
          a.set(side * 0.091, hip, shift);
          b.set(
            side * (0.133 + 0.061 * lunge + 0.155 * fall + 0.253 * seat + 0.087 * guard),
            (0.101 + (0.141 + 0.102 * step) * lift + 0.016 * fall) * (1 - seat) + (hip - 0.552) * seat,
            footZ * (1 - seat) + (0.101 + 0.037 * step * sin(phase)) * seat,
          );
          solve(side * (0.13 + 1.56 * seat), 0.145, 1, 0.401, 0.398);
          limb('thigh', a, joint, 0.401, 0.104);
          limb('shin', joint, b, 0.398, 0.071);
          m.makeRotationFromEuler(
            euler.set(
              lift * (0.71 - 1.12 * u) * (1 - seat) + 0.147 * seat - 1.4 * back,
              side * (0.087 + 0.14 * seat),
              0,
            ),
          );
          m.setPosition(b).premultiply(world);
          place('foot', m);
          cast(m, 0, -0.048, 0.098);
          a.set(side * 0.212, 0.416, 0).applyMatrix4(torso);
          if (archer) {
            if (side === 1) b.copy(grip);
            else
              b.set(-0.333 - 0.15 * fall, hip + 0.037 - 0.089 * fall, 0.196 + 0.098 * gait * cos(walk)).lerp(
                nock,
                ready,
              );
          } else if (side < 0) {
            b.set(
              -0.361 - 0.145 * fall - 0.121 * seat,
              hip + 0.221 + 0.031 * gait * cos(phase) + 0.056 * lunge - 0.312 * fall + 0.071 * guard,
              0.163 +
                0.572 * lunge -
                0.296 * drawBack +
                0.052 * gait * cos(phase) -
                0.189 * back +
                0.26 * guard,
            );
            const tilt =
              state.pitch * (1 - back) +
              1.58 * back +
              0.06 * thrust +
              0.019 * breath +
              (duel ? 0 : 0.06 * gait * cos(phase));
            const across = shield ? 0 : guard;
            // The opposing horses pass on the lance hand, 1.65 m apart.
            // Shorten the grip a little so the point meets the opposing rider
            // at 3.1 m rather than extending through the rider's back.
            shaft.makeRotationFromEuler(
              euler.set(
                tilt * (1 - across) + 0.12 * across,
                (duel ? -0.498 : 0.109) * lunge - 0.3 * back,
                0.033 * (1 - lunge) * (1 - back) - 1.314 * across,
                'YXZ',
              ),
            );
            shaft.setPosition(b);
            otherHand.set(0, 0.655, 0).applyMatrix4(shaft);
            m.multiplyMatrices(world, shaft);
            if (horseman) m.scale(stretch.set(1, duel ? (chief ? 0.978 : 1.03) : 1.18, 1));
            place(chief ? 'halberd' : 'spear', m);
            cast(m, -0.926, 1.917, 0.027);
          } else if (shield) {
            b.set(
              0.305 + 0.102 * lunge + 0.281 * fall - 0.255 * guard + 0.153 * seat * (1 - guard),
              hip + 0.203 + 0.078 * seat - 0.076 * hit + 0.029 * gait * cos(phase) - 0.186 * fall + 0.192 * guard,
              0.392 + 0.104 * gait + 0.069 * lunge - 0.357 * back + 0.127 * guard,
            );
            m.makeRotationFromEuler(
              euler.set(
                -0.035 - 1.524 * back - 0.187 * guard,
                0.157 + 0.324 * lunge - 0.2 * hit - 0.126 * guard + 0.62 * seat * (1 - 1.55 * guard),
                0.069 * gait * cos(phase),
              ),
            );
            m.setPosition(b).premultiply(world);
            if (guard || seat) m.scale(stretch.set(1 + 0.055 * guard, 1 - 0.14 * seat, 1));
            place('shield', m);
            cast(m, -0.296, 0.342, 0.197);
          } else {
            b.set(
              0.296 + 0.242 * fall,
              hip + 0.016 + 0.223 * gait - 0.122 * fall,
              0.133 + 0.233 * gait * cos(walk),
            );
            if (horseman) b.lerp(grip.set(0.083, hip + 0.139, 0.367), seat);
            else b.lerp(grip.set(0.117, hip + 0.252, 0.543), lunge);
            b.lerp(otherHand, guard);
          }
          stretch.set(1, 1, 1);
          solve(0.47 * side, -1 + 1.31 * ready, -0.7, 0.304, 0.308);
          limb('arm', a, joint, 0.304, 0.099);
          limb('forearm', joint, b, 0.308, 0.069);
        }
      }
    }
    drawSide(g.army.allies, false);
    drawSide(g.enemies || [], true);
    for (const mesh of all) {
      mesh.visible = mesh.count > 0;
      if (mesh.visible) {
        mesh.instanceMatrix.clearUpdateRanges();
        mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16);
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) {
          mesh.instanceColor.clearUpdateRanges();
          mesh.instanceColor.addUpdateRange(0, mesh.count * 3);
          mesh.instanceColor.needsUpdate = true;
        }
      }
    }
  }
  return { draw };
}
