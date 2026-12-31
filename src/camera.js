import { clamp } from './land.js';
export function createCameraControls(g, world, rotate, isPaused) {
  const el = (id) => document.getElementById(id);
  const slider = el('sensitivity'),
    edgeBox = el('edgeTurn'),
    sweepBox = el('fullSweep');
  const key = 'shuofeng.camera.v1';
  const classic = 0.0046;
  let pointer = null,
    edge = 0,
    edgeAt = 0,
    returnSide = 0,
    lastReturn = 0;
  let gain = classic;
  function reset() {
    pointer = null;
    edge = returnSide = 0;
  }
  function sync() {
    gain = (classic * Number(slider.value)) / 100;
    slider.disabled = sweepBox.checked;
    el('gainValue').textContent = sweepBox.checked ? '自动' : slider.value + '%';
    el('viewHint').textContent =
      (sweepBox.checked ? '横移窗口宽度的八成转一周。' : '直接移动鼠标环视，无需按键。') +
      (edgeBox.checked ? '贴边停留续转，向内移开即停。' : '按 Home 回正镜头。');
    reset();
  }
  function change() {
    sync();
    try {
      localStorage.setItem(
        key,
        JSON.stringify({
          gain: Number(slider.value),
          edge: edgeBox.checked,
          sweep: sweepBox.checked,
        }),
      );
    } catch {}
  }
  function configure(opts = {}) {
    slider.value = String(Number.isFinite(opts?.gain) ? opts.gain : 100);
    edgeBox.checked = opts?.edge !== false;
    sweepBox.checked = opts?.sweep === true;
    sync();
  }
  let stored;
  try {
    stored = JSON.parse(localStorage.getItem(key));
  } catch {}
  configure(stored);
  slider.oninput = change;
  edgeBox.onchange = sweepBox.onchange = change;
  el('defaultLook').onclick = () => {
    configure();
    change();
  };

  // Apply a constant angle per CSS pixel across the entire window.
  function turnMouse(dx, dy) {
    if (!dx && !dy) return;
    const oneTurn = sweepBox.checked;
    const rate = oneTurn ? (Math.PI * 2) / (0.8 * Math.max(innerWidth, 1)) : gain;
    rotate(dx * rate * (g.tactical && !oneTurn ? 0.7 : 1), dy * (oneTurn ? classic : gain));
  }
  function mouse(e) {
    if (isPaused() || e.sourceCapabilities?.firesTouchEvents) return;
    if (document.pointerLockElement) {
      if (e.type === 'mousemove') turnMouse(e.movementX, e.movementY);
      return;
    }
    if (e.target.closest?.('#tools')) return reset();
    const x = e.clientX,
      y = e.clientY;
    if (x < 0 || x >= innerWidth || y < 0 || y >= innerHeight) return reset();
    const fromPointer = e.type === 'pointermove';
    if (!pointer) {
      pointer = { x, y, fromPointer };
      return;
    }
    const dx = x - pointer.x,
      dy = y - pointer.y;
    // A compatibility mousemove can round the preceding pointermove's fractional
    // CSS coordinates. Do not interpret this second event as a direction change.
    if (!fromPointer && pointer.fromPointer && Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    pointer.fromPointer = fromPointer;
    if (!dx && !dy) return;
    pointer.x = x;
    pointer.y = y;
    // An inward stroke after sustained edge turning lets the player move the
    // cursor back to the middle without reversing the completed turn.
    if (edge && dx * edge < 0 && g.time - edgeAt > 0.32) {
      returnSide = edge;
      lastReturn = e.timeStamp;
    }
    const side = x < 12 ? -1 : x >= innerWidth - 12 ? 1 : 0;
    if (!edgeBox.checked || e.target !== world || !side || dx * side < 0) edge = 0;
    else if (dx * side > 0 && side !== edge) {
      edge = side;
      edgeAt = g.time;
    }
    if (returnSide) {
      if (e.timeStamp - lastReturn > 140 || dx * returnSide > 0) returnSide = 0;
      else {
        if (dx) lastReturn = e.timeStamp;
        const extra = (x - innerWidth * 0.5) * returnSide <= 0 ? x - innerWidth * 0.5 : 0;
        if ((x - innerWidth * 0.5) * returnSide <= 0) returnSide = 0;
        turnMouse(extra, dy);
        return;
      }
    }
    turnMouse(dx, dy);
  }
  addEventListener('mousemove', mouse);
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') mouse(e);
  });
  addEventListener('resize', reset);
  document.addEventListener('mouseleave', reset);
  function step(dt) {
    if (edge) {
      const ramp = clamp((g.time - edgeAt - 0.15) / 0.22, 0, 1);
      if (ramp > 0) rotate(edge * ramp * dt * 2.8, 0);
    }
  }
  return { reset, step };
}
