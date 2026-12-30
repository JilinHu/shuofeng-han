import { emplacements } from './towers.js';
import * as T from 'three';
import {
  group,
  shape,
  bake,
  canvas,
  plane,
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
  clamp,
} from './land.js';
import { createFort } from './fort.js';
import { populate } from './supplies.js';
import { makeCamps, makePosts, wilds, groundCover } from './scenery.js';
import { camps, landmarks } from './world.js';
import {buildCities,plans,hamlets,inside} from './cities.js';
import {extent,routes,rivers,coast} from './geography.js';
import {buildProvinces} from './provinces.js';
export const bounds = extent;
const center = (bounds.north + bounds.south) / 2,
  size = 1880;
function path(points) {
  const c = new T.CatmullRomCurve3(points.map(([x, z]) => V(x, 0, z)));
  return c.getSpacedPoints(Math.ceil(c.getLength() / 2)).map((p) => [p.x, p.z]);
}
// Keep the crossroads on the approach to each camp so passing riders can
// continue along the trunk roads without riding through its tents.
const xy = ({ x, z }) => [x, z];
const campAt = (id) => xy(camps.find((c) => c.id === id));
const postAt = (id) => xy(landmarks.find((p) => p.id === id));
const gate = [0, -31],
  fork = [-1.25, -41],
  first = [0, -59],
  pass = [-145, -93],
  oasis = [-250, -177],
  bend = [-40, -174],
  eastern = [110, -121],
  north = [58, -245],
  dunes = [122, -318];
export const trunkRoads = [
  path([[0, 20], [0, -18], gate, fork, first, campAt(0)]),
  // The west road stays in the valley, skirting the southern slopes.
  path([
    gate,
    [-32, -43],
    [-57, -42],
    postAt('longxi'),
    [-111, -78],
    pass,
    [-176, -103],
    [-193, -135],
    postAt('jiuquan'),
    [-221, -175],
    oasis,
    [-302, -178],
    [-307, -233],
    postAt('yumen'),
    [-288, -274],
    [-296, -290],
  ]),
  path([pass, campAt(1)]),
  path([oasis, campAt(5)]),
  path([first, [-24,-55], [-30,-83], [-29,-109], [-16, -135], bend, campAt(3)]),
  path([postAt('jiuquan'), [-173, -194], [-124, -206], [-80, -179], bend]),
  // The eastern branch crosses the river at a broad ford.
  path([fork, [34, -57], [73, -88], eastern, campAt(2)]),
  // Traffic between the frontier towns can bypass the imperial north gate.
  path([first, [21,-54], [34,-57]]),
  path([eastern, [135, -122], [145, -151], [177, -171], [207, -201], postAt('youbeiping')]),
  path([bend, [-8, -173], [19, -233], north, [93, -274], dunes, [157, -353], campAt(4)]),
  path([eastern, [81, -122], [74, -158], [79, -192], north]),
  path([postAt('youbeiping'), [217, -222], [201, -247], [166, -264], [144, -294], dunes]),
  ...routes.map(path),
];
export const roads = [...trunkRoads,
  path([[-291,-271],hamlets[0],hamlets[1],hamlets[2],hamlets[3],hamlets[4],hamlets[5],hamlets[6],
    hamlets[7],hamlets[8],hamlets[9],hamlets[10],hamlets[11],hamlets[12],hamlets[0]]),
  path([[-390,-82],hamlets[1],[-310,-110],pass]),
  path([[-62,-42],hamlets[15],eastern]),
  path([[0,70],[10,115],hamlets[4]]),
  path([[64,21],hamlets[17],hamlets[5],hamlets[6],postAt('youbeiping')]),
  path([[-64,21],[-144,12],hamlets[2]]),
  path([north,hamlets[16],[211,-246],hamlets[7]]),
  path([dunes,[75,-361],hamlets[10],hamlets[13],[-113,-198]]),
  path([hamlets[9],[155,-454],[192,-394],[157,-353]]),
  path([postAt('longxi'),hamlets[14],[-100,-86]]),
];
export const stream = path([
  [160, -261],
  [153, -239],
  [144, -222],
  [147, -199],
  [138, -181],
  [144, -157],
  [137, -137],
  [138, -120],
  [151, -92],
]);
const stride = size / 2,
  grid = new Uint8Array(stride * stride);
