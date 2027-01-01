import * as T from 'three';

const { sin, cos, PI, abs, sqrt, hypot, atan2, acos } = Math,
  tau = 2 * PI;
const clamp = (v, l = 0, h = 1) => Math.max(l, Math.min(h, v));
const smooth = (x) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
const lerp = (a, b, t) => a + (b - a) * t;
const colorMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.73 });
const chestnut = 0x904427,
  shade = 0x733420,
  russet = 0xa5532e,
  black = 0x221a19,
  ink = 0x181616,
  leather = 0x3d241c,
  brass = 0xc69744,
  gild = 0xf1cc7f,
  cloth = 0xae2924,
  linen = 0xefd6a4;

// Each rigid part is a single indexed mesh. The head, neck and tack are
// described in standing coordinates; limb profiles are local to their joints.
export function createHorse() {
  const root = new T.Group();
  root.name = 'warhorse';
  const parts = [], coatSections = [];
  const palettes = new Map([
    [chestnut, [chestnut, 0xd8d4c5, 0x302c36]],
    [shade, [shade, 0x888480, 0x201e25]],
    [cloth, [cloth, 0x154965, 0x7a1022]],
  ]);
  function setLivery(tier) {
    // Reuse the original shading on the coat and saddlecloth only.
    for (const { attribute, start, end, colors, light } of coatSections) {
      const color = new T.Color(colors[tier]);
      for (let i = start; i < end; i++) {
        const k = light[i - start];
        attribute.setXYZ(i, color.r*k, color.g*k, color.b*k);
      }
      attribute.needsUpdate = true;
    }
  }
  let batch;
  const pt = (...p) => new T.Vector3(...p);
  function bone(name, parent, x = 0, y = 0, z = 0, origin = [0, 0, 0]) {
    const g = new T.Group();
    parent.add(g);
    g.position.set(x, y, z);
    g.name = name;
    parts.push((batch = { g, p: [], i: [], n: [], c: [], sections: [], origin }));
    return g;
  }
  function mesh(geo, color, offset = [0, 0, 0], rotation) {
    if (rotation) geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rotation)));
    const { position: a, normal: n } = geo.attributes;
    const p = batch.p,
      b = p.length / 3,
      c = new T.Color(color);
    if (palettes.has(color)) batch.sections.push({
      colors: palettes.get(color), start: b, end: b + a.count,
    });
    for (let j = 0; j < a.count; j++) {
      p.push(
        a.getX(j) + offset[0] - batch.origin[0],
        a.getY(j) + offset[1] - batch.origin[1],
        a.getZ(j) + offset[2] - batch.origin[2],
      );
      batch.n.push(n.getX(j), n.getY(j), n.getZ(j));
      const ao = 0.962 + Math.min(0, n.getY(j)) * 0.2 + 0.038 * n.getY(j);
      batch.c.push(c.r * ao, c.g * ao, c.b * ao);
    }
    for (const idx of geo.index.array) batch.i.push(b + idx);
  }
  function egg(c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, n = 10) {
    mesh(
      new T.SphereGeometry(1, n, Math.max(5, Math.floor(n * 0.65))).scale(w, h, d),
      c,
      [x, y, z],
      [rx, ry, rz],
    );
  }
  function cord(c, r, pts, steps = 2, n = 5) {
    mesh(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(pts.map((v) => pt(...v))),
        Math.max(1, (pts.length - 1) * steps),
        r,
        n,
        false,
      ),
      c,
    );
  }
  function ring(c, r, t, x, y, z, ax = 0, ay = PI / 2) {
    mesh(new T.TorusGeometry(r, t, 5, 12), c, [x, y, z], [ax, ay, 0]);
  }
  // Sections consist of [station, half-width, half-depth, center, lateral offset].
  function loft(c, profile, n = 12, long = false, squareness = 1) {
    const p = [],
      idx = [];
    const signed = (v) => Math.sign(v) * abs(v) ** squareness;
    for (const [s, w, d, o = 0, x = 0] of profile) {
      for (let j = 0; j < n; j++) {
        const a = (tau * j) / n,
          u = w * signed(sin(a)),
          v = d * signed(cos(a));
        if (long) p.push(x - u, o + v, s);
        else p.push(x + u, s, o + v);
      }
    }
    for (let r = 0; r < profile.length - 1; r++)
      for (let j = 0; j < n; j++) {
        const a = r * n + j,
          b = r * n + ((j + 1) % n);
        idx.push(a, b, a + n, b, b + n, a + n);
      }
    const last = (profile.length - 1) * n;
    for (let j = 1; j < n - 1; j++) idx.push(0, j + 1, j, last, last + j, last + j + 1);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    mesh(g, c);
  }

  const body = bone('barrel', root);
  const barrel = [
    [-0.88, 0.064, 0.106, 1.21],
    [-0.854, 0.143, 0.173, 1.195],
    [-0.779, 0.233, 0.245, 1.18],
    [-0.659, 0.29, 0.317, 1.156],
    [-0.516, 0.326, 0.346, 1.145],
    [-0.392, 0.328, 0.327, 1.13],
    [-0.28, 0.322, 0.315, 1.115],
    [-0.12, 0.343, 0.318, 1.102],
    [0.05, 0.351, 0.331, 1.098],
    [0.205, 0.332, 0.35, 1.108],
    [0.35, 0.303, 0.359, 1.134],
    [0.47, 0.3, 0.366, 1.157],
    [0.59, 0.28, 0.321, 1.16],
    [0.71, 0.218, 0.238, 1.165],
    [0.779, 0.118, 0.153, 1.175],
    [0.795, 0.044, 0.092, 1.18],
  ];
  loft(chestnut, barrel, 20, true);
  for (const s of [-1, 1]) {
    // Haunches, gaskin insertion and sloping shoulder muscles.
    loft(
      chestnut,
      [
        [0.777, 0.057, 0.101, -0.515, s * 0.173],
        [0.84, 0.111, 0.182, -0.53, s * 0.18],
        [0.954, 0.148, 0.213, -0.588, s * 0.18],
        [1.086, 0.175, 0.267, -0.582, s * 0.163],
        [1.233, 0.167, 0.27, -0.575, s * 0.17],
        [1.377, 0.139, 0.191, -0.57, s * 0.135],
        [1.454, 0.091, 0.105, -0.553, s * 0.104],
        [1.477, 0.035, 0.053, -0.54, s * 0.078],
      ],
      14,
    );
    loft(
      chestnut,
      [
        [0.792, 0.074, 0.106, 0.462, s * 0.157],
        [0.885, 0.118, 0.156, 0.503, s * 0.157],
        [1.02, 0.14, 0.21, 0.544, s * 0.148],
        [1.14, 0.146, 0.236, 0.543, s * 0.155],
        [1.23, 0.137, 0.215, 0.519, s * 0.164],
        [1.369, 0.11, 0.125, 0.427, s * 0.14],
        [1.433, 0.061, 0.09, 0.407, s * 0.11],
      ],
      14,
    );
    // Breastplate and rear crupper, bronze studs and buckles.
    const breast = [
      [0.27 * s, 1.363, 0.27],
      [0.31 * s, 1.214, 0.443],
      [0.254 * s, 1.135, 0.692],
      [0.132 * s, 1.09, 0.775],
      [0, 1.08, 0.801],
    ];
    cord(leather, 0.028, breast);
    cord(
      brass,
      0.005,
      breast.map(([x, y, z]) => [x + s * 0.019, y + 0.016, z + 0.011]),
    );
    for (const [x, y, z] of breast.slice(1, -1))
      egg(brass, x + s * 0.021, y, z + 0.017, 0.018, 0.018, 0.018, 0, 0, 0, 7);
    cord(leather, 0.021, [
      [0.245 * s, 1.32, -0.32],
      [0.34 * s, 1.21, -0.54],
      [0.288 * s, 1.175, -0.75],
      [0.165 * s, 1.196, -0.867],
      [0, 1.24, -0.903],
    ]);
    for (let i = 0; i < 3; i++) {
      const z = -0.5 - i * 0.111;
      egg(brass, [0.356, 0.352, 0.317][i] * s, [1.234, 1.2, 1.18][i], z, 0.011, 0.018, 0.018, 0, 0, 0, 7);
    }
    ring(brass, 0.042, 0.008, 0.327 * s, 1.224, 0.418);
  }
  egg(brass, 0, 1.073, 0.809, 0.074, 0.078, 0.022);
  egg(cloth, 0, 1.073, 0.827, 0.046, 0.05, 0.014);
  loft(
    cloth,
    [
      [0.934, 0.04, 0.036, 0.812],
      [1.013, 0.018, 0.016, 0.814],
      [1.023, 0.019, 0.016, 0.814],
    ],
    9,
  );
  // The textile follows the curved barrel. Alternating woven panels meet at
  // the horse's spine, with a hem and diamond border at each lower corner.
  function clothPoint(u, v, s) {
    const z = -0.427 + 0.746 * u;
    const h = 1.104 + 0.03 * Math.cos((u + 0.12) * tau),
      theta = v * 1.663;
    return [
      s * (0.37 - 0.023 * (u - 0.45) ** 2) * sin(theta),
      h + 0.36 * cos(theta) + 0.045 * (u - 0.5) ** 2 - 0.033 * sin(u * PI) * v * v,
      z,
    ];
  }
  for (const s of [-1, 1]) {
    const pts = [],
      idx = [];
    const nu = 10,
      nv = 9;
    for (let i = 0; i <= nu; i++)
      for (let j = 0; j <= nv; j++) {
        pts.push(...clothPoint(i / nu, j / nv, s));
        if (j === nv || i === nu) continue;
        const a = i * (nv + 1) + j,
          b = a + 1,
          d = a + nv + 1,
          e = d + 1;
        if (s === 1) idx.push(a, d, b, b, d, e);
        else idx.push(a, b, d, b, e, d);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    mesh(g, cloth);
    for (const [v, c, r] of [
      [1, leather, 0.017],
      [0.958, brass, 0.009],
      [0.875, linen, 0.005],
    ]) {
      cord(
        c,
        r,
        Array.from({ length: 9 }, (_, i) => clothPoint(i / 8, v, s)),
        1,
      );
    }
    for (const u of [0, 1, 0.04, 0.96])
      cord(
        u === 0 || u === 1 ? leather : brass,
        u === 0 || u === 1 ? 0.014 : 0.007,
        Array.from({ length: 10 }, (_, i) => clothPoint(u, i / 9, s)),
        1,
      );
    for (const u of [0.12, 0.23, 0.34, 0.45, 0.56, 0.67, 0.78, 0.89]) {
      const [x, y, z] = clothPoint(u, 0.915, s);
      mesh(new T.BoxGeometry(0.009, 0.025, 0.025), gild, [x, y, z], [PI / 4, 0, 0]);
    }
    cord(
      leather,
      0.036,
      [
        [s * 0.196, 1.421, 0.191],
        [s * 0.334, 1.29, 0.203],
        [s * 0.362, 1.05, 0.21],
        [s * 0.295, 0.913, 0.209],
        [s * 0.166, 0.797, 0.205],
        [0, 0.757, 0.205],
      ],
      2,
      7,
    );
    ring(brass, 0.046, 0.009, 0.359 * s, 1.24, 0.204);
    cord(brass, 0.006, [
      [s * 0.228, 1.417, -0.19],
      [s * 0.326, 1.317, -0.23],
      [s * 0.351, 1.25, -0.245],
    ]);
    ring(brass, 0.041, 0.008, s * 0.352, 1.221, -0.245);
  }
  egg(leather, 0, 1.452, -0.024, 0.245, 0.078, 0.31, 0, 0, 0, 14);
  egg(0x68351f, 0, 1.479, -0.24, 0.254, 0.084, 0.096, -0.13, 0, 0, 12);
  egg(0x68351f, 0, 1.483, 0.21, 0.208, 0.076, 0.08);
  cord(brass, 0.01, [
    [-0.226, 1.502, -0.282],
    [-0.158, 1.535, -0.282],
    [0, 1.55, -0.284],
    [0.158, 1.535, -0.282],
    [0.226, 1.502, -0.282],
  ]);

  const neck = bone('neck', body, 0, 1.344, 0.49, [0, 1.344, 0.49]);
  loft(
    chestnut,
    [
      [1.071, 0.128, 0.108, 0.67],
      [1.175, 0.186, 0.19, 0.651],
      [1.302, 0.23, 0.254, 0.604],
      [1.44, 0.223, 0.271, 0.615],
      [1.563, 0.192, 0.236, 0.69],
      [1.718, 0.168, 0.205, 0.758],
      [1.865, 0.142, 0.165, 0.829],
      [1.965, 0.111, 0.126, 0.904],
      [2.017, 0.084, 0.096, 0.973],
      [2.047, 0.052, 0.056, 1.02],
    ],
    16,
  );
  for (const s of [-1, 1]) {
    egg(chestnut, s * 0.132, 1.494, 0.721, 0.078, 0.383, 0.101, 0.434);
    cord(leather, 0.022, [
      [s * 0.1, 1.75, 0.619],
      [s * 0.166, 1.666, 0.771],
      [s * 0.174, 1.612, 0.876],
      [s * 0.076, 1.552, 0.951],
      [0, 1.54, 0.944],
    ]);
    ring(brass, 0.029, 0.006, s * 0.183, 1.649, 0.843);
    // Rein drapes from the bit towards the rider's hand.
    cord(
      leather,
      0.012,
      [
        [s * 0.144, 1.535, 1.348],
        [s * 0.242, 1.525, 0.911],
        [s * 0.221, 1.55, 0.68],
        [s * 0.086, 1.745, 0.352],
        [s * 0.072, 1.736, 0.297],
        [s * 0.089, 1.495, 0.177],
      ],
      3,
    );
  }
  const spine = [
    [1.414, 0.078, 0.083, 0.389],
    [1.527, 0.086, 0.073, 0.423],
    [1.699, 0.079, 0.069, 0.526],
    [1.824, 0.077, 0.064, 0.616],
    [1.94, 0.072, 0.069, 0.737],
    [2.026, 0.056, 0.084, 0.87],
    [2.066, 0.048, 0.123, 0.974],
    [2.079, 0.036, 0.079, 1.046],
  ];
  loft(black, spine, 10);
  for (let j = 0; j < 10; j++) {
    const u = j / 10,
      y = 1.48 + 0.56 * u,
      z = 0.414 + 0.28 * u + 0.21 * u * u + 0.041 * u ** 6;
    const s = j % 2 ? 1 : -1;
    loft(
      j % 3 ? black : 0x332421,
      [
        [y - 0.102, 0.009, 0.012, z - 0.058, 0.118 * s],
        [y - 0.054, 0.028, 0.045, z - 0.037, 0.091 * s],
        [y + 0.014, 0.045, 0.065, z, 0.052 * s],
        [y + 0.059, 0.022, 0.044, z + 0.025, 0.017 * s],
      ],
      7,
    );
  }
  const head = bone('head', neck, 0, 0.565, 0.512, [0, 1.909, 1.002]);
  // The jaw and nasal bridge taper separately towards the muzzle.
  loft(
    chestnut,
    [
      [1.441, 0.054, 0.041, 1.386],
      [1.493, 0.107, 0.082, 1.394],
      [1.554, 0.11, 0.104, 1.345],
      [1.617, 0.097, 0.132, 1.29],
      [1.699, 0.11, 0.158, 1.216],
      [1.764, 0.125, 0.189, 1.146],
      [1.826, 0.143, 0.204, 1.101],
      [1.913, 0.15, 0.178, 1.068],
      [1.989, 0.126, 0.135, 1.054],
      [2.026, 0.093, 0.082, 1.038],
      [2.048, 0.038, 0.045, 1.028],
    ],
    16,
  );
  egg(shade, 0, 1.728, 1.091, 0.135, 0.149, 0.153, 0.45);
  loft(
    0x50332b,
    [
      [1.412, 0.031, 0.029, 1.407],
      [1.428, 0.087, 0.056, 1.408],
      [1.467, 0.105, 0.085, 1.403],
      [1.516, 0.109, 0.087, 1.388],
      [1.558, 0.102, 0.08, 1.373],
      [1.577, 0.085, 0.056, 1.351],
    ],
    14,
  );
  loft(
    linen,
    [
      [1.718, 0.007, 0.007, 1.364],
      [1.843, 0.024, 0.01, 1.295],
      [1.901, 0.043, 0.012, 1.252],
      [1.964, 0.025, 0.01, 1.209],
      [1.986, 0.017, 0.009, 1.191],
    ],
    8,
  );
  for (const s of [-1, 1]) {
    egg(chestnut, s * 0.083, 1.776, 1.081, 0.074, 0.119, 0.128, 0.57);
    egg(0x532b1d, s * 0.128, 1.889, 1.162, 0.025, 0.035, 0.051, 0.24);
    egg(ink, s * 0.143, 1.89, 1.174, 0.018, 0.022, 0.034, -0.3);
    egg(0xffffea, s * 0.158, 1.901, 1.179, 0.004, 0.006, 0.006, 0, 0, 0, 6);
    egg(ink, s * 0.089, 1.513, 1.433, 0.019, 0.031, 0.039, 0.56, s * 0.46);
    cord(ink, 0.006, [
      [s * 0.096, 1.471, 1.354],
      [s * 0.098, 1.453, 1.429],
      [s * 0.041, 1.45, 1.482],
      [0, 1.45, 1.49],
    ]);
    // Ears, near-black tips, padded noseband and ornamental bridles.
    loft(
      shade,
      [
        [1.983, 0.039, 0.042, 1.029, s * 0.084],
        [2.059, 0.041, 0.047, 1.058, s * 0.109],
        [2.111, 0.034, 0.033, 1.085, s * 0.126],
        [2.166, 0.01, 0.009, 1.108, s * 0.139],
        [2.175, 0.003, 0.004, 1.111, s * 0.14],
      ],
      9,
    );
    egg(0xb37760, s * 0.119, 2.091, 1.113, 0.021, 0.059, 0.01, 0.258, 0, -s * 0.177);
    cord(leather, 0.017, [
      [0, 2.034, 0.994],
      [s * 0.095, 2.02, 0.986],
      [s * 0.155, 1.934, 1.039],
      [s * 0.165, 1.836, 1.074],
      [s * 0.14, 1.712, 1.171],
      [s * 0.121, 1.606, 1.297],
      [s * 0.118, 1.535, 1.348],
    ]);
    cord(cloth, 0.023, [
      [s * 0.145, 1.949, 1.062],
      [s * 0.128, 1.952, 1.162],
      [s * 0.075, 1.943, 1.229],
      [0, 1.942, 1.239],
    ]);
    cord(leather, 0.022, [
      [0, 1.552, 1.257],
      [s * 0.092, 1.57, 1.275],
      [s * 0.12, 1.615, 1.313],
      [s * 0.083, 1.637, 1.386],
      [0, 1.645, 1.409],
    ]);
    cord(brass, 0.006, [
      [s * 0.121, 1.604, 1.32],
      [s * 0.093, 1.623, 1.397],
      [0, 1.632, 1.422],
    ]);
    for (const [x, y, z] of [
      [0.162, 1.945, 1.066],
      [0.159, 1.788, 1.131],
      [0.121, 1.601, 1.297],
    ])
      egg(brass, s * x, y, z, 0.017, 0.022, 0.021, 0, 0, 0, 7);
    ring(brass, 0.036, 0.008, s * 0.129, 1.525, 1.346);
  }
  egg(brass, 0, 1.937, 1.252, 0.042, 0.042, 0.017);
  egg(cloth, 0, 1.938, 1.268, 0.025, 0.025, 0.008);
  loft(
    black,
    [
      [1.963, 0.019, 0.021, 1.224, 0.05],
      [2.002, 0.061, 0.036, 1.183, 0.026],
      [2.05, 0.075, 0.056, 1.103],
      [2.073, 0.037, 0.036, 1.042],
    ],
    8,
  );
  const tail = bone('tail', body, 0, 1.373, -0.776, [0, 1.373, -0.776]);
  loft(
    black,
    [
      [0.382, 0.044, 0.041, -1.177],
      [0.49, 0.097, 0.084, -1.135],
      [0.689, 0.115, 0.103, -1.075],
      [0.906, 0.093, 0.097, -1.045],
      [1.109, 0.066, 0.077, -0.988],
      [1.274, 0.072, 0.083, -0.93],
      [1.372, 0.072, 0.085, -0.82],
      [1.405, 0.036, 0.065, -0.804],
    ],
    12,
  );
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.03,
      color = i % 2 ? 0x34231b : ink;
    loft(
      color,
      [
        [0.299 + 0.027 * (i % 4), 0.01, 0.016, -1.207, x * 1.21],
        [0.468, 0.032, 0.044, -1.177, x],
        [0.698, 0.036, 0.051, -1.125, x],
        [0.855, 0.024, 0.045, -1.103, x * 0.87],
        [1.196, 0.011, 0.019, -1.01, x * 0.41],
      ],
      7,
    );
  }
  const legs = [];
  for (const fore of [false, true])
    for (const side of [-1, 1]) {
      const A = fore ? 0.426 : 0.439,
        B = fore ? 0.425 : 0.415;
      const jointY = fore ? 1.008 : 0.916,
        jointZ = fore ? 0.452 : -0.451;
      const upper = bone((fore ? 'fore' : 'hind') + side, body, 0.168 * side, jointY, jointZ);
      loft(
        chestnut,
        [
          [-A + 0.021, 0.056, 0.061, 0.002],
          [-A + 0.105, 0.064, 0.072, 0.003],
          [-A + 0.22, 0.087, 0.096, -0.008],
          [-0.083, 0.109, 0.129, -0.019],
          [0.005, 0.119, 0.137, -0.01],
          [0.106, 0.119, 0.145, 0.032],
          [0.167, 0.066, 0.089, 0.03],
        ],
        11,
      );
      egg(shade, 0, -A + 0.017, 0, 0.061, 0.071, 0.073, 0, 0, 0, 8);
      const lower = bone('cannon', upper, 0, -A, 0);
      loft(
        shade,
        [
          [-0.16, 0.04, 0.05],
          [-0.078, 0.047, 0.055, -0.006],
          [0, 0.056, 0.071],
          [0.028, 0.044, 0.046],
        ],
        9,
      );
      loft(
        0x38231f,
        [
          [-B, 0.052, 0.057],
          [-B + 0.085, 0.039, 0.042],
          [-B + 0.227, 0.039, 0.049],
          [-0.16, 0.04, 0.05],
        ],
        9,
      );
      const foot = bone('hoof', lower, 0, -B, 0);
      egg(black, 0, 0.006, 0, 0.052, 0.057, 0.058, 0, 0, 0, 8);
      loft(
        fore && side === 1 ? linen : 0x36231c,
        [
          [-0.112, 0.051, 0.053, 0.046],
          [-0.066, 0.041, 0.048, 0.025],
          [0, 0.045, 0.047, 0],
        ],
        9,
      );
      loft(
        0x28211f,
        [
          [-0.159, 0.068, 0.081, 0.058],
          [-0.151, 0.068, 0.083, 0.056],
          [-0.092, 0.056, 0.061, 0.039],
          [-0.083, 0.049, 0.056, 0.039],
        ],
        11,
        false,
        0.85,
      );
      loft(
        0x574035,
        [
          [-0.158, 0.07, 0.083, 0.058],
          [-0.147, 0.071, 0.085, 0.055],
        ],
        11,
      );
      legs.push({ fore, side, A, B, upper, lower, foot, jointY, jointZ });
    }
  for (const { g, p, n, c, i, sections } of parts) {
    const geo = new T.BufferGeometry();
    for (const [name, arr] of [
      ['position', p],
      ['normal', n],
      ['color', c],
    ])
      geo.setAttribute(name, new T.Float32BufferAttribute(arr, 3));
    geo.setIndex(i);
    for (const { colors, start, end } of sections) {
      const attribute = geo.attributes.color, red = new T.Color(colors[0]).r;
      const light = new Float32Array(end - start);
      for (let j = start; j < end; j++) light[j - start] = attribute.getX(j) / red;
      coatSections.push({ attribute, colors, start, end, light });
    }
    const m = new T.Mesh(geo, colorMat);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }

  function pose(speed = 0, phase = 0, t = 0, rear = 0, seat = null, sideSpeed = 0, forwardSpeed = speed) {
    speed = abs(speed);
    const amount = smooth(speed / 0.95),
      trot = smooth((speed - 2.03) / 1.54),
      gallop = smooth((speed - 5.16) / 2.62);
    const wave = sin(phase),
      beat = sin(2 * phase - 0.45);
    // Match the simulation's cadence. During support, the hoof travels
    // opposite to both components of the horse's motion in the saddle frame.
    const forward = abs(forwardSpeed);
    const cadence = hypot(
      forwardSpeed / (forward < 2.8 ? 1.6 : forward < 6.3 ? 2.55 : 4.85),
      sideSpeed / 1.15,
    );
    const across = cadence ? -sideSpeed / cadence : 0;
    const lateral = amount * smooth(abs(across) / 1.15);
    const sway = 0.026 * lateral * sin(phase - 0.35);
    const weight = seat?.gesture ? sin(PI * seat.u) ** 2 : 0;
    const bob =
      lerp(
        0.003 * sin(t * 2.7),
        lerp(-(0.017 + 0.017 * trot) * beat, 0.052 * sin(phase - 0.45), gallop),
        amount,
      ) -
      0.028 * weight;
    const pitch = amount * (0.018 * wave + 0.042 * gallop * cos(phase + 0.73));
    body.position.set(sway, bob, 0);
    body.rotation.x = pitch;
    neck.rotation.x =
      0.016 * sin(t * 2.09) + amount * (0.065 * wave + 0.089 * gallop) - 0.166 * rear + 0.065 * weight;
    head.rotation.x = 0.029 * sin(t * 1.72) + amount * (0.06 * beat + 0.034 * gallop) - 0.071 * rear;
    head.rotation.y = 0.09 * cos(t * 1.131) * (1 - 0.86 * amount) + 0.12 * (seat?.side || 0) * weight;
    tail.rotation.x = 0.037 * sin(3 * t) + amount * (0.204 + 0.106 * gallop + 0.098 * wave);
    tail.rotation.z = (0.135 + 0.061 * amount) * sin(3.2 * t + 0.52 * wave);

    // Independent two-link leg IK follows contact and recovery portions of
    // a stride. The hocks flex backwards, while the front knees fold forward.
    const cp = cos(pitch),
      sp = sin(pitch);
    for (const { fore, side, A, B, upper, lower, foot, jointY, jointZ } of legs) {
      const offset = fore
        ? side > 0
          ? 0.5 - 0.362 * gallop
          : 0
        : side > 0
          ? 0.23 * (1 - trot) + 0.565 * gallop
          : 0.73 - 0.23 * trot - 0.075 * gallop;
      const sideBeat = fore ? (side > 0 ? 0.5 : 0) : side > 0 ? 0.065 : 0.565;
      const u = phase / tau + lerp(offset, sideBeat, lateral),
        f = u - Math.floor(u);
      const stance = lerp(lerp(0.51 - 0.2 * trot, 0.164, gallop), 0.46, lateral);
      const stride = lerp(1.6 + 0.95 * trot, 4.85, gallop) * (forwardSpeed < 0 ? -1 : 1);
      const inAir = f >= stance;
      const q = inAir ? (f - stance) / (1 - stance) : f / stance;
      const lift = inAir ? sin(PI * q) : 0;
      const sweep = inAir ? smooth(q) - 0.5 - 0.17 * sin(tau * q) : 0.5 - q;
      const dz0 = (fore ? 0.059 : -0.122) + side * 0.025;
      const fraction = amount * stance * sweep;
      const step =
        fraction * lerp(stride, cadence ? forwardSpeed / cadence : 0, smooth(abs(sideSpeed) / 0.36));
      const stepX = fraction * across;
      // Stagger the two tracks to let the trailing leg pass the leading one.
      const stagger = -0.094 * side * across * lateral;
      const zFoot = jointZ + lerp(dz0, fore ? 0.078 : -0.114, amount) + step + stagger;
      const toe = (fore ? 1 : 0.82) * amount * lift * (0.79 * cos(q * PI) + 0.36);
      const kneeRise = amount * (0.092 + 0.048 * trot + 0.102 * gallop) * lift * (fore ? 1.04 : 0.86);
      const yFoot = 0.159 + kneeRise;
      // Sliding the scapula under the shoulder lets planted hooves stay
      // fixed while the chest pitches. Solve the joints in unpitched space.
      const zJoint = jointZ * cp + jointY * sp + step * (fore ? 0.4 : 0.29);
      const z = zFoot - zJoint;
      upper.position.x = 0.168 * side + stepX * 0.21;
      const x = stepX * 0.79 - sway;
      const yIdeal = jointY * cp - jointZ * sp + bob;
      const down = Math.min(yIdeal - yFoot, sqrt(Math.max(0.001, (A + B - 0.0008) ** 2 - z * z - x * x)));
      const yJoint = down + yFoot - bob;
      upper.position.y = yJoint * cp + zJoint * sp;
      upper.position.z = zJoint * cp - yJoint * sp;
      const roll = atan2(x, down);
      const reach = hypot(down, x);
      const span = clamp(hypot(reach, z), 0.12, A + B - 0.0008);
      const sign = fore ? -1 : 1;
      const shin = acos(clamp((span * span - A * A - B * B) / (2 * A * B), -1, 1));
      const hip = -atan2(z, reach) + sign * atan2(B * sin(shin), A + B * cos(shin));
      // Tilt the knee's bending plane, then undo the tilt at the fetlock
      // so the sole stays flat when loaded.
      upper.rotation.set(-pitch, 0, roll, 'XZY');
      upper.rotateX(hip);
      lower.rotation.x = -sign * shin;
      foot.rotation.set(-hip + sign * shin, 0, -roll, 'XZY');
      foot.rotateX(toe);
    }
    return 1.53 + bob;
  }
  pose();
  return { root, pose, setLivery };
}
