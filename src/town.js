import * as T from 'three';
import { camps } from './world.js';
import { hamlets } from './cities.js';
import { cities as waystations } from './geography.js';
import { roads } from './terrain.js';
import { cos, sin, pi, tau, clamp, abs, hypot, min, max, V } from './land.js';

const ink = 0x211c1b,
  skin = 0xc78c62,
  leather = 0x562f22,
  iron = 0x313941,
  gold = 0xc6974c,
  straw = 0xc99553,
  linen = 0xf5dfb5,
  red = 0x9f271c,
  boot = 0x342521,
  white = 0xffffff;

// The courtyard residents share rigid, vertex-coloured parts. A gait, a
// gesture or a change of tunic colour doesn't split the draw into more calls.
function sculpt(build) {
  const pos = [],
    normal = [],
    colour = [],
    indices = [],
    matrix = new T.Matrix4(),
    q = new T.Quaternion(),
    axis = V(0, 1, 0);
  function add(g, c, x, y, z, rot) {
    const off = pos.length / 3,
      rgb = new T.Color(c);
    if (rot) g.applyMatrix4(matrix.makeRotationFromQuaternion(rot));
    const p = g.attributes.position,
      n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      pos.push(x + p.getX(i), y + p.getY(i), z + p.getZ(i));
      normal.push(n.getX(i), n.getY(i), n.getZ(i));
      const shade = 0.93 + n.getY(i) * 0.095;
      colour.push(rgb.r * shade, rgb.g * shade, rgb.b * shade);
    }
    for (const i of g.index.array) indices.push(i + off);
  }
  function ball(c, x, y, z, w, h, d, segments = 8, rows = 5) {
    add(new T.SphereGeometry(1, segments, rows).scale(w, h, d), c, x, y, z);
  }
  function box(c, x, y, z, w, h, d, rz = 0) {
    add(new T.BoxGeometry(w, h, d), c, x, y, z, q.setFromAxisAngle(V(0, 0, 1), rz));
  }
  function band(c, y1, y2, top, bottom = top, depth = 0.78, z = 0, x = 0, n = 10) {
    add(new T.CylinderGeometry(top, bottom, y2 - y1, n).scale(1, 1, depth), c, x, (y1 + y2) * 0.5, z);
  }
  function line(c, r, a, b) {
    const A = V(...a),
      B = V(...b),
      d = B.clone().sub(A);
    add(
      new T.CylinderGeometry(r, r, d.length(), 5),
      c,
      (A.x + B.x) / 2,
      (A.y + B.y) / 2,
      (A.z + B.z) / 2,
      q.setFromUnitVectors(axis, d.normalize()),
    );
  }
  // Each cross section is a horizontal ellipse. Vary its depth, centre and
  // vertex colour to model seams, folded cloth and the planes of a face.
  const simplified = [];
  function loft(c, profile, sides = 12, folds = 0) {
    const off = pos.length / 3,
      rgb = new T.Color(c),
      begin = indices.length;
    for (const [j, [y, rx, rz, cz = 0, value = 1]] of profile.entries()) {
      for (let i = 0; i < sides; i++) {
        const a = (tau * i) / sides,
          sa = sin(a),
          ca = cos(a);
        const pleat = folds * (i % 2 ? 1 : -1);
        const shade = value * (1 + pleat * 4 + ca * 0.04);
        const r = (rx + rz) / 2;
        const prev = profile[max(0, j - 1)],
          next = profile[min(j + 1, profile.length - 1)];
        const slope =
          ((prev[1] - next[1]) * sa * sa +
            (prev[2] - next[2]) * ca * ca +
            ((prev[3] || 0) - (next[3] || 0)) * ca) /
          (next[0] - prev[0]);
        const n = V((sa * r) / rx, slope, (ca * r) / rz).normalize();
        pos.push(rx * sa * (1 + pleat), y, rz * ca * (1 + pleat) + cz);
        normal.push(n.x, n.y, n.z);
        colour.push(rgb.r * shade, rgb.g * shade, rgb.b * shade);
        if (j) {
          const a = off + (j - 1) * sides + i,
            b = off + (j - 1) * sides + ((i + 1) % sides);
          indices.push(a, b, a + sides, b, b + sides, a + sides);
        }
      }
    }
    if (sides >= 12 || profile.length > 8) {
      const coarse = [],
        stride = sides >= 12 ? 2 : 1;
      for (let row = 0; row < profile.length - 1; ) {
        const next = min(profile.length - 1, row + (profile.length > 8 ? 3 : 1));
        for (let i = 0; i < sides; i += stride) {
          const a = off + row * sides + i,
            b = off + row * sides + ((i + stride) % sides),
            h = (next - row) * sides;
          coarse.push(a, b, a + h, b, b + h, a + h);
        }
        row = next;
      }
      simplified.push({ begin, end: indices.length, coarse });
    }
  }
  // A coloured five-sided stitch or a highlight fits in a single triangle fan.
  function patch(c, points) {
    const off = pos.length / 3,
      rgb = new T.Color(c);
    for (const [x, y, z, k = 1] of points) {
      pos.push(x, y, z);
      normal.push(0, 0, 1);
      colour.push(rgb.r * k, rgb.g * k, rgb.b * k);
    }
    let area = 0;
    points.forEach(([x, y], i) => {
      const q = points[(i + 1) % points.length];
      area += x * q[1] - q[0] * y;
    });
    for (let i = 2; i < points.length; i++)
      indices.push(off, off + (area > 0 ? i - 1 : i), off + (area > 0 ? i : i - 1));
  }
  let distant;
  build({
    ball,
    box,
    band,
    line,
    loft,
    patch,
    detail: () => {
      distant = indices.length;
    },
  });
  const geo = new T.BufferGeometry();
  for (const [name, array] of [
    ['position', pos],
    ['normal', normal],
    ['color', colour],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(array, 3));
  // Both LODs share the same vertex buffer and instancing data. Distance
  // changes only the range of indices submitted with an existing draw.
  if (distant || simplified.length) {
    const near = indices.length;
    if (simplified.length) {
      let cursor = 0;
      for (const s of simplified) {
        if (distant && s.begin >= distant) break;
        indices.push(...indices.slice(cursor, s.begin), ...s.coarse);
        cursor = s.end;
      }
      indices.push(...indices.slice(cursor, distant || near));
    }
    geo.userData.lod = {
      near,
      start: simplified.length ? near : 0,
      far: simplified.length ? indices.length - near : distant,
    };
    geo.setDrawRange(0, near);
  }
  geo.setIndex(indices);
  return geo;
}

