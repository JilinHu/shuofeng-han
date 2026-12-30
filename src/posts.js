import * as T from 'three';
import { group, shape, box, cyl, rod, canvas, bake, V, pi, tau, sin, cos, clamp } from './land.js';
import { capital, camps } from './world.js';
import { crownedHead } from './ranks.js';
import { rackDisplay } from './armory-models.js';

export const imperialPost = { x: -8.6, z: 12.85, h: 2.15, reach: 2.9, kind: 'emperor', name: '汉武帝' };
export const atCourt = (g) => !g.realm?.expedition && !g.history?.ended;

const wood = 0x78442a,
  ochre = 0xa56937,
  dark = 0x3e2420,
  ivory = 0xf4d498,
  gilt = 0xe2a934,
  iron = 0x313844,
  ink = 0x231c1b,
  jade = 0x166961,
  red = 0xb52519,
  burgundy = 0x6f1419;
const globe = new T.SphereGeometry(1, 10, 7);
function oval(g, c, x, y, z, w, h, d) {
  const m = shape(g, globe, c, x, y, z);
  m.scale.set(w, h, d);
  return m;
}
function band(g, c, r1, r2, y, h, z = 0, depth = 0.78, x = 0) {
  const m = cyl(g, c, r1, h, x, y, z, r2, 12);
  m.scale.z = depth;
  return m;
}
export function seal(letter, colour) {
  const map = canvas(
    256,
    448,
    (c, w, h) => {
      c.fillStyle = '#39191a';
      c.fillRect(0, 0, w, h);
      c.fillStyle = colour;
      c.fillRect(8, 8, w - 16, h - 16);
      c.strokeStyle = c.fillStyle = '#ffe197';
      c.lineWidth = 4;
      c.strokeRect(18, 18, w - 36, h - 36);
      for (const y of [48, 381])
        for (const x of [57, 128, 199]) {
          c.save();
          c.translate(x, y);
          c.rotate(pi / 4);
          c.fillRect(-7, -7, 14, 14);
          c.restore();
        }
      for (const r of [99, 104]) {
        c.beginPath();
        c.arc(128, 192, r, 0, tau);
        c.stroke();
      }
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = 'bold 146px "STKaiti", "KaiTi", "Microsoft YaHei", serif';
      c.fillText(letter, 128, 196);
      for (let j = 0; j < 3; j++) {
        const y = 294 + j * 14;
        c.beginPath();
        c.moveTo(23, y);
        c.lineTo(128, y + 36);
        c.lineTo(w - 23, y);
        c.stroke();
      }
    },
    false,
  );
  return new T.MeshBasicMaterial({ map });
}
function emblem(g, cloth, x, y, z, w, h, edge = 0.052) {
  box(g, burgundy, w, h, edge * 2, x, y, z);
  for (const s of [-1, 1])
    shape(g, new T.PlaneGeometry(w, h), cloth, x, y, z + s * (edge + 0.006), s > 0 ? 0 : pi);
}

// Sign and cloth cover both sides of the existing standards. Their original
// poles and baked terrain shadows stay in place when a town changes hands.
function flags(g, site, cloth) {
  function cover(x, z, h) {
    const w = 0.26 * h;
    emblem(g, cloth, x, h * 0.67 - 0.2, z, w + 0.4, h * 0.66, 0.104);
    for (const side of [-1, 1]) {
      box(g, gilt, 0.065, h * 0.66, 0.23, x + side * (w / 2 + 0.21), h * 0.67 - 0.2, z);
      box(g, red, 0.112, h * 0.76, 0.074, x + side * (w / 2 + 0.32), h * 0.62 - 0.2, z);
    }
    box(g, gilt, w + 0.96, 0.135, 0.18, x, h - 0.183, z);
  }
  for (const s of [-1, 1]) {
    cover(s * 11.6, 11.1, site.id === 3 ? 7 : 5.74);
    if (site.id >= 3 || (site.id === 1 && s === -1)) cover(s * 6.5, -11.74, site.id === 3 ? 8.15 : 6);
  }
  if (site.id === 3) cover(0, -16.2, 14.7);
  if (site.id === 4) cover(0, -15.2, 11.6);
  bake(g, false, false);
}

