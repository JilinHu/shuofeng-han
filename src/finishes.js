import * as T from 'three';

// All channels are synthesized once, in the same local coordinates. A tiled
// height field keeps grazing light continuous across adjacent texture repeats.
function surface(w, h, seed) {
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const length = w * h;
  const pixels = new Uint8ClampedArray(length * 4);
  const height = new Float32Array(length);
  function noise(layers) {
    const out = new Float32Array(length);
    for (const [nx, ny, strength] of layers) {
      const grid = new Float32Array((nx + 1) * (ny + 1));
      for (let y = 0; y < ny; y++) {
        const i = y * (nx + 1);
        for (let x = 0; x < nx; x++) grid[i + x] = (random() * 2 - 1) * strength;
        grid[i + nx] = grid[i];
      }
      grid.copyWithin(ny * (nx + 1), 0, nx + 1);
      const col = new Uint16Array(w),
        weight = new Float32Array(w);
      for (let x = 0; x < w; x++) {
        const t = (x * nx) / w;
        col[x] = t | 0;
        const f = t - col[x];
        weight[x] = f * f * (3 - 2 * f);
      }
      for (let y = 0; y < h; y++) {
        const t = (y * ny) / h,
          f = t - (t | 0),
          v = f * f * (3 - 2 * f);
        const row = (t | 0) * (nx + 1);
        for (let x = 0, i = y * w; x < w; x++, i++) {
          const a = row + col[x],
            b = a + nx + 1,
            u = weight[x];
          const p = grid[a] + (grid[a + 1] - grid[a]) * u;
          const q = grid[b] + (grid[b + 1] - grid[b]) * u;
          out[i] += p + (q - p) * v;
        }
      }
    }
    return out;
  }
  function maps() {
    const normal = new Uint8ClampedArray(length * 4);
    for (let y = 0; y < h; y++) {
      const next = ((y + 1) % h) * w,
        prev = ((y + h - 1) % h) * w;
      for (let x = 0, i = y * w; x < w; x++, i++) {
        const dx = height[x ? i - 1 : i + w - 1] - height[x === w - 1 ? i - w + 1 : i + 1];
        const dy = height[prev + x] - height[next + x];
        const inv = 127.5 / Math.sqrt(4 + dx * dx + dy * dy);
        normal[4 * i] = 127.5 + dx * inv;
        normal[4 * i + 1] = 127.5 + dy * inv;
        normal[4 * i + 2] = 127.5 + 2 * inv;
        normal[4 * i + 3] = 255;
        pixels[4 * i + 3] = 255;
      }
    }
    function texture(bytes, space) {
      const map = new T.DataTexture(new Uint8Array(bytes.buffer), w, h);
      map.wrapS = map.wrapT = T.RepeatWrapping;
      map.generateMipmaps = true;
      map.minFilter = T.LinearMipmapLinearFilter;
      map.magFilter = T.LinearFilter;
      map.anisotropy = 4;
      map.colorSpace = space;
      map.needsUpdate = true;
      return map;
    }
    return { map: texture(pixels, T.SRGBColorSpace), normalMap: texture(normal, T.NoColorSpace) };
  }
  return { random, noise, height, pixels, maps };
}

// A separate mask describes local damage so the same cavities receive
// pigment, crevice shade and depth. All lengths below are in texels.
function weathering(w, h, random) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  const ctx = el.getContext('2d', { willReadFrequently: true });
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  function crack(x, y, n, dx, width) {
    const path = new Path2D();
    path.moveTo(x, y);
    for (let i = 0; i < n; i++) {
      const r = random();
      dx = 0.71 * dx + (random() - 0.5) * 0.92;
      x += 4 * dx + (random() - 0.5) * 3.4;
      y -= r < 0.19 ? random() * 1.4 : random() * 5.4;
      if (x < 2 || x > w - 2 || y < 2) break;
      path.lineTo(x, y);
      if (i > 2 && width > 1 && random() < 0.085)
        crack(x, y, 4 + random() * 9, dx + (random() < 0.5 ? 1.8 : -1.8), 0.65);
    }
    ctx.strokeStyle = 'rgba(0,0,0,.16)';
    ctx.lineWidth = width * 3.1;
    ctx.stroke(path);
    ctx.strokeStyle = 'rgba(0,0,0,.80)';
    ctx.lineWidth = width;
    ctx.stroke(path);
  }
  for (let i = 0; i < 59; i++)
    crack(
      10 + random() * (w - 20),
      20 + random() * (h - 25),
      4 + random() ** 2 * 35,
      random() * 1.4 - 0.7,
      0.6 + random() * 1.5,
    );
  for (let i = 0; i < 12600; i++) {
    const x = random() * w,
      y = random() * h;
    const r = 0.33 + random() ** 5 * 2.86;
    if (x < r * 2 || x > w - r * 2 || y < r || y > h - r) continue;
    ctx.globalAlpha = 0.12 + random() * 0.48;
    ctx.beginPath();
    ctx.ellipse(x, y, r * (0.7 + random()), r * (0.36 + random() * 0.5), random() - 0.5, 0, 2 * Math.PI);
    ctx.fill();
  }
  return ctx.getImageData(0, 0, w, h).data;
}

