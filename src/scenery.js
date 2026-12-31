import * as T from 'three';
import {
  group,
  canvas,
  shape,
  cyl,
  box,
  rod,
  plane,
  bake,
  pi,
  tau,
  rn,
  V,
  sin,
  cos,
  abs,
  min,
  max,
  hypot,
} from './land.js';
import { camps, landmarks } from './world.js';

const dark = 0x38272a,
  pine = 0x75452f,
  timber = 0xa36338,
  brass = 0xc18a47,
  ivory = 0xe0bf87;
const rock = new T.DodecahedronGeometry(1, 0);
const palette = [0xb13b20, 0x2c4263, 0x206963, 0x352b3d, 0x96701d, 0x462954];
function standard(g, x, z, h, dye) {
  cyl(g, pine, 0.075, h, x, h / 2, z, 0.107, 7);
  cyl(g, brass, 0.006, 0.6, x, h + 0.2, z, 0.16, 5);
  const m = group(g, x, h - 0.2, z);
  const width = h * 0.26,
    height = h * 0.54;
  box(m, pine, width + 0.38, 0.09, 0.09, 0, 0, 0);
  box(m, dye, width, height, 0.075, 0, -height / 2, 0);
  for (const s of [-1, 1]) {
    box(m, brass, 0.052, height, 0.1, s * (width / 2 - 0.1), -height / 2, 0);
    box(m, dye, 0.16, height * 1.22, 0.06, s * (width / 2 + 0.09), -height * 0.61, 0);
  }
  box(m, brass, width, 0.077, 0.094, 0, -height + 0.17, 0);
  box(m, ivory, width * 0.48, width * 0.48, 0.098, 0, -height * 0.45, 0).rotation.z = pi / 4;
  box(m, dye, width * 0.34, width * 0.34, 0.12, 0, -height * 0.45, 0).rotation.z = pi / 4;
  box(m, ivory, width * 0.14, width * 0.14, 0.145, 0, -height * 0.45, 0).rotation.z = pi / 4;
}
function yurt(g, x, z, size, dye, a = 0) {
  const p = group(g, x, 0, z, a);
  p.scale.setScalar(size);
  cyl(p, 0xab8960, 2.36, 1.91, 0, 0.955, 0, 2.54, 16);
  cyl(p, ivory, 0.54, 1.65, 0, 2.73, 0, 2.76, 16);
  for (let y of [0.18, 1.74, 2.03]) {
    const r = y > 2 ? 2.64 : 2.57 - y * 0.084;
    cyl(p, dye, r, 0.17, 0, y, 0, r + 0.035, 16);
  }
  cyl(p, dark, 0.56, 0.2, 0, 3.56, 0, 0.69, 16);
  cyl(p, brass, 0.29, 0.23, 0, 3.73, 0, 0.53, 12);
  for (let i = 0; i < 12; i++) {
    const angle = (tau * (i + 0.5)) / 12,
      dx = sin(angle),
      dz = cos(angle);
    rod(p, 0x825d41, 0.028, V(dx * 0.58, 3.58, dz * 0.58), V(dx * 2.77, 1.89, dz * 2.77), 4);
    rod(p, pine, 0.041, V(dx * 2.46, 1.86, dz * 2.46), V(dx * 2.67, 0.02, dz * 2.67), 4);
  }
  box(p, dark, 1.52, 1.81, 0.34, 0, 0.9, 2.46);
  for (let s of [-1, 1]) {
    box(p, timber, 0.12, 1.94, 0.47, 0.746 * s, 0.96, 2.44);
    box(p, dye, 0.32, 1.77, 0.09, 0.588 * s, 0.93, 2.67).rotation.z = -s * 0.074;
    for (let y of [0.35, 1.46]) box(p, brass, 0.31, 0.09, 0.106, 0.56 * s, y, 2.68);
  }
  box(p, dye, 1.9, 0.32, 0.88, 0, 1.93, 2.45);
  box(p, brass, 1.86, 0.056, 0.91, 0, 1.82, 2.45);
}
function tower(g, x, z, h, dye, stone = false) {
  const p = group(g, x, 0, z);
  if (stone) {
    for (let j = 0; j < 7; j++) {
      const h1 = h / 7,
        r = 4.08 - j * 0.16;
      cyl(p, j % 2 ? 0x927061 : 0x896859, r - 0.12, h1, 0, (j + 0.5) * h1, 0, r, 4).rotation.y = pi / 4;
    }
    for (let i = 0; i < 4; i++) {
      const wall = group(p, 0, 0, 0, i * pi * 0.5);
      for (let row of [2, 4]) {
        const y = (h * (row + 0.5)) / 7;
        const d = (4.03 - row * 0.16) / Math.sqrt(2);
        for (let sign of [-1, 1]) box(wall, dark, 0.24, 0.72, 0.094, sign * 0.72, y, d + 0.016);
        box(wall, 0x63483a, d * 2 + 0.19, 0.13, 0.21, 0, y - 0.53, d);
      }
    }
  } else {
    for (let s of [-1, 1]) for (let t of [-1, 1]) cyl(p, pine, 0.16, h, 1.42 * s, h * 0.5, 1.42 * t, 0.23, 7);
    for (let i = 0; i < 4; i++) {
      const f = group(p, 0, 0, 0, i * pi * 0.5);
      for (let j = 0; j < 2; j++) {
        box(f, dark, 3.55, 0.19, 0.2, 0, j * h * 0.5 + 0.32, 1.46);
        for (let s of [-1, 1])
          rod(
            f,
            timber,
            0.09,
            V(1.46 * s, j * h * 0.5 + 0.24, 1.44),
            V(-1.46 * s, (j + 1) * h * 0.5, 1.44),
            5,
          );
      }
    }
  }
  box(p, dark, 5, 0.46, 5, 0, h, 0);
  for (let i = 0; i < 4; i++) {
    const f = group(p, 0, h + 0.23, 0, i * pi * 0.5);
    for (let j = -2; j <= 2; j++) box(f, timber, 0.14, 1.13, 0.16, j, 0.56, 2.12);
    for (let y of [0.31, 1.07]) box(f, pine, 4.56, 0.136, 0.17, 0, y, 2.12);
    box(f, dye, 1.23, 2.45, 0.116, 0, -0.36, 2.56);
    box(f, brass, 0.62, 0.62, 0.125, 0, -0.35, 2.57).rotation.z = pi / 4;
  }
  if (stone) {
    cyl(p, 0x352628, 1.12, 0.88, 0, h + 0.65, 0, 0.62, 7);
    cyl(p, 0xd23c0f, 1, 0.2, 0, h + 1.1, 0, 1, 8);
    for (let i = 0; i < 13; i++) {
      let r = rn() * 0.88,
        a = rn() * tau,
        t = 0.4 + rn() * 1.03;
      cyl(
        p,
        i % 3 ? 0xffbf32 : 0xf36914,
        0.001,
        t,
        sin(a) * r,
        h + 1.2 + t * 0.5,
        cos(a) * r,
        0.27,
        5,
      ).rotation.z = 0.25;
    }
  } else {
    for (let s of [-1, 1])
      for (let t of [-1, 1]) box(p, pine, 0.19, 2.56, 0.19, 1.96 * s, h + 1.36, 1.96 * t);
    cyl(p, dye, 0.46, 1.83, 0, h + 3.46, 0, 4.28, 4).rotation.y = pi / 4;
    cyl(p, brass, 4.23, 0.19, 0, h + 2.55, 0, 4.46, 4).rotation.y = pi / 4;
  }
}
function stable(g, x, z) {
  const p = group(g, x, 0, z, -pi * 0.5);
  for (let s of [-1, 1]) {
    for (let j = -3; j <= 3; j += 2) box(p, pine, 0.17, 3.15, 0.17, j, 1.57, s * 1.5);
    for (let y of [0.4, 0.93]) box(p, timber, 6.4, 0.15, 0.11, 0, y, s * 1.54);
    box(p, 0x986634, 7.4, 0.32, 2.36, 0, 3.23, s * 0.99).rotation.x = s * 0.34;
    for (let j = 0; j < 34; j++)
      box(p, j % 2 ? 0xc6984b : 0xb87e3f, 0.17, 0.13, 2.51, j * 0.216 - 3.58, 3.4, s * 0.99).rotation.x =
        s * 0.34;
  }
  box(p, dark, 7.5, 0.21, 0.28, 0, 3.74, 0);
  for (let j = -2; j <= 2; j += 2) {
    box(p, timber, 1.65, 0.6, 0.7, j, 0.43, -1.94);
    box(p, 0x456e66, 1.56, 0.016, 0.59, j, 0.74, -1.94);
    for (let s of [-1, 1]) cyl(p, 0xc2914b, 0.42, 0.64, j + s * 0.42, 0.32, 0.45, 0.46, 8);
  }
}
function fence(g, x, z, width, stone) {
  let n = Math.ceil(width / 0.58);
  for (let i = 0; i < n; i++) {
    const xl = x + ((i - (n - 1) / 2) * width) / n;
    if (stone) {
      for (let j = 0; j < 3; j++)
        box(g, (i + j) % 2 ? 0x655656 : 0x806e68, 0.55, 0.44, 0.76, xl + (j % 2) * 0.16, 0.21 + j * 0.446, z);
    } else {
      const h = 1.81 + rn() * 0.24;
      cyl(g, pine, 0.22, h, xl, h * 0.5, z, 0.242, 6);
      cyl(g, 0xc18349, 0.01, 0.5, xl, h + 0.248, z, 0.22, 6);
    }
  }
  if (!stone) for (let y of [0.6, 1.46]) box(g, dark, width, 0.11, 0.1, x, y, z + 0.21);
}

