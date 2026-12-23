// Checks the logic a locked phone depends on. Desktop Chrome cannot lock a
// screen, so this reproduces the conditions around it: a hidden page without
// animation frames, a slow network, an interrupted audio context, blocked
// autoplay and the lock screen's media actions.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const base = process.env.VOYAGE_URL || "http://127.0.0.1:5187/";
const only = process.argv[2];
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio"],
});
const failures = [];
const checks = [];

// Every check has its own page, so they run side by side.
const check = (name, run) => checks.push(runCheck(name, run));
async function runCheck(name, run) {
  if (only && !name.includes(only)) return;
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const Context = window.AudioContext;
    window.contexts = [];
    window.AudioContext = class extends Context {
      constructor(...args) {
        super(...args);
        window.contexts.push(this);
      }
    };
    // Safari's audio session. Without this type iOS silences Web Audio on lock.
    Object.defineProperty(navigator, "audioSession", {
      value: { type: "auto" },
    });
    window.actions = {};
    const set = MediaSession.prototype.setActionHandler;
    MediaSession.prototype.setActionHandler = function (action, handler) {
      window.actions[action] = handler;
      set.call(this, action, handler);
    };
    let hidden = false;
    Object.defineProperty(document, "hidden", { get: () => hidden });
    Object.defineProperty(document, "visibilityState", {
      get: () => (hidden ? "hidden" : "visible"),
    });
    const frame = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (f) => (hidden ? 0 : frame(f));
    window.lock = (value) => {
      hidden = value;
      document.dispatchEvent(new Event("visibilitychange"));
    };
    window.log = [];
    for (const type of ["ended", "playing"])
      document.addEventListener(
        type,
        (e) =>
          window.log.push({ type, src: e.target.currentSrc, at: Date.now() }),
        true,
      );
  });
  const button = (label) =>
    page.getByRole("button", { name: label, exact: true });
  const advancing = (tag = "audio") =>
    page.waitForFunction(
      (tag) => {
        const m = document.querySelector(tag);
        const context = window.contexts.at(-1);
        const from = (window.from ??= { m, t: m?.currentTime });
        if (from.m !== m || !m || m.currentTime < from.t) {
          window.from = undefined;
          return false;
        }
        const ok =
          !m.paused &&
          m.currentTime > from.t + 0.15 &&
          (tag === "video" || !context || context.state === "running");
        if (ok) window.from = undefined;
        return ok;
      },
      tag,
      { polling: 50 },
    );
  // Open from a card so the page has the user activation a listener gives it.
  const open = async (tag = "audio") => {
    await page.goto(
      base + "?page=" + (tag === "video" ? "cinema" : "journeys"),
    );
    await page.locator("a.card").first().click();
    await advancing(tag);
  };
  try {
    await run({ page, button, advancing, open });
    assert.deepEqual(errors, []);
    console.log("Passed", name);
  } catch (e) {
    failures.push(name);
    console.log("FAILED", name + ":", e.message.split("\n")[0]);
  } finally {
    await page.close();
  }
}

