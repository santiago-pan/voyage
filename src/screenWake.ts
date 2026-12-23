// Keeps a phone's screen on while a journey plays. Phones otherwise dim and lock
// because nobody touches them, and some then silence the page.
export function screenWake() {
  let playing = false;
  let asking = false;
  let lock: WakeLockSentinel | undefined;

  async function update() {
    if (playing && !document.hidden && !asking && (!lock || lock.released)) {
      asking = true;
      try {
        lock = await navigator.wakeLock?.request("screen");
      } catch {
        /* Refused, for example to save battery. The next tap asks again. */
      }
      asking = false;
    }
    if (!playing && !asking) {
      lock?.release().catch(() => {});
      lock = undefined;
    }
  }

  // The system takes the lock back whenever the page is hidden.
  document.addEventListener("visibilitychange", update);
  document.addEventListener("click", update);
  return {
    set(value: boolean) {
      playing = value;
      void update();
    },
    dispose() {
      document.removeEventListener("visibilitychange", update);
      document.removeEventListener("click", update);
      playing = false;
      void update();
    },
  };
}