export function vendor(military, cloth, shadowMat, doctor = false, foot = false) {
  const g = new T.Group(),
    frame = group(g);
  if(!foot)stall(frame, military, cloth, doctor);
  const shadow = shape(g, new T.PlaneGeometry(4.65, 3.64), shadowMat, 0.59, 0.01, 0.87);
  if(foot){shadow.position.set(0,.012,0);shadow.scale.set(.3,.28,1);}
  shadow.rotation.x = -pi / 2;
  shadow.castShadow = shadow.receiveShadow = false;
  const skin = military ? 0xc38357 : 0xd99c68,
    robe = doctor ? 0xffefc7 : military ? red : 0x357875;
  const torso = group(g, 0, 0.09, -0.102);
  torso.name = 'torso';
  if(foot)band(torso, robe, 0.19, 0.304, 0.831, 0.31);
  else band(torso, robe, 0.187, 0.326, 0.653, 0.659);
  if(!foot)band(torso, ink, 0.328, 0.333, 0.352, 0.046);
  band(torso, robe, 0.265, 0.184, 1.177, 0.46);
  band(torso, robe, 0.127, 0.272, 1.465, 0.128);
  band(torso, skin, 0.071, 0.077, 1.543, 0.159, 0, 1);
  band(torso, doctor ? 0x254d68 : dark, 0.218, 0.224, 0.993, 0.111);
  box(torso, gilt, 0.115, 0.077, 0.043, 0, 1.007, 0.166);
  for (const s of [-1, 1]) {
    if(!foot)band(torso, ink, 0.098, 0.084, 0.18, 0.35, 0.019, 1, s * 0.123);
    if(!foot)oval(torso, ink, s * 0.123, 0.076, 0.096, 0.104, 0.062, 0.168);
    const arm = V(s * 0.235, 1.409, 0),
      elbow = V(0.286 * s, 1.077, 0.059);
    rod(torso, robe, 0.116, arm, elbow, 10);
    oval(torso, robe, arm.x, arm.y, 0, 0.122, 0.116, 0.134);
    if (s === 1) {
      rod(torso, robe, 0.103, elbow, V(0.091, 1.173, 0.255), 9);
      rod(torso, ivory, 0.104, V(0.136, 1.15, 0.226), V(0.09, 1.169, 0.26), 9);
      oval(torso, skin, 0.045, 1.183, 0.272, 0.089, 0.056, 0.046);
    }
    rod(torso, ivory, 0.028, V(s * 0.099, 1.52, 0.075), V(0.046 * s, 1.406, 0.202), 7);
    rod(torso, ivory, 0.028, V(0.046 * s, 1.406, 0.202), V(0, 1.351, 0.201), 7);
    rod(torso, ink, 0.016, V(s * 0.126, 1.52, 0.071), V(0.079 * s, 1.406, 0.203), 7);
    rod(torso, ink, 0.016, V(0.079 * s, 1.406, 0.203), V(0.019 * s, 1.336, 0.199), 7);
    if (military) {
      for (let j = 0; j < 3; j++) {
        const r = 0.152 - j * 0.011;
        band(torso, j % 2 ? 0x4b535e : iron, r, r + 0.012, 1.354 + 0.059 * j, 0.058, 0.01, 1, s * 0.265);
        box(torso, gilt, 0.039, 0.023, 0.028, s * 0.265, 1.35 + 0.059 * j, r + 0.01);
      }
    }
  }
  if (military) {
    for (let j = 0; j < 6; j++) {
      const r = 0.222 + 0.011 * j;
      band(torso, j % 2 ? 0x3d4550 : iron, r, r + 0.011, 1.089 + 0.055 * j, 0.054, 0, 0.805);
      for (let s of [-1, 1]) box(torso, gilt, 0.029, 0.012, 0.015, s * 0.118, 1.1 + 0.055 * j, r * 0.725);
    }
    band(torso, burgundy, 0.112, 0.193, 1.495, 0.12);
  } else {
    rod(torso, ivory, 0.027, V(0.004, 1.36, 0.207), V(-0.129, 1.067, 0.128), 7);
    rod(torso, ink, 0.018, V(0.036, 1.356, 0.211), V(-0.096, 1.058, 0.142), 7);
    box(torso, ochre, 0.049, 0.332, 0.023, -0.062, 0.828, 0.198).rotation.z = -0.22;
    oval(torso, gilt, -0.143, 0.732, 0.201, 0.046, 0.084, 0.026);
  }
  bake(torso, false, false);
  const forearm = group(torso, -0.286, 1.077, 0.059);
  forearm.name = 'gesture';
  rod(forearm, robe, 0.097, V(), V(0.108, 0.047, 0.211), 10);
  rod(forearm, military ? iron : ivory, 0.103, V(0.08, 0.035, 0.159), V(0.107, 0.047, 0.212), 10);
  oval(forearm, skin, 0.134, 0.056, 0.253, 0.058, 0.063, 0.079);
  oval(forearm, skin, 0.185, 0.083, 0.243, 0.027, 0.036, 0.05);
  if (doctor) {
    // The physician greets visitors holding a stoppered medicine gourd.
    oval(forearm, ochre, 0.14, 0.136, 0.275, 0.068, 0.071, 0.068);
    oval(forearm, 0xe39834, 0.14, 0.23, 0.275, 0.044, 0.048, 0.044);
    cyl(forearm, burgundy, 0.025, 0.055, 0.14, 0.28, 0.275, 0.018, 8);
    cyl(forearm, red, 0.034, 0.021, 0.14, 0.194, 0.275, 0.034, 8);
  } else if (military) {
    box(forearm, ochre, 0.049, 0.325, 0.117, 0.131, 0.168, 0.268).rotation.z = 0.24;
  } else {
    cyl(forearm, gilt, 0.047, 0.035, 0.131, 0.123, 0.263, 0.044, 9);
  }
  bake(forearm, false, false);
  const face = group(torso, 0, 1.563, 0);
  face.name = 'face';
  oval(face, skin, 0, 0.117, 0.018, 0.125, 0.158, 0.12);
  oval(face, ink, 0, 0.16, -0.022, 0.137, 0.154, 0.131);
  box(face, 0x7d372a, 0.049, 0.007, 0.016, 0, 0.053, 0.123);
  oval(face, 0xbb754d, 0, 0.112, 0.139, 0.019, 0.037, 0.021);
  for (const s of [-1, 1]) {
    oval(face, skin, s * 0.123, 0.118, 0.002, 0.022, 0.039, 0.027);
    oval(face, 0xf8e0c8, s * 0.048, 0.139, 0.129, 0.025, 0.009, 0.006);
    oval(face, ink, s * 0.047, 0.14, 0.135, 0.011, 0.01, 0.006);
    box(face, ink, 0.056, 0.011, 0.013, s * 0.049, 0.165, 0.122).rotation.z = s * (military ? 0.21 : -0.07);
    box(face, ink, 0.018, 0.114, 0.045, s * 0.113, 0.161, 0.043);
    oval(face, ink, s * 0.043, 0.066, 0.122, 0.046, 0.012, 0.014).rotation.z = -s * (military ? 0.29 : 0.11);
  }
  band(face, doctor ? 0xd5cbb0 : ink, 0.047, 0.017, 0.008, doctor ? 0.198 : military ? 0.073 : 0.125, 0.092, 0.58);
  if (military) {
    oval(face, iron, 0, 0.228, -0.014, 0.17, 0.152, 0.17);
    band(face, gilt, 0.174, 0.176, 0.223, 0.023, 0, 0.99);
    box(face, gilt, 0.055, 0.055, 0.035, 0, 0.249, 0.16).rotation.z = pi / 4;
    for (const s of [-1, 1]) box(face, iron, 0.048, 0.178, 0.164, s * 0.133, 0.135, 0.004);
    band(face, gilt, 0.031, 0.045, 0.377, 0.05);
    band(face, red, 0.056, 0.028, 0.455, 0.115);
    oval(face, red, 0, 0.489, -0.067, 0.054, 0.044, 0.114).rotation.x = -0.27;
  } else {
    band(face, 0x2f3741, 0.122, 0.144, 0.271, 0.118, 0, 1);
    band(face, doctor ? 0x305978 : ink, 0.146, 0.147, 0.222, 0.052, 0, 1);
    oval(face, 0x34876e, 0, 0.223, 0.148, 0.027, 0.022, 0.011);
    oval(face, ink, 0, 0.35, -0.032, 0.082, 0.057, 0.068);
    rod(face, gilt, 0.009, V(-0.124, 0.346, -0.023), V(0.123, 0.358, -0.021), 6);
  }
  bake(face, false, false);
  return g;
}

