import * as T from 'three';
import { V, box, cyl, rod, bake, clamp, pi } from './land.js';

// All eight sentries use the same poseable kit. Local forward is -Z.
function kit(scene) {
  const iron = 0x29333b,
    edge = 0xc79446,
    red = 0xbf2920,
    plum = 0x791f1b;
  const wood = 0x61301b,
    hide = 0x3c2019,
    face = 0xd29465,
    black = 0x211b1c;
  const batches = [];
  function batch(name, count, sculpt, unlit = false) {
    const group = new T.Group();
    sculpt(group);
    const source = bake(group, false, true).children[0];
    const mat = unlit ? new T.MeshBasicMaterial({ vertexColors: true }) : source.material;
    const m = new T.InstancedMesh(source.geometry, mat, count);
    m.name = name;
    m.receiveShadow = !unlit;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    if (name === 'Arrow shafts') m.frustumCulled = false;
    else m.boundingSphere = new T.Sphere(V(0, 5, -12), 19.4);
    scene.add(m);
    batches.push(m);
    return m;
  }
  const body = batch('Han archers', 8, (o) => {
    for (const s of [-1, 1]) {
      const x = s * 0.129,
        z = s * 0.143;
      rod(o, hide, 0.081, V(x, 0.07, z), V(x, 0.49, z - 0.04), 7);
      box(o, black, 0.163, 0.127, 0.296, x, 0.065, z - 0.055);
      box(o, 0x131519, 0.17, 0.029, 0.309, x, 0.0145, z - 0.048);
      rod(o, plum, 0.124, V(x, 0.43, z - 0.04), V(s * 0.098, 0.86, 0), 8);
      cyl(o, edge, 0.086, 0.033, x, 0.36, z - 0.031, 0.086, 7);
    }
    cyl(o, red, 0.203, 0.391, 0, 0.772, 0, 0.296, 10);
    cyl(o, edge, 0.293, 0.029, 0, 0.582, 0, 0.297, 10);
    const chest = cyl(o, iron, 0.273, 0.55, 0, 1.215, 0, 0.212, 10);
    chest.scale.z = 0.728;
    chest.rotation.y = -1.07;
    for (let j = 0; j < 5; j++) {
      const h = 1.031 + j * 0.094,
        r = 0.23 + j * 0.011;
      const strip = cyl(o, j === 4 ? edge : 0x545966, r, 0.022, 0, h, 0, r, 10);
      strip.scale.z = 0.74;
      strip.rotation.y = -1.07;
    }
    for (let j = 0; j < 10; j++) {
      const a = (j * pi) / 5;
      const pos = V(0.264 * Math.cos(a), 1.356, 0.193 * Math.sin(a)).applyAxisAngle(V(0, 1, 0), -1.07);
      box(o, edge, 0.024, 0.015, 0.023, pos.x, pos.y, pos.z);
    }
    cyl(o, hide, 0.241, 0.091, 0, 0.96, 0, 0.242, 10);
    box(o, edge, 0.096, 0.058, 0.072, 0, 0.96, -0.227);
    cyl(o, red, 0.173, 0.093, 0, 1.506, 0, 0.205, 9);
    cyl(o, face, 0.143, 0.26, 0, 1.681, -0.03, 0.106, 9);
    for (const s of [-1, 1]) {
      box(o, 0xffefd8, 0.054, 0.019, 0.023, 0.054 * s, 1.705, -0.15);
      box(o, black, 0.019, 0.021, 0.012, 0.05 * s, 1.705, -0.164);
      box(o, 0xfff6d8, 0.005, 0.005, 0.005, 0.05 * s - 0.003, 1.709, -0.171);
      box(o, black, 0.072, 0.017, 0.019, 0.056 * s, 1.739, -0.156).rotation.z = 0.17 * s;
      box(o, black, 0.067, 0.02, 0.016, 0.029 * s, 1.635, -0.155).rotation.z = -0.276 * s;
      box(o, iron, 0.05, 0.21, 0.188, 0.122 * s, 1.668, 0.021);
    }
    box(o, face, 0.032, 0.051, 0.044, 0, 1.672, -0.153);
    box(o, 0xa7513e, 0.063, 0.017, 0.026, 0, 1.61, -0.143);
    box(o, 0x491f1a, 0.055, 0.005, 0.006, 0, 1.612, -0.158);
    cyl(o, iron, 0.181, 0.139, 0, 1.812, 0, 0.183, 10);
    cyl(o, iron, 0.061, 0.095, 0, 1.918, 0, 0.183, 10);
    cyl(o, edge, 0.191, 0.026, 0, 1.769, 0, 0.193, 10);
    box(o, edge, 0.057, 0.065, 0.017, 0, 1.804, -0.177).rotation.z = 0.785;
    cyl(o, edge, 0.035, 0.082, 0, 1.99, 0, 0.037, 7);
    const tassel = [
      V(0, 2.018, 0),
      V(0, 2.134, 0.037),
      V(0, 2.156, 0.166),
      V(0, 2.077, 0.266),
      V(0, 1.919, 0.338),
    ];
    for (let i = 1; i < tassel.length; i++) rod(o, red, i === 4 ? 0.031 : 0.045, tassel[i - 1], tassel[i], 6);
    const low = V(-0.22, 0.824, 0.09),
      high = V(-0.214, 1.522, 0.251);
    rod(o, wood, 0.108, low, high, 8);
    rod(o, edge, 0.111, V(-0.214, 1.495, 0.242), high, 8);
    for (let j = 0; j < 4; j++) {
      const n = V(-0.326 + j * 0.055, 1.806 - 0.022 * j, 0.309 + 0.025 * (j % 2));
      rod(o, 0xffdab2, 0.013, high, n, 4);
      rod(o, j % 2 ? 0xfff4e1 : red, 0.026, n, n.clone().add(V(-0.012, 0.087, 0.014)), 4);
    }
  });
  const sleeves = batch('Archer shoulders', 16, (o) => {
    cyl(o, red, 0.076, 1, 0, 0.5, 0, 0.111, 7);
    cyl(o, iron, 0.106, 0.56, 0, 0.285, 0, 0.124, 8);
    cyl(o, edge, 0.108, 0.067, 0, 0.543, 0, 0.11, 8);
  });
  const arms = batch('Archer bracers', 16, (o) => {
    cyl(o, hide, 0.055, 1, 0, 0.5, 0, 0.086, 7);
    cyl(o, edge, 0.076, 0.07, 0, 0.61, 0, 0.079, 7);
    cyl(o, red, 0.09, 0.22, 0, 0.1, 0, 0.103, 7);
    cyl(o, face, 0.067, 0.27, 0, 0.937, 0, 0.067, 7);
  });
  const bow = batch('Recurve bows', 8, (o) => {
    for (const s of [-1, 1]) {
      const path = [
        [0, 0],
        [0.129, 0],
        [0.325, -0.043],
        [0.537, 0.033],
        [0.722, 0.175],
        [0.843, 0.141],
      ];
      for (let j = 1; j < path.length; j++) {
        const point = (i) => V(0, s * path[i][0], path[i][1]);
        rod(o, j === 1 ? hide : j === 5 ? edge : wood, j === 1 ? 0.038 : 0.023, point(j - 1), point(j), 6);
      }
    }
  });
  const string = batch('Bowstrings', 16, (o) => cyl(o, 0xffdfa9, 0.007, 1, 0, 0.5, 0, 0.007, 4), true);
  // Arrow origin is at its point. The shaft extends back along local +Z.
  const shaft = batch('Arrow shafts', 24, (o) => {
    rod(o, wood, 0.02, V(0, 0, 0.084), V(0, 0, 1.01), 6);
    rod(o, 0xffc763, 0.021, V(0, 0, 0.19), V(0, 0, 0.39), 5);
    cyl(o, 0xc3cacc, 0, 0.134, 0, 0, 0.067, 0.048, 4).rotation.x = -pi / 2;
    for (const a of [0, pi / 2]) {
      box(o, 0xfbaa43, 0.118, 0.018, 0.22, 0, 0, 0.907).rotation.z = a;
    }
  });
  const glow = new T.BufferGeometry();
  const coords = [],
    rgba = [];
  for (const [dx, dy] of [
    [0.043, 0],
    [0, 0.043],
  ]) {
    coords.push(-dx, -dy, 0.55, dx, dy, 0.55, 0, 0, 5.9);
    rgba.push(1, 0.85, 0.36, 0.98, 1, 0.85, 0.36, 0.98, 1, 0.57, 0.136, 0);
  }
  glow.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
  glow.setAttribute('color', new T.Float32BufferAttribute(rgba, 4));
  const trail = new T.InstancedMesh(
    glow,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    }),
    24,
  );
  trail.name = 'Volley trails';
  trail.frustumCulled = false;
  scene.add(trail);
  batches.push(trail);
  return { body, sleeves, arms, bow, string, shaft, trail, batches };
}

