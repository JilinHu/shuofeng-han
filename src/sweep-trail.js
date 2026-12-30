import * as T from 'three';
import { sweepStart, sweepEnd } from './sweep.js';

// Only the blade leaves a glint. Use the actual weapon transform, so galloping,
// turning and the rider's shoulders all contribute to the path in world space.
export function createSweepTrail(scene, g) {
  const count = 12, life = 0.145;
  const history = new Float64Array(count * 7);
  const pos = new T.BufferAttribute(new Float32Array(count * 9), 3).setUsage(T.DynamicDrawUsage);
  const tint = new T.BufferAttribute(new Float32Array(count * 12), 4).setUsage(T.DynamicDrawUsage);
  const geometry = new T.BufferGeometry();
  const faces = [];
  for (let i = 0; i < count - 1; i++) {
    for (let j = 0; j < 2; j++) {
      const v = 3 * i + j;
      faces.push(v, v + 3, v + 1, v + 1, v + 3, v + 4);
    }
  }
  geometry.setIndex(faces);
  geometry.setAttribute('position', pos);
  geometry.setAttribute('color', tint);
  const material = new T.MeshBasicMaterial({
    transparent: true, vertexColors: true, side: T.DoubleSide, depthWrite: false,
    toneMapped: false, forceSinglePass: true,
  });
  const ribbon = new T.Mesh(geometry, material);
  ribbon.name = 'sweepTrail';
  ribbon.visible = ribbon.frustumCulled = false;
  scene.add(ribbon);
  let active = null, samples = 0;
  return function update() {
    const a = g.attack;
    if (a?.kind !== 'sweep') {
      if (active) { active = null; ribbon.visible = false; }
      return;
    }
    if (active !== a) {
      active = a;
      samples = 0;
      ribbon.visible = false;
    }
    const sword = g.gear.kind === 'sword';
    const t = (g.time - a.at) * (sword ? 1.78 : 1);
    if (t < sweepStart || t > sweepEnd + life) {
      ribbon.visible = false;
      return;
    }
    if (t <= sweepEnd && (!samples || t > history[0])) {
      const shaft = sword ? g.hero.arms.sword : g.hero.staff;
      shaft.updateWorldMatrix(true, false);
      const m = shaft.matrixWorld.elements;
      history.copyWithin(7, 0, (count - 1) * 7);
      history[0] = t;
      for (let axis = 0; axis < 3; axis++) {
        history[axis + 1] = m[12 + axis];
        history[axis + 4] = m[4 + axis];
      }
      samples = Math.min(count, samples + 1);
    }
    ribbon.visible = samples > 1;
    if (!ribbon.visible) return;
    const power = a.power;
    for (let i = 0; i < samples; i++) {
      const h = i * 7, v = i * 3;
      const fade = Math.max(0, 1 - (t - history[h]) / life);
      const alpha = fade * fade * (0.46 + 0.43 * power);
      for (let axis = 0; axis < 3; axis++) {
        const origin = history[h + 1 + axis], y = history[h + 4 + axis] * (sword ? 0.48 : 1);
        pos.array[v * 3 + axis] = origin + y * (2.21 - (0.16 + power * 0.22) * fade);
        pos.array[v * 3 + 3 + axis] = origin + y * 2.21;
        pos.array[v * 3 + 6 + axis] = origin + y * (2.21 + 0.035 * fade);
      }
      tint.setXYZW(v, 1, 0.31, 0.025, 0);
      tint.setXYZW(v + 1, 1, 0.8, 0.43, alpha);
      tint.setXYZW(v + 2, 1, 0.98, 0.84, 0);
    }
    geometry.setDrawRange(0, (samples - 1) * 12);
    pos.needsUpdate = tint.needsUpdate = true;
  };
}