const sites = [capital, ...camps];
const marketSpots = new WeakMap();
export function addPostObstacles(level) {
  if (marketSpots.has(level)) return marketSpots.get(level);
  const entries = [];
  // Keep additional county racks out of the indexed prop list used by older saves.
  level.fieldRacks = camps.map(site => {
    const x=site.x+6.98, z=site.z+3.8;
    const block={x,z,w:1.08,d:.54,h:-1,disabled:true};
    level.obstacles.push(block);
    return {kind:'rack',site,x,z,h:2.55,reach:2.7,block};
  });
  // The platform remains in the west court while the expedition is away.
  level.obstacles.push({ x: imperialPost.x, z: imperialPost.z, w: 0.82, d: 1.03, h: 2.22 });
  for (const site of sites)
    for (const side of [-1, 1, 0]) {
      const home = site === capital, doctor = side === 0;
      // The doctor's tent fits between the ranks and the western watch route.
      const x = site.x + (doctor ? (home ? -8.8 : -6.98) : side * (home ? 5.46 : 8.85)),
        z = doctor ? (home ? 4.5 : site.z + 3.8) : home ? -3.66 : site.z - 3.85;
      const npc = {
        site,
        kind: doctor ? 'doctor' : side < 0 ? 'merchant' : 'recruiter',
        x,
        z,
        h: 2,
        reach: doctor ? 2.95 : 3.5,
        name: doctor ? '军医' : side < 0 ? '行商' : '募兵军吏',
        active: home,
      };
      // h < 0 also disables the existing height checks for the camera and
      // missiles. The cell index is built once, before any conquests.
      const block = { x, z, w: 1.428, d: 0.95, h: home ? 3.14 : -1, disabled: !home };
      level.obstacles.push(block);
      entries.push({ npc, block });
    }
  marketSpots.set(level, entries);
  return entries;
}

