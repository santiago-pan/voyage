import { correspondingTime, performance, type Pianist } from "./ensemble";

// Wait for the target passage to buffer while the original keeps playing.
function ready(m: HTMLMediaElement, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    function check() {
      if (!signal.aborted && !m.error && (m.seeking || m.readyState < 3))
        return;
      signal.removeEventListener("abort", check);
      for (const event of events) m.removeEventListener(event, check);
      if (signal.aborted || m.error) reject(signal.reason ?? m.error);
      else resolve();
    }
    const events = ["canplay", "seeked", "error"];
    for (const event of events) m.addEventListener(event, check);
    signal.addEventListener("abort", check);
    check();
  });
}

export async function switchPianist(
  id: string,
  from: Pianist,
  to: Pianist,
  current: HTMLMediaElement,
  next: HTMLAudioElement,
  signal: AbortSignal,
  volume: () => number,
) {
  const [before, after] = await Promise.all([
    performance(id, from),
    performance(id, to),
    ready(next, signal),
  ]);
  signal.throwIfAborted();
  const target = () =>
    Math.max(
      0,
      Math.min(
        next.duration,
        correspondingTime(current.currentTime, before.notes, after.notes),
      ),
    );
  next.defaultPlaybackRate = next.playbackRate = current.playbackRate;
  next.volume = 0;
  next.muted = current.muted;
  // A range request may take longer than the musical offset itself. Correct
  // once the requested part is cached, before the second take becomes audible.
  for (let i = 0; i < 3; i++) {
    next.currentTime = target();
    await ready(next, signal);
    signal.throwIfAborted();
    if (current.paused || Math.abs(next.currentTime - target()) < 0.025) break;
  }
  if (current.paused) return;
  await next.play();
  signal.throwIfAborted();
  if (Math.abs(next.currentTime - target()) > 0.045) {
    next.currentTime = target();
    await ready(next, signal);
  }
  signal.throwIfAborted();
  if (Math.abs(next.currentTime - target()) > 0.12)
    throw new Error("Take out of sync");

  const start = window.performance.now();
  while (true) {
    signal.throwIfAborted();
    const progress = Math.min(1, (window.performance.now() - start) / 260);
    const level = volume();
    const blend = (1 - Math.cos(Math.PI * progress)) / 2;
    current.volume = level * (1 - blend);
    next.volume = level * blend;
    if (progress === 1) break;
    await new Promise((resolve) => setTimeout(resolve, 12));
  }
}