export function createArchers(scene) {
  const { body, sleeves, arms, bow, string, shaft, trail, batches } = kit(scene);
  // Exactly between the merlons at the height of the north wall coping.
  const positions = [-6, -4, -3, -1, 1, 3, 4, 6].map((k) =>
    V(Math.sign(k) * 7.47 + (k * 13.53) / 8, 3.98, -12.11),
  );
  const m = new T.Matrix4(),
    base = new T.Matrix4(),
    tilt = new T.Matrix4(),
    axis = new T.Vector3(0, 1, 0);
  const q = new T.Quaternion(),
    along = V(),
    stretch = V(1, 1, 1);
  const zero = V(),
    worldUp = V(0, 1, 0);
  function span(mesh, i, a, b) {
    along.subVectors(b, a);
    stretch.y = along.length();
    q.setFromUnitVectors(axis, along.normalize());
    mesh.setMatrixAt(i, m.compose(a, q, stretch).premultiply(base));
  }
  function hideVolley(mesh, i) {
    for (let j = i; j < 24; j += 8) mesh.setMatrixAt(j, hidden);
  }
  function arrow(i, point, direction, spread = 0) {
    m.lookAt(zero, direction, worldUp).setPosition(point);
    shaft.setMatrixAt(i, m);
    trail.setMatrixAt(i, m);
    for (const side of [-1, 1]) {
      const j = side < 0 ? i + 8 : i + 16;
      m.elements[12] = point.x + side * spread;
      shaft.setMatrixAt(j, m);
      trail.setMatrixAt(j, m);
    }
  }
  const grip = V(),
    nock = V(),
    elbow = V(),
    shoulder = V(),
    tip = V(),
    aim = V();
  function pose(i, yaw, pitch, pull, loaded) {
    base.makeRotationY(yaw).setPosition(positions[i]);
    body.setMatrixAt(i, base);
    const reach = 0.53 + 0.164 * pull;
    grip.set(-0.147 + 0.33 * pull, 1.461 + 0.181 * pull, 0);
    tilt.makeRotationX(pitch);
    grip.add(along.set(0, 0, -reach).applyMatrix4(tilt));
    nock
      .set(0, 0, 0.205 + pull * 0.506)
      .applyMatrix4(tilt)
      .add(grip);
    tilt.setPosition(grip);
    bow.setMatrixAt(i, m.multiplyMatrices(base, tilt));
    for (let j = 0; j < 2; j++) {
      const s = j ? 1 : -1;
      shoulder.set(0.112 * s, 1.444, 0.198 * s);
      const hand = j ? nock : grip;
      elbow.lerpVectors(shoulder, hand, 0.5);
      const bend = Math.sqrt(Math.max(0.001, 0.365 ** 2 - 0.25 * shoulder.distanceToSquared(hand)));
      if (j)
        elbow.add(
          along
            .set(0.93, -0.646 * (1 - pull) + 0.266 * pull, 0.774 * pull)
            .normalize()
            .multiplyScalar(bend),
        );
      else elbow.add(along.set(-0.42, -0.89, 0.132).multiplyScalar(bend));
      span(sleeves, i * 2 + j, shoulder, elbow);
      span(arms, i * 2 + j, elbow, hand);
      const end = tip.set(0, s * 0.843, 0.141).applyMatrix4(tilt);
      span(string, i * 2 + j, nock, end);
    }
    if (loaded) {
      aim.set(0, 0, -1).transformDirection(tilt).transformDirection(base);
      tip.copy(nock).applyMatrix4(base).addScaledVector(aim, 1.01);
      arrow(i, tip, aim);
    }
  }
  function waiting(i) {
    pose(i, Math.sign(positions[i].x) * (0.29 + 0.034 * (i % 3)), -0.416, 0, false);
  }
  function upload(poses, arrows) {
    for (const mesh of batches) {
      if (mesh === shaft || mesh === trail ? arrows : poses) mesh.instanceMatrix.needsUpdate = true;
    }
  }
  let shots = [],
    enemies = [],
    wave = 0,
    elapsed = 0,
    impact = null;
  function reset() {
    shots = [];
    enemies = [];
    impact = null;
    elapsed = wave = 0;
    for (let i = 0; i < 8; i++) waiting(i);
    trail.visible = shaft.visible = false;
    upload(true, true);
  }
  reset();
  function volley(g, targets, onImpact) {
    const live = targets.filter((x) => x.health > 0);
    if (!live.length) return false;
    enemies = live;
    impact = onImpact;
    // Pair the left and right ranks with their nearest assailants first.
    const front = live
      .slice()
      .sort((a, b) => b.pos.z - a.pos.z)
      .slice(0, 8)
      .sort((a, b) => a.pos.x - b.pos.x);
    elapsed = 0;
    shots = positions.map((origin, i) => {
      const enemy = front[Math.floor((i * front.length) / 8)];
      return {
        origin,
        enemy,
        first: enemy.pos.clone(),
        release: 0.46 + ((i * 5) % 8) * 0.029,
        launch: null,
        yaw: Math.sign(origin.x) * (0.29 + 0.034 * (i % 3)),
        wide: (i + wave * 3) % 5 === 2,
      };
    });
    wave++;
    trail.visible = shaft.visible = true;
    return true;
  }
  const lead = V(),
    fallback = V();
  function draw(s, i, pull, g) {
    const { enemy, origin } = s;
    const v = enemy.velocity || fallback.subVectors(enemy.pos, s.first).multiplyScalar(1 / elapsed);
    s.duration = clamp(origin.distanceTo(enemy.pos) / 30 + 0.18, 0.65, 1.95);
    lead.copy(enemy.pos).addScaledVector(v, s.duration);
    // If the enemy starts marching during flight, lead it by the part
    // of the flight that occurs after the order to advance.
    if (g.army && g.army.advanceAt > g.time && v.lengthSq() < 0.01)
      lead.z += Math.max(0, g.time + s.duration - g.army.advanceAt) * 2.1;
    lead.x += s.wide ? (i < 4 ? -0.84 : 0.84) : 0.15 * Math.sin(13 * i + wave);
    lead.y = 1.22;
    lead.z = Math.min(-15.9, lead.z + (s.wide ? 0.47 : 0));
    // A high ballistic arc clears more of the gate as targets close in.
    s.lift = 1.25 + s.duration * s.duration * 1.82 + 3.8 * clamp((lead.z + 24) / 8, 0, 1);
    const dx = origin.x - lead.x,
      dz = origin.z - lead.z;
    s.launchYaw = Math.atan2(dx, Math.max(0.6, dz));
    s.launchPitch = clamp(Math.atan2(4 * s.lift - 4.72, Math.hypot(dx, dz)), 0.09, 0.65);
    const f = pull * pull * (3 - 2 * pull);
    pose(i, s.yaw + (s.launchYaw - s.yaw) * f, -0.416 + (0.416 + s.launchPitch) * f, f, true);
    if (pull >= 1) {
      s.launch = tip.clone();
      s.dest = lead.clone();
      s.delta = s.dest.clone().sub(s.launch);
    }
  }
  const hidden = new T.Matrix4().makeScale(0, 0, 0);
  function update(dt, g) {
    if (!shots.length) return;
    elapsed += dt;
    let flying = false,
      active = false,
      poses = false,
      arrows = false;
    for (let i = 0; i < 8; i++) {
      const s = shots[i],
        t = elapsed - s.release;
      if (s.done && s.lowered) continue;
      if (!s.launch) {
        draw(s, i, clamp(elapsed / s.release, 0, 1), g);
        poses = arrows = true;
        if (!s.launch) {
          active = true;
          hideVolley(trail, i);
          continue;
        }
      }
      if (!s.lowered) {
        const r = clamp(1 - (t - 0.11) / 0.64, 0, 1),
          f = r * r * (3 - 2 * r);
        pose(
          i,
          s.yaw + (s.launchYaw - s.yaw) * f,
          -0.416 + (0.416 + s.launchPitch) * f,
          clamp(1 - t / 0.09, 0, 1),
          false,
        );
        poses = true;
        if (!f) s.lowered = true;
      }
      if (s.done) continue;
      if (!s.landed) {
        arrows = true;
        const u = t / s.duration;
        tip.copy(s.launch).addScaledVector(s.delta, u);
        tip.y += 4 * s.lift * u * (1 - u);
        aim.copy(s.delta);
        aim.y += 4 * s.lift * (1 - 2 * u);
        if (u >= 1 && !s.checked) {
          s.checked = true;
          let landed = false;
          for (const side of [-1, 0, 1]) {
            const dest = s.dest.clone();
            dest.x += side * 0.4;
            let hit = null, dist = 0.77 ** 2;
            for (const enemy of enemies) {
              if (enemy.health <= 0) continue;
              const d = (enemy.pos.x - dest.x) ** 2 + (enemy.pos.z - dest.z) ** 2;
              if (d < dist) {
                hit = enemy;
                dist = d;
              }
            }
            if (hit) {
              impact(hit, dest, s.origin);
              landed = true;
            }
          }
          if (landed) {
            s.done = true;
            hideVolley(shaft, i);
            hideVolley(trail, i);
            continue;
          }
        }
        if (tip.y <= 0) {
          tip.y = -0.053;
          s.landed = true;
        }
        arrow(i, tip, aim, 0.4 * Math.min(1, u));
        if (s.landed) hideVolley(trail, i);
      }
      if (s.landed) {
        if (t > s.duration + 2.46) {
          s.done = true;
          arrows = true;
          hideVolley(shaft, i);
        }
      } else flying = true;
      if (!s.done) active = true;
    }
    upload(poses, arrows);
    trail.visible = flying;
    shaft.visible = active;
    if (!active) {
      shots = [];
      enemies = [];
      impact = null;
      for (let i = 0; i < 8; i++) waiting(i);
      upload(true, false);
    }
  }
  return { update, volley, positions, reset };
}
