import * as T from 'three';
import { rammedEarth, fieldstone, woodGrain } from './finishes.js';

const { sin, cos, abs, PI, max, min, round } = Math;
const Q = PI * 0.5,
  sides = [-1, 1];

// Coordinates are in meters. Each section is batched by finish at construction.
// Rammed earth, roof and timber textures have a constant scale across buildings.
export function createFort(parent) {
  let seed = 78211;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function texture(w, h, fn, grit = 0) {
    const el = document.createElement('canvas');
    el.width = w;
    el.height = h;
    const c = el.getContext('2d');
    fn(c, w, h);
    if (grit) {
      const img = c.getImageData(0, 0, w, h),
        p = img.data;
      for (let i = 0; i < p.length; i += 4) {
        const d = (random() + random() - 1) * grit;
        p[i] += d;
        p[i + 1] += d;
        p[i + 2] += d;
      }
      c.putImageData(img, 0, 0);
    }
    const tex = new T.CanvasTexture(el);
    tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }

  const clay = rammedEarth(),
    rock = fieldstone(),
    wood = woodGrain();
  const earth = clay.map,
    stone = rock.map,
    timber = wood.map;
  const normals = new Map([
    [earth, clay.normalMap],
    [stone, rock.normalMap],
    [timber, wood.normalMap],
  ]);
  const roofTex = texture(
    512,
    512,
    (c, w, h) => {
      c.fillStyle = '#444746';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 12; i++)
        for (let j = 0; j < 9; j++) {
          let x = (i * w) / 12,
            y = (j * h) / 9;
          let g = c.createLinearGradient(x, 0, x + w / 12, 0);
          for (let [f, col] of [
            [0, '#303236'],
            [0.17, '#757977'],
            [0.27, '#7a7c78'],
            [0.45, '#3c3b3b'],
            [0.5, '#252727'],
            [0.74, '#46464a'],
            [1, '#585855'],
          ])
            g.addColorStop(f, col);
          c.fillStyle = g;
          c.fillRect(x, y, 43.5, 57.5);
          c.fillStyle = 'rgba(255,235,205,' + random() * 0.092 + ')';
          c.fillRect(x, y, 43, 57.5);
          c.fillStyle = '#10161b8f';
          c.fillRect(x, y, 43, 4);
          c.fillStyle = '#d3c1a470';
          c.fillRect(x + 3, y + 55, 14, 2);
        }
    },
    14,
  );
  function embroidered(c, w, h, isBanner) {
    c.fillStyle = isBanner ? '#271d20' : '#281916';
    c.fillRect(0, 0, w, h);
    let edge = isBanner ? 20 : 8;
    c.fillStyle = isBanner ? '#ab2117' : '#642714';
    c.fillRect(edge, edge, w - 2 * edge, h - 2 * edge);
    c.strokeStyle = '#f3bf65';
    c.fillStyle = '#f7ca72';
    c.lineWidth = 4;
    c.strokeRect(edge + 9, edge + 9, w - 2 * edge - 18, h - 2 * edge - 18);
    const y = isBanner ? 304 : h / 2,
      x = w / 2;
    for (const r of [w * 0.39, w * 0.369]) {
      c.beginPath();
      c.arc(x, y, r, 0, PI * 2);
      c.stroke();
    }
    c.font = 'bold ' + round(w * 0.55) + 'px "STKaiti", "KaiTi", "Microsoft YaHei", serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('漢', x, y + 5);
    if (isBanner) {
      for (let i = 0; i < 7; i++) {
        c.lineWidth = i % 2 ? 3 : 5;
        let y = 524 + i * 24;
        c.beginPath();
        c.moveTo(34, y);
        c.lineTo(192, y + 60);
        c.lineTo(350, y);
        c.stroke();
      }
      for (let j = 0; j < 2; j++) {
        const y = j ? 824 : 88;
        for (let i = 0; i < 5; i++) {
          c.strokeStyle = '#ffd785';
          c.lineWidth = 5;
          c.beginPath();
          c.moveTo(47 + i * 60, y + 18);
          c.lineTo(47 + i * 60, y - 17);
          c.lineTo(84 + i * 60, y - 17);
          c.lineTo(84 + i * 60, y + 6);
          c.lineTo(67 + i * 60, y + 6);
          c.stroke();
        }
      }
    }
  }
  const flag = texture(384, 928, (c, w, h) => embroidered(c, w, h, true), 11);
  const seal = texture(384, 384, (c, w, h) => embroidered(c, w, h, false), 8);
  // Paired cloud scrolls painted on the lacquered lintel.
  const frieze = texture(
    512,
    128,
    (c, w, h) => {
      c.fillStyle = '#6c241a';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#361c1b';
      c.fillRect(0, 10, w, 108);
      c.fillStyle = '#8e311c';
      c.fillRect(0, 15, w, 98);
      for (const side of sides) {
        c.save();
        c.translate(256, 64);
        c.scale(side, 1);
        c.lineJoin = 'round';
        c.lineCap = 'round';
        const curve = new Path2D(
          'M 46 0 C 92 -42 137 -52 152 -25 C 167 1 135 19 119 0 Q 111 -11 130 -15 M 54 9 C 102 -17 128 62 183 25 C 212 6 179 -20 164 0 M 180 -31 Q 212 -28 239 0 Q 226 22 206 32',
        );
        c.lineWidth = 14;
        c.strokeStyle = '#652014';
        c.stroke(curve);
        c.lineWidth = 6;
        c.strokeStyle = '#dfa556';
        c.stroke(curve);
        for (const x of [0, 256]) {
          c.save();
          c.translate(x, 0);
          c.rotate(PI / 4);
          c.fillStyle = '#e9b05f';
          c.fillRect(-27, -27, 54, 54);
          c.fillStyle = '#361f1c';
          c.fillRect(-20, -20, 40, 40);
          c.fillStyle = '#d47636';
          c.fillRect(-10, -10, 20, 20);
          c.restore();
        }
        c.restore();
      }
    },
    16,
  );
  const lacquer = 0x9a3823,
    gold = 0xe7ac53,
    beam = 0x643722,
    dark = 0x3e2822,
    iron = 0x353434,
    tile = 0x4e4a44,
    pine = 0x93623f,
    plaster = 0xffeee1;
  const cache = new Map(),
    palette = new Map();
  let sets;
  function finish() {
    for (const [texture, b] of sets) {
      if (!cache.has(texture))
        cache.set(
          texture,
          new T.MeshStandardMaterial({
            map: texture,
            normalMap: normals.get(texture) ?? null,
            vertexColors: true,
            side: T.DoubleSide,
            roughness: texture === roofTex ? 0.68 : 0.94,
          }),
        );
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(b.v, 3));
      geo.setAttribute('color', new T.Float32BufferAttribute(b.c, 3));
      geo.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2));
      geo.setIndex(b.i);
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      const m = new T.Mesh(geo, cache.get(texture));
      m.receiveShadow = m.castShadow = true;
      m.name = 'Han fort';
      parent.add(m);
    }
  }
  let ox = 0,
    oz = 0,
    cy = 1,
    sy = 0;
  function origin(x, z, a = 0) {
    ox = x;
    oz = z;
    cy = cos(a);
    sy = sin(a);
  }
  const world = ([x, y, z]) => [ox + x * cy + z * sy, y, oz - x * sy + z * cy];
  const dist = (v, w) => Math.hypot(v[0] - w[0], v[1] - w[1], v[2] - w[2]);
  function face(a, b, c, d, col, tex = null, uv, shade = [1, 1, 1, 1]) {
    if (!sets.has(tex)) sets.set(tex, { v: [], c: [], u: [], i: [] });
    const mesh = sets.get(tex),
      n = mesh.v.length / 3;
    if (!palette.has(col)) palette.set(col, new T.Color(col));
    const tint = palette.get(col);
    for (let k = 0; k < 4; k++) {
      const pos = world([a, b, c, d][k]);
      mesh.v.push(...pos);
      mesh.c.push(tint.r * shade[k], tint.g * shade[k], tint.b * shade[k]);
    }
    if (!uv) {
      const w = dist(a, b) / (tex === earth ? 8.6 : tex === stone ? 1.63 : 2.28),
        h = dist(a, d) / (tex === earth ? 4.3 : tex === stone ? 1.63 : 0.76);
      const u = random(),
        v = random();
      if (tex === timber && h > 3 * w) uv = [u, v, u, v + w * 3, u + h / 3, v + w * 3, u + h / 3, v];
      else uv = [u, v, u + w, v, u + w, v + h, u, v + h];
    }
    mesh.u.push(...uv);
    mesh.i.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const flat = [0, 0, 1, 0, 1, 1, 0, 1];
  function block(x, y, z, w, h, d, col = beam, tex = timber, taper = 0, ao = 1) {
    const dims = (t) => [w / 2 - t, d / 2 - t];
    let [a, b] = dims(0),
      [c, e] = dims(taper),
      lo = y - h / 2,
      hi = y + h / 2;
    const p = [
        [x - a, lo, z + b],
        [x + a, lo, z + b],
        [x + a, lo, z - b],
        [x - a, lo, z - b],
      ],
      q = [
        [x - c, hi, z + e],
        [x + c, hi, z + e],
        [x + c, hi, z - e],
        [x - c, hi, z - e],
      ];
    for (let i = 0; i < 4; i++) {
      let j = (i + 1) % 4;
      if (tex === earth && h > 3.5 && dist(p[i], p[j]) > 2) facing(p[i], p[j], q[j], q[i], col, ao);
      else face(p[i], p[j], q[j], q[i], col, tex, null, [ao, ao, 1, 1]);
    }
    face(...q, col, tex);
    face(...p.reverse(), col, tex, null, [0.77, 0.77, 0.77, 0.77]);
  }
  function shaft(a, b, r, col, n = 6, r2 = r) {
    const axis = new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
    let i = new T.Vector3(0, 1, 0);
    if (abs(axis.y) > 0.95) i.set(1, 0, 0);
    i.cross(axis).normalize();
    const j = axis.clone().cross(i);
    const point = (v, s, k) =>
      [0, 1, 2].map((l) => v[l] + s * (cos(k) * i.getComponent(l) + sin(k) * j.getComponent(l)));
    for (let l = 0; l < n; l++) {
      const s = (2 * PI * l) / n,
        t = (2 * PI * (l + 1)) / n;
      face(point(a, r, s), point(a, r, t), point(b, r2, t), point(b, r2, s), col);
    }
  }
  function braces(x, y, z, dx, dy, dz, r, col = beam) {
    shaft([x, y, z], [x + dx, y + dy, z + dz], r, col, 4);
  }
  function roof(x, y, z, W, D, rise) {
    const w = W / 2,
      d = D / 2,
      r = max(0.2, w - d * 0.87);
    const point = (a, i, j) => {
      const s = i * 2 - 1,
        k = 1 - j;
      const h = y + rise * (0.49 * j + 0.51 * j * j) + 0.255 * k ** 2 * abs(s) ** 4;
      return [
        x + (a % 2 ? [0, 1, 0, -1][a] * (w * k + r * j) : s * (w * k + r * j)),
        h,
        z + (a % 2 ? s * d * k : [1, 0, -1, 0][a] * d * k),
      ];
    };
    for (let a = 0; a < 4; a++) {
      let cols = a % 2 ? 8 : 14;
      const U = (a % 2 ? D : W) / 2.28;
      for (let l = 0; l < cols; l++) {
        let b = l / cols,
          c = (l + 1) / cols;
        let s = point(a, b, 0),
          t = point(a, c, 0),
          sl = [s[0], s[1] - 0.17, s[2]],
          tl = [t[0], t[1] - 0.17, t[2]];
        face(sl, tl, t, s, iron);
        for (let j = 0; j < 5; j++) {
          const v = j / 5,
            u = (j + 1) / 5;
          const quad = [point(a, b, v), point(a, c, v), point(a, c, u), point(a, b, u)];
          face(...quad, 0xffffff, roofTex, [b * U, v * 2, c * U, v * 2, c * U, u * 2, b * U, u * 2]);
          const inner = quad.map(([x, y, z]) => [x, y - 0.17, z]);
          face(...inner, dark);
        }
      }
      if (a % 2 === 0)
        for (let side of [0, 1])
          for (let k = 0; k < 5; k++) {
            let p = point(a, side, k / 5),
              q = point(a, side, (k + 1) / 5);
            p[1] += 0.042;
            q[1] += 0.042;
            shaft(p, q, 0.095, tile, 6);
          }
      if (a % 2 === 0) {
        let count = round(W / 0.195);
        for (let k = 0; k < count; k++) {
          let p = point(a, (k + 0.5) / count, 0),
            side = a === 0 ? 1 : -1;
          const x = p[0],
            y = p[1],
            z = p[2];
          shaft([x, y - 0.046, z - 0.18 * side], [x, y - 0.046, z + 0.017 * side], 0.059, 0x53504b, 5);
          face(
            [x - 0.04, y - 0.087, z + 0.018 * side],
            [x + 0.04, y - 0.087, z + 0.018 * side],
            [x + 0.04, y - 0.009, z + 0.018 * side],
            [x - 0.04, y - 0.009, z + 0.018 * side],
            0x766d57,
          );
        }
      }
    }
    block(x, y + rise + 0.08, z, 2 * r + 0.6, 0.23, 0.25, tile, null);
    for (let i of sides) {
      const top = y + rise;
      block(x + i * (r + 0.16), top + 0.29, z, 0.29, 0.42, 0.3, iron, null, 0.048);
      shaft([x + i * (r + 0.2), top + 0.39, z], [x + i * (r + 0.53), top + 0.7, z], 0.12, tile, 6, 0.047);
    }
  }

  function banner(x, y, z, w, h, side = 1) {
    shaft([x - w * 0.66, y, z], [x + w * 0.66, y, z], 0.049, dark);
    for (let l of sides) block(x + w * l * 0.64, y, z, 0.11, 0.116, 0.116, gold, null);
    const point = (i, k) => {
      const u = i / 6,
        v = k / 18;
      return [
        x + w * (u - 0.5) + 0.055 * sin(v * 9) * v,
        y - h * v + 0.034 * sin(u * 6) * v,
        z + side * (0.09 * sin(u * 7 + v * 6) + 0.034 * cos(v * 23 + u * 7)) * v,
      ];
    };
    for (let i = 0; i < 6; i++)
      for (let k = 0; k < 18; k++) {
        let a = i / 6,
          b = (i + 1) / 6,
          c = 1 - k / 18,
          d = 1 - (k + 1) / 18;
        if (side < 0) {
          a = 1 - a;
          b = 1 - b;
        }
        face(point(i, k + 1), point(i + 1, k + 1), point(i + 1, k), point(i, k), 0xffffff, flag, [
          a,
          d,
          b,
          d,
          b,
          c,
          a,
          c,
        ]);
      }
    for (let i = 0; i < 5; i++) {
      let a = point((i + 0.5) * 1.2, 18);
      shaft(a, [a[0] + 0.032, a[1] - 0.19, a[2]], 0.044, i % 2 ? 0xc49547 : 0x88291d, 4, 0.009);
    }
  }
  // Dressed stones have an inset front, four chipped edges and recessed mortar.
  // Offset the second course so its joints fall between the blocks below.
  function footing(x, z, width, depth, wrap = false) {
    const colors = [0xb7a797, 0xc9b9a4, 0xc7b49f, 0xb6a798, 0xcebeaa, 0xb2a69f, 0xb7aba0];
    block(x, 0.372, z, width, 0.8, depth, 0x817368, stone, 0.018, 0.5);
    for (let axis = 0; axis <= Number(wrap); axis++) {
      const run = axis ? depth : width;
      const offset = (axis ? width : depth) * 0.5;
      for (const s of sides) {
        const pt = (u, y, f) =>
          axis ? [x + s * (offset + f), y, z - s * u] : [x + s * u, y, z + s * (offset + f)];
        const count = Math.max(2, round(run / 0.87));
        const step = run / count;
        for (let row = 0; row < 2; row++) {
          let start = -run / 2;
          const lo = row ? 0.39 : -0.035,
            hi = row ? 0.769 : 0.375;
          for (let k = 0; k < count + row; k++) {
            const end =
              k === count + row - 1
                ? run / 2
                : -run / 2 + (k + 1 - row * 0.5 + (random() - 0.5) * 0.28) * step;
            const l = start + 0.008,
              r = end - 0.008;
            const thick = 0.042 + 0.044 * random() - 0.016 * row;
            const chip = () => 0.012 + 0.033 * random();
            const rim = [pt(l, lo, -0.019), pt(r, lo, -0.019), pt(r, hi, -0.019), pt(l, hi, -0.019)];
            const front = [
              pt(l + chip(), lo + chip(), thick),
              pt(r - chip(), lo + chip(), thick),
              pt(r - chip(), hi - chip(), thick - 0.012),
              pt(l + chip(), hi - chip(), thick - 0.012),
            ];
            const col = colors[Math.floor(random() * colors.length)];
            const foot = row ? 0.78 : 0.36,
              top = row ? 0.95 : 0.83;
            face(...front, col, stone, null, [foot, foot, top, top]);
            for (let edge = 0; edge < 4; edge++) {
              const j = (edge + 1) % 4;
              const intensity = edge === 2 ? top : foot;
              face(rim[edge], rim[j], front[j], front[edge], col, stone, null, [
                intensity * 0.48,
                intensity * 0.48,
                intensity,
                intensity,
              ]);
            }
            start = end;
          }
        }
      }
    }
    block(x, 0.808, z, width + 0.044, 0.102, depth + 0.156, 0xd0bda3, stone, 0.019, 0.7);
  }
  // Facing is split in strips to bake soft shade below the coping and raised
  // piers. Pressure lines stay level over each continuous run of earthwork.
  function facing(a, b, c, d, col, ao) {
    const length = dist(a, b),
      height = d[1] - a[1];
    const n = Math.max(1, Math.ceil(length / 0.88));
    const u = random(),
      v = random();
    const rows = [0, 0.22, 0.27, 0.54, 0.81, 0.946, 1];
    const light = [ao * 0.68, ao * 0.56, ao + 0.08, 0.92, 1, 0.99, 0.61];
    function point(t, s) {
      return a.map((r, j) => (r + (b[j] - r) * t) * (1 - s) + (d[j] + (c[j] - d[j]) * t) * s);
    }
    function strip(i) {
      const x = (i * length) / n;
      const shade =
        0.92 +
        0.14 * random() -
        (length > 6 ? 0.19 * Math.max(0, 1 - Math.abs(x / 5 - Math.round(x / 5)) * 7) : 0);
      return rows.map((s, j) => ({
        p: point(i / n, s),
        u: u + x / 8.6,
        v: v + (s * height) / 4.3,
        ao: light[j] * shade,
      }));
    }
    let prev = strip(0);
    for (let i = 1; i <= n; i++) {
      const next = strip(i);
      for (let j = 0; j < rows.length - 1; j++) {
        const points = [prev[j], next[j], next[j + 1], prev[j + 1]];
        face(
          ...points.map((t) => t.p),
          col,
          earth,
          points.flatMap((t) => [t.u, t.v]),
          points.map((t) => t.ao),
        );
      }
      prev = next;
    }
  }
  function wall(a, b) {
    let x = (a + b) / 2,
      w = b - a;
    block(x, 1.9, 0, w, 3.88, 1.5, 0xfff2de, earth, 0.17, 0.54);
    block(x, 3.81, 0, w, 0.16, 1.45, plaster, earth, 0.035, 0.65);
    block(x, 3.925, 0, w, 0.11, 1.48, 0x956242);
    const n = round(w / 1.72);
    for (let j = 0; j < n; j++) {
      let x = a + ((j + 0.5) * w) / n;
      block(x, 4.285, 0, (w / n) * 0.628, 0.63, 1.18, plaster, earth, 0.075, 0.88);
      block(x, 4.62, 0, (w / n) * 0.616, 0.116, 1.126, 0xa19585, stone, 0.026, 0.76);
    }
    footing(x, 0, w, 1.53);
    for (let i = 1; i < w / 5; i++) {
      let px = a + i * 5;
      block(px, 1.75, 0, 0.64, 3.53, 1.94, plaster, earth, 0.18, 0.55);
      block(px, 3.53, 0, 0.42, 0.11, 1.7, dark);
      block(px, 0.392, 0, 0.754, 0.826, 2.026, 0xa39680, stone, 0.032, 0.55);
      block(px, 0.844, 0, 0.747, 0.131, 2.058, 0xccbaa3, stone, 0.029, 0.65);
      for (let s of sides) {
        block(px, 3.035, s * 0.847, 0.245, 0.24, 0.265, beam);
        block(px, 3.035, s * 0.981, 0.169, 0.166, 0.018, 0x966243);
        block(px, 3.035, s * 0.997, 0.06, 0.061, 0.025, iron, null);
      }
    }
  }
  // Carved beam packs support overhanging roofs and gallery floors.
  function bracket(x, y, z, s = 1) {
    block(x, y, z, 0.39, 0.155, 0.56, 0x873422);
    block(x, y + 0.16, z, 0.78, 0.17, 0.29, 0x954326);
    block(x, y + 0.335, z + s * 0.18, 0.39, 0.18, 1.16, dark);
    for (let l of sides) block(x + l * 0.255, y + 0.292, z, 0.167, 0.113, 0.34, 0x9c422b);
  }
  function railing(x, y, z, w, d, step = 1.18) {
    for (let s of sides) {
      for (let h of [0.22, 0.72]) {
        block(x, y + h, z + (s * d) / 2, w, 0.103, 0.114, 0x803f27);
        block(x + (s * w) / 2, y + h, z, 0.114, 0.103, d, 0x803f27);
      }
      const m = round(w / step),
        n = round(d / step);
      for (let i = 0; i <= m; i++)
        block(x + w * (i / m - 0.5), y + 0.43, z + (s * d) / 2, 0.121, 0.86, 0.121, dark);
      for (let i = 1; i < n; i++)
        block(x + (s * w) / 2, y + 0.43, z + d * (i / n - 0.5), 0.121, 0.86, 0.121, dark);
    }
  }
  function gallery(x, y, z, w, d, n, h, high = false) {
    block(x, y - 0.19, z, w + 0.52, 0.36, d + 0.55, dark);
    block(x, y + 0.005, z, w + 0.72, 0.11, d + 0.73, 0x915330);
    for (let s of sides) {
      block(x, y + h - 0.28, z + s * d * 0.43, w + 0.29, 0.25, 0.27, lacquer);
      block(x, y + h - 0.065, z + s * d * 0.43, w + 0.63, 0.133, 0.38, dark);
      block(x + s * w * 0.46, y + h - 0.17, z, 0.21, 0.3, d + 0.59, 0x773a27);
      for (let i = 0; i <= n; i++) {
        let X = x + 0.92 * w * (i / n - 0.5),
          Z = z + s * d * 0.43;
        block(X, y + h * 0.49, Z, 0.24, h, 0.24, 0x7f2d19);
        bracket(X, y + h - 0.545, Z, s);
        block(X, y + 0.8, Z, 0.25, 0.086, 0.255, gold, null);
      }
      for (let i = 0; i < n * 2; i++) {
        let X = x + w * ((i + 0.5) / (n * 2) - 0.5);
        block(X, y - 0.26, z + s * d * 0.48, 0.17, 0.2, 0.97, pine);
      }
      if (high) {
        block(x, y + h * 0.41, z + s * d * 0.293, w * 0.9, h * 0.82, 0.15, 0x633127);
        block(x, y + h * 0.48, z + s * (d * 0.293 + 0.082), w * 0.87, h * 0.49, 0.04, 0x251814, null);
        for (let i = -12; i <= 12; i++)
          block(
            x + w * 0.0345 * i,
            y + h * 0.48,
            z + s * (d * 0.293 + 0.11),
            0.082,
            h * 0.53,
            0.058,
            0xaa5831,
          );
      }
    }
    railing(x, y + 0.045, z, w + 0.24, d + 0.19);
  }
  function tower() {
    block(0, 2.11, 0, 4, 4.43, 4, 0xffefd3, earth, 0.23, 0.54);
    footing(0, 0, 4.04, 4.04, true);
    for (let x of sides)
      for (let z of sides) {
        block(x * 1.756, 3.9, z * 1.756, 0.28, 2.06, 0.28, dark);
        braces(x * 1.779, 3.05, z * 1.405, 0.76 * x, 1.41, 0, 0.146, beam);
        braces(x * 1.405, 3.05, z * 1.779, 0, 1.41, 0.76 * z, 0.146, beam);
      }
    gallery(0, 4.78, 0, 4.82, 4.82, 3, 2.3);
    roof(0, 7.25, 0, 6.75, 6.52, 1.68);
    for (let s of sides) banner(0, 5.456, s * 2.766, 0.94, 2.37, s);
  }
  function mainGate() {
    for (let i of sides) {
      const x = i * 5.75;
      block(x, 2.68, 0, 3.5, 5.44, 4.4, 0xffecd1, earth, 0.128, 0.55);
      footing(x, 0, 3.5, 4.42, true);
      for (let s of sides) {
        block(i * 4.218, 2.66, s * 2.19, 0.42, 5.39, 0.48, 0x642819);
        block(i * 7.177, 2.68, s * 2.19, 0.34, 5.42, 0.38, dark);
        for (let j of [0.39, 0.82, 4.81, 5.2]) {
          block(i * 4.218, j, s * 2.19, 0.444, 0.16, 0.51, iron, null);
          for (const dx of [-0.13, 0, 0.13])
            shaft([i * 4.218 + dx, j, s * 2.439], [i * 4.218 + dx, j, s * 2.48], 0.047, gold, 8, 0.012);
        }
        banner(x, 5.52, s * 2.39, 1.46, 3.86, s);
        for (let y of [1.55, 3.92]) block(x, y, s * 2.15, 2.93, 0.148, 0.168, beam);
      }
      // Massive inward-folded gate leaves, visibly planked and strapped.
      for (let n = 0; n < 12; n++) {
        const z = (n - 5.5) * 0.337;
        block(4.085 * i, 2.655, z, 0.17, 5.31, 0.329, n % 2 ? 0x772d19 : 0x913d25);
      }
      for (let y of [0.43, 1.33, 2.87, 4.41, 5.06]) {
        block(4.045 * i, y, 0, 0.1, 0.173, 4.08, iron, null);
        for (let k = -4; k <= 4; k++)
          shaft([4 * i, y, k * 0.43], [3.95 * i, y, k * 0.43], 0.059, gold, 8, 0.015);
      }
      // Bronze knocker with a dark backplate, boss and articulated ring.
      const hand = (a) => [i * 3.864, 1.905 + 0.18 * cos(a), 1.375 + 0.18 * sin(a)];
      shaft([4.015 * i, 2.09, 1.375], [3.948 * i, 2.09, 1.375], 0.233, iron, 12, 0.216);
      shaft([3.95 * i, 2.09, 1.375], [3.887 * i, 2.09, 1.375], 0.194, 0xb67a32, 10, 0.079);
      block(3.867 * i, 2.087, 1.375, 0.101, 0.104, 0.122, 0xc9863e, null);
      for (let j = 0; j < 16; j++) shaft(hand((j * PI) / 8), hand(((j + 1) * PI) / 8), 0.026, gold, 6);
    }
    block(0, 5.661, 0, 14.67, 0.56, 4.31, dark);
    for (let s of sides) {
      block(0, 5.68, s * 2.238, 14.937, 0.48, 0.28, lacquer);
      face(
        [-s * 7.43, 5.513, s * 2.381],
        [s * 7.43, 5.513, s * 2.381],
        [s * 7.43, 5.86, s * 2.381],
        [-s * 7.43, 5.86, s * 2.381],
        0xffffff,
        frieze,
        [0, 0, 10, 0, 10, 1, 0, 1],
      );
      for (let y of [5.494, 5.881]) block(0, y, s * 2.411, 14.9, 0.051, 0.044, 0xd29d4b, null);
      for (let n = -5; n <= 5; n++) {
        let X = n * 1.392;
        block(X, 6.008, s * 2.2, 0.32, 0.255, 1.33, beam);
        if (abs(n) > 2) braces(X, 4.87, s * 2.07, 0, 1.03, s * 0.89, 0.154, 0x753821);
      }
    }
    gallery(0, 6.324, 0, 14.5, 5.22, 6, 2.2, true);
    roof(0, 8.61, 0, 16.92, 7.4, 1.61);
    gallery(0, 9.99, 0, 7.27, 3.45, 4, 1.94);
    roof(0, 12.05, 0, 9.56, 5.1, 1.31);
    for (let s of sides) {
      block(0, 6.372, s * 3.016, 1.715, 1.858, 0.159, dark);
      for (const t of sides) {
        block(0.836 * t, 6.364, s * 3.116, 0.043, 1.79, 0.04, gold, null);
        block(0, 6.364 + t * 0.876, s * 3.116, 1.718, 0.043, 0.04, gold, null);
        for (const r of sides) {
          block(0.77 * t, 6.364 + r * 0.809, s * 3.126, 0.158, 0.075, 0.04, 0xcd9248, null);
          block(0.796 * t, 6.364 + r * 0.755, s * 3.126, 0.07, 0.168, 0.04, 0xcd9248, null);
        }
      }
      face(
        [-s * 0.801, 5.548, s * 3.107],
        [s * 0.801, 5.548, s * 3.107],
        [s * 0.801, 7.16, s * 3.107],
        [-s * 0.801, 7.16, s * 3.107],
        0xffffff,
        seal,
        flat,
      );
      for (let i of sides) {
        banner(i * 6.74, 8.02, s * 2.97, 0.75, 2.17, s);
        banner(i * 2.6, 11.451, s * 2.238, 0.762, 2.0, s);
      }
    }
  }

  function barracks() {
    block(0, 0.124, 0, 13, 0.297, 7, 0x9c7652, timber, 0.033, 0.7);
    block(0, 1.62, -0.932, 12.82, 2.92, 4.99, 0x743e29);
    block(0, 3.184, 0, 13.21, 0.34, 7.16, beam);
    for (let x of sides) {
      block(6.432 * x, 1.89, -0.93, 0.11, 2.32, 4.76, 0xf4dfb6, earth);
      for (let n = 0; n < 4; n++) block(6.477 * x, 1.81, -3.31 + 1.56 * n, 0.174, 2.79, 0.164, beam);
      for (let j = 0; j < 3; j++) block(6.493 * x, 0.64 + j * 1.05, -0.92, 0.141, 0.143, 4.93, dark);
    }
    for (let i = -3; i <= 3; i++) {
      const X = i * 2.083;
      for (let z of [-3.26, 1.58, 3.155]) {
        block(X, 1.775, z, 0.205, 3.116, 0.204, 0x744129);
        block(X, 0.375, z, 0.296, 0.23, 0.304, 0x796558, null, 0.027);
      }
      bracket(X, 2.92, 3.165);
      block(X, 3.344, 0, 0.182, 0.168, 7.52, pine);
    }
    for (let i = 0; i < 6; i++) {
      let X = (i - 2.5) * 2.083;
      block(
        X,
        1.672,
        1.58,
        1.89,
        2.67,
        0.123,
        i % 3 === 0 ? 0x42231b : 0xe9c495,
        i % 3 === 0 ? timber : earth,
      );
      if (i % 3 === 0) {
        for (let k = -3; k <= 3; k++) block(X + 0.247 * k, 1.48, 1.66, 0.242, 2.31, 0.091, 0x754026);
        for (let y of [0.64, 2.337]) block(X, y, 1.724, 1.82, 0.131, 0.075, dark);
        block(X + 0.625, 1.36, 1.763, 0.136, 0.192, 0.044, iron, null);
      } else {
        block(X, 1.95, 1.67, 1.475, 0.975, 0.104, 0x261e1a, null);
        for (let k = -4; k <= 4; k++) block(X + 0.163 * k, 1.95, 1.741, 0.048, 1.024, 0.064, beam);
        for (let y of [1.458, 1.94, 2.43]) block(X, y, 1.76, 1.53, 0.073, 0.087, beam);
      }
    }
    block(0, 0.251, 3.47, 13, 0.118, 0.15, pine);
    block(0, 3.22, 3.31, 13.3, 0.241, 0.313, 0x803c28);
    roof(0, 3.602, 0, 14.77, 8.55, 1.973);
  }
  sets = new Map();
  origin(0, -12);
  wall(-21, -7.47);
  wall(7.47, 21);
  origin(0, 24);
  wall(-21, 21);
  for (let i of sides) {
    origin(i * 21, 6, Q);
    wall(-18, 18);
  }
  finish();
  sets = new Map();
  origin(0, -12);
  mainGate();
  finish();
  for (let i of sides) {
    sets = new Map();
    for (let z of [-12, 24]) {
      if (i === -1 && z === -12) continue; // active archery tower
      origin(i * 21, z);
      tower();
    }
    origin(i * 14.5, 6.5, -i * Q);
    barracks();
    finish();
  }
  return {clay, rock, wood, roofTex};
}