// The gilded finial, two yak-tail pendants and sun disk identify the imperial
// standard, wherever its current bearer happens to be.
export function createStandard(scene, g) {
  const root = group(scene),
    staff = group(root);
  root.name = 'Imperial standard';
  root.visible = false;
  const length = 4.72;
  cyl(staff, burgundy, 0.045, length, 0, length / 2, 0, 0.066, 8);
  for (let y of [0.13, 0.64, 0.83, 1.53, 2.22, 2.94, 3.7, 4.46]) {
    cyl(staff, gilt, 0.069, 0.103, 0, y, 0, 0.073, 9);
  }
  box(staff, gilt, 2.02, 0.078, 0.085, 0, 4.585, 0);
  box(staff, burgundy, 1.94, 0.037, 0.097, 0, 4.58, 0);
  shape(staff, new T.TorusGeometry(0.172, 0.024, 6, 18), gilt, 0, 4.894, 0);
  oval(staff, red, 0, 4.894, 0, 0.125, 0.125, 0.08);
  for (let s of [-1, 1]) {
    rod(staff, gilt, 0.022, V(0.1 * s, 4.71, 0), V(0.392 * s, 4.99, 0), 6);
    rod(staff, gilt, 0.023, V(0.392 * s, 4.99, 0), V(0.45 * s, 5.15, 0), 6);
    oval(staff, gilt, 1.02 * s, 4.59, 0, 0.068, 0.068, 0.068);
    cyl(staff, gilt, 0.026, 1.11, 0.909 * s, 4.03, 0, 0.027, 6);
    for (let k = 0; k < 3; k++) {
      const y = 4.35 - k * 0.422;
      cyl(staff, ivory, 0.047, 0.356, 0.909 * s, y, 0, 0.112, 8);
      cyl(staff, red, 0.045, 0.115, 0.909 * s, y + 0.134, 0, 0.091, 8);
      cyl(staff, gilt, 0.057, 0.068, 0.909 * s, y + 0.188, 0, 0.058, 8);
    }
    box(staff, red, 0.142, 2.42, 0.039, 0.71 * s, 3.37, 0);
    box(staff, gilt, 0.033, 2.29, 0.048, 0.71 * s, 3.42, 0);
  }
  cyl(staff, gilt, 0, 0.42, 0, 5.248, 0, 0.068, 6);
  bake(staff, false, false);
  const map = canvas(
    320,
    486,
    (c, w, h) => {
      c.fillStyle = '#8a160d';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#ffbe2f';
      c.fillRect(11, 11, w - 22, h - 22);
      c.fillStyle = c.strokeStyle = '#a62111';
      c.lineWidth = 5;
      c.strokeRect(25, 25, w - 50, h - 50);
      c.beginPath();
      c.arc(160, 181, 115, 0, tau);
      c.fill();
      c.strokeStyle = c.fillStyle = '#ffda69';
      c.lineWidth = 4;
      c.beginPath();
      c.arc(160, 181, 105, 0, tau);
      c.stroke();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = 'bold 165px "STKaiti","KaiTi","Microsoft YaHei",serif';
      c.fillText('漢', 160, 185);
      c.strokeStyle = '#af2715';
      c.lineWidth = 8;
      for (let s of [-1, 1]) {
        c.save();
        c.translate(160, 0);
        c.scale(s, 1);
        for (let y of [350, 396]) {
          c.beginPath();
          c.moveTo(0, y + 39);
          c.bezierCurveTo(34, y + 26, 42, y - 20, 81, y - 20);
          c.bezierCurveTo(131, y - 20, 125, y + 21, 97, y + 11);
          c.stroke();
        }
        c.restore();
      }
    },
    false,
  );
  const fabric = group(root, 0, 4.52, 0);
  const material = new T.MeshBasicMaterial({ map });
  for (let s of [-1, 1]) {
    const geo = new T.PlaneGeometry(1.33, 2.02, 8, 8);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, 0.121 + 0.053 * cos(p.getX(i) * 12 + p.getY(i) * 2));
    const m = shape(fabric, geo, material, 0, -1.006, 0, s === 1 ? 0 : pi);
    m.castShadow = m.receiveShadow = false;
  }
  let t = 0;
  return (dt = 0) => {
    const a = g.realm?.imperialLead;
    root.visible = !!a && a.health > 0 && a.pos.distanceToSquared(g.p) <= 152 ** 2;
    if (!root.visible) return;
    t += dt;
    root.rotation.set(0.028 * sin(t * 1.9), a.yaw, 0.081 + 0.044 * sin(t * 2.28), 'YXZ');
    const back = 0.67;
    root.position.set(
      a.pos.x - 0.435 * cos(a.yaw) - back * sin(a.yaw),
      a.pos.y + 0.95 + 0.028 * sin(t * 6),
      a.pos.z + 0.435 * sin(a.yaw) - back * cos(a.yaw),
    );
    fabric.rotation.z = 0.033 * sin(3 * t);
  };
}