function wardrobe(scene, count) {
  const batches = [],
    fabric = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
  function batch(name, build, capacity = count, material = fabric) {
    const mesh = new T.InstancedMesh(typeof build === 'function' ? sculpt(build) : build, material, capacity);
    mesh.name = 'town / ' + name;
    mesh.receiveShadow = material === fabric;
    mesh.castShadow = false;
    // Cull individuals before posing, as the population spans the map.
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.count = 0;
    batches.push(mesh);
    scene.add(mesh);
    const src=mesh.geometry,lod=src.userData.lod;
    if(lod){
      // Share vertex buffers across both detail levels.
      const geo=new T.BufferGeometry();
      for(const [key,attr] of Object.entries(src.attributes))geo.setAttribute(key,attr);
      geo.setIndex(src.index);geo.setDrawRange(lod.start,lod.far);
      src.setDrawRange(0,lod.near);
      const far=new T.InstancedMesh(geo,material,capacity);
      far.count=0;far.name=mesh.name+' / distant';far.frustumCulled=false;
      far.instanceMatrix.setUsage(T.DynamicDrawUsage);far.receiveShadow=mesh.receiveShadow;
      scene.add(far);batches.push(far);mesh.farBatch=far;
    }
    return mesh;
  }
  const robe = batch('wrap tunic', ({ loft }) => {
    loft(
      white,
      [
        [-0.304, 0.269, 0.221, 0, 0.61],
        [-0.294, 0.282, 0.23, 0, 0.73],
        [-0.278, 0.28, 0.229, 0, 1.08],
        [-0.265, 0.279, 0.226, 0, 0.47],
        [-0.249, 0.277, 0.224, 0, 1.09],
        [-0.057, 0.222, 0.176, 0, 0.95],
        [0.028, 0.191, 0.144, 0, 0.57],
        [0.098, 0.172, 0.127, 0, 0.7],
        [0.13, 0.181, 0.142, 0, 1.03],
        [0.149, 0.176, 0.134, 0, 0.84],
        [0.186, 0.185, 0.138, 0, 0.97],
        [0.39, 0.222, 0.154, 0, 1.1],
        [0.45, 0.177, 0.109, 0, 0.85],
        [0.478, 0.078, 0.07, 0, 0.68],
      ],
      20,
      0.034,
    );
  });
  const trim = batch('crossover and sash', ({ band, patch, box, detail, ball }) => {
    band(0x633921, 0.018, 0.092, 0.196, 0.205, 0.78, 0, 0, 16);
    band(0xb9884e, 0.043, 0.064, 0.206, 0.208, 0.78, 0, 0, 16);
    patch(leather, [
      [-0.074, 0.055, 0.174],
      [-0.041, 0.055, 0.174],
      [-0.03, -0.197, 0.222],
      [-0.074, -0.175, 0.218],
    ]);
    patch(0xa5673c, [
      [-0.077, 0.05, 0.165],
      [-0.046, 0.05, 0.165],
      [-0.117, -0.147, 0.18],
      [-0.149, -0.146, 0.159],
    ]);
    box(gold, -0.067, 0.051, 0.166, 0.068, 0.05, 0.025);
    for (const s of [-1, 1]) {
      const z = s === 1 ? 0.008 : 0;
      for (const [c, a, b] of [
        [linen, 0.065, 0.088],
        [0x3b302b, 0.088, 0.123],
        [0xebbf72, 0.103, 0.109],
      ]) {
        const collar = (r, y) => [
          s * (r - (0.47 - y) * 0.68),
          y,
          (y > 0.44 ? 0.097 : y > 0.36 ? 0.16 : 0.168) + z + (c === 0xebbf72 ? 0.003 : 0),
        ];
        for (const [h, l] of [
          [0.47, 0.395],
          [0.395, 0.33],
          [0.33, s === 1 ? 0.238 : 0.31],
        ])
          patch(c, [collar(a, h), collar(b, h), collar(b, l), collar(a, l)]);
      }
    }
    patch(0x3b302b, [
      [-0.095, 0.238, 0.176],
      [-0.034, 0.238, 0.176],
      [-0.123, 0.096, 0.104],
      [-0.163, 0.096, 0.074],
    ]);
    patch(0xebbf72, [
      [-0.059, 0.238, 0.179],
      [-0.053, 0.238, 0.179],
      [-0.138, 0.096, 0.098],
      [-0.145, 0.096, 0.093],
    ]);
    detail();
    ball(0x286d64, -0.067, 0.051, 0.178, 0.021, 0.016, 0.011);
    for (let i = 0; i < 3; i++) {
      const y = -0.04 - 0.039 * i;
      box(0xd9a959, -0.053, y, 0.2 - i * -0.006, 0.018, 0.018, 0.009, pi / 4);
    }
    band(0xe2be79, 0.028, 0.034, 0.206, 0.208, 0.782, 0, 0, 16);
    band(0xe2be79, 0.081, 0.086, 0.201, 0.201, 0.782, 0, 0, 16);
    box(leather, 0.125, -0.035, 0.145, 0.09, 0.108, 0.047, 0.08);
    box(0x8b5631, 0.125, -0.01, 0.167, 0.096, 0.063, 0.014, 0.08);
    box(gold, 0.125, -0.03, 0.178, 0.019, 0.019, 0.01, pi / 4);
  });
  const face = batch('faces', ({ band, ball, loft, patch, detail }) => {
    band(0xb77751, -0.063, 0.084, 0.061, 0.071, 1);
    loft(
      0xd89a72,
      [
        [0.013, 0.034, 0.048, 0.048, 0.61],
        [0.031, 0.064, 0.07, 0.034, 0.81],
        [0.07, 0.09, 0.092, 0.018, 1],
        [0.117, 0.109, 0.106, 0.012, 1.13],
        [0.146, 0.11, 0.101, 0.012, 0.81],
        [0.171, 0.112, 0.104, 0.014, 1.04],
        [0.212, 0.11, 0.101, 0.012, 0.93],
        [0.263, 0.072, 0.073, 0.003, 0.7],
      ],
      16,
    );
    ball(ink, 0, 0.18, -0.034, 0.123, 0.136, 0.123, 12);
    loft(
      ink,
      [
        [0.202, 0.11, 0.11, 0.009, 0.82],
        [0.229, 0.117, 0.115, 0.012, 1],
        [0.267, 0.106, 0.102, 0.008, 1.4],
        [0.3, 0.072, 0.067, -0.01, 1.6],
        [0.314, 0.012, 0.023, -0.028, 0.9],
      ],
      18,
      0.045,
    );
    for (const s of [-1, 1]) {
      ball(0xc6855e, 0.108 * s, 0.119, -0.005, 0.021, 0.036, 0.021, 6, 4);
      patch(ink, [
        [s * 0.08, 0.218, 0.089],
        [s * 0.108, 0.204, 0.06],
        [s * 0.105, 0.121, 0.05],
        [s * 0.097, 0.147, 0.066],
      ]);
    }
    detail();
    // Nose bridge, warm cheek edges and a small cupid's bow.
    loft(
      0xd28c60,
      [
        [0.096, 0.009, 0.008, 0.117, 0.63],
        [0.104, 0.019, 0.015, 0.12, 0.89],
        [0.114, 0.015, 0.019, 0.122, 1.21],
        [0.157, 0.009, 0.007, 0.11, 0.94],
        [0.17, 0.012, 0.006, 0.112, 0.99],
      ],
      8,
    );
    patch(0x893631, [
      [-0.027, 0.077, 0.111],
      [-0.009, 0.08, 0.114],
      [0, 0.078, 0.115],
      [0.009, 0.08, 0.114],
      [0.027, 0.077, 0.111],
      [0, 0.072, 0.115],
    ]);
    patch(0xb35243, [
      [-0.025, 0.075, 0.112],
      [0.025, 0.075, 0.112],
      [0.012, 0.066, 0.113],
      [-0.012, 0.066, 0.113],
    ]);
    patch(0x582f26, [
      [-0.026, 0.078, 0.112],
      [0, 0.075, 0.117],
      [0.026, 0.078, 0.112],
      [0, 0.072, 0.117],
    ]);
    for (const s of [-1, 1]) {
      const side = (c, p) =>
        patch(
          c,
          p.map(([x, y, z]) => [x * s, y, z]),
        );
      ball(0x9f563e, 0.114 * s, 0.123, 0.012, 0.008, 0.02, 0.005, 5, 3);
      ball(0x82452c, 0.011 * s, 0.102, 0.131, 0.0046, 0.002, 0.003, 5, 3);
      side(0x6a3826, [
        [0.014, 0.14, 0.117],
        [0.031, 0.152, 0.111],
        [0.057, 0.155, 0.104],
        [0.079, 0.15, 0.092],
        [0.056, 0.139, 0.107],
        [0.029, 0.137, 0.115],
      ]);
      side(0xffecd6, [
        [0.017, 0.142, 0.118],
        [0.034, 0.149, 0.114],
        [0.054, 0.15, 0.108],
        [0.072, 0.146, 0.1],
        [0.055, 0.138, 0.109],
        [0.035, 0.136, 0.116],
      ]);
      side(ink, [
        [0.014, 0.142, 0.12],
        [0.032, 0.154, 0.115],
        [0.055, 0.155, 0.111],
        [0.076, 0.148, 0.097],
        [0.053, 0.15, 0.111],
        [0.033, 0.149, 0.116],
      ]);
      ball(0x452719, 0.042 * s, 0.143, 0.115, 0.009, 0.008, 0.004, 8, 4);
      ball(ink, 0.042 * s, 0.144, 0.118, 0.006, 0.006, 0.002, 6, 4);
      ball(white, 0.042 * s - 0.0025, 0.146, 0.121, 0.002, 0.002, 0.0015, 5, 3);
      side(ink, [
        [0.014, 0.166, 0.122],
        [0.023, 0.176, 0.122],
        [0.056, 0.183, 0.114],
        [0.083, 0.173, 0.096],
        [0.056, 0.173, 0.115],
        [0.031, 0.165, 0.122],
      ]);
      side(0x91573d, [
        [0.027, 0.132, 0.116],
        [0.056, 0.134, 0.108],
        [0.069, 0.137, 0.103],
        [0.056, 0.132, 0.109],
      ]);
      side(0x402d21, [
        [0.003, 0.201, 0.121],
        [0.019, 0.202, 0.12],
        [0.059, 0.232, 0.114],
        [0.041, 0.222, 0.119],
      ]);
    }
  });
  const knot = batch('hair pins', ({ band, ball, line, detail }) => {
    ball(ink, 0, 0.321, -0.042, 0.064, 0.072, 0.058);
    band(0x843120, 0.288, 0.308, 0.063, 0.063, 1, -0.042);
    line(gold, 0.009, [-0.086, 0.318, -0.046], [0.087, 0.35, -0.046]);
    detail();
    band(gold, 0.302, 0.307, 0.064, 0.064, 1, -0.042);
    ball(0x368c7b, 0.091, 0.351, -0.046, 0.019, 0.018, 0.017);
    for (let j = 0; j < 3; j++)
      band(
        0x382a22,
        0.322 + j * 0.016,
        0.326 + j * 0.016,
        0.064 - j * 0.004,
        0.065 - j * 0.004,
        0.91,
        -0.042,
      );
  });
  const hat = batch('woven hats', ({ band, line, loft, detail }) => {
    loft(
      straw,
      [
        [0.21, 0.296, 0.296, 0, 0.89],
        [0.232, 0.27, 0.27, 0, 1.06],
        [0.28, 0.19, 0.19],
        [0.34, 0.127, 0.127, 0, 0.88],
        [0.387, 0.064, 0.064],
        [0.405, 0.008, 0.008],
      ],
      20,
      0.02,
    );
    band(0x93613d, 0.203, 0.218, 0.293, 0.299, 1, 0, 0, 14);
    band(leather, 0.317, 0.339, 0.134, 0.158, 1, 0, 0, 20);
    for (let s of [-1, 1]) line(0x693f26, 0.008, [s * 0.154, 0.211, 0], [s * 0.023, -0.003, 0.085]);
    detail();
    for (let i = 0; i < 20; i++) {
      const a = (i * tau) / 20,
        x = sin(a),
        z = cos(a);
      line(0x9b6d3c, 0.0038, [0.302 * x, 0.212, 0.302 * z], [0.202 * x, 0.279, 0.202 * z]);
      line(0x956032, 0.0037, [0.202 * x, 0.279, 0.202 * z], [0.16 * x, 0.318, 0.16 * z]);
    }
    band(0xe5ae69, 0.223, 0.228, 0.291, 0.296, 1, 0, 0, 20);
  });
  const harness = batch('lamellar guard coats', ({ band, box, ball, loft, detail, patch }) => {
    loft(
      red,
      [
        [-0.313, 0.269, 0.216, 0, 0.65],
        [-0.298, 0.271, 0.222, 0, 1.21],
        [-0.273, 0.266, 0.219, 0, 0.43],
        [-0.25, 0.261, 0.214, 0, 0.96],
        [0.06, 0.19, 0.155, 0, 0.64],
      ],
      20,
      0.044,
    );
    band(red, 0.1, 0.46, 0.219, 0.18, 0.72);
    const plates = [];
    for (let j = 0; j < 7; j++) {
      const r = 0.191 + j * 0.007,
        h = 0.081 + j * 0.05;
      plates.push(
        [h, r, 0.78 * r, 0, 0.39],
        [h + 0.006, r + 0.009, 0.78 * r + 0.008, 0, 1.42],
        [h + 0.042, r + 0.006, 0.78 * r + 0.006, 0, 1.14],
        [h + 0.047, r + 0.005, 0.78 * r + 0.004, 0, 0.65],
      );
    }
    loft(0x424955, plates, 24, 0.047);
    band(leather, 0.012, 0.088, 0.208, 0.212, 0.82, 0, 0, 18);
    box(gold, 0, 0.05, 0.177, 0.088, 0.056, 0.018);
    band(red, 0.416, 0.503, 0.114, 0.181);
    for (let s of [-1, 1]) {
      ball(iron, 0.213 * s, 0.426, 0, 0.113, 0.078, 0.119);
      band(gold, 0.405, 0.419, 0.117, 0.119, 1, 0, 0.217 * s);
    }
    detail();
    for (let s of [-1, 1])
      for (let j = 0; j < 7; j++) {
        const y = 0.109 + j * 0.05;
        for (const a of [0.255, 0.74]) {
          const r = 0.203 + j * 0.007,
            x = s * r * sin(a),
            z = 0.8 * r * cos(a) + 0.004;
          patch(gold, [
            [x - 0.006, y, z],
            [x, y + 0.009, z],
            [x + 0.006, y, z],
            [x, y - 0.009, z],
          ]);
        }
      }
    box(leather, 0, 0.05, 0.188, 0.029, 0.029, 0.008, pi / 4);
    for (const s of [-1, 1]) {
      ball(gold, s * 0.218, 0.451, 0.117, 0.017, 0.017, 0.007, 6, 4);
      box(leather, 0.096 * s, 0.05, 0.149, 0.019, 0.069, 0.022);
      box(gold, 0.096 * s, 0.05, 0.163, 0.013, 0.012, 0.01);
    }
  });
  const helm = batch('helmets', ({ band, box, ball, loft, detail, patch }) => {
    loft(
      iron,
      [
        [0.196, 0.157, 0.152, 0, 0.69],
        [0.23, 0.154, 0.148],
        [0.292, 0.137, 0.126, 0, 1.2],
        [0.34, 0.076, 0.077, 0, 1.09],
        [0.356, 0.019, 0.024],
      ],
      16,
      0.023,
    );
    band(iron, 0.066, 0.207, 0.153, 0.166, 0.64, -0.059);
    band(gold, 0.207, 0.225, 0.165, 0.168, 0.97, 0, 0, 18);
    band(0x534739, 0.336, 0.361, 0.038, 0.046, 1);
    loft(
      red,
      [
        [0.356, 0.024, 0.025, 0, 0.66],
        [0.427, 0.057, 0.073, -0.042, 1],
        [0.455, 0.042, 0.063, -0.085, 1.33],
        [0.471, 0.013, 0.026, -0.118, 1.28],
      ],
      12,
      0.067,
    );
    for (let s of [-1, 1]) box(iron, s * 0.119, 0.141, 0.064, 0.05, 0.143, 0.056);
    detail();
    band(0xcf9645, 0.345, 0.369, 0.031, 0.045, 0.95);
    band(0x51221b, 0.194, 0.207, 0.167, 0.168, 0.967, 0, 0, 18);
    patch(ink, [
      [-0.032, 0.04, 0.109],
      [0.032, 0.04, 0.109],
      [0.018, -0.003, 0.097],
      [-0.017, -0.003, 0.097],
    ]);
    box(gold, 0, 0.232, 0.154, 0.043, 0.043, 0.012, pi / 4);
    box(red, 0, 0.232, 0.164, 0.024, 0.024, 0.008, pi / 4);
    for (let s of [-1, 1]) {
      patch(ink, [
        [0.001 * s, 0.092, 0.122],
        [0.022 * s, 0.092, 0.116],
        [0.044 * s, 0.071, 0.104],
        [0.021 * s, 0.08, 0.115],
        [0.004 * s, 0.084, 0.12],
      ]);
      for (let j = 0; j < 4; j++) box(0x5c6269, 0.119 * s, 0.079 + 0.031 * j, 0.094, 0.05, 0.006, 0.003);
      ball(gold, 0.119 * s, 0.157, 0.098, 0.011, 0.012, 0.006, 6, 4);
      box(gold, 0.095 * s, 0.139, 0.095, 0.005, 0.143, 0.005);
    }
  });
  const sleeve = batch(
    'sleeves',
    ({ loft, ball }) => {
      ball(white, 0, -0.02, 0, 0.091, 0.097, 0.103);
      loft(
        white,
        [
          [-0.284, 0.109, 0.105, 0, 0.43],
          [-0.271, 0.111, 0.108, 0, 0.57],
          [-0.26, 0.112, 0.107, 0, 1.26],
          [-0.249, 0.111, 0.105, 0, 0.52],
          [-0.238, 0.11, 0.102, 0, 0.93],
          [-0.13, 0.089, 0.093, 0, 0.92],
          [-0.103, 0.096, 0.099, 0, 1.07],
          [-0.097, 0.09, 0.09, 0, 0.85],
          [-0.04, 0.094, 0.1, 0, 1.04],
          [0.014, 0.084, 0.095, 0, 0.97],
        ],
        12,
        0.023,
      );
    },
    count * 2,
  );
  const fore = batch(
    'cloth cuffs',
    ({ band, ball }) => {
      band(0xceb48e, -0.221, 0.028, 0.071, 0.065, 1);
      band(leather, -0.245, -0.194, 0.069, 0.062, 1);
      ball(skin, 0, -0.276, 0, 0.053, 0.061, 0.055);
      band(gold, -0.239, -0.231, 0.069, 0.07, 1);
      band(0xab7449, -0.209, -0.201, 0.07, 0.07, 1);
      ball(0xd5966c, 0.005, -0.267, 0.047, 0.023, 0.037, 0.019, 6, 4);
    },
    count * 2,
  );
  const thigh = batch('trousers', ({ band }) => band(0x5b4a3f, -0.413, 0, 0.061, 0.083, 1), count * 2);
  const shin = batch(
    'puttees',
    ({ band, loft, detail }) => {
      band(boot, -0.398, 0, 0.079, 0.058, 0.97);
      const wraps = [];
      for (let i = 0; i < 5; i++) {
        const y = -0.29 + 0.053 * i,
          r = 0.066 + 0.004 * i;
        wraps.push(
          [y, r, r, 0, 0.59],
          [y + 0.008, r + 0.004, r + 0.004, 0, 1.09],
          [y + 0.05, r + 0.003, r + 0.003, 0, 0.85],
        );
      }
      loft(0x9d815b, wraps, 8);
      detail();
      band(leather, -0.1, -0.086, 0.086, 0.085, 0.99);
      band(leather, -0.287, -0.271, 0.071, 0.07, 0.99);
    },
    count * 2,
  );
  const foot = batch(
    'boots',
    ({ ball, box }) => {
      ball(boot, 0, 0.078, 0.046, 0.082, 0.079, 0.162);
      box(ink, 0, 0.024, 0.048, 0.147, 0.044, 0.275);
    },
    count * 2,
  );
  const basket = batch('provisions', ({ band, ball, line }) => {
    band(0xc99753, -0.187, 0.018, 0.226, 0.164, 0.79);
    for (let j = 0; j < 5; j++) {
      let r = 0.177 + j * 0.014;
      band(j === 4 ? leather : 0x8d562d, -0.164 + 0.043 * j, -0.148 + 0.043 * j, r, r, 0.804);
    }
    for (let s of [-1, 1]) {
      line(0x714523, 0.018, [0.164 * s, -0.158, 0], [0.226 * s, 0.022, 0]);
      ball(0xe7c88b, 0.082 * s, 0.046, 0.057, 0.09, 0.077, 0.083);
      ball(0x8a963a, 0.078 * s, 0.034, -0.062, 0.093, 0.082, 0.071);
    }
    ball(0xb95d2c, 0.012, 0.106, 0.003, 0.057, 0.054, 0.065);
  });
  const halberd = batch('dagger axes', ({ band, box }) => {
    band(0x73331b, -0.89, 1.17, 0.022, 0.025, 1);
    band(iron, -0.95, -0.801, 0.029, 0.026, 1);
    band(0xbcbdb6, 1.13, 1.43, 0.003, 0.054, 1, 0, 0, 4);
    band(red, 0.902, 1.11, 0.031, 0.074, 1);
    box(0xa8a9a1, 0, 1.087, 0.063, 0.039, 0.071, 0.297);
    band(0xb7b5a7, 1.049, 1.215, 0.005, 0.052, 0.84, 0.179, 0, 4);
    band(gold, 1.043, 1.14, 0.039, 0.044, 1);
  });
  // Precompute a contact patch and an elongated soft silhouette once.
  const shadowGeo = new T.PlaneGeometry(1.36, 3.94).rotateX(-pi / 2);
  const pixels = new Uint8Array(64 * 128 * 4);
  for (let i = 0; i < 128; i++)
    for (let j = 0; j < 64; j++) {
      const x = (j / 64 - 0.5) * 1.36,
        z = (0.5 - i / 128) * 3.94 + 1.26;
      const patch = (cx, cz, rx, rz) => Math.exp(-(((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2));
      const contact = patch(0, 0, 0.291, 0.369) * 0.51;
      const shape = max(
        patch(0, 2.34, 0.18, 0.24),
        patch(0, 1.64, 0.32, 0.71),
        patch(-0.106, 0.66, 0.133, 0.77),
        patch(0.09, 0.66, 0.139, 0.77),
      );
      pixels.set([255, 255, 255, 255 * max(contact, 0.26 * min(1, shape * 1.62))], (i * 64 + j) * 4);
    }
  const map = new T.DataTexture(pixels, 64, 128);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  const shade = batch(
    'contact',
    shadowGeo,
    count,
    new T.MeshBasicMaterial({ map, color: 0x341c14, transparent: true, depthWrite: false }),
  );
  return {
    batches,
    robe,
    trim,
    face,
    knot,
    hat,
    harness,
    helm,
    sleeve,
    fore,
    thigh,
    shin,
    foot,
    basket,
    halberd,
    shade,
  };
}

function makeResident(id, kind, coat, size, route) {
  const [x, z] = route[0],
    [u, v] = route[1];
  return {
    id,
    kind,
    coat: new T.Color(coat),
    complexion: new T.Color(kind === 'guard' ? 0xe9ddc8 : id % 2 ? 0xfff9f3 : 0xf5d3ae),
    size,
    route,
    pos: V(x, 0, z),
    next: 1,
    dir: 1,
    wait: 0,
    yaw: Math.atan2(u - x, v - z),
    look: 0,
    speed: 0,
    work: 0,
    phase: 1.59 * id,
    attention: 0,
    danger: false,
    guard: kind === 'guard',
    carry: kind === 'porter',
    hat: kind === 'porter' || kind === 'farmer',
  };
}
function population() {
  const people = [];
  const add = (...args) => people.push(makeResident(people.length, ...args));
  // Each route ends near a sheltered loading area. No one crosses the main
  // riding lane between the stables and the north gate.
  add('porter', 0x506e7a, 1.01, [
    [-5.26, -1.08],
    [-4.19, 3.41],
    [-6.78, 3.3],
    [-6.98, 6.82],
    [-9.29, 7.23],
  ]);
  add('worker', 0xc57c48, 0.951, [
    [4.54, 1.33],
    [4.37, 3.15],
    [4.5, -1.74],
    [7.36, -2.49],
  ]);
  add('farmer', 0xb3996a, 0.984, [
    [-8.15, -1.16],
    [-11.66, -2.19],
    [-14.74, -2.28],
    [-17.11, -1.73],
  ]);
  add('worker', 0x6f8764, 1.02, [
    [8.46, 6.51],
    [8.61, 3.39],
    [9.44, 4.21],
    [9.35, 9.2],
  ]);
  add('worker', 0x8e4b46, 0.947, [
    [-6.52, 14.77],
    [-4.75, 13.31],
    [-3.91, 15.11],
    [-4.44, 16.72],
  ]);
  add('porter', 0xaa733f, 1.018, [
    [10.31, 15.08],
    [10.43, 19.83],
    [13.18, 20.55],
    [16.83, 18.27],
  ]);
  add('porter', 0x865950, 0.957, [
    [12.67, -1.83],
    [15.27, -2.72],
    [17.66, -2.83],
    [17.57, -1.47],
  ]);
  add('worker', 0x475b6f, 1.03, [
    [-16.39, 18.12],
    [-16.11, 15.82],
    [-14.07, 14.39],
    [-10.57, 14.36],
  ]);
  // Offset their starts so that both sides of the gate are inspected in turn.
  for (const s of [-1, 1]) {
    const route = [
      [3.05, 6],
      [3.05, -9],
      [8.12, -9],
      [8.12, -7.7],
      [17.8, -7.7],
      [17.8, -4.6],
    ].map(([x, z]) => [s * x, z]);
    add('guard', red, s < 0 ? 1.033 : 1.057, s < 0 ? route : route.reverse());
  }
  add('guard', red, 1.027, [
    [-17.8, 21.65],
    [-11.7, 21.65],
    [-9.24, 21.65],
    [-9.24, 17.4],
  ]);
  return people;
}
function streetLife(people) {
  const colours=[0x7a5148,0xc38345,0x597972,0x655471,0xb59964,0x724a30,0x426582];
  function lane(site,x,z,dx,dz,n) {
    for(let j=0;j<n;j++){
      const id=people.length, offset=(j%3-1)*.64;
      const points=[[x+(dx?0:offset),z+(dz?0:offset)],[x+dx+(dx?0:offset),z+dz+(dz?0:offset)]];
      if(j%2)points.reverse();
      const p=makeResident(id,['worker','porter','farmer','worker'][id%4],colours[id%7],.91+.031*(id%6),points);
      p.town=site;p.outside=true;p.health=55;p.struck=-10;p.pain=0;
      p.pos.x=x+dx*(j+.4)/n+(dx?0:offset);p.pos.z=z+dz*(j+.4)/n+(dz?0:offset);
      people.push(p);
    }
  }
  for(const k of [-1,1]){
    for(const x of [25,38.75,56])lane(null,x*k,-14,0,70,5);
    for(const z of [-21,39,63])lane(null,k*4,z,k*50,0,4);
    lane(null,k*23,20,k*31,0,4);
  }
  for(const c of camps){
    if(c.civil)continue;
    for(const k of [-1,1])lane(c.id,c.x+k*5.9,c.z-6,0,14,3);
    lane(c.id,c.x-6,c.z+12,12,0,3);
    if(c.id===5)for(const k of [-1,1]){
      lane(5,c.x+23*k,c.z-26,0,51,6);
      lane(5,c.x+36*k,c.z-24,0,48,5);
      lane(5,c.x+5*k,c.z+28,25*k,0,4);
    }
  }
  for(const [x,z] of hamlets){
    lane(null,x-10,z-3,20,0,3);
    lane(null,x-3,z+5,9,0,2);
  }
  for(const s of waystations)if(!s.steppe)lane(null,s.x-9,s.z,18,0,3);
  for(const road of roads) for(let i=12;i<road.length-12;i+=28) {
    const [x,z]=road[i], [u,v]=road[i+8];
    if(Math.abs(x)<68&&z>-29&&z<71 || camps.some(c=>Math.hypot(x-c.x,z-c.z)<44)) continue;
    lane(null,x,z,u-x,v-z,1);
  }
}
function walkStreet(p,dt,g) {
  const t=g.time, panic=t-p.struck<4.5;
  p.pain=clamp(1-(t-p.struck)/.64,0,1);
  if(t-p.struck>8)p.health=Math.min(55,p.health+dt*1.35);
  const [x,z]=p.route[p.next], dx=x-p.pos.x,dz=z-p.pos.z,d=Math.hypot(dx,dz);
  if(d<.12){p.next=1-p.next;p.wait=t+(panic?.14:1+p.id%4);}
  p.speed=p.wait>t?0:panic?2.95:.87+.085*(p.id%5);
  if(p.speed){
    const f=Math.min(1,p.speed*dt/(d||1));
    p.pos.x+=dx*f;p.pos.z+=dz*f;
    p.yaw=turn(p.yaw,Math.atan2(dx,dz),dt*8);
    p.phase+=p.speed*dt*4.4;
  }
}
const ease = (a, b, k) => a + (b - a) * (1 - Math.exp(-k));
const turn = (a, b, k) => a + Math.atan2(sin(b - a), cos(b - a)) * (1 - Math.exp(-k));
function move(p, dt, g, others, blocks) {
  const t = g.time,
    alert = !!g.army?.danger,
    pos = p.pos,
    player = g.p,
    horse = g.ride ? null : g.horse?.root?.position;
  const deltaX = player.x - pos.x,
    deltaZ = player.z - pos.z,
    d = hypot(deltaX, deltaZ);
  if (alert !== p.danger) {
    p.danger = alert;
    if (alert && !p.guard) {
      if (p.dir < 0) p.next++;
      p.next = min(p.next, p.route.length - 1);
      p.dir = 1;
      p.wait = 0;
    } else if (!alert) p.wait = 0;
  }
  const hiding = alert && !p.guard;
  const point = p.route[p.next];
  let dx = point[0] - pos.x,
    dz = point[1] - pos.z,
    len = hypot(dx, dz);
  const nearby = d < (p.guard ? 1.2 : 2.45) && !g.ride && !alert;
  const busy = p.wait > t;
  let speed = nearby || busy ? 0 : hiding ? 2.19 : p.guard ? 1.39 : 0.83 + 0.077 * (p.id % 4);
  if (len < 0.13 && !busy) {
    speed = 0;
    if (hiding && p.next === p.route.length - 1) p.wait = Infinity;
    else {
      if (!p.next || p.next === p.route.length - 1) {
        p.dir = -p.dir;
        p.wait = t + (p.guard ? 1.6 : 2.2 + (p.id % 3));
      }
      p.next += p.dir;
    }
  }
  const velocity = len > 0.001 ? min(speed / len, 1 / max(0.001, dt)) : 0;
  let vx = dx * velocity,
    vz = dz * velocity;
  function repel(q, r, s) {
    const x = pos.x - q.x,
      z = pos.z - q.z;
    if (abs(x) > r || abs(z) > r) return;
    const dd = hypot(x, z);
    if (dd >= r) return;
    const f = (s * (1 - dd / r)) / max(0.005, dd);
    vx += x * f;
    vz += z * f;
  }
  repel(player, g.ride ? 2.1 : 1.02, g.ride ? 5.2 : 3.6);
  if (horse) repel(horse, 1.6, 3.6);
  for (const o of others) if (o !== p) repel(o.pos, 1.01, 2.6);
  const oldX = pos.x,
    oldZ = pos.z;
  pos.x += vx * dt;
  pos.z += vz * dt;
  if (pos.z < 19.9 && abs(pos.x) < 2.67) pos.x = 2.67 * Math.sign(oldX);
  for (const b of blocks) {
    const x = pos.x - b.x,
      z = pos.z - b.z,
      xx = b.w + 0.47 - abs(x),
      zz = b.d + 0.47 - abs(z);
    if (xx <= 0 || zz <= 0) continue;
    if (xx < zz) pos.x += Math.sign(x) * xx;
    else pos.z += Math.sign(z) * zz;
  }
  const speedNow = hypot(pos.x - oldX, pos.z - oldZ) / max(dt, 0.001);
  p.speed = ease(p.speed, min(2.55, speedNow), dt * 13);
  p.phase += dt * p.speed * (p.guard ? 4.39 : 4.96);
  let heading = p.yaw;
  if (nearby) heading = Math.atan2(deltaX, deltaZ);
  else if (speedNow > 0.14) heading = Math.atan2(pos.x - oldX, pos.z - oldZ);
  else if (alert) heading = p.guard ? pi : 0;
  else if (busy && p.guard) heading = pi;
  p.yaw = turn(p.yaw, heading, dt * 6);
  p.attention = ease(p.attention, nearby ? 1 : 0, dt * 5);
  p.work = ease(p.work, !nearby && !p.guard && busy ? 1 : 0, dt * 6);
  p.look = ease(
    p.look,
    d < 4
      ? clamp(
          Math.atan2(sin(Math.atan2(deltaX, deltaZ) - p.yaw), cos(Math.atan2(deltaX, deltaZ) - p.yaw)),
          -0.66,
          0.66,
        )
      : sin(0.9 * t + p.id) * 0.205,
    dt * 6,
  );
}

export function createTown(scene, level) {
  const people = population(), inner=people.slice();
  if(level.fortified)streetLife(people);
  const parts = wardrobe(scene,people.length);
  const blocks = level.obstacles.filter((b) => b.z >= -14 && b.z < 26 && abs(b.x) < 23);
  const root = new T.Matrix4(),
    waist = new T.Matrix4(),
    chest = new T.Matrix4(),
    upper = new T.Matrix4(),
    lower = new T.Matrix4(),
    tmp = new T.Matrix4(),
    offset = new T.Matrix4(),
    v = V(),
    scale = V(),
    q = new T.Quaternion(),
    angles = new T.Euler();
  function place(m, parent, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    offset.compose(v.set(x, y, z), q.setFromEuler(angles.set(rx, ry, rz, 'YXZ')), scale.set(sx, sy, sz));
    if (parent) m.multiplyMatrices(parent, offset);
    else m.copy(offset);
    return m;
  }
  let distant=false;
  function put(mesh, matrix, color) {
    if(distant&&mesh.farBatch)mesh=mesh.farBatch;
    const i = mesh.count++;
    mesh.setMatrixAt(i, matrix);
    if (color) mesh.setColorAt(i, color);
  }
  const sides = [-1, 1];
  function pose(p, t) {
    const gait = min(p.speed, 1),
      a = p.phase,
      guard = p.guard,
      carry = p.carry,
      subtle = sin(t * 2.92 + p.id),
      bow = p.work * (0.5 + 0.48 * sin(3 * t + p.id)) + (p.pain||0) * 1.26,
      height =
        0.88 - 0.028 * gait - 0.022 * gait * cos(2 * a) + 0.005 * subtle - 0.076 * bow - 0.04 * p.attention;
    place(root, null, p.pos.x, 0, p.pos.z, 0, p.yaw, 0, p.size);
    put(
      parts.shade,
      place(tmp, null, p.pos.x + 0.751 * p.size, 0.008, p.pos.z + 1.012 * p.size, 0, 0.637, 0, p.size),
    );
    place(waist, root, 0, height, 0);
    place(
      chest,
      waist,
      0,
      0,
      0,
      0.025 + 0.069 * gait + 0.43 * bow + 0.14 * p.attention,
      0.091 * cos(a) * gait + 0.017 * subtle,
    );
    if (guard) put(parts.harness, chest);
    else {
      put(parts.robe, chest, p.coat);
      put(parts.trim, chest);
    }
    place(tmp, chest, 0, 0.483, 0.002, -0.08 * bow + 0.024 * subtle, p.look);
    put(parts.face, tmp, p.complexion);
    put(guard ? parts.helm : p.hat ? parts.hat : parts.knot, tmp);
    if (carry) put(parts.basket, place(tmp, chest, 0, 0.091, 0.379, -0.16 * bow));
    for (const s of sides) {
      const phase = a + (s === 1 ? 0 : pi),
        wave = cos(phase);
      const dz = 0.293 * gait * wave + s * 0.037,
        up = 0.148 * gait * max(0, -sin(phase)),
        drop = height - 0.093 - up;
      const knee = Math.acos(clamp((drop * drop + dz * dz - 0.32) / 0.32, -0.999, 0.999));
      const hip = -Math.atan2(dz, drop) - knee * 0.5;
      place(upper, waist, s * 0.101, 0, 0, hip);
      put(parts.thigh, upper);
      place(lower, upper, 0, -0.4, 0, knee);
      put(parts.shin, lower);
      put(parts.foot, place(tmp, root, s * 0.101, up, dz, 0.16 * wave * gait, 0.08 * s));
      const holding = guard && s === -1,
        greeting = p.attention * Number(!holding && !carry),
        arm = carry ? -0.22 : holding ? -0.04 : 0.52 * wave * gait - 0.15 * bow - 0.3 * greeting,
        elbow = carry ? -1.44 : holding ? -1.37 : -0.33 - 0.92 * bow - 1.37 * greeting;
      place(upper, chest, s * 0.212, 0.414, 0, arm, 0, s * (carry ? 0.024 : 0.124));
      put(parts.sleeve, upper, p.coat);
      place(lower, upper, 0, -0.28, 0, elbow, s * (carry ? 0.1 : -0.6 * greeting), 0);
      put(parts.fore, lower);
      if (holding) put(parts.halberd, place(tmp, lower, 0, -0.276, 0, 1.49 + 0.055 * wave * gait, 0, 0.073));
    }
  }
  let elapsed = 0,
    initialized = false;
  function update(dt, g) {
    elapsed += dt;
    if (initialized && elapsed < .031) return;
    for (const b of parts.batches)b.count=0;
    const delta = min(0.14, elapsed);
    for (const p of people) {
      const d2=(p.pos.x-g.p.x)**2+(p.pos.z-g.p.z)**2;
      if(d2>76**2)continue;
      distant=d2>23**2;
      if(delta>0){
        if(p.outside)walkStreet(p,delta,g);
        else move(p,delta,g,inner,blocks);
      }
      pose(p, g.time);
    }
    for (const b of parts.batches) {
      b.visible=b.count>0;
      if(!b.visible)continue;
      b.instanceMatrix.needsUpdate = true;
      if (b.instanceColor) b.instanceColor.needsUpdate = true;
    }
    initialized = true;
    elapsed = 0;
  }
  update(0, { time: 0, p: V() });
  return { people, update };
}