try {
  // Chrome on Android gives up its media notification, and with it the right to
  // play in the background, 500 ms after the last sound.
  check(
    "next track starts at once while locked",
    async ({ page, open, advancing }) => {
      await page.route("**/*.{flac,m4a}", async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 900));
        await route.continue().catch(() => {});
      });
      page.setDefaultTimeout(20000);
      await open();
      for (let i = 0; i < 2; i++) {
        await page.evaluate(() => {
          window.lock(true);
          window.log.length = 0;
          const m = document.querySelector("audio");
          m.currentTime = m.duration - 6;
        });
        await page.waitForFunction(
          () => {
            const end = window.log.findIndex((e) => e.type === "ended");
            return (
              end >= 0 &&
              window.log.slice(end).some((e) => e.type === "playing")
            );
          },
          null,
          { polling: 50 },
        );
        const gap = await page.evaluate(() => {
          const end = window.log.findIndex((e) => e.type === "ended");
          const next = window.log.slice(end).find((e) => e.type === "playing");
          return next.src === window.log[end].src
            ? Infinity
            : next.at - window.log[end].at;
        });
        assert(gap < 400, `${gap} ms of silence between tracks`);
        await advancing();
      }
    },
  );

  check(
    "play recovers an interrupted audio context",
    async ({ page, open, advancing, button }) => {
      await open();
      const suspend = () =>
        page.evaluate(() => window.contexts.at(-1).suspend());
      await suspend();
      await button("Play").click();
      await advancing();
      // Unlocking resumes playback that the system silenced.
      await page.evaluate(() => window.lock(true));
      await suspend();
      await page.evaluate(() => window.lock(false));
      await advancing();
      // A pause stays a pause.
      await button("Pause").click();
      await page.evaluate(() => window.lock(true));
      await page.evaluate(() => window.lock(false));
      await page.waitForTimeout(300);
      assert(await page.locator("audio").evaluate((m) => m.paused));
    },
  );

  for (const tag of ["audio", "video"])
    check(
      "lock screen controls: " + tag,
      async ({ page, open, advancing, button }) => {
        await open(tag);
        const title = () =>
          page.evaluate(() => navigator.mediaSession.metadata?.title);
        const act = (action, details) =>
          page.evaluate(
            ([action, details]) =>
              window.actions[action]({ action, ...details }),
            [action, details],
          );
        const shown = () => page.locator(".now b").innerText();
        const session = () => page.evaluate(() => navigator.audioSession.type);
        assert.equal(await title(), await shown());
        assert.equal(await session(), "playback");
        await page.evaluate(() => window.lock(true));
        await act("pause");
        await button("Play").waitFor();
        await act("play");
        await advancing(tag);
        const src = () =>
          page
            .locator(tag)
            .first()
            .evaluate((m) => m.src);
        const first = await src();
        await act("nexttrack");
        await advancing(tag);
        assert.notEqual(await src(), first);
        assert.equal(await title(), await shown());
        await act("previoustrack");
        await advancing(tag);
        await act("seekto", { seekTime: 40 });
        await advancing(tag);
        assert(await page.locator(tag).evaluate((m) => m.currentTime >= 40));
        await button("Close player").click();
        assert.equal(
          await page.evaluate(() => navigator.mediaSession.metadata),
          null,
        );
        assert.equal(await session(), "auto");
      },
    );

  for (const tag of ["audio", "video"])
    check(
      "blocked next track starts on unlock: " + tag,
      async ({ page, open, advancing }) => {
        await open(tag);
        await page.evaluate((tag) => {
          window.lock(true);
          const play = HTMLMediaElement.prototype.play;
          HTMLMediaElement.prototype.play = function () {
            return document.hidden
              ? Promise.reject(new DOMException("Blocked", "NotAllowedError"))
              : play.call(this);
          };
          const m = document.querySelector(tag);
          // Chrome honors the autoplay attribute here. A locked phone may not.
          m.autoplay = false;
          m.currentTime = m.duration - 0.15;
        }, tag);
        await page.waitForFunction(
          () => window.log.some((e) => e.type === "ended"),
          null,
          { polling: 50 },
        );
        await page.waitForTimeout(300);
        await page.evaluate(() => window.lock(false));
        await advancing(tag);
      },
    );

  for (const tag of ["audio", "video"])
    check(
      "play reloads after a lost connection: " + tag,
      async ({ page, open, advancing, button }) => {
        const media = "**/*.{flac,m4a,mp4}";
        await open(tag);
        await page.route(media, (route) => route.abort());
        await button("Next").click();
        await page.getByRole("status").waitFor();
        await page.unroute(media);
        await button("Play").click();
        await advancing(tag);
        await button("Pause").waitFor();
      },
    );

  // As observed in Safari on iOS 17.2: the audio context is interrupted on lock,
  // ended comes half a minute late, and only an element started by a tap plays.
  check(
    "Safari keeps one element while locked",
    async ({ page, open, advancing, button }) => {
      await page.addInitScript(() => {
        const media = HTMLMediaElement.prototype;
        media.webkitShowPlaybackTargetPicker = () => {};
        const { get } = Object.getOwnPropertyDescriptor(media, "paused");
        Object.defineProperty(media, "paused", {
          get() {
            return !this.ended && get.call(this);
          },
        });
        for (const type of ["ended", "pause"])
          window.addEventListener(
            type,
            (e) => e.target.ended && e.stopImmediatePropagation(),
            true,
          );
        const started = new WeakSet();
        const play = media.play;
        media.play = function () {
          if (!document.hidden) started.add(this);
          return started.has(this)
            ? play.call(this)
            : Promise.reject(new DOMException("Tap", "NotAllowedError"));
        };
      });
      await open();
      await page.evaluate(() => {
        window.first = document.querySelector("audio");
        window.lock(true);
        const context = window.contexts.at(-1);
        let state = "interrupted";
        Object.defineProperty(context, "state", { get: () => state });
        context.resume = async () => {
          state = "running";
          context.dispatchEvent(new Event("statechange"));
        };
        window.interrupt = () => {
          state = "interrupted";
          context.dispatchEvent(new Event("statechange"));
        };
        window.interrupt();
      });
      for (let i = 0; i < 2; i++) {
        const src = await page.evaluate(() => {
          const m = document.querySelector("audio");
          m.currentTime = m.duration - 0.3;
          return m.src;
        });
        await page.waitForFunction(
          (src) => document.querySelector("audio").src !== src,
          src,
          { polling: 50 },
        );
        await advancing();
      }
      assert(
        await page.evaluate(
          () =>
            window.first === document.querySelector("audio") &&
            window.contexts.length === 1,
        ),
      );
      await page.evaluate(() => window.lock(false));
      // An element interrupted while paused never sounds again. Play replaces it
      // and keeps the place.
      await page.evaluate(
        () => (document.querySelector("audio").currentTime = 30),
      );
      await advancing();
      await button("Pause").click();
      await page.evaluate(() => window.interrupt());
      await button("Play").click();
      await advancing();
      assert(
        await page.evaluate(() => {
          const m = document.querySelector("audio");
          return m !== window.first && m.currentTime > 30 && m.currentTime < 40;
        }),
      );
    },
  );

  check(
    "screen stays on while playing",
    async ({ page, open, advancing, button }) => {
      await page.addInitScript(() => {
        window.held = 0;
        window.asked = 0;
        // As in browsers, hiding the page releases the lock.
        navigator.wakeLock.request = async () => {
          window.asked++;
          window.held++;
          const lock = {
            released: false,
            release: async () => {
              if (lock.released) return;
              lock.released = true;
              window.held--;
            },
          };
          document.addEventListener("visibilitychange", () => {
            if (document.hidden) lock.release();
          });
          return lock;
        };
      });
      const held = (n) =>
        page.waitForFunction((n) => window.held === n, n, { polling: 50 });
      await open();
      await held(1);
      // A track change keeps the same lock.
      await button("Next").click();
      await advancing();
      assert.equal(await page.evaluate(() => window.asked), 1);
      await page.evaluate(() => window.lock(true));
      await held(0);
      await page.evaluate(() => window.lock(false));
      await held(1);
      await button("Pause").click();
      await held(0);
      await button("Play").click();
      await held(1);
      await button("Close player").click();
      await held(0);
    },
  );

  // The button must mean what it says while a track is still loading.
  check(
    "play button while loading",
    async ({ page, open, advancing, button }) => {
      await open();
      let release;
      const held = new Promise((resolve) => (release = resolve));
      await page.route("**/*.{flac,m4a}", async (route) => {
        await held;
        await route.continue().catch(() => {});
      });
      await button("Next").click();
      await page.waitForTimeout(400);
      if (await button("Play").count()) await button("Play").click();
      release();
      await advancing();
    },
  );

  await Promise.all(checks);
  assert.deepEqual(failures, []);
} finally {
  await browser.close();
}