// The dais and robes are static vertex-colour batches. Only the head turns
// toward a visitor. The crown uses the same geometry as the field version.
function audiencePost(scene, g, shade) {
  const { x, z } = imperialPost;
  const root = group(scene, x, 0, z, pi / 2),
    dais = group(root);
  root.name = 'Imperial dais';
  box(dais, dark, 2.04, 0.18, 1.48, 0, 0.09, 0);
  box(dais, gilt, 2.08, 0.034, 1.52, 0, 0.177, 0);
  box(dais, burgundy, 2.04, 0.032, 1.49, 0, 0.206, 0);
  box(dais, wood, 1.46, 0.086, 0.21, 0, 0.043, 0.813);
  box(dais, red, 1.12, 0.022, 0.244, 0, 0.087, 0.817);
  box(dais, red, 1.12, 0.023, 1.26, 0, 0.223, 0.123);
  // Red lacquer screen with a round sun picked out in relief.
  box(dais, ink, 1.88, 2.12, 0.073, 0, 1.28, -0.619);
  box(dais, gilt, 1.74, 1.99, 0.082, 0, 1.28, -0.616);
  box(dais, burgundy, 1.69, 1.94, 0.092, 0, 1.28, -0.611);
  for (const r of [0.53, 0.58]) shape(dais, new T.TorusGeometry(r, 0.013, 5, 40), gilt, 0, 1.512, -0.555);
  for (let j = 0; j < 24; j++) {
    const a = (j * pi) / 12;
    box(dais, gilt, 0.047, 0.047, 0.022, 0.651 * sin(a), 1.512 + 0.651 * cos(a), -0.55).rotation.z =
      pi / 4 - a;
  }
  for (const s of [-1, 1]) {
    box(dais, gilt, 0.026, 0.012, 1.23, 0.5 * s, 0.237, 0.125);
    cyl(dais, red, 0.074, 2.36, 0.916 * s, 1.38, -0.615, 0.083, 10);
    for (const y of [0.34, 2.269, 2.422]) cyl(dais, gilt, 0.087, 0.071, 0.916 * s, y, -0.615, 0.088, 10);
    oval(dais, gilt, 0.916 * s, 2.597, -0.615, 0.079, 0.147, 0.079);
    for (let j = 0; j < 3; j++) {
      box(dais, gilt, 0.316, 0.024, 0.021, s * (0.598 - j * 0.095), 0.802 - j * 0.113, -0.545);
      box(dais, gilt, 0.027, 0.104, 0.021, s * (0.748 - j * 0.095), 0.846 - j * 0.113, -0.545);
    }
  }
  box(dais, ink, 2.127, 0.126, 0.15, 0, 2.351, -0.615);
  box(dais, gilt, 2.151, 0.031, 0.164, 0, 2.416, -0.615);
  box(dais, red, 1.976, 0.041, 0.16, 0, 2.35, -0.615);
  bake(dais, false, true);
  const figure = group(root, 0, 0.24, 0),
    robe = group(figure);
  figure.name = 'Emperor at court';
  const black = 0x14151f,
    gold = 0xffcd63,
    silk = 0xaf1716,
    pale = 0xffe8b1;
  for (const s of [-1, 1]) oval(robe, ink, 0.123 * s, 0.062, 0.065, 0.089, 0.06, 0.177);
  band(robe, silk, 0.179, 0.341, 0.558, 0.872);
  band(robe, black, 0.332, 0.347, 0.16, 0.108);
  for (const y of [0.129, 0.199]) band(robe, gold, 0.36 - 0.146 * y, 0.364 - 0.146 * y, y, 0.016);
  band(robe, black, 0.237, 0.19, 1.221, 0.554);
  band(robe, silk, 0.137, 0.257, 1.48, 0.095);
  band(robe, gold, 0.123, 0.175, 1.52, 0.027);
  band(robe, 0xd88a5c, 0.078, 0.085, 1.572, 0.115);
  band(robe, burgundy, 0.227, 0.231, 0.991, 0.12);
  for (const y of [0.932, 1.051]) band(robe, gold, 0.231, 0.232, y, 0.017);
  for (const s of [-1, 1]) {
    const shoulder = V(0.219 * s, 1.415, 0.019),
      elbow = V(0.318 * s, 1.104, 0.119);
    rod(robe, black, 0.133, shoulder, elbow);
    oval(robe, black, shoulder.x, shoulder.y, shoulder.z, 0.125, 0.117, 0.137);
    const sleeve = group(robe, s * 0.222, 1.018, 0.205);
    sleeve.rotation.z = -s * 0.27;
    const cuff = (tone, w, h, y, r) => {
      const m = cyl(sleeve, tone, w, h, 0, y, 0, r, 12);
      m.scale.z = 0.59;
    };
    cuff(black, 0.194, 0.426, 0.001, 0.172);
    cuff(silk, 0.173, 0.047, -0.234, 0.171);
    cuff(gold, 0.176, 0.013, -0.21, 0.176);
    cuff(gold, 0.176, 0.013, -0.259, 0.176);
    for (const j of [-1, 0, 1]) {
      const c = j === 0 ? gold : 0xda932b;
      box(sleeve, c, 0.043, 0.043, 0.008, j * 0.082, -0.134, j === 0 ? 0.109 : 0.094).rotation.z = pi / 4;
      box(sleeve, silk, 0.027, 0.027, 0.009, j * 0.082, -0.134, j === 0 ? 0.113 : 0.098).rotation.z = pi / 4;
    }
    const fore = (u) => V(s * (0.319 - 0.273 * u), 1.116 + 0.12 * u, 0.133 + 0.169 * u);
    rod(robe, black, 0.114, fore(0), fore(0.82));
    rod(robe, gold, 0.118, fore(0.53), fore(0.58));
    rod(robe, silk, 0.123, fore(0.58), fore(0.77));
    rod(robe, gold, 0.123, fore(0.77), fore(0.81));
    rod(robe, pale, 0.096, fore(0.81), fore(0.919));
    oval(robe, 0xd98e62, 0.047 * s, 1.244, 0.313, 0.054, 0.052, 0.063);
    for (let j = 0; j < 4; j++)
      oval(robe, 0xe19b6d, 0.046 * s, 1.26 - 0.019 * j, 0.37 - j * 0.002, 0.037 - j * 0.002, 0.012, 0.014);
    oval(robe, 0xd88a5c, 0.052 * s, 1.283, 0.35, 0.033, 0.018, 0.02).rotation.z = s * 0.25;
    const medal = V(s * 0.269, 1.383, 0.153);
    shape(robe, new T.TorusGeometry(0.045, 0.008, 5, 16), gold, ...medal);
    box(robe, silk, 0.051, 0.051, 0.017, ...medal).rotation.z = pi / 4;
    oval(robe, gold, medal.x, medal.y, medal.z + 0.016, 0.014, 0.014, 0.009);
    for (const [length, y, color] of [
      [0.024, 1.467, gold],
      [0.039, 1.44, silk],
      [0.013, 1.413, gold],
    ])
      rod(robe, color, length * 0.63, V(0.141 * s, y + 0.045, 0.089), V(0.006 * s, y - 0.128, 0.205));
    rod(robe, gold, 0.008, V(0.118 * s, 0.97, 0.144), V(0.175 * s, 0.254, 0.232));
    for (let j = 0; j < 3; j++) {
      const a = 0.068 * j;
      box(
        robe,
        gold,
        0.12 - a * 0.4,
        0.018,
        0.017,
        s * (0.078 + a / 3),
        0.54 - a,
        0.234 + a * 0.16,
      ).rotation.z = s * 0.51;
    }
  }
  box(robe, 0xbbebcb, 0.081, 0.297, 0.022, 0, 1.309, 0.345).rotation.x = 0.12;
  box(robe, gold, 0.087, 0.026, 0.029, 0, 1.406, 0.358);
  shape(robe, new T.TorusGeometry(0.068, 0.016, 6, 18), 0x6bc5a6, 0, 0.683, 0.264);
  bake(robe, false, true);
  const { head, helmet } = crownedHead();
  const face = shape(
    figure,
    head,
    new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.17, roughness: 0.52 }),
    0,
    1.609,
    0.018,
  );
  face.castShadow = false;
  const shadow = shape(figure, new T.PlaneGeometry(1.23, 0.93), shade, 0, 0.003, 0.05);
  shadow.rotation.x = -pi / 2;
  shadow.castShadow = shadow.receiveShadow = false;
  return (dt, t) => {
    const dx = g.p.x - x,
      dz = g.p.z - z,
      d = dx * dx + dz * dz;
    root.visible = d < 110 * 110;
    if (!root.visible) return;
    figure.visible = atCourt(g) && d < 65 * 65;
    if (!figure.visible) return;
    face.geometry = d > 24 * 24 ? helmet : head;
    if (d > 25 * 25) return;
    const turn = d < 25 && dx > 0 ? clamp(Math.atan2(-dz, dx), -0.66, 0.66) : sin(t * 0.713) * 0.106;
    face.rotation.y += (turn - face.rotation.y) * (1 - Math.exp(-dt * 5));
    face.rotation.x = 0.039 + 0.026 * sin(t * 1.86);
  };
}
export function createPosts(scene, level, g) {
  const spots = addPostObstacles(level);
  const shade = new T.MeshBasicMaterial({
    map: canvas(
      64,
      64,
      (c, w, h) => {
        const ramp = c.createRadialGradient(32, 32, 10, 32, 32, 32);
        ramp.addColorStop(0, '#23160cc0');
        ramp.addColorStop(1, '#23160c00');
        c.fillStyle = ramp;
        c.fillRect(0, 0, w, h);
      },
      false,
    ),
    transparent: true,
    depthWrite: false,
  });
  const court = audiencePost(scene, g, shade);
  const vendors = {
    merchant: vendor(false, seal('市', '#17665e'), shade),
    recruiter: vendor(true, seal('募', '#a51d16'), shade),
    doctor: vendor(false, seal('医', '#214679'), shade, true),
  };
  const cloth = seal('漢', '#ac2015');
  const display = new T.Group();
  const armsCloth=seal('武','#772017');
  cyl(display,wood,.039,3.12,0,1.56,0);
  emblem(display,armsCloth,0,2.77,.04,.59,.92);
  box(display,gilt,.73,.045,.13,0,3.23,.04);
  bake(display,false);
  for (const it of g.racks) {
    const sign=display.clone();
    sign.position.set(it.x,0,it.z);
    scene.add(sign);
  }
  g.racks.push(...level.fieldRacks);
  const fieldRack=new T.Group();
  rackDisplay(fieldRack);
  for (const s of [-1,1]) {
    box(fieldRack,wood,.095,1.57,.112,s*.96,.79,0);
    box(fieldRack,wood,.24,.13,.84,s*.96,.07,0);
    box(fieldRack,ochre,2.16,.116,.115,0,.77+s*.56,0);
    cyl(fieldRack,wood,.025,2.02,s*.88,1.01,.12);
    cyl(fieldRack,ivory,.002,.3,s*.88,2.12,.12,.06,5);
  }
  bake(fieldRack,false);
  fieldRack.add(display);
  const service = sites.map((site) => {
    const root = group(scene, site.x, 0, site.z);
    root.name = 'post ' + site.id;
    const banner = group(root);
    if (site !== capital) {
      const rack=fieldRack.clone();
      rack.position.set(6.98,0,3.8);
      root.add(rack);
    }
    if (site !== capital) flags(banner, site, cloth);
    const people = spots
      .filter((o) => o.npc.site === site)
      .map(({ npc, block }) => {
        const model = vendors[npc.kind].clone();
        root.add(model);
        model.name = npc.kind;
        model.position.set(npc.x - site.x, 0, npc.z - site.z);
        return {
          npc,
          block,
          model,
          torso: model.getObjectByName('torso'),
          face: model.getObjectByName('face'),
          arm: model.getObjectByName('gesture'),
        };
      });
    return { root, site, people, owned: null };
  });
  let time = 0;
  function update(dt = 0) {
    time += dt;
    court(dt, time);
    for (const post of service) {
      const { site, people, root } = post;
      const owned = site === capital || !!g.realm?.towns?.[site.id]?.owned;
      if (owned !== post.owned) {
        post.owned = owned;
        if (site !== capital) {
          const {block}=level.fieldRacks[site.id];
          block.disabled=!owned;
          block.h=owned?2.4:-1;
        }
        for (const { npc, block } of people) {
          npc.active = owned;
          block.h = owned ? 3.14 : -1;
          block.disabled = !owned;
        }
      }
      const range = (site.x - g.p.x) ** 2 + (site.z - g.p.z) ** 2;
      root.visible = owned && range < 220 ** 2;
      if (!root.visible) continue;
      for (const { npc, model, torso, face, arm } of people) {
        model.visible = range < 72 ** 2;
        if (range > 28 ** 2) continue;
        const t = time + npc.x * 0.8,
          dx = g.p.x - npc.x,
          dz = g.p.z - npc.z;
        const greeting = dx * dx + dz * dz < 19 && dz > 0;
        const ease = 1 - Math.exp(-dt * 5);
        const turn = greeting ? clamp(Math.atan2(dx, dz), -0.72, 0.72) : sin(t * 0.92) * 0.16;
        face.rotation.y += (turn - face.rotation.y) * ease;
        face.rotation.x = 0.045 * sin(t * 2.4) + (greeting ? (g.ride ? -0.19 : 0.09) : 0);
        torso.position.y = 0.093 + 0.006 * sin(t * 2.7);
        arm.rotation.x += ((greeting ? -0.64 : -0.04) + 0.08 * sin(t * 2.08) - arm.rotation.x) * ease;
      }
    }
  }
  update();
  return { shade, update, npcs: spots.map((p) => p.npc) };
}

