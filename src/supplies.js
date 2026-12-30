import * as T from 'three';
import { rackDisplay } from './armory-models.js';
import { group, shape, box, cyl, egg, rod, mat, canvas, plane, pi, tau, sin, cos, rn, V } from './land.js';
const wood = 0x804126,
  dark = 0x402623,
  light = 0xc38a4f,
  metal = 0x35353b,
  bronze = 0xb68444,
  red = 0x96231a,
  rope = 0xd3ae68,
  hide = 0xce9857;
export function populate(base, things, fires, block) {
  function prop(kind, x, z, w, d, h, a = 0) {
    let o = group(base, x, 0, z, a);
    if (w) block(x, z, w, d, h);
    if (kind) things.push({ kind, x, z, h, reach: 1.8 + Math.max(w, d) * 0.33, active: true });
    return o;
  }
  const grainSack = new T.DodecahedronGeometry(1, 1);
  function sack(g, x, y, z) {
    shape(g, grainSack, hide, x, y + 0.19, z, 0.1).scale.set(0.29, 0.23, 0.418);
    cyl(g, light, 0.05, 0.07, x, y + 0.42, z, 0.08, 8);
  }
  function crate(g, x, y, z, s = 1) {
    let b = group(g, x, y, z);
    b.scale.setScalar(s);
    for (let i = 0; i < 5; i++) box(b, i % 2 ? wood : 0x99562e, 0.71, 0.114, 0.68, 0, 0.06 + 0.121 * i, 0);
    for (let k of [-1, 1]) {
      for (let l of [-1, 1]) box(b, light, 0.069, 0.66, 0.06, 0.35 * k, 0.327, 0.337 * l);
      box(b, 0xb28959, 0.805, 0.067, 0.75, 0, 0.317 + k * 0.29, 0);
      box(b, metal, 0.076, 0.69, 0.77, k * 0.228, 0.33, 0);
    }
  }
  function pole(g, x, z, scale = 1) {
    let o = group(g, x, 0, z);
    o.scale.setScalar(scale);
    cyl(o, wood, 0.022, 2.04, 0, 1.03, 0, 0.03, 8);
    cyl(o, metal, 0.04, 0.21, 0, 1.96, 0, 0.033, 8);
    cyl(o, 0xadada1, 0.004, 0.27, 0, 2.2, 0, 0.06, 4);
    cyl(o, red, 0.04, 0.18, 0, 1.84, 0, 0.105, 7);
  }
  // War drums on wooden trestles.
  for (let [x, z, a] of [
    [-4.9, 5.5, 0.48],
    [5.65, -6, -0.37],
  ]) {
    const g = prop('drum', x, z, 1.65, 1.02, 1.94, a);
    for (let side of [-1, 1]) {
      box(g, dark, 0.155, 1.89, 0.18, 0.758 * side, 0.95, 0);
      box(g, wood, 0.25, 0.16, 0.94, 0.758 * side, 0.096, 0);
      cyl(g, bronze, 0.037, 0.18, 0.763 * side, 1.12, 0);
    }
    box(g, wood, 1.75, 0.14, 0.2, 0, 0.32, 0);
    let d = group(g, 0, 1.19, 0);
    d.rotation.x = pi / 2 - 0.13;
    cyl(d, red, 0.625, 0.77, 0, 0, 0, 0.625, 28);
    for (let k of [-1, 1]) {
      cyl(d, bronze, 0.65, 0.061, 0, 0.36 * k, 0, 0.65, 32);
      cyl(d, 0xe3bc7d, 0.616, 0.023, 0, 0.401 * k, 0, 0.616, 32);
      for (let i = 0; i < 20; i++) {
        let a = (tau * i) / 20;
        cyl(d, 0x744327, 0.026, 0.022, cos(a) * 0.536, 0.419 * k, sin(a) * 0.536, 0.026, 7);
      }
      cyl(d, 0xbf6436, 0.242, 0.012, 0, 0.42 * k, 0, 0.242, 32);
      cyl(d, 0xf0bc75, 0.202, 0.013, 0, 0.432 * k, 0, 0.202, 28);
      cyl(d, 0x8b3421, 0.089, 0.012, 0, 0.443 * k, 0, 0.089, 24);
    }
    rod(g, light, 0.033, V(-0.64, 0.47, 0.28), V(0.1, 0.53, 0.36));
    egg(g, red, 0.078, 0.068, 0.07, 0.1, 0.53, 0.36);
  }
  for (let [x, z, a] of [
    [5.32, 5.36, -0.55],
    [-9.3, 10.3, pi / 2],
    [-8.45, -5.83, 0.8],
    [8.7, 19, pi],
  ]) {
    const o = prop('rack', x, z, 1.96, 1.13, 2.4, a);
    for (let k of [-1, 1]) {
      box(o, dark, 0.105, 1.42, 0.125, k * 0.97, 0.72, 0);
      box(o, wood, 0.18, 0.11, 0.83, k * 0.97, 0.073, 0);
      box(o, light, 2.08, 0.09, 0.125, 0, k * 0.56 + 0.7, 0);
    }
    for (let j = 0; j < 7; j++) {
      let p = group(o, -0.76 + j * 0.25, 0, 0.19);
      p.rotation.x = -0.074;
      pole(p, 0, 0, 0.98 + 0.16 * rn());
    }
    rackDisplay(o).position.z = 0.23;
  }
  for (let [x, z] of [
    [-8.2, 15.49],
    [9.05, -2.7],
  ]) {
    let g = prop('well', x, z, 1.91, 1.75, 2.35);
    cyl(g, 0x263637, 0.78, 0.41, 0, 0.32, 0);
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 14; i++) {
        let a = ((i + (j % 2) * 0.5) * tau) / 14;
        box(
          g,
          [0x9b7961, 0xb89a78, 0xb18e6c][(i + j) % 3],
          0.37,
          0.2,
          0.267,
          sin(a) * 0.815,
          0.105 + j * 0.208,
          cos(a) * 0.815,
          a,
        );
      }
    for (let s of [-1, 1]) box(g, dark, 0.124, 2.24, 0.115, s * 0.846, 1.12, 0);
    rod(g, wood, 0.12, V(-1.12, 1.91, 0), V(1.12, 1.91, 0));
    rod(g, rope, 0.15, V(-0.28, 1.91, 0), V(0.28, 1.91, 0));
    cyl(g, rope, 0.018, 0.946, 0, 1.46, 0.132);
    cyl(g, light, 0.19, 0.292, 0, 0.85, 0.132, 0.144, 13);
    for (let y of [0.74, 0.97]) cyl(g, metal, 0.182, 0.024, 0, y, 0.132);
  }
  const targetData = [];
  for (let [x, z] of [
    [-13.1, -5.4],
    [-16.2, -5.4],
    [13.1, -5.4],
    [16.2, -5.4],
    [7.3, 15.68],
  ]) {
    let g = prop('dummy', x, z, 0.63, 0.66, 1.9);
    box(g, wood, 0.2, 1.89, 0.18, 0, 0.96, 0);
    box(g, wood, 1.5, 0.12, 0.13, 0, 1.39, 0);
    cyl(g, rope, 0.315, 0.83, 0, 1.09, 0, 0.24, 13);
    for (let k = 0; k < 5; k++)
      cyl(g, k % 2 ? wood : 0x9c7441, 0.267 + k * 0.024, 0.034, 0, 0.745 + k * 0.178, 0);
    egg(g, 0xc9a053, 0.219, 0.244, 0.204, 0, 1.718, 0);
    cyl(g, red, 0.224, 0.078, 0, 1.779, 0, 0.217, 12);
    for (let k of [-1, 1]) rod(g, light, 0.105, V(k * 0.35, 1.38, 0), V(k * 0.62, 1.38, 0));
    let face = group(g, 0, 1.2, 0.259);
    face.rotation.x = pi / 2;
    for (let j = 0; j < 5; j++)
      cyl(face, j % 2 ? 0xecd28c : red, 0.29 - j * 0.056, 0.028, 0, j * 0.023, 0, 0.29 - j * 0.056, 24);
  }
  for (let [x, z] of [
    [-5.62, 11.1],
    [6.36, 10.45],
    [-4.96, -7.81],
    [4.96, -7.81],
    [-7.6, 20.3],
    [7.6, 20.3],
    [-17.26, -18.2],
    [17.26, -18.2],
  ]) {
    let g = prop('fire', x, z, 0.77, 0.77, 1.49);
    for (let i = 0; i < 3; i++) {
      let a = (i * tau) / 3;
      rod(
        g,
        0x4b2815,
        0.058,
        V(cos(a) * 0.414, 0.046, sin(a) * 0.414),
        V(-cos(a) * 0.22, 1.26, -sin(a) * 0.22),
      );
    }
    cyl(g, metal, 0.44, 0.315, 0, 1.15, 0, 0.211, 15);
    cyl(g, bronze, 0.45, 0.062, 0, 1.285, 0, 0.454, 15);
    cyl(g, 0x3a1e18, 0.393, 0.046, 0, 1.31, 0);
    fires.push(things.at(-1));
  }
  for (let [x, z, a] of [
    [-6.09, 18.5, 0.05],
    [8.02, 1.5, -0.75],
    [-8.27, 0.8, 0.7],
    [8.8, 12.29, -0.32],
    [10.5, -9.65, 0],
    [-14, 20.24, 0],
  ]) {
    let g = prop('supply', x, z, 2.17, 1.37, 1.22, a);
    crate(g, -0.42, 0, 0, 1.31);
    crate(g, -0.52, 0.888, 0.035, 0.75);
    crate(g, 0.435, 0, -0.14);
    sack(g, 0.418, 0.69, -0.13);
    sack(g, 0.59, 0, 0.534);
    for (let i = 0; i < 3; i++) {
      const jar = group(g, -0.875 + 0.24 * i, 0.012, 0.762);
      cyl(jar, 0x6d4334, 0.112, 0.25, 0, 0.135, 0, 0.093, 10);
      cyl(jar, 0x975133, 0.054, 0.08, 0, 0.304, 0, 0.113, 10);
      cyl(jar, red, 0.079, 0.037, 0, 0.364, 0);
    }
  }
  for (let [x, z, a] of [
    [-12.36, 17.7, -0.35],
    [12.45, 16.5, 0.25],
    [-9.55, -21.68, 1.13],
  ]) {
    const g = prop('wagon', x, z, 2.38, 3.1, 1.61, a);
    for (let i = 0; i < 8; i++) box(g, light, 0.192, 0.121, 2.18, -0.706 + i * 0.202, 0.785, 0);
    for (let k of [-1, 1]) {
      box(g, wood, 0.104, 0.118, 4.21, k * 0.598, 0.67, 0.94);
      for (let j = 0; j < 3; j++) box(g, wood, 0.116, 0.115, 2.23, k * 0.806, 0.94 + j * 0.173, 0);
      for (let j of [-1, 1]) box(g, dark, 0.11, 0.84, 0.15, k * 0.756, 1.096, j * 0.986);
      const wheel = group(g, k * 1.01, 0.7, -0.136);
      wheel.rotation.y = pi / 2;
      for (let j = 0; j < 10; j++) box(wheel, wood, 0.056, 1.36, 0.056, 0, 0, 0).rotation.z = pi * j * 0.1;
      shape(wheel, new T.TorusGeometry(0.652, 0.068, 5, 24), dark);
      egg(wheel, bronze, 0.143, 0.143, 0.153, 0, 0, 0);
    }
    crate(g, 0, 0.85, -0.49);
    sack(g, -0.16, 0.86, 0.422);
    sack(g, 0.36, 0.86, 0.39);
  }
  // Keep the approach to the old fort marked by Han pennants.
  for (let [x, z] of [
    [-6, -19],
    [6, -19],
  ]) {
    let g = prop('post', x, z, 0.25, 0.25, 4.05);
    cyl(g, wood, 0.057, 4.8, 0, 2.4, 0, 0.081);
    cyl(g, bronze, 0.006, 0.35, 0, 4.925, 0, 0.134, 5);
    // Fold the silk along the flying edge. Both faces and the woven borders
    // go into the same static mesh as the rest of the garrison equipment.
    const silk = (u, v) => [
      -0.042 - u * 1.82,
      4.597 - v * 1.246 + u * (0.106 * sin(6 * u) - 0.075),
      0.137 * sin(10 * u + 0.72 * v) * (0.18 + 0.82 * u) + 0.037 * sin(15 * u + v),
    ];
    function ribbon(tone, start, end, upper, lower, count = 20) {
      const pts = [];
      for (let i = 0; i < count; i++) {
        const l = start + ((end - start) * i) / count,
          r = start + ((end - start) * (i + 1)) / count;
        const a = silk(l, upper(l)),
          b = silk(r, upper(r)),
          c = silk(r, lower(r)),
          d = silk(l, lower(l));
        for (const vertex of [a, b, c, a, c, d, c, b, a, d, c, a]) pts.push(...vertex);
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
      geo.computeVertexNormals();
      shape(g, geo, tone);
    }
    ribbon(
      0x60201c,
      0,
      1,
      () => 0,
      (u) => 0.042 * (1 - u),
    );
    ribbon(
      0xeab765,
      0,
      1,
      (u) => 0.042 * (1 - u),
      (u) => 0.076 * (1 - u),
    );
    // Cut the lozenge directly into the silk so neither face clips the folds.
    const hem = (u) => 0.076 * (1 - u), edge = (u) => 0.921 * (1 - u);
    ribbon(0xbb2418, 0, 0.1, hem, edge, 2);
    ribbon(0xbb2418, 0.3, 1, hem, edge, 14);
    const diamond = (size) => (u) => 0.397 + Math.sign(size) * 1.52 * Math.max(0, Math.abs(size) - Math.abs(u - 0.2));
    const cuts = [hem, ...[-0.1, -0.075, -0.04, 0.04, 0.075, 0.1].map(diamond), edge];
    const dyes = [0xbb2418, 0xeeb357, 0x721a15, 0xf0bf67, 0x721a15, 0xeeb357, 0xbb2418];
    dyes.forEach((tone, i) => ribbon(tone, 0.1, 0.3, cuts[i], cuts[i+1], 8));
    ribbon(
      0xeab765,
      0,
      1,
      (u) => 0.921 * (1 - u),
      (u) => 0.955 * (1 - u),
    );
    ribbon(
      0x60201c,
      0,
      1,
      (u) => 0.955 * (1 - u),
      (u) => 1 - u,
    );
    for (const y of [3.38, 3.97, 4.55]) cyl(g, bronze, 0.076, 0.049, 0, y, 0, 0.076, 8);
    box(g, bronze, 0.12, 0.13, 0.14, 0, 3.3, 0);
  }
}
export function fireFX(scene, fires) {
  const img = canvas(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 1, 64, 64, 62);
    g.addColorStop(0, 'rgba(255,255,165,1)');
    g.addColorStop(0.32, 'rgba(255,168,19,.92)');
    g.addColorStop(0.64, 'rgba(251,69,9,.42)');
    g.addColorStop(1, 'rgba(200,50,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const flame = new T.SpriteMaterial({
    map: img,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  for (let f of fires) {
    f.mesh = group(scene, f.x, 1.3, f.z);
    for (let i = 0; i < 4; i++) f.mesh.add(new T.Sprite(flame));
  }
  let last = -1;
  return (t, p) => {
    if (t - last < 1 / 30) return;
    last = t;
    for (let f of fires) {
      let g = f.mesh;
      g.visible = f.active && Math.abs(p.x - f.x) < 44 && Math.abs(p.z - f.z) < 44;
      if (!g.visible) continue;
      for (let j = 0; j < 4; j++) {
        let s = g.children[j],
          phase = t * 1.78 + j * 0.231 + f.x,
          k = phase - Math.floor(phase);
        s.position.set(
          0.134 * sin(j * 4.6 + t * 10) * k - 0.124 * k,
          0.079 + 0.489 * k,
          0.15 * cos(j * 6.4 + t * 6) * k,
        );
        s.scale.set(0.63 - 0.31 * k, 0.47 + 0.6 * k, 0.34);
      }
    }
  };
}
