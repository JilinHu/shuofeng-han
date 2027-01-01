import * as T from 'three';
import { createArms } from './armory-models.js';
import { reloadTime } from './weapons.js';
import { sweepStart, sweepEnd, sweepDuration, sweepYaw } from './sweep.js';
const { sin, cos, PI } = Math,
  TAU = PI * 2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(x, b)),
  mix = (a, b, t) => a + (b - a) * t;
function ease(x) {
  x = clamp(x);
  return x * x * (3 - 2 * x);
}
const cache = new Map();
const armor = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.16 });
// The folded mantle uses one woven silk pattern baked once at startup.
export function silkMaterial(tier = 0) {
  if (typeof document === 'undefined') return armor;
  const fabric = document.createElement('canvas');
  fabric.width = 512;
  fabric.height = 896;
  const c = fabric.getContext('2d');
  c.fillStyle = ['#a51e1c', '#104e64', '#760d22'][tier];
  c.fillRect(0, 0, 512, 896);
  const gold = ['#e7aa54', '#b7e2f1', '#ffbd38'][tier],
    sand = ['#f4cf7f', '#efffff', '#ffed98'][tier],
    dark = tier === 1 ? '#081d38' : '#46121c';
  function stroke(d, col, w, fill) {
    const path = new Path2D(d);
    if (fill) {
      c.fillStyle = fill;
      c.fill(path);
    }
    c.strokeStyle = col;
    c.lineWidth = w;
    c.stroke(path);
  }
  c.lineJoin = 'round';
  for (let y = 0; y < 896; y += 34)
    for (let x = 0; x < 530; x += 34)
      stroke('M' + x + ' ' + y + 'l17 17 -17 17 -17 -17z m0 12l5 5 -5 5 -5 -5z', '#ec73422b', 2);
  c.strokeStyle = dark;
  c.lineWidth = 35;
  c.strokeRect(12, 1, 488, 881);
  c.strokeStyle = gold;
  c.lineWidth = 3;
  c.strokeRect(7, 0, 498, 887);
  c.strokeRect(29, 0, 454, 865);
  c.strokeStyle = '#e66a3f';
  c.setLineDash([6, 6]);
  c.strokeRect(36, 0, 440, 858);
  c.setLineDash([]);
  // Paired clouds over the hem and a winged sun in the shoulder yoke.
  for (const s of [-1, 1]) {
    c.save();
    c.translate(256, 0);
    c.scale(s, 1);
    for (let y = 12; y < 870; y += 22) stroke('M246 ' + y + 'l-12 12 12 10 -2 -10z', gold, 1.5, gold);
    for (let i = 0; i < 11; i++) stroke('M' + 20 * i + ' 885l10 -14 10 14 -10 -5z', gold, 1.5, gold);
    stroke(
      'M0 726Q-14 678 -64 713Q-103 752 -148 725Q-178 705 -167 667C-200 703 -169 773 -95 749Q-20 720 0 753',
      gold,
      4,
      '#581921',
    );
    stroke('M0 774C-54 730 -156 831 -204 735C-208 708 -184 691 -171 707C-151 734 -197 736 -183 715', gold, 7);
    stroke(
      'M202 851Q210 778 161 779Q110 779 147 817Q175 825 166 801M0 813Q62 772 113 800Q150 828 217 844',
      gold,
      6,
    );
    stroke(
      'M0 303 Q-64 281 -175 187 Q-147 192 -93 217 L-179 143 Q-112 181 -69 183 Q-12 201 0 303',
      gold,
      5,
      dark,
    );
    for (let j = 0; j < 3; j++) {
      c.save();
      c.translate(0, j * 32);
      stroke('M-66 235 Q-131 219 -172 185Q-145 237 -66 259L-82 246Z', sand, 2, gold);
      c.restore();
    }
    stroke('M0 235Q-30 309 -94 366Q-54 345 -30 336L-44 399L0 357', gold, 4, dark);
    c.restore();
  }
  for (const [r, t] of [
    [74, gold],
    [68, dark],
    [60, sand],
    [56, '#8c1919'],
    [39, gold],
    [31, dark],
  ]) {
    c.fillStyle = t;
    c.beginPath();
    c.arc(256, 258, r, 0, TAU);
    c.fill();
  }
  stroke('M256 184L276 237 330 258 276 278 256 332 236 278 182 258 236 237Z', sand, 3, gold);
  stroke('M256 234l24 24 -24 24 -24 -24z', dark, 3, '#b3271f');
  for (let y = 0; y < 896; y += 4) {
    c.fillStyle = '#1e07131c';
    c.fillRect(0, y, 512, 1);
  }
  for (let x = 0; x < 512; x += 4) {
    c.fillStyle = '#ffcc9514';
    c.fillRect(x, 0, 1, 896);
  }
  const map = new T.CanvasTexture(fabric);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.84, side: T.DoubleSide });
}
function sculpt(v) {
  const enemy = !!v,
    skin = [0xc58656, 0xc18860, 0xbe8358, 0xd29872][v];
  const iron = [0x28313a, 0x476175, 0x615345, 0x384e63][v];
  const edge = [0xd6a353, 0xb5b7aa, 0xbe9966, 0x9baaaa][v];
  const robe = [0x981d1b, 0x324e63, 0x5c493a, 0x253c51][v];
  const silk = enemy ? 0x8fb4ba : 0xd4321c,
    lining = enemy ? 0x1c2632 : 0x5f100f;
  const black = 0x17171a,
    hide = 0x39261e,
    leather = 0x754428,
    cloth = 0x363334;
  const shade = (c, k) => new T.Color(c).multiplyScalar(k);
  // One vertex-colored geometry per rigid attachment.
  const root = new T.Group(),
    batches = [];
  let batch;
  function part(name, parent, x = 0, y = 0, z = 0) {
    const bone = new T.Group();
    bone.name = name;
    bone.position.set(x, y, z);
    parent.add(bone);
    batch = { bone, p: [], n: [], c: [], i: [] };
    batches.push(batch);
    return bone;
  }
  function add(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (rx || ry || rz) g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)));
    const base = batch.p.length / 3,
      a = g.attributes.position,
      n = g.attributes.normal,
      c = new T.Color(color);
    for (let j = 0; j < a.count; j++) {
      batch.p.push(a.getX(j) + x, a.getY(j) + y, a.getZ(j) + z);
      batch.n.push(n.getX(j), n.getY(j), n.getZ(j));
      const occlusion = 0.94 + 0.15 * n.getY(j);
      batch.c.push(c.r * occlusion, c.g * occlusion, c.b * occlusion);
    }
    for (const j of g.index.array) batch.i.push(j + base);
  }
  const ball = (c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, n = enemy ? 7 : 10) =>
    add(new T.SphereGeometry(1, n, Math.max(4, n - 4)).scale(w, h, d), c, x, y, z, rx, ry, rz);
  const box = (c, x, y, z, w, h, d, rx, ry, rz) => add(new T.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz);
  const band = (c, y, w, h, d, z = 0) =>
    add(new T.CylinderGeometry(1, 1, h, enemy ? 10 : 26).scale(w, 1, d), c, 0, y, z);
  function line(c, r, points, n = 5, closed = false) {
    const path = new T.CatmullRomCurve3(
      points.map((p) => new T.Vector3(...p)),
      closed,
    );
    const segments = closed ? points.length * 2 : Math.max(5, Math.ceil(points.length * 1.4));
    add(new T.TubeGeometry(path, segments, r, n, closed), c);
  }
  function surface(color, vs, idx) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(vs, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    add(g, color);
  }
  function loft(c, profiles, exp = 1, n = enemy ? 9 : 14) {
    const vs = [],
      idx = [],
      pow = (x) => Math.sign(x) * Math.pow(Math.abs(x), exp);
    for (const [y, w, d, z = 0, x = 0] of profiles) {
      for (let j = 0; j < n; j++)
        vs.push(x + w * pow(sin((j * TAU) / n)), y, z + d * pow(cos((j * TAU) / n)));
    }
    for (let i = 0; i < profiles.length - 1; i++)
      for (let j = 0; j < n; j++) {
        const a = i * n + j,
          b = i * n + ((j + 1) % n);
        idx.push(a, b, a + n, b, b + n, a + n);
      }
    for (let j = 1, b = (profiles.length - 1) * n; j < n - 1; j++) idx.push(0, j + 1, j, b, b + j, b + j + 1);
    surface(c, vs, idx);
  }
  // Individually curved lamellae over a dark undercoat, tie points and thin lacquered seams.
  function plates(y, w, d, h, count, metal = iron, trim = false) {
    const sprite = (k, l, f) => [sin(k) * w * f, y + l, cos(k) * d * f];
    for (let j = 0; j < count; j++) {
      const a = ((j + 0.035) * TAU) / count,
        b = ((j + 0.965) * TAU) / count;
      const e = shade(metal, 0.87 + 0.095 * ((j * 11 + 1) % 5));
      surface(
        e,
        [...sprite(a, 0, 1.032), ...sprite(b, 0, 1.032), ...sprite(a, h, 0.995), ...sprite(b, h, 0.995)],
        [0, 1, 2, 1, 3, 2],
      );
      if (trim || !enemy) {
        const seam = trim ? edge : shade(metal, 1.65);
        surface(
          seam,
          [
            ...sprite(a, 0, 1.036),
            ...sprite(b, 0, 1.036),
            ...sprite(a, 0.006, 1.035),
            ...sprite(b, 0.006, 1.035),
          ],
          [0, 1, 2, 1, 3, 2],
        );
      }
      if (trim || !enemy) {
        const q = (a + b) / 2,
          r = 0.006 / w;
        surface(
          trim ? 0xf4c479 : 0xad7d4a,
          [
            ...sprite(q - r, h * 0.64, 1.03),
            ...sprite(q + r, h * 0.64, 1.03),
            ...sprite(q - r, h * 0.64 + 0.009, 1.027),
            ...sprite(q + r, h * 0.64 + 0.009, 1.027),
          ],
          [0, 1, 2, 1, 3, 2],
        );
      }
    }
  }
  const hips = part('hips', root, 0, 0.91, 0);
  loft(
    cloth,
    [
      [-0.1, 0.124, 0.096],
      [-0.02, 0.179, 0.122],
      [0.087, 0.166, 0.116],
    ],
    0.79,
  );
  const body = part('body', hips, 0, 0.03);
  loft(robe, [
    [-0.035, 0.176, 0.115],
    [0.08, 0.18, 0.121],
    [0.149, 0.16, 0.108],
    [0.36, 0.201, 0.135],
    [0.45, 0.224, 0.12],
    [0.526, 0.089, 0.077],
  ]);
  loft(black, [
    [0.078, 0.18, 0.126],
    [0.195, 0.178, 0.136],
    [0.345, 0.214, 0.146],
    [0.411, 0.209, 0.139],
    [0.462, 0.19, 0.106],
  ]);
  for (let j = 0; j < 7; j++) {
    const u = [0.188, 0.19, 0.196, 0.205, 0.215, 0.222, 0.221][j];
    plates(0.091 + j * 0.049, u, 0.13 + (u - 0.184) * 0.71, 0.047, enemy ? 16 : 22, iron, j === 6);
  }
  band(hide, 0.071, 0.201, 0.072, 0.139);
  for (let j = 0; j < 14; j++) {
    const a = (TAU * j) / 14;
    box(j === 0 ? edge : leather, sin(a) * 0.203, 0.071, cos(a) * 0.14, 0.054, 0.049, 0.015, 0, a);
    box(edge, sin(a) * 0.208, 0.071, cos(a) * 0.149, 0.014, 0.015, 0.008, 0, a, PI / 4);
  }
  box(edge, 0, 0.073, 0.147, 0.097, 0.075, 0.017);
  box(hide, 0, 0.073, 0.159, 0.049, 0.05, 0.012, 0, 0, PI / 4);
  box(edge, 0, 0.073, 0.168, 0.026, 0.026, 0.007, 0, 0, PI / 4);
  loft(skin, [
    [0.448, 0.067, 0.064],
    [0.544, 0.06, 0.059, 0.006],
    [0.62, 0.062, 0.064, 0.026],
  ]);
  for (const s of [-1, 1]) {
    ball(iron, 0.154 * s, 0.463, 0, 0.078, 0.045, 0.122);
    line(edge, 0.008, [
      [0.179 * s, 0.425, 0.1],
      [0.169 * s, 0.502, 0],
      [0.175 * s, 0.43, -0.1],
    ]);
    line(leather, 0.016, [
      [s * 0.171, 0.435, 0.102],
      [s * 0.092, 0.278, 0.152],
      [0, 0.149, 0.145],
    ]);
    ball(edge, s * 0.153, 0.408, 0.112, 0.021, 0.023, 0.01);
  }
  loft(lining, [
    [0.47, 0.117, 0.109],
    [0.495, 0.161, 0.133],
    [0.524, 0.102, 0.097],
  ]);
  // Nested folds around the collar and a crossed edge under the throat.
  for (let j = 0; j < 4; j++) {
    const ring = [];
    for (let k = 0; k < 24; k++) {
      const a = (k * TAU) / 24,
        s = sin(a),
        c = cos(a);
      const rad = [0.88, 1, 0.982, 0.88][j];
      ring.push([
        s * 0.152 * rad,
        0.463 + 0.018 * j + 0.016 * s - 0.012 * c + 0.004 * sin(4 * a + j * 0.6),
        0.126 * c * rad,
      ]);
    }
    line([lining, robe, 0xaf211c, 0xc62c1e][j], 0.019, ring, 8, true);
  }
  line(0x7a1515, 0.011, [
    [-0.153, 0.49, 0.038],
    [-0.103, 0.47, 0.117],
    [0, 0.463, 0.144],
    [0.098, 0.487, 0.108],
    [0.143, 0.507, 0.051],
  ]);
  for (const s of [-1, 1]) {
    ball(edge, s * 0.135, 0.433, 0.121, 0.02, 0.02, 0.013, 0, s * 0.4, 0, 12);
    ball(0x661612, s * 0.14, 0.433, 0.132, 0.011, 0.011, 0.008);
    ball(0xffdf8a, s * 0.142, 0.435, 0.139, 0.004, 0.004, 0.003);
    line(0xdda258, 0.003, [
      [s * 0.144, 0.435, 0.117],
      [s * 0.102, 0.409, 0.147],
      [s * 0.055, 0.417, 0.163],
      [0, 0.396, 0.169],
    ]);
  }
  for (const [d, z, color] of [
    [0.052, 0.171, edge],
    [0.043, 0.176, lining],
    [0.023, 0.18, edge],
  ])
    box(color, 0, 0.397, z, d, d, 0.008, 0, 0, PI / 4);
  ball(0x318d82, 0, 0.397, 0.184, 0.008, 0.008, 0.005);
  // Curved cloak with a flared, pleated hem and contrasted narrow border.
  if (!enemy) {
    part('mantle', body, 0, 0.475, -0.128);
    function clothPoint(u, v) {
      const bell = v / 0.82;
      return [
        u * (0.181 + 0.061 * bell) + 0.043 * bell * bell,
        -v + 0.05 * u * u * bell,
        -0.042 -
          0.1 * bell +
          0.091 * u * u * (1 - bell) -
          0.031 * cos(u * PI * 3.5 + bell * 0.84) * (0.33 + bell),
      ];
    }
    const resolution = 42;
    const layers = 22;
    const vs = [],
      idx = [];
    batch.uv = [];
    batch.mat = silkMaterial();
    for (let j = 0; j <= layers; j++)
      for (let i = 0; i <= resolution; i++) {
        const u = i / resolution,
          v = j / layers;
        vs.push(...clothPoint(u * 2 - 1, v * 0.82));
        batch.uv.push(u, 1 - v);
        if (i < resolution && j < layers) {
          const a = j * (resolution + 1) + i;
          idx.push(a, a + 1, a + resolution + 1, a + 1, a + resolution + 2, a + resolution + 1);
        }
      }
    surface(0xffffff, vs, idx);
    for (let j = 0; j <= layers; j++)
      for (let i = 0; i <= resolution; i++) {
        const u = (i / resolution) * 2 - 1,
          v = j / layers;
        const k = (0.82 + 0.18 * cos(u * PI * 3.5 + v * 0.84)) * (0.75 + 0.25 * ease(v * 4));
        const a = 3 * (j * (resolution + 1) + i);
        for (let m = 0; m < 3; m++) batch.c[a + m] *= k;
      }
  }
  const head = part('head', body, 0, 0.575, 0.022);
  // Keep facial details inside the original head draw call. Ranges survive
  // cloning the rig and let each warrior age without changing its skeleton.
  const faceParts = (head.userData.faceParts = []);
  const feature = (name, draw) => {
    const first = batch.p.length / 3;
    draw();
    faceParts.push([name, first, batch.p.length / 3]);
  };
  // A continuous face, shaped around the eye sockets, cheekbones and nose.
  // Surface ornaments use the very same depth function as the skin.
  const hair = 0x201b1a;
  const profile = [
    [-0.035, 0.034, 0.044, 0.041],
    [-0.031, 0.043, 0.055, 0.039],
    [-0.022, 0.054, 0.067, 0.032],
    [-0.01, 0.064, 0.075, 0.026],
    [0.004, 0.072, 0.084, 0.018],
    [0.019, 0.077, 0.088, 0.016],
    [0.038, 0.081, 0.091, 0.012],
    [0.054, 0.086, 0.094, 0.008],
    [0.07, 0.088, 0.098, 0.005],
    [0.085, 0.089, 0.101, 0.004],
    [0.104, 0.089, 0.105, 0.003],
    [0.13, 0.087, 0.102, 0],
    [0.16, 0.078, 0.087, 0],
  ];
  function section(y) {
    const i = Math.max(
      1,
      profile.findIndex((p) => p[0] >= y),
    );
    const a = profile[i - 1],
      b = profile[i];
    const t = clamp((y - a[0]) / (b[0] - a[0]));
    return [mix(a[1], b[1], t), mix(a[2], b[2], t), mix(a[3], b[3], t)];
  }
  function bump(x, y, w, h) {
    return Math.exp(-((x * x) / (w * w) + (y * y) / (h * h)));
  }
  function contour(x, y) {
    x = Math.abs(x);
    return (
      0.007 * bump(x - 0.045, y - 0.048, 0.023, 0.017) - // cheek
      0.005 * bump(x - 0.035, y - 0.071, 0.024, 0.012) + // orbit
      0.004 * bump(x - 0.035, y - 0.087, 0.022, 0.012) +
      0.014 * bump(x, y - 0.065, 0.01, 0.025) + // bridge and tip
      0.017 * bump(x, y - 0.047, 0.012, 0.01) +
      0.008 * bump(x - 0.012, y - 0.044, 0.007, 0.006) -
      0.002 * bump(x, y - 0.031, 0.004, 0.007) +
      0.004 * bump(x, y - 0.017, 0.023, 0.008) +
      0.003 * bump(x, y + 0.017, 0.025, 0.011)
    );
  }
  function faceZ(x, y) {
    const [w, d, z] = section(y);
    return z + d * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(x / w), 2.5))) + contour(x, y);
  }
  function sheet(n, m, pos, paint) {
    const vs = [],
      idx = [],
      cols = [];
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        const p = pos(i / n, j / m);
        vs.push(...p);
        const c = paint(...p, i / n, j / m);
        cols.push(c.r, c.g, c.b);
        if (i < n && j < m) {
          const a = j * (n + 1) + i;
          idx.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1);
        }
      }
    const from = batch.c.length;
    surface(0xffffff, vs, idx);
    for (let i = 0; i < cols.length; i++) batch.c[from + i] *= cols[i];
  }
  const rose = new T.Color(0xc66650),
    base = new T.Color(skin),
    shadow = new T.Color(0x663728);
  const rings = [
    -0.035, -0.031, -0.027, -0.022, -0.017, -0.012, -0.008, -0.004, 0, 0.004, 0.008, 0.011, 0.014, 0.017,
    0.021, 0.025, 0.029, 0.033, 0.036, 0.038, 0.04, 0.042, 0.044, 0.046, 0.048, 0.05, 0.052, 0.054, 0.057,
    0.061, 0.064, 0.067, 0.07, 0.074, 0.078, 0.082, 0.086, 0.09, 0.095, 0.1, 0.105, 0.114, 0.13, 0.16,
  ];
  feature('skin', () =>
    sheet(
      52,
      rings.length - 1,
      (u, v) => {
        const y = rings[Math.round(v * (rings.length - 1))];
        const [w, d, z] = section(y);
        const t = (u - 0.5) * 2;
        const a = t * (1.04 + 2.1 * Math.abs(t) ** 5);
        const x = w * sin(a),
          h = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(sin(a)), 2.5)));
        return [x, y, z + (cos(a) > 0 ? d * h + contour(x, y) : -d * h)];
      },
      (x, y, z) => {
        x = Math.abs(x);
        const k =
          0.44 * bump(x - 0.034, y - 0.07, 0.025, 0.013) +
          0.37 * bump(x, y - 0.038, 0.015, 0.0045) +
          0.21 * bump(x, y - 0.007, 0.021, 0.005);
        const light =
          1.12 -
          0.17 * ease((x - 0.05) / 0.032) -
          0.32 * ease((y - 0.069) / 0.034) -
          0.19 * ease((0.006 - y) / 0.035);
        return base
          .clone()
          .lerp(rose, 0.32 * bump(x - 0.052, y - 0.05, 0.022, 0.014) + 0.16 * bump(x, y - 0.048, 0.019, 0.01))
          .lerp(shadow, k)
          .multiplyScalar(light);
      },
    ),
  );
  // Half-closed almond shapes, upper-lid shadows and brown irises clipped
  // to the eye opening. A rim of darker skin surrounds the eye.
  for (const s of [-1, 1]) {
    const q = (u) => (s < 0 ? 1 - u : u);
    function eye(u, v, extra = 0) {
      const t = q(u) * 2 - 1,
        arch = 1 - t * t;
      const x = s * (0.033 + 0.0185 * t);
      const y = 0.069 + 0.00165 * t + (0.00535 * (v * 2 - 1) + 0.0014) * arch + extra;
      return [x, y, faceZ(x, y) + 0.0012 + 0.002 * arch];
    }
    sheet(32, 10, eye, (x, y, z, u, v) => {
      const r = Math.hypot(x - 0.0336 * s, y - 0.071);
      if (r < 0.0038) return new T.Color(0x151517);
      if (r < 0.00655) return new T.Color(r > 0.0051 ? 0x241618 : 0x634027);
      return new T.Color(0xffead2).multiplyScalar(0.84 - 0.32 * v);
    });
    const along = (fn, n = 7) => Array.from({ length: n }, (_, i) => fn(i / (n - 1)));
    line(
      0x2a1816,
      0.00155,
      along((u) => eye(u, 1), 9),
    );
    line(
      0x8f4f39,
      0.00082,
      along((u) => eye(u, 0), 7),
    );
    line(
      0x89472f,
      0.00064,
      along((u) => eye(0.08 + 0.87 * u, 1, 0.0034), 7),
    );
    const glintX = s * 0.0336 - 0.0015;
    ball(0xffe5ae, glintX, 0.0725, faceZ(glintX, 0.0725) + 0.0035, 0.0012, 0.0012, 0.0007, 0, 0, 0, 6);
    feature('brow', () => {
      sheet(
        16,
        3,
        (u, v) => {
          const t = q(u),
            x = s * (0.013 + 0.05 * t);
          const y =
            0.081 +
            0.006 * t +
            0.004 * sin(t * PI) +
            (0.0057 + 0.003 * sin(t * PI)) * (1 - 0.93 * t ** 4) * (v - 0.5);
          return [x, y, faceZ(x, y) + 0.0015 + 0.001 * sin(PI * v)];
        },
        (x, y, z, u, v) => shade(hair, 0.77 + 0.34 * sin(15 * u) + 0.18 * v),
      );
    });
    const nx = s * 0.009;
    ball(0x683725, nx, 0.041, faceZ(nx, 0.041) + 0.0004, 0.004, 0.00155, 0.001, -0.25, 0, -0.22 * s, 8);
    feature('moustache', () => {
      for (let i = 0; i < 4; i++)
        line(
          i % 2 ? 0x37231e : hair,
          0.00185,
          along((t) => {
            const x = s * (0.001 + (0.032 + 0.003 * sin(i * 5)) * t);
            const y = 0.034 - 0.002 * i - (0.013 + i * 0.002) * t * t;
            return [x, y, faceZ(x, y) + 0.0013];
          }, 6),
        );
    });
    if (!enemy)
      feature('creases', () => {
        for (const [x, y, dx, dy] of [
          [0.051, 0.07, 0.014, 0.002],
          [0.05, 0.067, 0.015, -0.005],
          [0.019, 0.06, 0.03, -0.001],
          [0.016, 0.041, 0.018, -0.027],
        ])
          line(
            0x995e43,
            0.00082,
            along((t) => {
              const a = s * (x + dx * t),
                b = y + dy * t - 0.003 * sin(t * PI);
              return [a, b, faceZ(a, b) + 0.0003];
            }, 6),
            4,
          );
      });
    // Stepped cheek guards, silk ties and brass pins.
    box(iron, 0.087 * s, 0.042, 0.022, 0.031, 0.138, 0.085, 0.092, 0, -0.05 * s);
    for (let j = 0; j < 4; j++) {
      const y = 0.0005 + j * 0.027;
      box(shade(iron, 1.48), 0.088 * s, y + 0.006, 0.067, 0.027, 0.025, 0.006, 0.09);
      box(edge, 0.088 * s, y - 0.005, 0.07, 0.026, 0.002, 0.006);
      ball(edge, 0.088 * s, y + 0.006, 0.071, 0.0033, 0.0033, 0.002, 0, 0, 0, 6);
      box(shade(iron, 1.32), 0.102 * s, y + 0.007, 0.024, 0.006, 0.025, 0.084, 0.09);
    }
    ball(edge, s * 0.097, 0.087, 0.067, 0.008, 0.008, 0.005);
    ball(robe, s * 0.097, 0.087, 0.071, 0.004, 0.004, 0.003);
    line(hide, 0.003, [
      [s * 0.084, 0.001, 0.051],
      [s * 0.061, -0.022, 0.048],
      [s * 0.022, -0.041, 0.05],
    ]);
  }
  const lip = (x) => 0.018 + 0.0011 * sin((Math.abs(x) * PI) / 0.022) - 0.0012 * Math.abs(x / 0.024);
  sheet(
    26,
    6,
    (u, v) => {
      const t = u * 2 - 1,
        x = 0.024 * t;
      const y = lip(x) + (v - 0.53) * 0.011 * (1 - t * t);
      return [x, y, faceZ(x, y) + 0.00085 + 0.001 * sin(PI * v)];
    },
    (x, y, z, u, v) => new T.Color(v > 0.5 ? 0x874433 : 0xc66c56),
  );
  line(
    0x52291f,
    0.0011,
    Array.from({ length: 11 }, (_, i) => {
      const x = (i - 5) * 0.0049,
        y = lip(x);
      return [x, y, faceZ(x, y) + 0.0021];
    }),
  );
  feature('beard', () => {
    loft(hair, [
      [-0.042, 0.016, 0.011, 0.073],
      [-0.034, 0.033, 0.02, 0.076],
      [-0.014, 0.048, 0.021, 0.077],
      [-0.006, 0.042, 0.018, 0.081],
    ]);
    for (let i = -12; i <= 12; i++) {
      const a = i / 12;
      line(
        i % 3 ? hair : 0x453126,
        0.002,
        [
          [0.041 * a, -0.004 + 0.004 * a * a, 0.098 - 0.011 * a * a],
          [0.045 * a, -0.015, 0.099 - 0.013 * a * a],
          [0.032 * a, -0.033 + 0.004 * a * a, 0.097 - 0.014 * a * a],
          [0.016 * a, -0.046 + 0.009 * a * a + 0.003 * sin(i * 19), 0.082 - 0.005 * a * a],
        ],
        4,
      );
    }
  });
  // Helmet bowl, brow band, overlapping guards and finial.
  loft(
    iron,
    [
      [0.101, 0.112, 0.137],
      [0.135, 0.114, 0.137],
      [0.191, 0.101, 0.114],
      [0.228, 0.069, 0.081],
      [0.249, 0.025, 0.03],
    ],
    1,
    enemy ? 12 : 32,
  );
  band(edge, 0.115, 0.117, 0.016, 0.139);
  ball(iron, 0, 0.114, 0.099, 0.092, 0.011, 0.068, 0.1, 0, 0, 18);
  for (let j = 0; j < 4; j++) {
    const w = 0.131 - j * 0.006;
    loft(
      j % 2 ? iron : shade(iron, 1.46),
      [
        [j * 0.048 - 0.07, w, 0.083, -0.069],
        [j * 0.048 - 0.024, w - 0.006, 0.082, -0.066],
      ],
      0.82,
    );
  }
  line(edge, 0.008, [
    [0, 0.111, 0.14],
    [0, 0.135, 0.14],
    [0, 0.191, 0.117],
    [0, 0.228, 0.084],
    [0, 0.25, 0.03],
    [0, 0.253, 0],
    [0, 0.25, -0.03],
    [0, 0.228, -0.084],
    [0, 0.191, -0.117],
    [0, 0.135, -0.14],
    [0, 0.112, -0.14],
  ]);
  band(edge, 0.25, 0.026, 0.042, 0.035);
  if (!enemy) {
    band(black, 0.291, 0.015, 0.057, 0.017);
    band(edge, 0.314, 0.022, 0.029, 0.021);
    for (let j = 0; j < 8; j++) {
      const d = (j - 3.5) * 0.006;
      line(
        j % 3 === 0 ? 0xe64723 : robe,
        0.012,
        [
          [0, 0.309, -0.002],
          [d, 0.375, 0.018],
          [d * 1.4, 0.406, -0.025],
          [d * 1.75, 0.358, -0.129],
          [d * 0.8, 0.184 + j * 0.014, -0.25],
          [d, 0.066 + j * 0.02, -0.282],
        ],
        5,
      );
    }
  } else {
    ball(hair, 0, 0.265, -0.017, 0.043, 0.041, 0.053);
    band(silk, 0.222, 0.06, 0.011, 0.071);
  }
  if (!enemy) {
    // Gilded reinforcing ribs fan down over the domed crown.
    const dome = [
      [0.127, 0.115, 0.138],
      [0.161, 0.109, 0.127],
      [0.191, 0.102, 0.115],
      [0.228, 0.069, 0.081],
      [0.249, 0.025, 0.03],
    ];
    for (let j = 0; j < 8; j++) {
      const a = (j * TAU) / 8;
      if (j % 4) {
        const path = dome.map(([y, w, d]) => [w * sin(a), y, d * cos(a)]);
        line(black, 0.0048, path);
        line(
          0xad7841,
          0.0026,
          path.map(([x, y, z]) => [x * 1.035, y, z * 1.035]),
        );
      }
      for (const [k, r] of [
        [1, 0.0036],
        [2, 0.0031],
      ]) {
        const [y, w, d] = dome[k];
        ball(edge, w * sin(a), y, d * cos(a), r, r, r, 0, 0, 0, 6);
      }
    }
    band(black, 0.13, 0.116, 0.012, 0.14);
    band(edge, 0.137, 0.115, 0.003, 0.14);
    for (let i = 0; i < 30; i++) {
      const a = (TAU * (i + 0.5)) / 30;
      box(
        i % 2 ? 0xf9d184 : 0x845331,
        0.117 * sin(a),
        0.115,
        0.139 * cos(a),
        0.007,
        0.007,
        0.003,
        0,
        a,
        PI / 4,
      );
    }
    // Sun bosses and gilded cloud scrolls at the brow.
    for (const s of [-1, 1]) {
      const relief = [
        [0.014, 0.15],
        [0.046, 0.167],
        [0.072, 0.165],
        [0.062, 0.153],
        [0.044, 0.152],
        [0.053, 0.158],
      ];
      line(
        edge,
        0.0029,
        relief.map(([x, y]) => [
          x * s,
          y,
          (0.139 - (y - 0.13) * 0.4) * Math.sqrt(1 - (x / 0.111) ** 2) + 0.001,
        ]),
      );
      line(0xad7948, 0.002, [
        [s * 0.012, 0.14, 0.14],
        [s * 0.04, 0.141, 0.127],
        [s * 0.069, 0.144, 0.108],
        [s * 0.085, 0.159, 0.084],
      ]);
    }
    for (const [c, y, r, z] of [
      [edge, 0.149, 0.034, 0.138],
      [black, 0.149, 0.029, 0.143],
      [edge, 0.149, 0.023, 0.147],
      [robe, 0.149, 0.017, 0.151],
    ])
      box(c, 0, y, z, r, r, 0.007, 0, 0, PI / 4);
    ball(0xffce72, 0, 0.149, 0.157, 0.005, 0.006, 0.003);
    band(0x593422, 0.257, 0.028, 0.008, 0.036);
    band(edge, 0.287, 0.017, 0.009, 0.019);
    for (const s of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const w = 0.131 - j * 0.006,
          y = j * 0.048 - 0.07;
        const path = [];
        for (let k = 0; k < 9; k++) {
          const a = (k * PI) / 16;
          path.push([s * w * Math.pow(sin(a), 0.82), y + 0.003, -0.069 - 0.083 * Math.pow(cos(a), 0.82)]);
        }
        line(j === 0 ? edge : shade(iron, 2.5), 0.0028, path, 4);
        for (const k of [2, 5, 7]) {
          const [x, _, z] = path[k];
          ball(edge, x, y + 0.027, z, 0.0046, 0.0046, 0.0046, 0, 0, 0, 6);
        }
      }
      line(leather, 0.0047, [
        [s * 0.052, 0.108, -0.143],
        [s * 0.055, 0.032, -0.15],
        [s * 0.063, -0.065, -0.149],
      ]);
    }
  }
  for (const s of [-1, 1]) {
    const arm = part('arm' + s, body, s * 0.209, 0.433, 0);
    loft(robe, [
      [-0.328, 0.062, 0.07],
      [-0.263, 0.078, 0.082],
      [-0.15, 0.082, 0.091],
      [-0.067, 0.094, 0.106],
      [0.023, 0.09, 0.088],
      [0.059, 0.047, 0.057],
    ]);
    for (let j = 0; j < 3; j++) {
      band(black, -0.178 + j * 0.066, 0.096, 0.068, 0.107);
      plates(-0.211 + j * 0.066, 0.101, 0.112, 0.063, enemy ? 9 : 12, iron, j === 0);
    }
    ball(iron, 0, 0.006, 0, 0.106, 0.085, 0.116, 0, 0, 0, 16);
    band(edge, 0.019, 0.108, 0.016, 0.119);
    if (!enemy) {
      const meridian = (a) =>
        Array.from({ length: 8 }, (_, i) => {
          const t = 0.26 + i * 0.17;
          return [0.107 * sin(a) * cos(t), 0.006 + 0.085 * sin(t), 0.117 * cos(a) * cos(t)];
        });
      for (let i = 0; i < 8; i++) {
        const a = (TAU * i) / 8;
        line(shade(iron, 2.1), 0.004, meridian(a));
        const t = a + PI / 8;
        ball(edge, 0.096 * sin(t), 0.044, 0.104 * cos(t), 0.0055, 0.0055, 0.0055, 0, 0, 0, 6);
      }
      ball(0xd1a158, 0, 0.087, 0, 0.026, 0.009, 0.026, 0, 0, 0, 8);
    }
    const fore = part('fore' + s, arm, 0, -0.292);
    loft(robe, [
      [-0.273, 0.052, 0.05],
      [-0.222, 0.071, 0.068],
      [-0.113, 0.067, 0.071],
      [-0.049, 0.079, 0.081],
      [0.028, 0.06, 0.062],
    ]);
    loft(hide, [
      [-0.258, 0.056, 0.055],
      [-0.123, 0.074, 0.078],
      [-0.07, 0.08, 0.079],
    ]);
    for (let j of [0, 1, 2])
      band(j === 1 ? leather : edge, -0.087 - j * 0.077, 0.081 - 0.01 * j, 0.013, 0.081 - j * 0.01);
    ball(skin, 0, -0.31, 0.014, 0.059, 0.056, 0.051);
    ball(skin, -s * 0.033, -0.289, 0.049, 0.024, 0.04, 0.022, 0.47);
    for (let j = 0; j < 4; j++)
      box(shade(skin, 0.91), -0.029 * s, -0.274 - 0.022 * j, -0.002, 0.059, 0.019, 0.035);
    const thigh = part('thigh' + s, hips, s * 0.089);
    loft(cloth, [
      [-0.456, 0.074, 0.077],
      [-0.367, 0.082, 0.086],
      [-0.261, 0.094, 0.104],
      [-0.095, 0.097, 0.11],
      [0.063, 0.092, 0.11],
    ]);
    loft(robe, [
      [-0.318, 0.115, 0.132],
      [-0.209, 0.111, 0.124],
      [0.034, 0.106, 0.121],
    ]);
    for (let j = 0; j < 4; j++)
      plates(-0.285 + j * 0.062, 0.117 - 0.002 * j, 0.138 - 0.002 * j, 0.06, enemy ? 10 : 14, iron, !j);
    const calf = part('calf' + s, thigh, 0, -0.417);
    loft(cloth, [
      [-0.39, 0.047, 0.06],
      [-0.17, 0.071, 0.076],
      [-0.062, 0.065, 0.071],
      [0.03, 0.064, 0.063],
    ]);
    loft(hide, [
      [-0.389, 0.061, 0.066],
      [-0.312, 0.062, 0.062],
      [-0.16, 0.078, 0.091],
      [-0.097, 0.077, 0.083],
    ]);
    band(leather, -0.121, 0.082, 0.026, 0.09);
    band(edge, -0.137, 0.082, 0.009, 0.091);
    band(leather, -0.314, 0.065, 0.03, 0.067);
    const foot = part('foot' + s, calf, 0, -0.407);
    loft(
      hide,
      [
        [-0.081, 0.071, 0.145, 0.058],
        [-0.047, 0.069, 0.136, 0.058],
        [-0.028, 0.062, 0.126, 0.045],
        [0.03, 0.057, 0.072],
      ],
      0.77,
    );
    loft(
      black,
      [
        [-0.104, 0.062, 0.139, 0.05],
        [-0.081, 0.07, 0.148, 0.056],
      ],
      0.67,
    );
    ball(hide, 0, -0.041, 0.171, 0.051, 0.029, 0.045, -0.36);
  }
  part('weapon', root);
  const offset = enemy ? -0.84 : -0.76,
    tip = enemy ? 1.86 : 2.25;
  band(0x884029, (offset + tip - 0.273) * 0.5, 0.022, tip - 0.273 - offset, 0.022);
  band(black, offset + 0.066, 0.025, 0.135, 0.025);
  for (let y of [offset + 0.125, tip - 0.38, tip - 0.28, -0.23, 0.26]) band(edge, y, 0.026, 0.028, 0.026);
  band(hide, 0, 0.023, 0.43, 0.023);
  loft(
    0xcbd8dc,
    [
      [tip - 0.29, 0.018, 0.018],
      [tip - 0.213, 0.051, 0.021],
      [tip - 0.18, 0.048, 0.018],
      [tip, 0.001, 0.001],
    ],
    1,
    4,
  );
  line(
    0x637582,
    0.005,
    [
      [0, tip - 0.28, 0.018],
      [0, tip - 0.18, 0.019],
      [0, tip - 0.019, 0.002],
    ],
    4,
  );
  band(iron, tip - 0.31, 0.028, 0.087, 0.028);
  if (!enemy)
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6;
      line(i % 2 ? silk : robe, 0.012, [
        [0.022 * cos(a), tip - 0.33, 0.022 * sin(a)],
        [0.061 * cos(a), tip - 0.432, 0.06 * sin(a)],
        [0.071 * cos(a) + 0.03, tip - 0.561 - i * 0.015, 0.077 * sin(a)],
      ]);
    }
  if (!enemy) {
    part('mallet', root);
    band(0x995330, 0.17, 0.022, 0.555, 0.022);
    band(edge, 0.37, 0.027, 0.042, 0.027);
    ball(0x92251d, 0, 0.434, 0, 0.079, 0.085, 0.079);
  }
  for (const { p, n, c, i, bone, uv, mat } of batches) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    geo.setIndex(i);
    if (uv) geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    const mesh = new T.Mesh(geo, mat || armor);
    mesh.castShadow = mesh.receiveShadow = true;
    bone.add(mesh);
  }
  return root;
}
function aging(head) {
  const mesh = head.children.find((node) => node.isMesh);
  const original = mesh.geometry;
  // All future changes are in place, so the planar shadow shares this geometry.
  const { position, color } = (mesh.geometry = original.clone()).attributes;
  const base = original.attributes;
  const silver = new T.Color(0xe4dfcf);
  let current;
  return function setAge(years) {
    years = clamp(Math.floor(years), 16, 70);
    if (current === years) return;
    current = years;
    const maturity = ease((years - 18) / 13);
    const beard = ease((years - 21) / 16);
    const elder = ease((years - 39) / 30);
    const creases = ease((years - 37) / 26);
    const gray = ease((years - 38) / 31) ** 2;
    for (const [part, start, end] of head.userData.faceParts) {
      for (let i = start; i < end; i++) {
        const x = base.position.getX(i),
          y = base.position.getY(i),
          z = base.position.getZ(i);
        const r = base.color.getX(i),
          g = base.color.getY(i),
          b = base.color.getZ(i);
        if (part === 'skin') {
          const tone = 1.09 - 0.09 * maturity - 0.12 * elder;
          color.setXYZ(i, r * tone, g * tone, b * tone);
          continue;
        }
        if (part === 'creases') {
          position.setZ(i, z - 0.006 * (1 - creases) ** 2);
          continue;
        }
        if (part === 'moustache') {
          position.setXYZ(i, x * maturity, mix(0.033, y, maturity), mix(0.095, z, maturity));
        } else if (part === 'beard') {
          const tip = clamp((-0.006 - y) / 0.036);
          const length = 0.014 * beard + 0.027 * elder;
          position.setXYZ(
            i,
            x * beard,
            mix(-0.006, y - tip * length, beard),
            mix(0.077, z + 0.005 + tip * (0.023 + length * 0.62), beard),
          );
        }
        const shade = (0.91 + base.normal.getY(i) * 0.12) * (0.86 + 0.14 * cos(437 * x + 43 * y));
        const frost = part === 'brow' ? gray * 0.83 : gray;
        color.setXYZ(
          i,
          mix(r, silver.r * shade, frost),
          mix(g, silver.g * shade, frost),
          mix(b, silver.b * shade, frost),
        );
      }
    }
    color.needsUpdate = position.needsUpdate = true;
  };
}
export function createWarrior(enemy = false, variant = 0) {
  const v = enemy ? 1 + (Math.abs(variant | 0) % 3) : 0;
  if (!cache.has(v)) cache.set(v, sculpt(v));
  const root = cache.get(v).clone(true);
  const bone = (name) => root.getObjectByName(name);
  const hips = bone('hips'),
    body = bone('body'),
    head = bone('head'),
    cape = bone('mantle'),
    staff = bone('weapon');
  const sides = [-1, 1].map((s) => ({
    s,
    arm: bone('arm' + s),
    fore: bone('fore' + s),
    thigh: bone('thigh' + s),
    calf: bone('calf' + s),
    foot: bone('foot' + s),
  }));
  const mallet = bone('mallet');
  const joints = [];
  root.traverse((node) => {
    if (node !== root && node.isGroup && node !== staff && node !== mallet)
      joints.push({ node, q: new T.Quaternion(), p: new T.Vector3() });
  });
  const down = new T.Vector3(0, -1, 0),
    target = new T.Vector3(),
    shoulder = new T.Vector3(),
    dir = new T.Vector3();
  const pole = new T.Vector3(),
    elbow = new T.Vector3(),
    temp = new T.Quaternion(),
    torso = new T.Quaternion(),
    rest = new T.Quaternion();
  const grip = new T.Vector3(),
    staffTarget = new T.Quaternion(),
    euler = new T.Euler();
  const arms = enemy ? null : createArms(root, staff), leftGrip = new T.Vector3();
  let previous = '',
    duration = 0,
    clock = 0,
    age = 0,
    slide = 0,
    previousSlide = 0;
  // Solve each arm directly to a grip (and keep the spear on that grip through pose changes).
  function armTo({ s, arm, fore }, x, y, z, seat, whistle = 0, pull = 0) {
    if (seat) {
      // The nearer hand grips the withers, the other braces the back of the pad.
      const { side, u, turn } = seat;
      const front = s === side;
      const reach =
        ease((u - 0.015) / 0.22) * (1 - ease((u - (front ? 0.72 : 0.51)) / (front ? 0.26 : 0.31)));
      const dx = side * (front ? 0.175 : 0.226) - seat.x,
        dz = (front ? 0.245 : -0.257) - seat.z;
      x = mix(x, cos(turn) * dx - sin(turn) * dz, reach);
      y = mix(y, seat.saddle * (1 - seat.lift) + (front ? 0.064 : 0.012), reach);
      z = mix(z, sin(turn) * dx + cos(turn) * dz, reach);
    }
    shoulder
      .copy(arm.position)
      .applyQuaternion(body.quaternion)
      .add(body.position)
      .applyQuaternion(hips.quaternion)
      .add(hips.position);
    dir.set(x, y, z).sub(shoulder);
    const length = clamp(dir.length(), 0.13, 0.597);
    dir.normalize();
    // Lift the elbow in front of the breastplate as the hand nears the mouth.
    pole.set(0.94 * s + 0.32 * whistle, -0.84 - 1.33 * whistle + .55*pull, -0.82 + 1.71 * whistle - .54*pull);
    pole.addScaledVector(dir, -dir.dot(pole)).normalize();
    const a = (length * length + 0.292 ** 2 - 0.31 ** 2) / (2 * length),
      b = Math.sqrt(Math.max(0.0001, 0.292 ** 2 - a * a));
    elbow.copy(dir).multiplyScalar(a).addScaledVector(pole, b);
    dir.multiplyScalar(length).sub(elbow).normalize();
    temp.setFromUnitVectors(down, elbow.normalize());
    arm.quaternion.copy(torso).invert().multiply(temp);
    fore.quaternion.setFromUnitVectors(down, dir.applyQuaternion(temp.invert()));
  }
  // The free heel is swept behind the rider, well above the croup, before
  // dropping on the far flank. The planted leg springs off the ground.
  const arc = new T.CatmullRomCurve3(
    [
      [-0.03, -0.69, -0.055],
      [-0.025, -0.71, -0.21],
      [0.13, -0.55, -0.47],
      [0.26, -0.17, -0.67],
      [0.18, 0.12, -0.72],
      [-0.15, 0.11, -0.67],
      [-0.393, -0.145, -0.505],
      [-0.404, -0.49, -0.14],
      [-0.31, -0.596, 0.107],
    ].map((p) => new T.Vector3(...p)),
  );
  const kneeDirection = new T.Vector3(),
    upperLeg = new T.Quaternion(),
    lowerLeg = new T.Quaternion();
  function seatLeg({ s, thigh, calf, foot }, seat, hipY) {
    const { u, lift, side, turn } = seat;
    const power = ease(u / 0.19) * (1 - ease((u - 0.86) / 0.14));
    if (!power) return;
    const swing = s !== side;
    const sweep = swing ? ease((u - 0.31) / 0.24) * (1 - ease((u - 0.7) / 0.23)) : 0;
    if (swing) {
      arc.getPoint(clamp((u - 0.28) / 0.68), target);
      target.y = mix(0.104 - hipY, target.y, ease((u - 0.23) / 0.06));
      const x = target.x * side,
        z = target.z;
      target.set(cos(turn) * x - sin(turn) * z, target.y, sin(turn) * x + cos(turn) * z);
    } else {
      const rise = seat.saddle * lift;
      target.set(
        s * mix(0.032, 0.313, lift),
        mix(0.104, seat.saddle - 0.49, lift) - rise - hipY,
        mix(0.056 * s, 0.107, lift),
      );
    }
    // Two fixed-length links, with an outward and lifting knee on the swing side.
    const length = clamp(target.length(), 0.16, 0.822);
    dir.copy(target).normalize();
    pole.set(s * (0.45 + 0.41 * sweep), 0.98 * sweep, 1 - 0.85 * sweep);
    pole.addScaledVector(dir, -dir.dot(pole)).normalize();
    const projection = (length ** 2 + 0.417 ** 2 - 0.407 ** 2) / (2 * length);
    kneeDirection
      .copy(dir)
      .multiplyScalar(projection)
      .addScaledVector(pole, Math.sqrt(Math.max(0, 0.417 ** 2 - projection ** 2)));
    dir.multiplyScalar(length).sub(kneeDirection).normalize();
    upperLeg.setFromUnitVectors(down, kneeDirection.normalize());
    lowerLeg.setFromUnitVectors(down, dir);
    thigh.quaternion.slerp(upperLeg, power);
    calf.quaternion.slerp(temp.copy(upperLeg).invert().multiply(lowerLeg), power);
    temp.setFromEuler(
      euler.set(0.19 * lift - 0.4 * sweep, s * (0.075 + 0.1 * lift), -s * (0.04 + 0.24 * sweep)),
    );
    foot.quaternion.slerp(lowerLeg.invert().multiply(temp), power);
  }
  function pose(
    mode = 'idle', elapsed = 0, speed = 0, phase = 0, dt = 1 / 60,
    riding = false, item, seat, callTime = -1, dueling = false, power = 0,
    gear = null, pitchAim = 0, now = 0,
  ) {
    const t = elapsed;
    const mounted = seat ? seat.lift : Number(riding);
    const support = seat ? ease(seat.u / 0.25) * (1 - ease((seat.u - 0.64) / 0.31)) : 0;
    const winding = mode === 'windup',
      sweeping = mode === 'sweep',
      attack = mode === 'thrust',
      dash = mode === 'charge',
      dead = mode === 'dead',
      guard = mode === 'guard';
    const kind = dueling || dash || seat || mode === 'drum' || mode === 'reach' ? 'spear' : gear?.kind || 'spear';
    const aimed = mode === 'aim' ? 1 : 0;
    const draw = gear?.draw ? .3 + .7 * gear.draw.power : 0;
    const sinceShot = gear ? now-gear.fired : 10;
    const kick = 1-ease(sinceShot/.17);
    // The drawing hand follows the released string back past the cheek,
    // then eases forward to nock again. The bow arm stays extended.
    const loose = kind==='bow' && aimed && !draw && sinceShot<.35;
    const follow = loose ? 1-ease((sinceShot-.095)/.255) : 0;
    const pull = kind==='bow' ? draw || follow*(.3+.7*(gear?.lastPower||0)) : 0;
    const flick = loose ? ease(sinceShot/.068)*follow : 0;
    const loading = kind==='crossbow' && gear.reload ? sin(PI*clamp((gear.reload-now)/reloadTime)) : 0;
    const key = kind + mode + (!seat && riding ? '+' : '');
    if (key !== previous) {
      duration =
        previous === ''
          ? 0
          : previous.endsWith('+') !== !!riding
            ? 0.32
            : dead
              ? 0.085
              : sweeping
                ? sweepStart
                : attack || mode === 'hit'
                  ? 0.074
                  : dash
                    ? 0.2
                    : 0.164;
      previous = key;
      age = 0;
      previousSlide = slide;
      rest.copy(staff.quaternion);
      for (const { node, q, p } of joints) {
        q.copy(node.quaternion);
        p.copy(node.position);
      }
    }
    age += dt;
    clock += dt;
    const weight = duration ? ease(age / duration) : 1;
    const breath = sin(clock * 2.8 + v * 0.67);
    const whistle =
      callTime >= 0 && callTime < 1.03 && !enemy && !riding && !seat &&
      (mode === 'idle' || mode === 'walk' || mode === 'run' || mode === 'jump')
        ? ease(callTime / 0.33) * (1 - ease((callTime - 0.65) / 0.38))
        : 0;
    const effort = attack ? ease((t - 0.077) / 0.186) * (1 - ease((t - 0.341) / 0.289)) : 0;
    const windup = attack ? ease(t / 0.093) * (1 - ease((t - 0.108) / 0.104)) : 0;
    const strike = dash ? 1 : effort;
    // The rider coils over the right hip. Shoulders lead the blade, then the
    // arm follows through and the shaft rises before coming back to rest.
    const recoverAt = sweepEnd + 0.02;
    const sweep = winding ? 1 : sweeping ? 1 - ease((t - recoverAt) / (sweepDuration - recoverAt)) : 0;
    const load = winding ? power : sweeping ? mix(power, 1, ease(t / sweepStart)) : 0;
    const yaw = sweep ? sweepYaw(winding ? 0 : t) + (1 - load) * 0.36 : 0;
    const clearance = mounted && sweep ? 1 - ease((Math.abs(yaw - 0.43) - 0.23) / 0.63) : 0;
    const drive = sweeping ? ease((t - sweepStart + 0.06) / (sweepEnd - sweepStart)) : 0;
    const push = sweeping ? sweep * sin(PI * drive) : 0;
    const coil = sweep * mix(-0.48 - 0.33 * load, 0.72 + 0.16 * power, drive);
    const brace = sweep * (0.68 + 0.32 * power);
    const recoil = mode === 'hit' ? ease(t / 0.092) * (1 - ease((t - 0.113) / 0.24)) : 0;
    const slump = dead ? ease(t / 0.545) : 0;
    const grounded = dead ? ease((t - 0.282) / 0.43) : 0;
    const drumming = mode === 'drum';
    const reach = drumming
      ? ease(t / 0.32) * (1 - ease((t - 0.98) / 0.35))
      : mode === 'reach'
        ? ease(t / 0.38) * (1 - ease((t - 0.65) / 0.46))
        : 0;
    const beat = drumming
      ? Math.max(
          ...[0.43, 0.72, 0.95].map((at) => ease((t - at + 0.13) / 0.13) * (1 - ease((t - at) / 0.11))),
        )
      : 0;
    const crouch = item === 'supply' || item === 'well' || item === 'wagon' || item === 'tent' ? reach : 0;
    const block = guard ? 1 : 0;
    const gait = !dead && !riding && mode !== 'jump' ? clamp(Math.abs(speed) / 1.75) : 0;
    const run = mode === 'run' || Math.abs(speed) > 3.54;
    const stride = gait * (1 - 0.7 * strike);
    const fast = clamp(Math.abs(speed) / 9);
    const charge = dash ? 1 : 0;
    const bob = mounted ? 0.037 * fast * sin(phase) : -0.032 * stride * cos(phase * 2);
    const hipY = seat
      ? mix(0.916, 0.107, mounted) - 0.12 * seat.load + 0.115 * seat.vault
      : mounted
        ? 0.107 + bob
        : 0.916 +
          bob -
          0.043 * stride -
          0.073 * strike -
          0.069 * brace -
          0.036 * block -
          0.11 * reach -
          0.049 * recoil -
          0.788 * slump -
          0.14 * crouch;
    hips.position.set(
      0.018 * sin(phase) * stride,
      hipY,
      -0.043 * mounted + 0.108 * strike * (1 - mounted) - 0.105 * slump,
    );
    hips.rotation.set(0, -0.065 * cos(phase) * stride, 0);
    const lean =
      mix(0.045 + stride * (run ? 0.18 : 0.054), 0.083 + 0.174 * fast, mounted) +
      support * 0.34 +
      (seat?.vault || 0) * 0.29 +
      0.21 * strike -
      0.063 * windup -
      0.052 * sweep +
      0.135 * push -
      0.271 * recoil +
      0.36 * reach +
      0.085 * block -
      1.58 * grounded +
      0.14 * slump * (1 - grounded);
    const twist =
      0.26 * strike - 0.216 * windup + 0.13 * stride * cos(phase) + 0.055 * breath - 0.17 * recoil + coil
      - (kind==='bow' ? .41*aimed + .44*pull + .08*flick : 0);
    body.rotation.set(
      lean,
      twist,
      0.063 * recoil -
        0.085 * coil -
        0.088 * strike +
        0.09 * grounded +
        0.015 * sin(phase) * stride +
        (seat?.side || 0) * support * 0.26,
    );
    head.rotation.set(
      -0.63 * lean * (1 - grounded) + 0.14 * grounded + 0.09 * recoil + 0.016 * breath + 0.075 * whistle,
      -0.69 * twist + 0.045 * breath + 0.11 * whistle,
      grounded * 0.3,
    );
    if (cape) {
      // Subtract the torso pitch so the hem trails the rider, even in a charge.
      const flutter = 0.089 * sin(phase + 0.55) * fast + 0.043 * sin(clock * 3.1);
      cape.rotation.set(
        0.24 + fast * (mounted ? 0.57 : 1.03) + mounted * 0.47 + flutter - lean,
        0.074 * sin(clock * 3.4 + phase * 0.31) - 0.43 * coil,
        0.096 * sin(clock * 3.4 + phase * 0.56) - 0.19 * push,
      );
    }
    torso.multiplyQuaternions(hips.quaternion, body.quaternion);
    for (const limb of sides) {
      const { s, thigh, calf, foot } = limb;
      if (mounted >= 0.5) {
        dir.set(0.294 * s, -0.204, 0.213).normalize();
        thigh.quaternion.setFromUnitVectors(down, dir);
        temp.setFromUnitVectors(
          down,
          dir.set(0.021 * s, -0.393, -0.105 + 0.076 * sin(phase) * fast).normalize(),
        );
        calf.quaternion.copy(thigh.quaternion).invert().multiply(temp);
        foot.quaternion
          .copy(temp)
          .invert()
          .multiply(temp.setFromEuler(euler.set(0.19, s * 0.18, -s * 0.037)));
      } else {
        const motion = phase + (s < 0 ? PI : 0),
          front = cos(motion);
        // During stance the ankle moves back by the distance the body travelled.
        // Toe-off, knee lift and the return swing occupy the rest of the cycle.
        const u = motion / TAU - Math.floor(motion / TAU),
          stance = run ? 0.315 : 0.5;
        const travel = run ? 2.34 : 1.4,
          span = travel * stance;
        const swing = clamp((u - stance) / (1 - stance));
        const up = sin(PI * swing) * stride;
        const footZ = u < stance ? span * 0.5 - u * travel : span * (ease(swing) - 0.5);
        let z = s * 0.056 * (1 - stride) + s * (0.22 * strike + 0.098 * block) + footZ * stride;
        z += s * 0.126 * brace * (1 - stride);
        let ankle = 0.104 + (run ? 0.267 : 0.16) * up;
        let pitch = up * ((run ? 0.94 : 0.62) * (1 - swing) - 0.35 * swing);
        if (mode === 'jump') {
          z = s * 0.242;
          ankle = s === 1 ? 0.428 : 0.247;
          pitch = s === 1 ? 0.11 : 0.59;
        }
        if (dead) {
          z = mix(z, 0.723 - s * 0.052, slump);
          ankle = 0.104 + 0.135 * slump * (1 - grounded) + 0.039 * grounded;
          pitch = -1.36 * grounded;
        }
        const drop = hipY - ankle;
        const knee = Math.acos(
          clamp((z * z + drop * drop - 0.407 ** 2 - 0.417 ** 2) / (2 * 0.407 * 0.417), -0.9999, 0.9999),
        );
        const hip = -Math.atan2(z, drop) - Math.atan2(0.407 * sin(knee), 0.417 + 0.407 * cos(knee));
        const spread = s * (0.039 + 0.08 * strike + 0.15 * block + 0.22 * slump + 0.135 * brace * (1 - stride));
        thigh.rotation.set(hip, s * 0.075, spread, 'ZXY');
        calf.rotation.set(knee, 0, 0);
        foot.rotation.set(pitch - hip - knee, s * 0.023, -spread);
      }
      if (seat) seatLeg(limb, seat, hipY);
      if (dead) {
        armTo(
          limb,
          s * (0.36 + 0.124 * slump),
          mix(0.95, 0.064, slump),
          mix(0.27, -0.22 + s * 0.1, grounded),
        );
      } else if (!whistle && (kind === 'bow' || kind === 'crossbow')) {
        const bow = kind === 'bow', lift = aimed * ((bow ? .31 : .14) - .22 * sin(pitchAim));
        if (s === -1) {
          armTo(limb, bow ? -.195-.085*flick : -.215, hipY+.209+lift+.044*kick,
            bow ? .36 + aimed*.08 - .345*pull - .225*flick : .26-.088*kick, seat,0,pull);
        } else {
          armTo(limb, bow ? .22-.431*aimed : .035-.13*loading,
            hipY + .195 + lift - .32*sin(pitchAim)*aimed + .215*loading + .064*kick,
            bow ? .36+.24*aimed-.049*kick : .567-.245*loading, seat);
        }
      } else if (kind === 'sword' && s === 1 && !whistle) {
        armTo(limb,.374-.285*block,hipY+.23+.165*block,.29+.29*block,seat);
      } else if (s === -1) {
        const x = mix(-0.368 - 0.019 * strike + 0.08 * block, -0.476 - 0.014 * charge, mounted);
        const y = hipY + 0.251 + 0.126 * strike + 0.05 * block + 0.064 * recoil + 0.015 * breath;
        const z = 0.193 + 0.504 * strike - 0.406 * windup + 0.12 * stride * cos(phase) + 0.089 * block;
        if (sweep) {
          // Keep the butt to the right of the breastplate. Lift the grip as
          // the shaft passes over the horse's ears, dropping on either flank.
          const radius = 0.48 + 0.11 * push - 0.11 * drive + 0.06 * power;
          const side = 0.32 + 0.09 * drive;
          armTo(
            limb,
            mix(x, radius * sin(yaw) - side * cos(yaw), sweep),
            mix(y, hipY + 0.36 + 0.06 * load + 0.025 * push + 0.268 * clearance, sweep),
            mix(z, radius * cos(yaw) + side * sin(yaw), sweep),
            seat,
          );
        } else armTo(limb, x, y, z, seat);
      } else {
        const x = mix(0.266 - 0.325 * strike - 0.277 * block - 0.12 * reach, 0.054, mounted);
        const y =
          hipY +
          (mounted
            ? 0.195
            : -0.104 + 0.304 * stride + 0.312 * block + 0.446 * strike + 0.235 * reach + 0.183 * recoil);
        const z = mounted
          ? 0.439 + 0.136 * strike
          : 0.108 + stride * (0.11 - 0.29 * cos(phase)) + 0.511 * strike + 0.32 * block + 0.41 * reach;
        const raise = drumming ? 0.23 - 0.084 * beat : item === 'rack' || item === 'hone' || item === 'fire' ? 0.31 : 0;
        if (sweep) {
          // Tuck the free hand inside the arc or keep it on the reins.
          armTo(
            limb,
            mix(x, mounted ? 0.075 : 0.34, sweep),
            mix(y, hipY + (mounted ? 0.184 : 0.185 + 0.062 * (1 - drive)), sweep),
            mix(z, mounted ? 0.395 : 0.27 - 0.42 * drive, sweep),
            seat,
          );
        } else if (whistle) {
          // Track the mouth in the animated head frame, even at a run.
          target
            .set(0.038, 0.014, 0.163)
            .applyQuaternion(head.quaternion)
            .add(head.position)
            .applyQuaternion(body.quaternion)
            .add(body.position)
            .applyQuaternion(hips.quaternion)
            .add(hips.position);
          const lift = 4 * whistle * (1 - whistle);
          const swing = mix(z, 0.12, whistle * (2 - whistle) * stride);
          armTo(
            limb,
            mix(x, target.x, whistle) + 0.04 * lift,
            mix(y, target.y, whistle),
            mix(swing, target.z, whistle) + (0.15 - 0.084 * stride) * lift,
            seat,
            whistle,
          );
        } else armTo(limb, x, y + reach * raise, z + 0.12 * beat + 0.12 * reach * (1 - Number(drumming)), seat);
      }
    }
    if (weight < 1) {
      for (const { node, q, p } of joints) {
        node.position.lerp(p, 1 - weight);
        node.quaternion.slerp(q, 1 - weight);
      }
    }
    if (mallet) {
      const size = drumming ? ease((t - 0.035) / 0.22) * (1 - ease((t - 1.06) / 0.23)) : 0;
      mallet.children[0].visible = size > 0;
      mallet.scale.setScalar(size);
      if (size) {
        const left = sides[1];
        mallet.position
          .set(0, -0.31, 0)
          .applyQuaternion(left.fore.quaternion)
          .add(left.fore.position)
          .applyQuaternion(left.arm.quaternion)
          .add(left.arm.position)
          .applyQuaternion(body.quaternion)
          .add(body.position)
          .applyQuaternion(hips.quaternion)
          .add(hips.position);
        mallet.rotation.set(0.26 + 1.14 * beat, -0.19, 0, 'YXZ');
      }
    }
    const right = sides[0];
    grip
      .set(0, -0.31, 0)
      .applyQuaternion(right.fore.quaternion)
      .add(right.fore.position)
      .applyQuaternion(right.arm.quaternion)
      .add(right.arm.position)
      .applyQuaternion(body.quaternion)
      .add(body.position)
      .applyQuaternion(hips.quaternion)
      .add(hips.position);
    const ready = enemy ? 0.69 : 0.385;
    let pitch = ready + 0.12 * stride + 0.027 * breath + mounted * 0.28;
    pitch = mix(pitch, PI / 2 + (mounted ? 0.372 : 0.085), strike);
    pitch = mix(pitch, kind === 'sword' ? .55 : 1.488, block);
    pitch = mix(pitch, 0.2, support);
    let tilt = 0.114 - 0.038 * stride + 0.023 * sin(clock * 3);
    tilt = mix(tilt, mounted ? -0.057 : -0.164, strike);
    tilt = mix(tilt, kind === 'sword' ? .32 : -1.22, block);
    if (dueling) {
      pitch = mix(pitch, 1.495, strike);
      tilt = mix(tilt, 0.484, strike);
      pitch = mix(pitch, 1.18, block);
      tilt = mix(tilt, 0.58, block);
    }
    if (seat) tilt = mix(tilt, seat.side * 0.27, support);
    const drop = dead ? ease((t - 0.08) / 0.52) : 0;
    staffTarget.setFromEuler(euler.set(mix(pitch, PI / 2, drop), -0.226 * drop, mix(tilt, 0, drop), 'YXZ'));
    if (sweep) {
      const slope = mounted ? 0.206 - 0.038 * clearance : 0.054;
      temp.setFromEuler(euler.set(PI / 2 + slope - 0.14 * (1 - load), yaw, 0, 'YXZ'));
      staffTarget.slerp(temp, sweep);
    }
    staff.position.copy(grip);
    if (dead) {
      staff.position.y = mix(grip.y, 0.047, drop);
      staff.position.x -= 0.152 * drop;
    }
    staff.quaternion.copy(rest).slerp(staffTarget, weight);
    slide = mix(previousSlide, mounted * 0.295 * strike + sweep * (0.19 + 0.15 * power), weight);
    if (slide > 0) staff.position.add(dir.set(0, slide, 0).applyQuaternion(staff.quaternion));
    if (arms) {
      if (kind !== 'spear') {
        const l = sides[1];
        leftGrip.set(0,-.31,0).applyQuaternion(l.fore.quaternion).add(l.fore.position)
          .applyQuaternion(l.arm.quaternion).add(l.arm.position)
          .applyQuaternion(body.quaternion).add(body.position)
          .applyQuaternion(hips.quaternion).add(hips.position);
      }
      arms.pose(kind,leftGrip,grip,block,pitchAim,draw,aimed,kick,loading,sinceShot);
    }
  }
  pose();
  if (enemy) return { root, pose };
  const setAge = aging(head);
  setAge(16);
  return { root, pose, setAge, staff, arms };
}