function stall(g, military, cloth, doctor) {
  const dye = doctor ? 0x305c8b : military ? red : jade;
  const trim = doctor ? 0x193153 : military ? burgundy : 0x0b433e;
  const side = military ? -1 : 1;
  box(g, wood, 2.88, 0.108, 1.79, 0, 0.048, 0);
  // Pegged frame, awning, and matching hanging sign on the road side.
  for (const s of [-1, 1]) {
    for (const z of [-0.74, 0.79]) {
      const h = z < 0 ? 2.91 : 2.43;
      box(g, wood, 0.104, h, 0.112, s * 1.31, h / 2, z);
      for (const y of [0.16, 0.32, h - 0.31]) box(g, ochre, 0.132, 0.095, 0.142, s * 1.31, y, z);
      rod(g, wood, 0.046, V(s * 1.31, h - 0.55, z), V(s * 0.82, h - 0.13, z), 6);
    }
    box(g, wood, 0.15, 0.134, 2.29, s * 1.31, 2.68, 0).rotation.x = 0.29;
    box(g, ochre, 3.06, 0.13, 0.144, 0, 2.62 - s * 0.261, s * 0.89);
    box(g, wood, 0.113, 0.106, 1.52, s * 1.31, 0.73, 0);
  }
  for (let j = -5; j <= 5; j++) {
    const x = j * 0.286,
      c = j % 3 === 0 ? trim : dye;
    box(g, c, 0.29, 0.067, 2.31, x, 2.746, 0).rotation.x = 0.29;
    const bottom = 0.21 + 0.034 * cos(j * 1.3);
    box(g, c, 0.288, bottom, 0.045, x, 2.428 - bottom / 2, 1.09);
    box(g, ivory, 0.284, 0.027, 0.052, x, 2.489 - bottom, 1.09);
    box(g, gilt, 0.043, 0.043, 0.05, x, 2.385, 1.09).rotation.z = pi * 0.25;
    if (j === -4 || j === 4) box(g, ivory, 0.11, 0.072, 2.31, x, 2.761, 0.005).rotation.x = 0.29;
  }
  const pole = 1.23 * side;
  cyl(g, wood, 0.059, 4.54, pole, 2.28, 0.84, 0.078, 7);
  box(g, gilt, 1.28, 0.086, 0.086, pole, 4.47, 0.84);
  cyl(g, gilt, 0, 0.29, pole, 4.69, 0.84, 0.086, 6);
  emblem(g, cloth, pole, 3.6, 0.96, 1.04, 1.67);
  for (const s of [-1, 1]) {
    cyl(g, gilt, 0.035, 0.15, pole + 0.45 * s, 2.74, 0.965, 0.035, 6);
    cyl(g, red, 0.033, 0.25, pole + 0.45 * s, 2.56, 0.965, 0.086, 7);
  }
  // Lacquered counter with a brass-bound front panel.
  box(g, wood, 2.51, 0.696, 0.56, 0, 0.47, 0.629);
  for (let i = -6; i <= 6; i++) box(g, i % 2 ? 0x925631 : 0x88512c, 0.174, 0.61, 0.045, i * 0.19, 0.45, 0.93);
  box(g, ochre, 2.78, 0.114, 0.68, 0, 0.84, 0.63);
  for (let y of [0.22, 0.72]) box(g, dark, 2.59, 0.08, 0.073, 0, y, 0.95);
  for (let s of [-1, 1]) box(g, gilt, 0.05, 0.61, 0.037, s * 1.09, 0.48, 0.97);
  box(g, dye, 0.73, 0.58, 0.08, 0, 0.58, 0.995);
  box(g, gilt, 0.32, 0.32, 0.062, 0, 0.58, 1.02).rotation.z = pi / 4;
  box(g, trim, 0.236, 0.236, 0.07, 0, 0.58, 1.024).rotation.z = pi / 4;
  if (doctor) {
    // A medicine chest, three ceramic bottles, a pestle and gathered herbs.
    box(g, dark, 0.92, 1.02, 0.33, -0.804, 1.346, -0.555);
    for (let row = 0; row < 4; row++)
      for (let col = 0; col < 3; col++) {
        const x = -1.098 + 0.295 * col, y = 0.989 + 0.238 * row;
        box(g, ochre, 0.26, 0.206, 0.065, x, y, -0.369);
        box(g, ivory, 0.119, 0.041, 0.014, x, y + 0.04, -0.332);
        oval(g, gilt, x, y - 0.035, -0.316, 0.035, 0.032, 0.027);
      }
    for (let i = 0; i < 3; i++) {
      const x = 0.41 + i * 0.298, h = 0.22 + i * 0.053;
      cyl(g, i === 1 ? jade : ivory, 0.093, h, x, 0.9 + h / 2, 0.648, 0.132, 9);
      cyl(g, burgundy, 0.093, 0.056, x, 0.918 + h, 0.648, 0.066, 9);
      box(g, i === 1 ? gilt : red, 0.094, 0.112, 0.018, x, 0.92 + h / 2, 0.764).rotation.z = pi / 4;
    }
    cyl(g, 0xadb9a4, 0.194, 0.176, -0.226, 0.979, 0.714, 0.112, 12);
    cyl(g, 0x4e6636, 0.171, 0.01, -0.226, 1.067, 0.714, 0.167, 12);
    rod(g, wood, 0.037, V(-0.254, 1.052, 0.714), V(-0.425, 1.319, 0.73), 8);
    for (let i = 0; i < 7; i++) {
      const x = -0.86 + 0.075 * cos(i * 2.4), y = 1.05 + i * 0.032;
      oval(g, i % 2 ? 0x8e9d4e : 0x4d7443, x, y, 0.65, 0.052, 0.141, 0.041).rotation.z = (i - 3) * 0.35;
    }
    cyl(g, 0xa4522c, 0.161, 0.186, -0.86, 0.989, 0.65, 0.105, 10);
  } else if (military) {
    // A rack of long spears, a lacquered shield, register slips, and a seal.
    for (let i = 0; i < 4; i++) {
      const x = 0.55 + i * 0.175,
        y = 2.37 + 0.095 * cos(i);
      cyl(g, wood, 0.023, y, x, y / 2, -0.59, 0.031, 6);
      cyl(g, 0xb0b6b9, 0, 0.35, x, y + 0.162, -0.59, 0.068, 4);
      cyl(g, red, 0.044, 0.22, x, y - 0.12, -0.59, 0.074, 6);
    }
    for (const [r, z, c] of [
      [0.378, 0.49, gilt],
      [0.342, 0.525, burgundy],
      [0.296, 0.55, iron],
      [0.123, 0.58, gilt],
    ]) {
      cyl(g, c, r, 0.07, 0.89, 1.27, z, r, 14).rotation.x = pi / 2;
    }
    for (let j = 0; j < 3; j++) {
      const y = 0.938 + j * 0.079;
      box(g, 0xd79e56, 0.61, 0.069, 0.293, -0.814, y, 0.652);
      for (let x of [-1, -0.63]) box(g, burgundy, 0.054, 0.081, 0.306, x, y, 0.652);
    }
    box(g, red, 0.153, 0.12, 0.141, 0.33, 0.954, 0.687);
    oval(g, gilt, 0.33, 1.034, 0.687, 0.062, 0.043, 0.051);
  } else {
    for (let k = 0; k < 3; k++) {
      const x = -0.983 + k * 0.205;
      cyl(g, [0x97301a, ivory, jade][k], 0.091, 0.52, x, 1.14 - 0.042 * k, 0.544, 0.092, 10).rotation.x =
        0.19;
      cyl(g, ochre, 0.033, 0.547, x, 1.14 - 0.042 * k, 0.544, 0.033, 8).rotation.x = 0.19;
    }
    for (const [x, y] of [
      [0.565, 0.98],
      [1, 1.02],
    ]) {
      const c = x === 1 ? 0xa96c44 : 0x467671;
      oval(g, c, x, y + 0.106, 0.623, 0.194, 0.206, 0.179);
      cyl(g, c, 0.08, 0.157, x, y + 0.302, 0.623, 0.107, 9);
      cyl(g, ivory, 0.104, 0.035, x, y + 0.38, 0.623, 0.1, 9);
      cyl(g, dark, 0.079, 0.01, x, y + 0.401, 0.623, 0.079, 9);
      cyl(g, red, 0.108, 0.054, x, y + 0.236, 0.623, 0.134, 9);
    }
    cyl(g, ochre, 0.305, 0.154, -0.222, 0.958, 0.68, 0.249, 11);
    for (let i = 0; i < 12; i++) {
      const a = i * 2.42,
        r = i * 0.018;
      oval(
        g,
        i % 3 ? 0xcf4523 : 0xe39824,
        -0.222 + r * cos(a),
        1.15 - r * 0.46,
        0.68 + r * sin(a),
        0.076,
        0.069,
        0.075,
      );
    }
  }
  bake(g, false, false);
}