export function makeCamps(root, things, fires, block, casts) {
  const smoke = new T.SpriteMaterial({
    map: canvas(
      256,
      512,
      (ctx) => {
        // Successive translucent wisps broaden into a thin plume.
        for (let j = 0; j < 135; j++) {
          const u = j / 135,
            r = 14 + u * 68;
          const x = 88 + 96 * u * u + sin(j * 1.37) * r * 0.39 + cos(j * 0.23) * r * 0.21;
          const y = 506 - u * 450;
          const g = ctx.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, 'rgba(48,37,36,' + 0.285 * (1 - u) + ')');
          g.addColorStop(1, 'rgba(63,51,47,0)');
          ctx.fillStyle = g;
          ctx.fillRect(x - r, y - r, r * 2, r * 2);
        }
      },
      false,
    ),
    depthWrite: false,
    transparent: true,
    opacity: 0.74,
  });
  for (const c of camps.slice(0,6)) {
    const i = c.id,
      dye = palette[i],
      main = i === 3,
      stone = i === 1 || main || i === 5;
    const g = group(root, c.x, 0, c.z);
    const anchor = (x, z, w, d, h, kind) => {
      block(c.x + x, c.z + z, w, d, h);
      if (kind) {
        const item = {
          kind,
          x: c.x + x,
          z: c.z + z,
          h,
          active: true,
          reach: kind === 'tent' ? d * 0.5 + 1.18 : 1.94,
        };
        things.push(item);
        if (kind === 'fire') fires.push(item);
      }
    };
    for (let s of [-1, 1]) {
      standard(g, 11.6 * s, 11.1, main ? 7 : 5.74, dye);
      anchor(11.6 * s, 11.1, 0.24, 0.24, 6, 'post');
      fence(g, 15.8 * s, 10.9, 6.7, stone);
      anchor(15.8 * s, 10.9, 6.8, 0.72, 2);
      // Bundled lances and shield stacks near the sentry posts.
      const arms = group(g, 14.6 * s, 0, 8.94);
      arms.rotation.y = -s * 0.16;
      for (let k of [-1, 1]) box(arms, dark, 0.14, 1.36, 0.14, 0.93 * k, 0.67, 0);
      for (let y of [0.29, 1.22]) box(arms, timber, 2.08, 0.14, 0.1, 0, y, 0);
      for (let k = -2; k <= 2; k++) {
        const h = 2.21 + 0.04 * (k % 3);
        cyl(arms, pine, 0.035, h, k * 0.35, h * 0.5, 0.11, 0.04, 5);
        cyl(arms, 0x545864, 0, 0.38, k * 0.35, h + 0.19, 0.11, 0.092, 4);
        cyl(arms, dye, 0.067, 0.15, k * 0.35, h - 0.04, 0.11, 0.08, 5);
      }
      {
        const shield = group(arms, 0.27 * s, 0.5, 0.25);
        shield.rotation.x = pi * 0.5 - 0.15;
        for (let [r, t, c] of [
          [0.51, 0, brass],
          [0.44, 0.027, dye],
          [0.18, 0.062, brass],
        ])
          cyl(shield, c, r, 0.076, 0, t, 0, r, 10);
      }
      anchor(s * 14.6, 8.94, 2.12, 0.83, 2.56, 'hone');
      const x = s * 11.27,
        z = 5.42;
      for (let j = 0; j < 3; j++) {
        let a = (j * tau) / 3;
        rod(
          g,
          dark,
          0.068,
          V(x + 0.54 * sin(a), 0.04, z + 0.54 * cos(a)),
          V(x - 0.22 * sin(a), 1.28, z - 0.22 * cos(a)),
          5,
        );
      }
      cyl(g, dark, 0.51, 0.45, x, 1.1, z, 0.27, 10);
      cyl(g, brass, 0.52, 0.07, x, 1.27, z, 0.51, 10);
      anchor(x, z, 0.95, 0.95, 1.47, 'fire');
      if (i === 4) {
        stable(g, s * 15, -0.56);
        anchor(s * 15, -0.56, 4.12, 6.72, 3.7);
      } else if (i === 5) {
        tower(g, s * 15, -0.53, 9, dye, false);
        anchor(s * 15, -0.53, 3.5, 3.5, 12);
        fence(g, 10 * s, -18, 12, true);
        anchor(10 * s, -18, 12, 0.75, 2);
      } else if (main || s === (i === 2 ? -1 : 1)) {
        let h = main ? 11 : i === 1 ? 10 : 7;
        tower(g, s * 15, -0.53, h, dye, stone);
        anchor(s * 15, -0.53, stone ? 5.8 : 3.5, stone ? 5.8 : 3.5, h + 3);
        if (main) {
          const plume = new T.Sprite(smoke);
          plume.center.set(88 / 256, 0);
          plume.scale.set(9, 18, 1);
          plume.position.set(c.x + s * 15, h + 1.34, c.z - 0.53);
          root.add(plume);
        }
      } else if (i === 2) {
        stable(g, 15, -0.56);
        anchor(15, -0.56, 4.12, 6.72, 3.7);
      } else {
        yurt(g, -15, -0.53, 1, dye, 1.34);
        anchor(-15, -0.53, 5, 5, 3.86, 'tent');
      }
      yurt(g, s * 12.38, -12, 1.1, dye, -s * 0.39);
      anchor(s * 12.38, -12, 5.57, 5.57, 4.18, 'tent');
      if (main || i === 4 || i === 5 || (i === 1 && s === -1)) {
        standard(g, 6.5 * s, -11.74, main ? 8.15 : 6, dye);
        anchor(6.5 * s, -11.74, 0.27, 0.27, 6, 'post');
      }
    }
    if (main) {
      const z = -16.2;
      yurt(g, 0, z, 1.97, dye);
      anchor(0, z, 10, 10.22, 7.55, 'tent');
      // Tall command standard over the great tent.
      standard(g, 0, z, 14.7, dye);
    } else if (i === 5) {
      tower(g, 0, -16.8, 15, dye, true);
      anchor(0, -16.8, 5.8, 5.8, 18);
    } else if (i === 4) {
      yurt(g, 0, -15.2, 1.52, dye);
      anchor(0, -15.2, 7.64, 7.7, 6.1, 'tent');
      standard(g, 0, -15.2, 11.6, dye);
    } else if (i === 0 || i === 2) {
      tower(g, 5.7, -18, i === 0 ? 10 : 8.4, dye, false);
      anchor(5.7, -18, 3.62, 3.62, i === 0 ? 13 : 11);
    } else {
      yurt(g, 0, -15.13, 1.65, dye);
      anchor(0, -15.13, 8.24, 8.41, 6.6, 'tent');
    }
    bake(g, false, false);
    casts.push(g);
  }
}