function tile(x, z) {
  return Math.floor((z - center + size / 2) * 0.5) * stride + Math.floor((x + size / 2) * 0.5);
}
for (const route of [...roads, stream])
  for (const [x, z] of route) {
    const id = tile(x, z);
    for (let u = -4; u <= 4; u++)
      for (let v = -4; v <= 4; v++) {
        const d = u * u + v * v;
        if (d <= 16) grid[id + u * stride + v] |= (d <= 4 ? 2 : 1) | (route === stream ? 0 : 4);
      }
  }
function pathMask(x, z) {
  return grid[tile(x, z)] & 2 ? 2 : grid[tile(x, z)] ? 1 : 0;
}
function onRoad(x, z) {
  return (grid[tile(x, z)] & 4) !== 0;
}
function surface(root, obstacles, casts) {
  const tex = canvas(
    4096,
    4096,
    (ctx, w) => {
      ctx.fillStyle = '#ba8b56';
      ctx.fillRect(0, 0, w, w);
      ctx.translate(w * 0.5, w * 0.5 - (center * w) / size);
      ctx.scale(w / size, w / size);
      function blot(x, z, rx, rz, c) {
        ctx.save();
        ctx.translate(x, z);
        ctx.scale(rx, rz);
        const g = ctx.createRadialGradient(0, 0, 0.12, 0, 0, 1);
        g.addColorStop(0, c);
        g.addColorStop(1, '#00000000');
        ctx.fillStyle = g;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
      }
      blot(180,400,1000,800,'#6d8b4aff');
      blot(590,-110,510,620,'#83964aff');
      blot(-640,-250,500,520,'#e5b76dff');
      blot(-235, -193, 140, 123, '#e3a55df5');
      blot(201, -185, 128, 144, '#818743e1');
      for (const c of camps)
        blot(
          c.x,
          c.z,
          120,
          104,
          ['#aa5738bc', '#837569ed', '#8e9656ff', '#907039c0', '#968048fa', '#cf843ef0'][c.id%6],
        );
      for (let i = 0; i < 6150; i++) {
        let x = (rn() - 0.5) * size,
          z = center + (rn() - 0.5) * size;
        blot(x, z, 2 + rn() * 15, 1 + rn() * 9, ['#a78c4768', '#f9d79b6d', '#ce9c6174', '#825d3c55'][i % 4]);
      }
      for (const [x, z] of stream) blot(x, z, 7 + rn() * 18, 6 + rn() * 10, '#79844365');
      blot(207, -367, 52, 58, '#889843e4');
      for (const c of landmarks) blot(c.x, c.z, 29, 22, '#e8c98dbf');
      for (const c of camps) blot(c.x, c.z, 23, 27, '#e5ba8488');
      ctx.fillStyle = '#c29a69';
      ctx.fillRect(-20.5, -12, 41, 36);
      for(const c of plans) {
        ctx.fillStyle=c.id===5?'#c99660':'#c29a69';
        ctx.fillRect(c.x-c.w,c.back,2*c.w,c.front-c.back);
        ctx.fillStyle='#e3be87';
        ctx.fillRect(c.x-3.8,c.back,7.6,c.front-c.back);
        if(c.id==='capital') {
          for (const z of [-19,21,42,59])ctx.fillRect(-64,z-2.4,128,4.8);
          for (const x of [-55,-25,25,55])ctx.fillRect(x-2,-26,4,94);
        }
      }
      for (let i = 0; i < 410; i++)
        blot(rn() * 41 - 20.5, rn() * 36 - 12, rn() * 4, rn() * 3, i % 2 ? '#dbc08a8f' : '#a4794888');
      ctx.lineCap = ctx.lineJoin = 'round';
      function trace(points, width, c, offset = 0) {
        ctx.beginPath();
        for (let i = 0; i < points.length; i++) {
          let [x, z] = points[i],
            [u, v] = points[min(points.length - 1, i + 1)];
          const d = hypot(u - x, v - z) || 1;
          ctx.lineTo(x + (offset * (z - v)) / d, z + (offset * (u - x)) / d);
        }
        ctx.lineWidth = width;
        ctx.strokeStyle = c;
        ctx.stroke();
      }
      for(const river of rivers){trace(river,6,'#69875d');trace(river,3.6,'#59858a')}
      ctx.beginPath();for(const [x,z] of coast)ctx.lineTo(x,z);ctx.closePath();ctx.fillStyle='#427880';ctx.fill();
      trace(coast,4,'#c9bd8a');trace(coast,1,'#b1dbcf');
      for (const path of roads) {
        for (let j = 0; j < 6; j++) trace(path, 9 - j * 1.45, '#f3cf922a');
        for (let s of [-1, 1]) {
          trace(path, 0.18, '#73441e4f', 1.02 * s);
          trace(path, 0.105, '#ffe4b473', 1.16 * s);
          trace(path, 0.51, '#ac734525', 1.32 * s);
        }
      }
      for (let j = 0; j < 8; j++) trace(stream, 9 - j * 0.61, '#d1c28b64');
      trace(stream, 5.52, '#8b9868');
      trace(stream, 5.07, '#83ac88');
      trace(stream, 4.6, '#669a8c');
      trace(stream, 3.62, '#568689');
      trace(stream, 2.61, '#487681');
      for (let i = 0; i < 560; i++) {
        let [x, z] = stream[Math.floor(rn() * stream.length)];
        ctx.fillStyle = i % 2 ? '#f9edbd78' : '#394e4557';
        ctx.fillRect(x + (rn() - 0.5) * 4, z + rn() * 1.7, 0.12 + rn() * 0.68, 0.03 + rn() * 0.07);
      }
      // The ford is shallow enough to see the old wheel marks underneath.
      blot(144, -151, 7, 8, '#d3b776c5');
      for (const s of [-1, 1])
        trace(
          [
            [139, -145],
            [145, -151],
            [150, -155],
          ],
          0.24,
          '#a0794b99',
          s,
        );
      for (const [d, col] of [
        [3, '#c4b47790'],
        [1, '#a2a25d'],
        [0, '#89b693'],
        [-0.45, '#5e9789'],
        [-1.7, '#427e83'],
        [-3, '#376678'],
      ]) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(207, -367, 16 + d, 24 + d, 0, 0, tau);
        ctx.fill();
      }
      for (let i = 0; i < 980; i++) {
        const a = rn() * tau,
          r = Math.sqrt(rn());
        ctx.fillStyle = i % 2 ? '#fff7d775' : '#123a4945';
        ctx.fillRect(207 + 15 * r * cos(a), -367 + 24 * r * sin(a), 0.12 + rn() * 1.1, 0.045 + rn() * 0.14);
      }
      for (let o of obstacles) blot(o.x, o.z, o.w * 1.24 + 0.55, o.d * 1.24 + 0.55, '#4f301bb5');
      // Bake the strips of settled dust, runoff and soft contact shade where
      // soil meets masonry. They share the original world albedo.
      for (const [x1, z1, x2, z2] of [
        [-21, 24, 21, 24],
        [-21, -12, -21, 24],
        [21, -12, 21, 24],
        [-21, -12, -4, -12],
        [4, -12, 21, -12],
      ]) {
        for (const [width, tone] of [
          [4.85, '#8b623529'],
          [2.95, '#71503337'],
          [2.26, '#40261955'],
          [1.96, '#331d14a8'],
        ])
          trace(
            [
              [x1, z1],
              [x2, z2],
            ],
            width,
            tone,
          );
      }
      for (let i = 0; i < 51000; i++) {
        ctx.fillStyle = i % 2 ? '#6a512f41' : '#ffe9ad50';
        ctx.fillRect(
          (rn() - 0.5) * size,
          center + (rn() - 0.5) * size,
          0.055 + rn() * 0.33,
          0.04 + rn() * 0.16,
        );
      }
      // Rasterize the distant camps' projected silhouettes once, in map
      // space. This leaves the detailed 2048px depth map for the Han fort.
      root.updateMatrixWorld(true);
      for (const cast of casts) {
        cast.traverse((o) => {
          if (!o.isMesh) return;
          const p = V(),
            proj = [],
            a = o.geometry.attributes.position;
          let x0 = Infinity,
            z0 = Infinity,
            x1 = -Infinity,
            z1 = -Infinity;
          for (let j = 0; j < a.count; j++) {
            p.fromBufferAttribute(a, j).applyMatrix4(o.matrixWorld);
            const x = p.x + p.y * 0.857,
              z = p.z + p.y * 1.16;
            proj.push(x, z);
            x0 = min(x, x0);
            x1 = max(x, x1);
            z0 = min(z, z0);
            z1 = max(z, z1);
          }
          const scale = w / size,
            mask = document.createElement('canvas');
          mask.width = Math.ceil((x1 - x0) * scale) + 1;
          mask.height = Math.ceil((z1 - z0) * scale) + 1;
          const c = mask.getContext('2d');
          c.scale(scale, scale);
          c.translate(-x0, -z0);
          c.fillStyle = '#311b13';
          for (let k = 0; k < proj.length; k += 6) {
            const x = proj[k],
              z = proj[k + 1],
              u = proj[k + 2],
              v = proj[k + 3],
              s = proj[k + 4],
              t = proj[k + 5];
            if ((u - x) * (t - z) - (s - x) * (v - z) < 0.004) continue;
            c.beginPath();
            c.moveTo(x, z);
            c.lineTo(u, v);
            c.lineTo(s, t);
            c.fill();
          }
          ctx.globalAlpha = 0.41;
          ctx.drawImage(mask, x0, z0, mask.width / scale, mask.height / scale);
          ctx.globalAlpha = 1;
          mask.width = mask.height = 1;
        });
      }
    },
    false,
  );

  const grain = canvas(512, 512, (c, w) => {
    let a = c.createImageData(w, w);
    for (let i = 0; i < a.data.length; i += 4) {
      let v = 194 + 47 * (rn() + rn() - 1) + 28 * sin(i * 0.37) * rn();
      a.data[i] = a.data[i + 1] = a.data[i + 2] = v;
      a.data[i + 3] = 255;
    }
    c.putImageData(a, 0, 0);
    // Soft clusters of compacted sand underneath the sharp grit.
    let dustSeed = 7919;
    const jitter = () => (dustSeed = (dustSeed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 800; i++) {
      const x = jitter() * w,
        y = jitter() * w,
        r = jitter() ** 2 * 18 + 0.35;
      c.fillStyle = i % 2 ? '#fff8e915' : '#2f211b12';
      c.beginPath();
      c.ellipse(x, y, r, r * (0.18 + jitter() * 0.48), jitter() * pi, 0, tau);
      c.fill();
    }
    for (let i = 0; i < 540; i++) {
      const x = jitter() * w,
        y = jitter() * w,
        r = 0.45 + jitter() ** 3 * 2.6;
      c.fillStyle = '#47382b63';
      c.fillRect(x, y, r * 1.56, r);
      c.fillStyle = '#ffead19e';
      c.fillRect(x + 0.33 * r, y - 0.24 * r, r * 0.84, r * 0.58);
    }
    for (let i = 0; i < 13500; i++) {
      const x = rn() * w,
        y = rn() * w,
        s = 0.3 + rn() ** 5 * 4;
      c.fillStyle = i % 2 ? '#4d3e2748' : '#f1e0bb66';
      c.fillRect(x, y, s, s * 0.48);
    }
  });
  grain.colorSpace = T.NoColorSpace;
  const sand = new T.MeshStandardMaterial({ map: tex, roughness: 1 });
  sand.onBeforeCompile = (s) => {
    s.uniforms.grain = { value: grain };
    s.fragmentShader =
      'uniform sampler2D grain;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        '#include <map_fragment>\ndiffuseColor.rgb*=texture2D(grain,vMapUv*350.).rgb*1.21;',
      );
  };
  plane(root, sand, size, size, 0, -0.014, center);
  plane(root, 0xbb905e, 2200, 2200, 0, -0.13, center);
}
export function landscape(scene) {
  const root = group(scene),
    things = [],
    obstacles = [],
    fires = [],
    casts = [];
  function block(x, z, w, d, h = 1) {
    obstacles.push({ x, z, w: w / 2, d: d / 2, h });
  }
  for (let s of [-1, 1]) {
    block(s * 21, 6, 1.4, 37.5, 5);
    block(s * 5.75, -12, 3.5, 4.4, 10);
    block(s * 12.5, -12, 17.2, 1.45, 5);
    block(s * 14.4, 6.5, 7.6, 13.3, 4.8);
    for (let z of [-12, 24]) block(s * 21, z, 4.45, 4.45, 9);
  }
  block(0, 24, 42, 1.42, 5);
  for (const p of emplacements) if (p.id !== 'capital') block(p.x,p.z,4,4,8.4);
  const finishes=createFort(root);
  const props = group(root);
  populate(props, things, fires, block);
  bake(props);

  makeCamps(root, things, fires, block, casts);
  makePosts(root, block, casts);
  wilds(root, block, casts, stream, pathMask, onRoad);
  const updateCities = buildCities(root,block,finishes,casts);
  const provinces=buildProvinces(root,block,pathMask);
  surface(root, obstacles, casts);
  const grass = groundCover(root, pathMask);
  const update = camera=>{grass(camera);updateCities(camera);provinces(camera);};
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    o.matrixAutoUpdate = false;
    o.matrixWorldAutoUpdate = false;
  });
  root.updateMatrixWorld = () => {};
  return { root, things, obstacles, fires, update, fortified:true };
}
