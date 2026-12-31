import march from './march.m4a';
import combat from './combat.m4a';

// Crossfade independently of ambient and movement effects.
function score(ctx, gain) {
  let fighting = false, release = 0;
  const tracks = [march, combat].map((bytes, i) => {
    return { bytes, level: i ? 0.49 : 0.9 };
  });
  for (const [i, track] of tracks.entries()) {
    const bus = gain(0);
    track.volume = bus.gain;
    ctx.decodeAudioData(track.bytes.slice().buffer).then(buffer => {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(bus);
      source.start();
      if (i === Number(fighting)) bus.gain.setTargetAtTime(track.level, ctx.currentTime, 0.32);
    }).catch(error => console.warn('配乐解码失败', error));
  }
  return (dt, danger) => {
    release = danger ? 4 : Math.max(0, release - dt);
    if (fighting === (release > 0)) return;
    fighting = release > 0;
    tracks.forEach(({volume, level}, i) => {
      volume.setTargetAtTime(i === Number(fighting) ? level : 0, ctx.currentTime, fighting ? 0.18 : 0.65);
    });
  };
}

// Synthesized ambience and short Foley sounds. Created only on a user gesture.
export function createAudio() {
  let ctx, mix, soundtrack, noise, wind, sand, music;
  let active = false,
    silent = false,
    elapsed = 0,
    step = 0,
    stride = 0,
    next = 0;
  const rand = Math.random,
    chase = (param, x) => param.setTargetAtTime(x, ctx.currentTime, 0.075);
  function gain(value, output = mix) {
    const g = ctx.createGain();
    g.gain.value = value;
    g.connect(output);
    return g;
  }
  function filtered(f, q) {
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter();
    src.buffer = noise;
    src.loop = true;
    filter.type = 'bandpass';
    filter.frequency.value = f;
    filter.Q.value = q;
    src.connect(filter);
    return { src, filter };
  }
  function bed(f, q) {
    const { src, filter } = filtered(f, q),
      g = gain(0);
    filter.connect(g);
    src.start(0, rand() * 3);
    return g.gain;
  }
  function init() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    mix = ctx.createGain();
    mix.gain.value = 0;
    mix.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = rand() * 2 - 1;
    wind = bed(310, 0.75);
    sand = bed(1620, 0.56);
    soundtrack = gain(0, ctx.destination);
    music = score(ctx, value => gain(value, soundtrack));
    document.addEventListener('visibilitychange', syncMusic);
  }
  let keepMusic = true;
  function syncMusic() {
    chase(soundtrack.gain, active && keepMusic && !document.hidden ? 0.37 : 0);
  }
  function menuMusic(on) {
    if (on === keepMusic) return;
    keepMusic = on;
    if (ctx) syncMusic();
  }
  function enable(on = true) {
    active = !!on;
    if (active && !ctx) {
      try {
        init();
      } catch {
        active = false;
        ctx = null;
        return;
      }
    }
    if (!ctx) return;
    if (active && ctx.state === 'suspended') ctx.resume().catch(() => {});
    syncMusic();
    chase(mix.gain, active && !silent ? 0.37 : 0);
  }
  function voice(a, b, length, vol, delay = 0, type = 'sine', attack = 0.009) {
    const t = ctx.currentTime + delay,
      g = gain(0.00001);
    const { src, filter } = type === 'noise' ? filtered(a, 0.87) : { src: ctx.createOscillator() };
    if (!filter) src.type = type;
    const node = filter || src;
    node.frequency.setValueAtTime(a, t);
    node.frequency.exponentialRampToValueAtTime(b, t + length);
    g.gain.setValueAtTime(0.00001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.00001, t + length);
    node.connect(g);
    if (filter) src.start(t, rand() * 3);
    else src.start(t);
    src.stop(t + length + 0.02);
    src.onended = () => {
      src.disconnect();
      if (filter) filter.disconnect();
      g.disconnect();
    };
  }
  const hiss = (a, b, d, v, t = 0, att = 0.012) => voice(a, b, d, v, t, 'noise', att);

  const steel = (f, v = 0.1, d = 0, length = 0.53) => {
    voice(f, f * 0.97, length, v, d, 'sine', 0.002);
    voice(f * 1.47, f * 1.45, length * 0.73, v * 0.56, d, 'sine', 0.003);
    voice(f * 2.914, f * 2.906, length * 0.42, v * 0.31, d, 'sine', 0.003);
  };
  const drum = (d = 0, v = 0.36) => {
    voice(107, 62, 0.86, v, d, 'sine', 0.008);
    voice(175, 134, 0.41, v * 0.28, d, 'triangle', 0.004);
    hiss(630, 141, 0.24, v, d, 0.003);
  };
  const hoof = (v, d = 0) => {
    const k = 0.94 + 0.12 * rand();
    voice(136 * k, 63, 0.147, 0.24 * v, d, 'sine', 0.003);
    voice(335 * k, 166, 0.088, 0.119 * v, d, 'triangle', 0.002);
    hiss(2310 * k, 293, 0.137, 0.36 * v, d, 0.005);
  };
  const last = new Map();
  function play(name, volume = 1) {
    if (!active || silent || !ctx) return;
    // Cap simultaneous hit sounds when the spear sweeps multiple enemies.
    const now = ctx.currentTime;
    if (now - (last.get(name) ?? -1) < (name === 'neigh' ? 0.85 : 0.072)) return;
    last.set(name, now);
    const pitch = 0.93 + 0.14 * rand();
    switch (name) {
      case 'draw':
        hiss(820, 2460, 0.47, 0.36, 0, 0.31);
        voice(173, 365, 0.45, 0.055, 0, 'triangle', 0.28);
        break;
      case 'arrows':
        for (let i = 0; i < 8; i++) {
          const d = i * 0.033;
          voice(440 + rand() * 100, 120, 0.112, 0.068, d, 'triangle', 0.003);
          hiss(3300 + rand() * 1200, 450, 0.51, 0.38, d, 0.014);
          voice(1350 + rand() * 430, 420, 0.83, 0.017, d + 0.033, 'sine', 0.072);
        }
        break;
      case 'recall':
        voice(291, 294, 0.51, 0.13, 0, 'triangle', 0.038);
        voice(219, 220, 0.86, 0.15, 0.27, 'triangle', 0.05);
        drum(0.28, 0.24);
        break;
      case 'swing':
        hiss(340, 2110 * pitch, 0.235, 0.51, 0, 0.066);
        hiss(1950 * pitch, 173, 0.211, 0.49, 0.054, 0.02);
        break;
      case 'stab':
        hiss(620, 3150, 0.165, 0.66, 0, 0.056);
        voice(275 * pitch, 77, 0.19, 0.109, 0.06, 'triangle', 0.012);
        hiss(1468, 154, 0.164, 0.57, 0.065, 0.011);
        break;
      case 'block':
        hiss(5400, 592, 0.19, 0.6, 0, 0.003);
        steel(862 * pitch, 0.212);
        voice(215, 91, 0.16, 0.193);
        break;
      case 'hit':
        hiss(2240, 167, 0.235, 0.72, 0, 0.004);
        voice(143, 50, 0.26, 0.418, 0.005);
        steel(710 * pitch, 0.089, 0.005, 0.276);
        break;
      case 'fall':
        hiss(691, 137, 0.44, 0.83, 0.056, 0.02);
        voice(104, 45, 0.28, 0.33, 0.059);
        steel(478 * pitch, 0.091, 0.117, 0.27);
        break;
      case 'mount':
        hiss(1780, 362, 0.379, 0.33, 0, 0.071);
        steel(989, 0.104, 0.064, 0.304);
        hoof(0.83, 0.22);
        break;
      case 'approach':
        hoof(0.85 * volume);
        hoof(0.55 * volume, 0.06);
        break;
      case 'whistle':
        voice(865, 1702, 0.245, 0.13, 0, 'sine', 0.082);
        voice(1601, 1195, 0.35, 0.13, 0.136, 'sine', 0.043);
        voice(1428, 1981, 0.34, 0.132, 0.356, 'sine', 0.082);
        hiss(2340, 1712, 0.62, 0.127, 0.02, 0.072);
        break;
      case 'charge':
        hiss(175, 2380, 0.73, 0.53, 0, 0.148);
        voice(211, 69, 0.61, 0.216, 0, 'triangle', 0.129);
        drum(0.117);
        drum(0.37, 0.25);
        break;
      case 'drum':
        drum();
        drum(0.29, 0.234);
        drum(0.52, 0.386);
        break;
      case 'drink':
        for (let i = 0; i < 4; i++) {
          const f = 260 + rand() * 166;
          voice(f, f * 2.4, 0.184, 0.129, i * 0.121, 'sine', 0.017);
        }
        break;
      case 'fire':
        hiss(182, 1930, 0.48, 0.579, 0, 0.123);
        hiss(1172, 104, 0.78, 0.47, 0.095, 0.076);
        for (let i = 0; i < 4; i++) hiss(3820, 562, 0.08, 0.269, rand() * 0.45 + 0.056, 0.002);
        break;
      case 'pickup':
        steel(795, 0.117);
        steel(1190, 0.108, 0.103);
        break;
      case 'jump':
        hiss(446, 1766, 0.41, 0.34, 0, 0.062);
        break;
      case 'land':
        hiss(560, 183, 0.28, 0.72);
        voice(109, 54, 0.24, 0.247);
        break;
      case 'cheer':
        [392, 523, 588, 784].forEach((v, i) => voice(v, v, 0.67, 0.166, i * 0.136, 'triangle', 0.026));
        drum(0.41, 0.28);
        break;
      case 'neigh':
        voice(244, 726, 0.46, 0.138, 0, 'triangle', 0.164);
        hiss(1152, 506, 0.85, 0.309, 0.086, 0.113);
        for (let i = 0; i < 8; i++) {
          const f = 669 - i * 54;
          voice(f * 0.9, f * 0.7, 0.177, 0.131 - i * 0.007, 0.21 + i * 0.084, 'triangle', 0.028);
        }
        break;
    }
  }
  function update(dt, speed = 0, riding = false, paused = false, danger = false) {
    if (!ctx || !active) { silent = paused; return; }
    if (silent !== paused) {
      silent = paused;
      chase(mix.gain, silent ? 0 : 0.37);
    }
    if (keepMusic && dt > 0) music(dt, danger);
    if (silent) return;
    elapsed += dt;
    speed = Math.abs(speed);
    if (elapsed >= next) {
      next = elapsed + 0.12;
      const air = 0.064 + 0.023 * Math.sin(elapsed * 0.426) + 0.013 * Math.sin(elapsed * 1.33);
      chase(wind, air + 0.003 * speed);
      chase(sand, 0.016 + 0.0014 * speed);
    }
    if (speed < 0.3) {
      step = 0.72;
      stride = 0;
      return;
    }
    if (!riding) {
      step += (speed * dt) / (speed > 3.2 ? 1.62 : 0.83);
      if (step < 1) return;
      step %= 1;
      const r = 0.84 + rand() * 0.31;
      hiss(1272 * r, 305, 0.196, 0.26);
      voice(113 * r, 62, 0.136, 0.155);
    } else {
      // Four individual beats at a walk, diagonal pairs at a trot, and
      // a separated leading hoof with a short suspension at a gallop.
      const gallop = speed > 6.3,
        trot = !gallop && speed > 2.8;
      const beats = trot ? 2 : 4;
      const period = (gallop ? 4.85 : trot ? 2.55 : 1.6) / speed;
      step += dt / period;
      const slice = gallop ? [0.137, 0.29, 0.138, 0.435][stride % 4] : 1 / beats;
      if (step < slice) return;
      step %= slice;
      hoof((stride % 2 ? 0.66 : 0.92) * (gallop ? 1.13 : 1));
      if (trot) hoof(0.62, 0.032);
      stride++;
    }
  }
  return { enable, play, update, menuMusic };
}
