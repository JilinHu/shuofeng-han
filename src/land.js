import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export const pi = Math.PI,
  tau = pi * 2,
  { sin, cos, atan2, hypot, min, max, abs, sqrt } = Math;
export const V = (x, y, z) => new T.Vector3(x, y, z),
  clamp = (a, b, c) => max(b, min(a, c));
let seed = 379;
export const rn = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export function put(p, m, x = 0, y = 0, z = 0, a = 0) {
  m.position.set(x, y, z);
  m.rotation.y = a;
  p.add(m);
  return m;
}
export const group = (p, ...args) => put(p, new T.Group(), ...args);
const mats = new Map();
export function mat(c) {
  if (typeof c === 'object') return c;
  if (!mats.has(c)) mats.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.83 }));
  return mats.get(c);
}
export function shape(p, geo, c, ...args) {
  const m = new T.Mesh(geo, mat(c));
  m.castShadow = m.receiveShadow = true;
  return put(p, m, ...args);
}
const boxGeom = new T.BoxGeometry(),
  sphereGeom = new T.SphereGeometry(1, 14, 10);
export function box(p, c, w, h, d, ...args) {
  let m = shape(p, boxGeom, c, ...args);
  m.scale.set(w, h, d);
  return m;
}
export function egg(p, c, w, h, d, ...args) {
  let m = shape(p, sphereGeom, c, ...args);
  m.scale.set(w, h, d);
  return m;
}
export function cyl(p, c, r, h, x, y, z, b = r, n = 20) {
  return shape(p, new T.CylinderGeometry(r, b, h, n), c, x, y, z);
}
export function rod(p, c, r, a, b, n = 10) {
  const len = a.distanceTo(b),
    mid = a.clone().lerp(b, 0.5),
    m = cyl(p, c, r, len, ...mid, r, n);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}
export function circle(p, c, r, w, x, y, z, n = 64) {
  let m = shape(p, new T.RingGeometry(r - w, r, n), c, x, y, z);
  m.rotation.x = -pi / 2;
  m.castShadow = false;
  return m;
}
export function bake(p, cast = true, receive = true) {
  const sets = new Map(),
    cols = new Map();
  p.updateWorldMatrix(true, true);
  const inv = p.matrixWorld.clone().invert();
  p.traverse((o) => {
    if (!o.isMesh) return;
    let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    geo.applyMatrix4(inv.clone().multiply(o.matrixWorld));
    let c = o.material,
      k = c.map || c.transparent || c.emissive?.getHex() ? c : null;
    if (!sets.has(k)) sets.set(k, []);
    if (!k) {
      const colors = new Float32Array(geo.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) c.color.toArray(colors, i);
      geo.setAttribute('color', new T.BufferAttribute(colors, 3));
      geo.deleteAttribute('uv');
    }
    sets.get(k).push(geo);
  });
  p.clear();
  for (let [k, gs] of sets) {
    let m = shape(
      p,
      mergeGeometries(gs),
      k || new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
    );
    m.castShadow = cast;
    m.receiveShadow = receive;
  }
  return p;
}
export function canvas(w, h, fn, repeat = true) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  fn(el.getContext('2d'), w, h);
  const t = new T.CanvasTexture(el);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}
