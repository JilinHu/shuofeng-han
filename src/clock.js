// Consume browser presentation timestamps. A missed deadline never incurs
// several catch-up renders, even after a tab was backgrounded.
export function createFrameLimit() {
  const period = 1000 / 60;
  let pending = 0;
  return {
    due(ms) {
      if (ms + 0.6 < pending) return false;
      pending = !pending || ms > pending + period ? ms + period : pending + period;
      return true;
    },
    reset() {
      pending = 0;
    },
  };
}