export function rammedEarth() {
  const w = 1536,
    h = 768;
  const { random, noise, pixels, height, maps } = surface(w, h, 46733);
  const stains = noise([
    [7, 5, 0.76],
    [14, 15, 0.46],
    [48, 33, 0.22],
    [96, 68, 0.15],
  ]);
  const streak = noise([
    [35, 3, 0.58],
    [92, 4, 0.32],
    [300, 17, 0.16],
  ]);
  const relief = noise([
    [21, 46, 0.53],
    [65, 102, 0.28],
    [166, 187, 0.19],
    [348, 298, 0.14],
    [714, 377, 0.1],
  ]);
  const aggregate = noise([
    [84, 58, 0.55],
    [172, 143, 0.37],
    [405, 320, 0.23],
  ]);
  const scar = weathering(w, h, random);
  // Stagger the compaction lines, varying the clay and stone content by lift.
  const lifts = 18,
    bands = Array.from({ length: lifts }, () => random() - 0.5);
  for (let y = 0; y < h; y++) {
    for (let x = 0, i = y * w; x < w; x++, i++) {
      const coarse = stains[i],
        grain = aggregate[i],
        fine = relief[i];
      const sand = random() + random() - 1;
      const level = ((y + coarse * 8 + fine * 2.8 + grain * 1.6) * lifts) / h + lifts;
      const course = level | 0,
        z = level - course,
        band = bands[course % lifts];
      const seam = Math.max(0, 1 - Math.min(z, 1 - z) * 12);
      const joint = seam * seam * Math.max(0, 0.81 + grain + fine * 0.55);
      const rim = Math.max(0, 1 - Math.abs(z - 0.085) * 21);
      const pebble = Math.max(0, Math.abs(grain + fine * 0.36) - 0.31);
      const cut = scar[i * 4 + 3] / 255;
      const wash = Math.max(0, streak[i] + coarse * 0.23 - 0.11);
      const strata = band * 16 + coarse * 15 + grain * 13 + fine * 10 + sand * 17;
      const value = strata + Math.sign(grain) * pebble * 37 - wash * 25 - joint * 26 + rim * 6 - cut * 76;
      pixels[i * 4] = 201 + value + band * 6;
      pixels[i * 4 + 1] = 158 + value * 0.92 + coarse * 3;
      pixels[i * 4 + 2] = 109 + value * 0.76 + pebble * 18 + coarse * 6;
      height[i] =
        1.5 * coarse + 1.1 * fine + 0.8 * grain + 0.11 * sand + pebble * 0.9 - 1.6 * cut - joint * 1.25;
    }
  }
  return maps();
}

export function fieldstone() {
  const { noise, random, pixels, height, maps } = surface(512, 512, 13857);
  const rock = noise([
    [5, 7, 0.74],
    [15, 21, 0.49],
    [45, 57, 0.36],
    [124, 98, 0.21],
    [283, 202, 0.15],
  ]);
  const grain = noise([
    [32, 53, 0.61],
    [83, 185, 0.3],
    [160, 212, 0.19],
  ]);
  for (let i = 0; i < 512 * 512; i++) {
    const v = rock[i],
      g = grain[i],
      sand = random() + random() - 1;
    const cut = Math.max(0, 0.17 - Math.abs(v + g * 0.07 - 0.34)) * 6;
    const inclusion = Math.max(0, Math.abs(g) - 0.45);
    const value = v * 29 + g * 16 + sand * 28 + cut * 12 + Math.sign(g) * inclusion * 52;
    pixels[i * 4] = 195 + value;
    pixels[i * 4 + 1] = 186 + value;
    pixels[i * 4 + 2] = 174 + value;
    height[i] = v * 2.3 + g * 0.6 + sand * 0.19 + cut * 0.28 - inclusion;
  }
  return maps();
}

export function woodGrain() {
  const w = 768,
    h = 256;
  const { noise, random, pixels, height, maps } = surface(w, h, 38119);
  const fibers = noise([
    [6, 66, 0.62],
    [19, 130, 0.52],
    [49, 225, 0.38],
  ]);
  const bend = noise([
    [5, 4, 1],
    [13, 9, 0.31],
    [28, 16, 0.13],
  ]);
  for (let y = 0; y < h; y++)
    for (let x = 0, i = y * w; x < w; x++, i++) {
      const t = ((y + 3.65 * bend[i] + 0.55 * fibers[i]) * Math.PI * 2) / h;
      const rings = Math.sin(t * 23 + 1.36 * Math.sin(t * 8)) * 0.56 + 0.27 * Math.sin(t * 47);
      const grain = fibers[i] * 0.85 + rings * 0.48;
      const value = grain * 46 + 13 * bend[i] + (random() - 0.5) * 21;
      pixels[i * 4] = 213 + value;
      pixels[i * 4 + 1] = 192 + value;
      pixels[i * 4 + 2] = 167 + value;
      height[i] = grain * 0.35;
    }
  return maps();
}