export function sky(scene) {
  scene.fog = new T.FogExp2(0xf4d2a4, 0.0063);
  const d = V(-0.595, 0.302, -1).normalize();
  const dome = new T.Mesh(
    new T.SphereGeometry(316, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { sun: { value: d }, time: { value: 0 } },
      vertexShader: `varying vec3 v;
 void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 v;uniform vec3 sun;uniform float time;
 float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float noise(vec2 p){vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);}
 void main(){
 vec3 w=normalize(v);float h=max(0.,w.y);float s=max(0.,dot(w,sun));
 vec3 col=mix(vec3(1.,.77,.48),vec3(.155,.416,.614),pow(clamp(h*2.1,0.,1.),.58));
 col=mix(col,vec3(.047,.181,.32),smoothstep(.40,1.,h));
 vec2 p=w.xz/(h+.06)*2.1+vec2(time*.009,.3);
 float c=.55*noise(p)+.26*noise(2.13*p)+.115*noise(p*4.7)+.055*noise(p*9.8)+.02*noise(20.*p);
 float a=smoothstep(.535,.703,c)*smoothstep(.028,.21,h);
 a*=1.-smoothstep(.989,.998,s);col=mix(col,mix(vec3(.84,.75,.66),vec3(1.15,.94,.7),smoothstep(.57,.68,c)),a*.91);
 col+=vec3(.32,.158,.035)*pow(s,14.)+vec3(.24,.18,.085)*pow(s,143.)+vec3(.43,.278,.062)*pow(s,540.);
 col=mix(col,vec3(1.6,1.25,.728),smoothstep(.99939,.99944,s));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  dome.frustumCulled = false;
  dome.renderOrder = -5;
  // Far ridges travel with the sky. Neither the playable ground nor the
  // near, collidable sandstone shelves depend on this distant backdrop.
  for (let k = 0; k < 3; k++) {
    const positions = [],
      colors = [],
      index = [],
      steps = 230;
    const tint = new T.Color([0xd9b499, 0xc29980, 0xb38563][k]);
    const haze = new T.Color(0xf4d2a4);
    for (let j = 0; j <= steps; j++) {
      const i = j % steps,
        a = (tau * i) / steps;
      const peak =
        (0.256 - k * 0.069) *
        (0.95 +
          0.22 * cos(a * 7 + k) +
          0.14 * sin(a * 16 - k) +
          0.115 * sin(a * 39 + k * 7) +
          0.076 * sin(a * 73 + 2));
      for (let b = 0; b < 4; b++) {
        const r = 197 + 22 * b + 6 * sin(72 * a + 4 * k + b);
        const h = b === 0 ? -0.045 : peak * [0, 0.42, 0.8, 1][b];
        const angle = a + (0.016 - 0.005 * b) * sin(a * 51.5 + 4 * k + b * 0.72);
        positions.push(r * cos(angle), r * h, r * sin(angle));
        const col = tint.clone().lerp(haze, b <= 1 ? 0.96 : 0.31 + 0.08 * sin(a * 33 + b));
        col.multiplyScalar(0.94 + 0.039 * b);
        colors.push(col.r, col.g, col.b);
        if (j && b) {
          const l = j * 4 + b;
          index.push(l - 5, l - 4, l, l - 5, l, l - 1);
        }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.setIndex(index);
    const faces = geo.toNonIndexed();
    const c = faces.attributes.color,
      v = faces.attributes.position;
    for (let j = 0; j < c.count; j++) {
      const q = Math.floor(j / 3);
      const s = 1 + (0.13 * sin(q * 7.78) + 0.11 * cos(q * 0.53) - 0.045) * clamp(v.getY(j) * 0.061, 0, 1);
      c.setXYZ(j, c.getX(j) * s, c.getY(j) * s, c.getZ(j) * s);
    }
    const ridge = new T.Mesh(
      faces,
      new T.MeshBasicMaterial({ vertexColors: true, depthWrite: false, fog: false, side: T.DoubleSide }),
    );
    ridge.renderOrder = -4 + k;
    ridge.frustumCulled = false;
    dome.add(ridge);
  }
  scene.add(dome);
  const hemi = new T.HemisphereLight(0xd6e8ff, 0xe2b381, 1.67);
  const sun = put(scene, new T.DirectionalLight(0xffe3ad, 3.32), -48, 56, -65);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -43, right: 43, bottom: -43, top: 43, near: 1, far: 154 });
  sun.shadow.normalBias = 0.028;
  sun.shadow.bias = -0.00027;
  sun.shadow.radius = 2;
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(hemi, sun.target);
  const fill = put(scene, new T.DirectionalLight(0xe7eeff, 0.74), 16, 18, 35);
  return { dome, sun, d };
}
export function plane(p, m, w, h, x, y, z, u = 1, v = u) {
  let g = new T.PlaneGeometry(w, h);
  let a = g.attributes.uv;
  for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, a.getY(i) * v);
  let obj = shape(p, g, m, x, y, z);
  obj.rotation.x = -pi / 2;
  obj.castShadow = false;
  return obj;
}
