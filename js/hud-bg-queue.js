(function () {
  'use strict';

  const queue = [];
  const pendingKeys = new Set();
  let running = false;
  let timer = null;

  function scheduleNext() {
    if (running || timer || queue.length === 0) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    timer = setTimeout(drain, 180);
  }

  async function drain() {
    timer = null;
    if (running || queue.length === 0) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    const job = queue.shift();
    if (!job) return;
    pendingKeys.delete(job.key);
    running = true;
    try {
      await job.fn();
    } catch (_) {
      // Silent background task failure never disrupts foreground UI
    } finally {
      running = false;
      scheduleNext();
    }
  }

  function enqueue(key, fn) {
    if (typeof fn !== 'function') return false;
    const k = String(key || ('job-' + Date.now()));
    if (pendingKeys.has(k)) return false;
    pendingKeys.add(k);
    queue.push({ key: k, fn });
    scheduleNext();
    return true;
  }

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) scheduleNext();
    });
  }

  window.LPHudBgQueue = {
    enqueue,
    size: () => queue.length,
    isRunning: () => running
  };
})();