// A shared field standard identifies friendly posts independently of their
// changing names in the campaign. The cloth is folded along the bottom edge.
function hanCloth() {
  return new T.MeshStandardMaterial({
    map: canvas(
      192,
      400,
      (ctx, w, h) => {
        ctx.fillStyle = '#381e1a';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#ad2315';
        ctx.fillRect(8, 8, w - 16, h - 16);
        ctx.strokeStyle = ctx.fillStyle = '#ffda85';
        ctx.lineWidth = 3;
        ctx.strokeRect(14, 14, w - 28, h - 28);
        for (let r of [69, 74]) {
          ctx.beginPath();
          ctx.arc(96, 145, r, 0, tau);
          ctx.stroke();
        }
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold 103px "STKaiti","KaiTi","Microsoft YaHei",serif';
        ctx.fillText('漢', 96, 149);
        for (let j = 0; j < 4; j++) {
          let y = 267 + 18 * j;
          ctx.beginPath();
          ctx.moveTo(16, y);
          ctx.lineTo(96, y + 35);
          ctx.lineTo(176, y);
          ctx.stroke();
        }
      },
      false,
    ),
    roughness: 0.95,
  });
}
function hanStandard(g, cloth, x, z, h, turn = 0) {
  const p = group(g, x, 0, z, turn);
  cyl(p, pine, 0.085, h, 0, h / 2, 0, 0.142, 8);
  cyl(p, brass, 0, 0.62, 0, h + 0.21, 0, 0.18, 5);
  box(p, brass, 2.38, 0.1, 0.13, 0, h - 0.2, 0);
  for (let s of [-1, 1]) {
    box(p, 0x8f2714, 0.13, 4.9, 0.058, 1.02 * s, h - 2.65, 0);
    const clothFace = new T.PlaneGeometry(1.92, 4, 4, 6);
    const pos = clothFace.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      const v = (2 - pos.getY(j)) * 0.25;
      pos.setZ(j, 0.13 + v * 0.12 * sin(2.6 * pos.getX(j) + v * 4));
    }
    clothFace.computeVertexNormals();
    shape(p, clothFace, cloth, 0, h - 2.22, 0, s > 0 ? 0 : pi);
  }
}
function hostel(g) {
  const clay = 0xc6975d,
    roof = 0x50504b;
  // Rammed-earth base and three timber bays under a broad, low ridge.
  box(g, 0x78583b, 8.55, 0.33, 6.15, 0, 0.15, 0);
  for (let j = 0; j < 7; j++)
    box(g, j % 2 ? clay : 0xc39359, 8 - j * 0.06, 0.45, 4.52 - j * 0.04, 0, 0.54 + j * 0.45, -0.48);
  box(g, dark, 2.08, 2.52, 0.24, 0, 1.53, 1.79);
  for (let s of [-1, 1]) {
    box(g, pine, 0.94, 2.23, 0.28, 0.49 * s, 1.46, 1.81);
    for (let y of [0.58, 1.91]) box(g, 0x492c24, 0.95, 0.12, 0.11, 0.49 * s, y, 1.98);
    cyl(g, brass, 0.071, 0.165, 0.21 * s, 1.46, 2, 0.085, 8).rotation.x = pi / 2;
    box(g, dark, 1.42, 1.08, 0.2, s * 2.56, 1.92, 1.79);
    for (let k = -2; k <= 2; k++) box(g, timber, 0.081, 1.08, 0.15, s * 2.56 + k * 0.24, 1.92, 1.9);
    for (let y of [1.38, 2.46]) box(g, pine, 1.66, 0.13, 0.27, s * 2.56, y, 1.9);
    for (const x of [1.31, 3.81]) {
      cyl(g, 0x8b3223, 0.134, 3.18, s * x, 1.74, 2.86, 0.168, 8);
      box(g, 0x6f5137, 0.49, 0.42, 0.46, s * x, 0.48, 2.86);
      box(g, pine, 0.63, 0.21, 0.48, s * x, 3.11, 2.86);
    }
    box(g, pine, 9.22, 0.23, 0.25, 0, 3.28, 2.91 * s);
    box(g, roof, 9.6, 0.22, 3.84, 0, 3.89, 1.73 * s).rotation.x = s * 0.37;
    for (let j = -12; j <= 12; j++)
      rod(g, 0x5f6057, 0.081, V(j * 0.39, 4.72, 0.02 * s), V(j * 0.39, 3.34, 3.59 * s), 5);
  }
  box(g, dark, 9.82, 0.24, 0.28, 0, 4.74, 0);
  for (let s of [-1, 1]) box(g, dark, 0.6, 0.19, 0.28, s * 4.82, 4.86, 0).rotation.z = s * 0.51;
  box(g, 0x805135, 2.65, 0.17, 0.42, 0, 0.074, 3.17);
}
function rammedTower(g, h, beacon) {
  const clay = beacon ? [0x977054, 0x936c50, 0x8e674e] : [0xc69856, 0xb8884c, 0xc09157];
  for (let j = 0; j < 14; j++) {
    const r = 4.26 - 0.108 * j;
    cyl(g, clay[j % 3], r - 0.088, h / 14, 0, ((j + 0.5) * h) / 14, 0, r, 4).rotation.y = pi / 4;
  }
  for (let j = 0; j < 4; j++) {
    const f = group(g, 0, 0, 0, (pi / 2) * j);
    for (let s of [-1, 1]) {
      box(f, dark, 0.24, 0.74, 0.22, 0.93 * s, h * 0.68, 2.28);
      box(f, dark, 0.23, 0.57, 0.19, 0.62 * s, h * 0.4, 2.57);
      box(f, pine, 0.16, 1.18, 0.16, s * 1.94, h + 0.59, 1.98);
    }
    for (let y of [0.42, 0.96]) box(f, pine, 4.23, 0.12, 0.14, 0, h + y, 1.98);
    box(f, timber, 4.72, 0.22, 0.29, 0, h - 0.2, 2.03);
  }
  box(g, dark, 4.72, 0.21, 4.72, 0, h, 0);
  if (beacon) {
    cyl(g, dark, 1.37, 0.84, 0, h + 0.53, 0, 0.88, 8);
    cyl(g, brass, 1.42, 0.13, 0, h + 0.97, 0, 1.37, 8);
    for (let j = 0; j < 10; j++) {
      const a = (j * tau) / 10,
        t = 1.36 + 0.77 * cos(j * 1.8);
      cyl(
        g,
        j % 2 ? 0xff8319 : 0xffc150,
        0,
        t,
        0.73 * sin(a),
        h + 0.97 + t / 2,
        0.72 * cos(a),
        0.39,
        5,
      ).rotation.z = 0.24;
    }
  } else {
    for (let x of [-1.9, 1.9]) for (let z of [-1.9, 1.9]) box(g, pine, 0.2, 2.46, 0.2, x, h + 1.24, z);
    cyl(g, 0x4f4536, 1.24, 1.35, 0, h + 3, 0, 4.08, 4).rotation.y = pi / 4;
    box(g, timber, 5.76, 0.15, 5.76, 0, h + 2.32, 0);
  }
}
export function makePosts(root, block, casts) {
  const cloth = hanCloth();
  for (const site of landmarks.slice(0,4)) {
    const g = group(root, site.x, 0, site.z);
    const obstacle = (x, z, w, d, h) => block(site.x + x, site.z + z, w, d, h);
    const flag = (x, z, h, a = 0) => {
      hanStandard(g, cloth, x, z, h, a);
      obstacle(x, z, 0.28, 0.28, h);
    };
    if (site.id === 'youbeiping' || site.id === 'yumen') {
      const east = site.id === 'youbeiping',
        height = east ? 12.3 : 7.7;
      rammedTower(group(g, 12, 0, -13), height, east);
      obstacle(12, -13, 6, 6, height + 3);
      flag(8, -9.5, height * 0.87 + 0.8, -0.38);
      if (!east) {
        rammedTower(group(g, -12, 0, -13), height, false);
        obstacle(-12, -13, 6, 6, height + 3);
        flag(-8, -9.5, 7.5, 0.38);
      } else {
        hostel(group(g, -1, 0, -14));
        obstacle(-1, -14, 8.55, 6.26, 4.88);
      }
    } else {
      hostel(group(g, -13.8, 0, 11, pi * 0.5));
      obstacle(-13.8, 11, 6.26, 8.55, 4.88);
      flag(-8.8, 9.2, 8.65, 1.05);
      if (site.id === 'jiuquan') {
        rammedTower(group(g, -15.3, 0, 2.42), 6.68, false);
        obstacle(-15.3, 2.42, 6, 6, 10);
      } else {
        stable(g, -14.8, 2.48);
        obstacle(-14.8, 2.48, 4.14, 6.54, 3.7);
      }
    }
    bake(g, false, false);
    casts.push(g);
  }
}
function cluster(g, x, z, r, color) {
  const stone = shape(g, rock, color, x, -0.17 * r, z, rn() * pi);
  stone.scale.set(1.18 * r, r, 0.89 * r);
  stone.rotation.x = 0.22 * rn();
  stone.rotation.z = -0.27 * rn();
}
function shelf(group, x, z, r, color) {
  // Each eroded layer follows the same footprint, with occasional little
  // ledges. Shared offsets keep the sloping strata joined edge-to-edge.
  const n = 13,
    verts = [],
    idx = [],
    profiles = [
      [-0.08, 1.17],
      [0.37, 0.95],
      [0.54, 0.9],
      [0.59, 0.79],
      [0.98, 0.7],
      [1.04, 0.64],
      [1.29, 0.47],
      [1.41, 0.28],
    ];
  const profile = profiles.map(([y, w]) => [y * (0.52 + rn() * 0.04), w]);
  const slopeX = rn() - 0.5,
    slopeZ = rn() - 0.5;
  const height = 0.74 + rn() * 0.87;
  for (let i = 0; i < n; i++) {
    const a = (tau * i) / n,
      angle = a + (rn() - 0.5) * 0.19;
    const dx = cos(angle),
      dz = sin(angle),
      bump = 0.84 + rn() * 0.23;
    for (let j = 0; j < profile.length; j++) {
      const [y, w] = profile[j];
      const k = w * (bump + 0.05 * rn());
      const h = y * height * (1 + 0.15 * dx + 0.11 * dz + 0.03 * rn());
      verts.push(dx * k + h * slopeX * 0.42, h, dz * k + h * slopeZ * 0.36);
      if (j) {
        const q = i * profile.length + j,
          p = ((i + 1) % n) * profile.length + j;
        idx.push(q - 1, q, p, p, p - 1, q - 1);
      }
    }
  }
  for (let i = 1; i < n - 1; i++)
    idx.push(profile.length - 1, (i + 2) * profile.length - 1, (i + 1) * profile.length - 1);
  const geom = new T.BufferGeometry();
  geom.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  geom.setIndex(idx);
  const faceted = geom.toNonIndexed();
  faceted.computeVertexNormals();
  shape(group, faceted, color, x, 0, z, rn() * tau).scale.setScalar(r);
  return height * 0.79 * r;
}
import {plans,inside,hamlets} from './cities.js';
export function wilds(root, block, casts, stream, mask, onRoad) {
  let edges;
  for (let side = 0; side < 4; side++) {
    for (let j = 0; j < 235; j++) {
      if(j%16===0)edges=group(root);
      const n = j * 8 + rn() * 3 - 940,
        r = 6 + rn() * 6;
      const x = side < 2 ? n : (side === 2 ? 1 : -1) * (922 + r);
      const z = side < 2 ? (side === 1 ? 840 + r : -820 - r) : 10 + n;
      const m = shape(edges, rock, [0xa56b44, 0xb47a51, 0x896453, 0x9d785d][j % 4], x, -1, z, rn() * 0.74);
      m.scale.set(r * 1.2, r * (0.53 + rn() * 0.89), r);
      if(j%16===15||j===234)bake(edges,false,false);
    }
  }
  const rocks = group(root);
  for (const [x, z, r] of [
    [-39, -31, 3.2],
    [39, -34, 4.5],
    [52, -110, 4.5],
    [-52, -138, 3],
    [-69, -161, 6.2],
    [-117, -127, 10.7],
    [-131, -146, 12.1],
    [-147, -158, 10.3],
    [-163, -171, 7.1],
    [-89, -169, 3.7],
    [-170, -144, 8.3],
    [-210, -211, 10.3],
    [-225, -233, 6.4],
    [-230, -251, 8.3],
    [-149, -214, 6.2],
    [-165, -268, 8.3],
    [-73, -298, 13.2],
    [126, -252, 6.7],
    [82, -209, 4.9],
    [34, -245, 4.6],
    [47, -282, 10.6],
    [164, -56, 6.1],
    [39, 22, 4.4],
    [-52, 1, 4.7],
    [8, 55, 5.2],
    [-114, 11, 7.3],
    [-135, -72, 8.5],
    [12, -135, 5.68],
    [-53, -106, 3.2],
    [180, -230, 8.4],
    [133, -86, 5],
    [92, -42, 3.3],
    [160, 10, 5.5],
    [-219, -414, 11.2],
    [-221, -452, 17],
    [-178, -457, 9],
    [-149, -445, 13],
    [-158, -401, 8],
    [-237, -329, 11],
    [-115, -320, 7.5],
    [-74, -435, 10.2],
    [-24, -463, 8],
    [4, -320, 6.6],
    [63, -344, 9.3],
    [97, -433, 12.5],
    [126, -407, 8.8],
    [232, -385, 5.6],
    [253, -455, 13.4],
    [198, -306, 9.4],
    [263, -235, 12.6],
    [239, -105, 8.4],
    [252, 18, 11.8],
    [-236, 4, 9.2],
    [-262, -114, 12.3],
    [-259, -168, 8.3],
    [-184, -85, 6.2],
  ]) {
    if (
      mask(x, z) || plans.some(c=>inside(c,{x,z},r+7)) || hamlets.some(([a,b])=>Math.hypot(x-a,z-b)<r+23) ||
      camps.some((c) => abs(c.x - x) < 21 + r && abs(c.z - z) < 19 + r) ||
      landmarks.some((c) => abs(c.x - x) < 18 + r && abs(c.z - z) < 15 + r)
    )
      continue;
    const color = x < -236 ? 0xbc7040 : x < -40 && z < -108 ? 0x756968 : z < -220 ? 0x764638 : 0xb76942;
    const h = shelf(rocks, x, z, r, color);
    block(x, z, r * 1.86, r * 1.86, h);
    for (let j = 0; j < 7; j++) {
      const a = (tau * j) / 7;
      cluster(rocks, x + r * 1.11 * cos(a), z + r * 0.93 * sin(a), r * 0.19, color + 0x201511);
    }
  }
  bake(rocks, false, false);
  casts.push(rocks);
  const river = group(root);
  for (let i = 0; i < stream.length; i++) {
    const [x, z] = stream[i];
    for (let s of [-1, 1]) {
      const tx = x + s * (3 + rn() * 1.4);
      if (onRoad(tx, z)) continue;
      cluster(river, tx, z, 0.18 + rn() * 0.39, 0x787268);
      for (let j = 0; j < 3; j++) {
        const h = 0.45 + rn() * 0.88;
        const m = cyl(
          river,
          j % 2 ? 0x827938 : 0x758139,
          0.018,
          h,
          tx + rn() - 0.5,
          h * 0.43,
          z + rn() - 0.5,
          0.069,
          3,
        );
        m.rotation.z = 0.35 * rn();
      }
    }
    if (i % 3 !== 2) continue;
    const scale = rn() * 0.58 + 0.65;
    const tx = x + 7 + rn() * 6;
    if (onRoad(tx, z)) continue;
    const tree = group(river, tx, 0, z, rn() * tau);
    tree.scale.setScalar(scale);
    cyl(tree, 0x725536, 0.09, 3.2, 0, 1.5, 0, 0.26, 7);
    for (let j = 0; j < 5; j++) {
      const a = j * 2.32;
      const crown = shape(
        tree,
        rock,
        [0x9f9736, 0xb6a549, 0x767c31, 0x90832d, 0x718135][i % 5],
        sin(a) * 0.55,
        2.66 + j * 0.68,
        cos(a) * 0.45,
        a,
      );
      crown.scale.set(1.15 - j * 0.09, 1.55, 1.02 - j * 0.07);
    }
    block(tx, z, 0.43 * scale, 0.43 * scale, 2.93 * scale);
  }
  bake(river, false, false);
  casts.push(river);
  const shore = group(root);
  for (let i = 0; i < 144; i++) {
    const a = (tau * i) / 144;
    if (cos(a) < -0.68 && sin(a) < 0.52) continue;
    const x = 207 + cos(a) * (16 + rn() * 2),
      z = -367 + sin(a) * (24 + rn() * 2);
    cluster(shore, x, z, 0.16 + rn() * 0.57, 0x786955);
    if (i % 8) continue;
    const g = group(shore, x, 0, z);
    g.scale.setScalar(0.75 + rn() * 0.69);
    cyl(g, 0xb19872, 0.1, 3.65, 0, 1.67, 0, 0.27, 7);
    for (let j = 0; j < 4; j++)
      shape(
        g,
        rock,
        j % 2 ? 0xac9d44 : 0xcdb85c,
        sin(j * 3) * 0.61,
        3.4 + j * 0.89,
        cos(j * 3) * 0.58,
        j * 1.3,
      ).scale.set(1.34 - j * 0.17, 1.83, 1.13 - j * 0.11);
    block(x, z, 0.42, 0.42, 3);
  }
  bake(shore, false, false);
  casts.push(shore);
}
// Each patch stores only positions and packed vertex colours. Solid accents
// share a single unlit draw with the blades rather than many separate meshes.
export function groundCover(root, mask) {
  const patches = [],
    material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  const n = 17,
    span = 1850 / n;
  for (let u = 0; u < n; u++)
    for (let v = 0; v < n; v++) {
      const x0 = (u - 8) * span,
        z0 = (v - 8) * span + 10;
      const pos = [],
        colors = [];
      function blade(x, z, h, r, k) {
        const dx = rn() - 0.5,
          dz = rn() - 0.5,
          y = h * (0.34 + rn());
        x += dx * 0.49;
        z += dz * 0.49;
        const blade = r + y * 0.044;
        pos.push(
          x - blade,
          -0.014,
          z - blade,
          x + blade,
          -0.014,
          z + blade,
          x + dx * y + 0.06,
          y,
          z + dz * y,
        );
        const tint = (0.5 + rn() * 0.5) * k;
        for (const light of [0.42, 0.58, 1.26])
          colors.push(
            min(255, tint * light * 248),
            min(255, tint * light * (k < 0.76 ? 246 : 185)),
            min(255, tint * light * (k > 1 ? 192 : 76)),
          );
      }
      for (let i = 0; i < 520; i++) {
        let x = x0 + (rn() - 0.5) * span,
          z = z0 + (rn() - 0.5) * span;
        const meadow = ((x - 207) / 47) ** 2 + ((z + 367) / 52) ** 2 < 1;
        if (meadow && ((x - 207) / 16) ** 2 + ((z + 367) / 24) ** 2 < 1) continue;
        const nearRiver = meadow || (x > 99 && x < 173 && z < -103 && z > -261);
        if (
          (abs(x) < 20 && z > -11 && z < 24) ||
          mask(x, z) === 2 ||
          plans.some(c=>inside(c,{x,z})) || camps.some((c) => abs(c.x - x) < 17 && abs(c.z - z) < 13) ||
          landmarks.some((c) => abs(c.x - x) < 16 && abs(c.z - z) < 14)
        )
          continue;
        if (!nearRiver && rn() < 0.47 - 0.22 * sin(0.28 * x + 0.23 * z)) continue;
        const h = 0.086 + rn() ** 2 * (nearRiver ? 0.55 : 0.39);
        for (let j = 0; j < (nearRiver ? 8 : 7); j++)
          blade(x, z, h, 0.012, meadow && j === 0 ? 1.28 : nearRiver ? 0.68 : 1);
      }
      for (let i = 0; i < 112; i++) {
        const x = x0 + (rn() - 0.5) * span,
          z = z0 + (rn() - 0.5) * span;
        if ((abs(x) < 20 && z > -11 && z < 24) || mask(x, z) > 0) continue;
        const r = 0.047 + rn() ** 3 * 0.32;
        const h = r * 0.54;
        pos.push(
          x - r,
          0,
          z,
          x,
          0,
          z - r,
          x,
          h,
          z,
          x,
          0,
          z - r,
          x + r,
          0,
          z,
          x,
          h,
          z,
          x + r,
          0,
          z,
          x,
          0,
          z + r,
          x,
          h,
          z,
          x,
          0,
          z + r,
          x - r,
          0,
          z,
          x,
          h,
          z,
        );
        for (const k of [0.82, 1, 0.65, 0.5])
          for (let j = 0; j < 3; j++) colors.push(141 * k, 89 * k, 45 * k);
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new T.Uint8BufferAttribute(colors, 3, true));
      const obj = shape(root, geo, material);
      obj.castShadow = obj.receiveShadow = false;
      patches.push({ obj, x: x0, z: z0 });
    }
  let lastX = 9999,
    lastZ = 9999;
  return function update(camera) {
    const p = camera.position;
    if ((p.x - lastX) ** 2 + (p.z - lastZ) ** 2 < 64) return;
    lastX = p.x;
    lastZ = p.z;
    for (const tile of patches) tile.obj.visible = (tile.x - p.x) ** 2 + (tile.z - p.z) ** 2 < 130 * 130;
  };
}
