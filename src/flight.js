const sky = document.createElement("canvas"),
  b = sky.getContext("2d"),
  tau = Math.PI * 2,
  letters = "CDEFGAB",
  semi = [0, 2, 4, 5, 7, 9, 11],
  style = { dust: 1 };

function glow(c, x, y, r, color, k) {
  let gr = c.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, color);
  gr.addColorStop(1, color + "00");
  c.globalAlpha = k;
  c.fillStyle = gr;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
  c.globalAlpha = 1;
}
function dot(c, x, y, r, col) {
  c.fillStyle = col;
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fill();
}
const { cos, sin, abs, pow, sqrt, min, max, floor, exp } = Math;
let seed = 13,
  rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
  clamp = (x) => max(0, min(1, x));
const noiseTable = Float32Array.from({ length: 65536 }, rand);
function noise(x, y) {
  let i = floor(x),
    j = floor(y),
    u = x - i,
    v = y - j;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  let k = (i + j * 256) & 65535;
  return (
    (noiseTable[k] * (1 - u) + noiseTable[(k + 1) & 65535] * u) * (1 - v) +
    (noiseTable[(k + 256) & 65535] * (1 - u) +
      noiseTable[(k + 257) & 65535] * u) *
      v
  );
}
function fb(x, y) {
  let s = 0,
    p = 0.55;
  for (let i = 0; i < 7; i++) {
    s += noise(x, y) * p;
    let z = x * 1.7 - y * 1.2;
    y = x * 1.2 + y * 1.7;
    x = z;
    p *= 0.49;
  }
  return s;
}
sky.width = 1280;
sky.height = 824;
let field = b.createImageData(1280, 824);
for (let j = 0, k = 0; j < 824; j++)
  for (let i = 0; i < 1280; i++) {
    let x = i / 824,
      y = j / 824,
      X = x * 4,
      Y = y * 4,
      n = fb(X, Y),
      f = fb(X + n * 1.9, Y + n * 0.9 + 9),
      l = fb(X + f * 2, Y + f * 2);
    let band = exp(-abs(y - 0.76 + x * 0.36 + 0.44 * (n - 0.5)) * 8),
      v = band * pow(f, 2.1) * l * 3.1,
      q = clamp(0.5 + (x - 0.8) * 1.9 + 0.3 * (n - 0.5)),
      grain = rand() * 3;
    field.data[k++] = 4 + grain + v * (44 + 98 * q) + l * 5;
    field.data[k++] = 6 + grain + v * (102 - 40 * q) + l * 6;
    field.data[k++] = 15 + grain + v * (189 - 13 * q) + l * 11;
    field.data[k++] = 255;
  }
b.putImageData(field, 0, 0);
for (let i = 0; i < 6700; i++) {
  let x = rand() * 1280,
    y = rand() * 824,
    f = rand() ** 9;
  b.globalAlpha = 0.16 + rand() * 0.65;
  dot(b, x, y, 0.24 + f * 0.79, "#dae9ff");
  if (f > 0.9) glow(b, x, y, 5, "#87b6ff", 0.46);
}
b.globalAlpha = 1;
const rocks = Array.from({ length: 2350 }, () => [
  rand() * 56,
  rand() * tau,
  1.8 + 30 * rand() ** 2,
  rand(),
  rand(),
]);
function drawWorld(g, x, y, r, color, j) {
  g.save();
  g.translate(x, y);
  g.rotate(-0.27);
  glow(g, 0, 0, 2.2 * r, color, 0.32);
  function rings(front) {
    if (j % 2 !== 0) return;
    g.save();
    g.scale(1, 0.21);
    for (let k = 0; k < 88; k++) {
      g.globalAlpha = (0.12 + 0.09 * sin(k * 1.8)) * clamp(r / 45);
      g.strokeStyle = k % 3 ? color : "#f9edda";
      g.lineWidth = r * 0.008;
      g.beginPath();
      g.arc(
        0,
        0,
        r * (1.31 + k * 0.014 + (k > 47 ? 0.12 : 0)),
        front ? 0 : Math.PI,
        front ? Math.PI : tau,
      );
      g.stroke();
    }
    g.restore();
  }
  rings(false);
  let grad = g.createRadialGradient(
    -r * 0.36,
    r * 0.28,
    0,
    -r * 0.36,
    r * 0.28,
    1.47 * r,
  );
  grad.addColorStop(0, "#030410");
  grad.addColorStop(0.79, "#0c0a1c");
  grad.addColorStop(0.94, color + "a0");
  grad.addColorStop(1, "#fff6dd");
  dot(g, 0, 0, r, "#070814");
  dot(g, 0, 0, r, grad);
  g.save();
  g.clip();
  for (let k = 0; k < 110; k++) {
    let u = k / 55 - 1;
    g.globalAlpha = 0.015 + 0.038 * abs(sin(k * 47));
    g.strokeStyle = color;
    g.lineWidth = 0.016 * r;
    g.beginPath();
    g.ellipse(0, u * r, r * sqrt(max(0, 1 - u * u)), r * 0.12, 0, 0, Math.PI);
    g.stroke();
  }
  g.restore();
  rings(true);
  g.globalCompositeOperation = "lighter";
  glow(g, 0.71 * r, -0.706 * r, r * 0.59, color, 0.6);
  glow(g, 0.71 * r, -0.706 * r, r * 0.13, "#fff5dd", 0.88);
  g.restore();
}
// Bake atmosphere, rings, highlight and surface into one transparent layer.
// The camera applies a single opacity to the whole layer at both clipping planes.
const textures = [
  "#b9ceff",
  "#6bf4f5",
  "#ffc489",
  "#ffa0ca",
  "#b3acff",
  "#79d4ae",
].map((color, j) => {
  const image = document.createElement("canvas");
  image.width = 1536;
  image.height = 1280;
  drawWorld(image.getContext("2d"), 768, 640, 272, color, j);
  return image;
});

let spiral;
export function flight(R, audio, track) {
  const C = R.querySelector("canvas"),
    g = C.getContext("2d"),
    S = R.querySelector(".keys"),
    out = R.querySelector("output");
  const controller = new AbortController(),
    signal = controller.signal;
  let w,
    h,
    d,
    mel,
    bass,
    t = 0,
    targets = [],
    running = false,
    raf = 0,
    stamp = 0;
  let song,
    events,
    steps,
    at = -1,
    worlds,
    blue,
    gold,
    accent,
    phase,
    scene,
    energy = 0;
  const background = document.createElement("canvas");
  background.width = sky.width;
  background.height = sky.height;
  const bg = background.getContext("2d");
  function sample(arr, time, rate = 4) {
    const f = clamp((time * rate) / (arr.length - 1)) * (arr.length - 1),
      i = floor(f);
    return arr[i] + ((arr[i + 1] ?? arr[i]) - arr[i]) * (f - i);
  }
  // Velocity shapes individual stars. The stereo recording drives the shared sky.
  function notePower(velocity, range) {
    const [lo, hi] = range;
    return (
      0.68 * clamp((velocity - lo) / (hi - lo)) +
      0.32 * clamp((velocity - 20) / 80)
    );
  }
  function noteIntensity(power, gain) {
    return 0.22 + (0.12 + 0.66 * power) * sqrt(gain);
  }
  let radiance = 0;
  // A separate seed keeps the existing routes identical.
  function makeSpiral() {
    const map = document.createElement("canvas");
    map.width = map.height = 1536;
    const c = map.getContext("2d");
    c.translate(768, 768);
    let state = 40571;
    const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
    const scatter = () => random() + random() + random() - 1.5;
    c.globalCompositeOperation = "lighter";
    glow(c, 0, 0, 665, "#5849b7", 0.23);
    const palette = ["#83c8ff", "#b3acff", "#ffdbb0", "#e3edff"];
    for (let i = 0; i < 58000; i++) {
      const r = random() ** 1.18;
      const a =
        3.68 * Math.log(0.15 + r) +
        Math.PI * (i % 2) +
        (i % 7 === 0 ? random() * tau : scatter() * 0.43);
      const x = cos(a) * r * 687 + scatter() * 32,
        y = sin(a) * r * 687 + scatter() * 32;
      const color = r < 0.15 ? "#ffcd97" : palette[i % 4];
      const opacity =
        (0.12 + 0.88 * smooth(r / 0.24)) *
        (1 - smooth((r - 0.58) / 0.42)) *
        (0.21 + random() * 0.68);
      if (i % 14 === 0)
        glow(c, x, y, 18 + random() * 54, color, 0.036 * opacity);
      c.globalAlpha = opacity;
      c.fillStyle = color;
      const size = 0.6 + random() ** 6 * 2.7;
      c.fillRect(x, y, size, size);
    }
    c.globalAlpha = 1;
    glow(c, 0, 0, 206, "#ffb28d", 0.34);
    glow(c, 0, 0, 85, "#fff5cd", 0.75);
    return map;
  }
  function configureRoute(track) {
    song = track;
    scene = song.scene;
    phase = track.routeIndex * 1.381;
    [blue, gold, accent] = song.colors;
    const prefix = R.style;
    prefix.setProperty("--sun", blue);
    prefix.setProperty("--moon", gold);
    const dist = (q) => sample(song.distance, q);
    events = track.notes.map(([t, p, d, v, release], index) => ({
      label: track.spellings?.[index] ?? nameOf(p),
      t,
      p,
      d,
      v,
      release,
      power: notePower(v, track.velocityRange),
      h: p < 60 ? 2 : 1,
      z: dist(t),
    }));
    mel = events.filter((m) => m.h === 1);
    bass = events.filter((m) => m.h === 2);
    steps = [];
    for (const m of events)
      if (!steps.length || m.t - steps.at(-1) > 0.038) steps.push(m.t);
    bg.globalCompositeOperation = "source-over";
    bg.drawImage(sky, 0, 0);
    bg.globalCompositeOperation = "color";
    const tint = bg.createLinearGradient(0, 0, 1280, 824);
    tint.addColorStop(0, gold);
    tint.addColorStop(0.52, accent);
    tint.addColorStop(1, blue);
    bg.globalAlpha = scene === "Still Orbit" ? 0 : 0.82;
    bg.fillStyle = tint;
    bg.fillRect(0, 0, 1280, 824);
    bg.globalAlpha = 1;
    worlds = [];
    if (scene === "Perihelion" || scene === "Lanterns") return;
    if (scene === "Far Light") {
      spiral ??= makeSpiral();
      return;
    }
    const step =
      scene === "Eclipse"
        ? 52
        : scene === "Neon Arcade"
          ? 23
          : 33 + 7 * cos(phase);
    for (
      let j = 0, u = 32;
      u < song.distance.at(-1) + 45;
      j++, u += step * (1 + 0.18 * sin(phase + j * 7))
    ) {
      let angle = phase + j * 2.39 + 3.6;
      let size =
        scene === "Eclipse"
          ? 6.8
          : scene === "Neon Arcade"
            ? 2.4
            : 3.7 + 1.6 * cos(j + phase);
      worlds.push([
        u,
        (size + 4) * cos(angle),
        (size + 2) * sin(angle),
        size,
        j % 6,
      ]);
    }
  }
  function section() {
    return song.chapters.findLastIndex(([q]) => t >= q);
  }
  function scenery(T, F, horizon, project) {
    const [x, y] = horizon,
      amp = 0.23 + radiance * 0.77;
    g.save();
    function stroke(color, width, opacity) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.globalAlpha = clamp(opacity);
      g.stroke();
    }
    function wave(count, base, span, rate, wind) {
      for (let i = 0; i < count; i++) {
        let p = i / count;
        g.beginPath();
        for (let j = -54; j <= 54; j++) {
          let q = j / 26,
            a = q * rate + T * wind + phase;
          let rise = sin(a + p * 2) * 0.066 + cos(1.7 * a + p * 4) * 0.03;
          g.lineTo(q * w, y + F * (base + span * p + rise * amp * 2));
        }
        stroke(i % 2 ? blue : gold, 1.3, 0.085 * amp);
      }
    }
    function sparks(n, fall) {
      for (let i = 0; i < n; i++) {
        let q = (i * 0.618034 + T * 0.002) % 1,
          p = (i * 0.239711 + T * (0.007 + (i % 11) * 0.002)) % 1;
        let a = (q - 0.5) * w * 1.6 + sin(T * 0.14 + i) * F * 0.06,
          b = (p - 0.5) * h * 1.7;
        g.beginPath();
        g.moveTo(a, b);
        g.lineTo(a + (fall ? -4 : 1.6), b + (fall ? 12 + amp * (i % 33) : 1.6));
        stroke(
          i % 3 ? gold : blue,
          fall ? 0.85 : 1.9,
          sin(p * Math.PI) * sin(q * Math.PI) * amp * 0.55,
        );
      }
    }
    switch (scene) {
      case "Perihelion": {
        const near = sample(song.orbit, t),
          soft = R.classList.contains("reading") ? 0.55 : 1;
        const r = F * (0.025 + 0.085 * near ** 1.5),
          sx = x + F * 0.06 * sin(T * 0.011),
          sy = y - F * (0.03 + 0.05 * (1 - near));
        glow(g, sx, sy, r * 6.5, accent, soft * (0.05 + 0.17 * near * amp));
        glow(g, sx, sy, r * 3, gold, soft * (0.16 + 0.26 * near));
        for (let i = 0; i < 44; i++) {
          const a = (i * tau) / 44 + T * 0.005 + 0.05 * sin(i * 3.1),
            len =
              r * (2 + 1.5 * abs(sin(i * 7.3 + T * 0.04)) + 2.6 * near * amp);
          g.beginPath();
          g.moveTo(sx + r * 1.1 * cos(a), sy + r * 1.1 * sin(a));
          g.lineTo(sx + len * cos(a), sy + len * sin(a));
          stroke(
            i % 3 ? gold : "#fff1d2",
            1 + near,
            soft * (0.03 + 0.09 * near * amp),
          );
        }
        glow(g, sx, sy, r * 1.4, "#fff4dc", soft * 0.7);
        g.globalAlpha = soft;
        dot(g, sx, sy, r * 0.8, "#fffaf0");
        g.globalAlpha = 1;
        break;
      }

      case "Lanterns": {
        // The guiding light remains after the other lights have gone out.
        const lift = smooth(t / 156) * (1 - smooth((t - 169) / 12));
        const echo =
          0.37 * smooth((t - 184) / 23) * (1 - smooth((t - 221) / 29));
        const light = lift + echo;
        const quiet = R.classList.contains("reading") ? 0.55 : 1;
        const last = 1 - smooth((t - 258) / 9);
        const lx = x + F * (0.19 + 0.075 * cos(T * 0.042)),
          ly = y - F * (0.17 + 0.055 * sin(T * 0.06));
        glow(
          g,
          lx,
          ly,
          F * 0.57,
          "#e7774d",
          quiet * last * (0.14 + 0.24 * light),
        );
        glow(g, lx, ly, F * 0.115, "#ffb85b", last * (0.5 + 0.32 * amp));
        glow(g, lx, ly, F * 0.026, "#fff8df", last);
        g.globalAlpha = last;
        dot(g, lx, ly, F * 0.0048, "#fff9e6");
        g.globalAlpha = 1;
        for (let i = 0; i < 165; i++) {
          const a =
            i * 2.39996 + ((i % 3) * tau) / 3 + 0.16 * sin(T * 0.033 + i);
          const u = (i * 0.618034 + T * 0.0026) % 1;
          const reach = F * (0.09 + 1.24 * u * u);
          const px = lx + reach * cos(a),
            py =
              ly + reach * 0.67 * sin(a) - F * 0.038 * sin(T * 0.086 + 3 * i);
          const alpha =
            quiet *
            last *
            sin(u * Math.PI) ** 2 *
            (0.64 + 0.35 * sin(i + T * 0.27)) *
            (0.21 + 0.79 * amp) *
            smooth((light + 0.08 - ((i * 37) % 165) / 180) / 0.18);
          if (alpha < 0.006) continue;
          const r = F * (0.0007 + 0.0044 * u * u);
          glow(g, px, py, r * 14, "#ff8742", alpha * 0.46);
          glow(g, px, py, r * 4, "#ffe2a8", alpha * 0.9);
          g.globalAlpha = alpha;
          dot(g, px, py, r, "#fff9eb");
          g.globalAlpha = 1;
        }
        break;
      }
      case "Far Light": {
        const time = t / song.duration;
        const rise = smooth((time - 0.045) / 0.63),
          fade = 1 - smooth((time - 0.75) / 0.25);
        const radius = F * (0.18 + 1.25 * rise + 0.25 * time);
        g.translate(
          x + F * (0.32 - 0.46 * rise),
          y - F * (0.12 + 0.09 * sin(time * 4)),
        );
        g.rotate(-0.56 + time * 0.34);
        g.scale(1, 0.38 + 0.24 * rise);
        g.rotate(time * 0.62);
        g.globalAlpha = (0.1 + 0.77 * rise) * fade * (0.84 + 0.16 * amp);
        g.drawImage(spiral, -radius, -radius, 2 * radius, 2 * radius);
        break;
      }
      case "Still Orbit":
        glow(g, x, y, F * 0.52, "#6895ee", 0.21);
        break;
      case "Eclipse":
        glow(g, x, y, F * 0.39, blue, 0.12 * amp);
        break;
      case "Silver Tides":
        wave(58, 0.15, 0.43, 4, 0.09);
        glow(g, x, y, F * 0.29, blue, 0.45);
        break;
      case "Twin Comets":
        for (let k of [-1, 1])
          for (let i = 0; i < 60; i++) {
            let a = T * 0.18 - i * 0.016,
              r = F * (0.28 + i * 0.0018);
            glow(
              g,
              x + k * r * cos(a),
              y + k * r * 0.59 * sin(a * 2),
              i ? F * 0.014 : F * 0.086,
              k > 0 ? blue : gold,
              i ? 0.24 * (1 - i / 60) : 0.94,
            );
          }
        break;
      case "Velvet Night":
        for (let i = 0; i < 9; i++) {
          g.beginPath();
          g.ellipse(
            x,
            y,
            F * (0.29 + i * 0.022),
            F * 0.13,
            T * 0.016 + i * 0.34,
            0,
            tau,
          );
          stroke(i % 2 ? blue : gold, 1.3, 0.21 * amp);
        }
        break;
      case "Amber Veil":
        for (let i = -16; i <= 16; i++) {
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(
            x + F * 1.9 * sin(i * 0.096 + T * 0.028),
            y - F * 1.9 * cos(i * 0.096 + T * 0.028),
          );
          stroke(blue, F * 0.032, 0.034 * amp);
        }
        glow(g, x, y, F * 0.51, blue, 0.42);
        break;
      case "Falling Ash":
        sparks(540, false);
        wave(16, 0.29, 0.12, 1.8, 0.033);
        break;
      case "Glass Rain":
        sparks(700, true);
        wave(18, 0.36, 0.19, 7, 0.2);
        break;
      case "Silk Currents":
        wave(35, -0.3, 0.21, 5, 0.12);
        wave(35, 0.14, 0.21, 5, -0.12);
        break;
      case "Neon Arcade":
        for (let j = 0; j < 2; j++)
          for (let i = 0; i < 16; i++) {
            let a = (i + T * 0.4) % 16,
              P = (a / 16) ** 2;
            g.beginPath();
            g.moveTo(x - w * P, y + F * P * 0.79);
            g.lineTo(x + w * P, y + F * P * 0.79);
            stroke(
              j ? gold : blue,
              j ? 1 : 4,
              (j ? 0.43 : 0.1) * sin((a / 16) * Math.PI),
            );
            if (j) {
              g.beginPath();
              g.moveTo(x, y);
              g.lineTo(x + (i - 7.5) * w * 0.22, y + F);
              stroke(blue, 1, 0.26);
            }
          }
        break;
      case "Crystal Vault":
        for (let i = 0; i < 20; i++) {
          let a = (tau * i) / 20;
          g.beginPath();
          g.moveTo(x + cos(a) * F * 0.19, y + sin(a) * F * 0.19);
          g.lineTo(x + cos(a) * w, y + sin(a) * w);
          stroke(gold, 1, 0.16);
        }
        break;
      case "Northern Lights":
        wave(90, -0.47, 0.38, 3, 0.064);
        break;
      case "Solar Ascent": {
        let a = y + F * (0.17 - (0.33 * t) / song.duration);
        glow(g, x, a, F * 0.58, accent, 0.65);
        glow(g, x, a, F * 0.23, blue, 0.88);
        for (let i = 0; i < 26; i++) {
          g.beginPath();
          g.moveTo(x, a);
          let theta = (i * tau) / 26 + T * 0.022;
          g.lineTo(x + F * cos(theta), a + F * sin(theta));
          stroke(blue, 2, 0.14 * amp);
        }
        break;
      }
      case "Infinite Helix":
        for (let i = 1; i <= 95; i++) {
          let a = i * 0.136 + T * 0.12,
            r = F * i * 0.009;
          g.beginPath();
          g.moveTo(x + r * cos(a), y + r * sin(a));
          g.lineTo(x - r * cos(a), y - r * sin(a));
          stroke(i % 2 ? gold : blue, 1, 0.12 * amp);
        }
        break;
    }
    g.restore();
  }
  let clock = 0;
  // Score's silent opening has its own clock. Never advance the music or its notes.
  const intro = { age: 0, dust: 0, launch: 0, waiting: false };
  function resetIntro() {
    intro.age = 0;
    intro.dust = 0;
    intro.launch = 0;
    intro.waiting = !running && t === 0 && R.classList.contains("reading");
    if (intro.waiting) {
      stamp = 0;
      wake();
    }
  }
  function finishIntro() {
    intro.waiting = false;
    intro.age = 0;
    intro.launch = 0;
  }
  function animateIntro(dt) {
    if (!intro.waiting) return;
    if (running && t > 0) {
      intro.launch = min(1, t / 1.65);
      if (intro.launch >= 1) {
        finishIntro();
        return;
      }
    }
    // Ease in from rest while the first frame settles.
    intro.age += dt;
    intro.dust =
      (intro.dust +
        dt *
          (0.48 + 1.6 * exp(-intro.age * 0.85)) *
          (1 - smooth(intro.launch))) %
      56;
  }
  function resize(observed = false) {
    const width = C.clientWidth,
      height = C.clientHeight,
      ratio = min(1.7, devicePixelRatio || 1);
    if (w !== width || h !== height || d !== ratio) {
      w = width;
      h = height;
      d = ratio;
      C.width = w * d;
      C.height = h * d;
      g.setTransform(d, 0, 0, d, 0, 0);
    } else if (observed) return;
    sheet();
    paint();
  }
  function smooth(v) {
    v = clamp(v);
    return v * v * (3 - 2 * v);
  }
  function visibility(z) {
    return smooth((86 - z) / 36) * smooth((z - 1.6) / 8.5);
  }
  // Timed in score seconds so pause, seek and tempo changes preserve every voice.
  const tailSeconds = 1.6;
  function noteLight(m, time) {
    const elapsed = time - m.t;
    const tail = 1 - smooth((time - m.release) / tailSeconds);
    return { light: smooth((elapsed + 0.075) / 0.075) * tail, tail };
  }
  // A star has a fixed position on the route. Sustain only changes its light.
  function notePosition(m, T, strike) {
    const u = m.z + strike;
    return { u, z: u - T };
  }
  function paint() {
    if (!w || !h) return;
    const gain = +(audio.muted ? 0 : audio.volume);
    radiance = sample(song.levels, t, 20) * sqrt(gain);
    energy = sample(song.energy, t);
    let T = sample(song.distance, t),
      F = min(w * 0.82, h * 0.9),
      cx = w * 0.5,
      cy = h * (0.46 + 0.026 * sin(T * 0.15 + clock * 0.45)),
      roll =
        song.roll * sin(T * 0.103 + phase) * (0.65 + 0.45 * energy) +
        0.045 * sin(clock * 0.32);
    const inScore = R.classList.contains("reading");
    const idle = intro.waiting ? 1 - smooth(intro.launch) : 0;
    const approach =
      idle * exp(-0.87 * (intro.age - 0.16 * (1 - exp(-intro.age / 0.16))));
    if (inScore) {
      F *= 1 - 0.19 * approach + 0.014 * idle * sin(intro.age * 0.42);
      roll += 0.105 * approach + 0.027 * idle * sin(intro.age * 0.21);
      cx += w * 0.018 * idle * sin(intro.age * 0.23);
      cy += h * 0.013 * idle * sin(intro.age * 0.34);
    }
    const X = (u) =>
        (2.5 + song.twist) * sin(u * 0.102 + phase) + 1.4 * cos(0.18 * u),
      Y = (u) =>
        (1.25 + song.twist) * cos(0.124 * u + phase * 0.6) +
        1.2 * sin(0.081 * u);
    let ox = X(T),
      oy = Y(T),
      dx = (X(T + 10) - ox) * 0.057,
      dy = (Y(T + 10) - oy) * 0.057;
    function project(u, a = 0, b = 0) {
      let z = max(0.08, u - T),
        s = F / z;
      return [(X(u) - ox + a) * s - dx * F, (Y(u) - oy + b) * s - dy * F, s];
    }
    g.fillStyle = "#040614";
    g.fillRect(0, 0, w, h);
    g.save();
    g.translate(cx, cy);
    g.rotate(roll);
    let scale = max(w / 1280, h / 824) * (1.79 - 0.14 * approach);
    const far = scene === "Far Light";
    if (far)
      g.globalAlpha =
        0.22 + 0.55 * smooth(t / 190) * (1 - smooth((t - 222) / 78));
    if (scene === "Perihelion")
      g.globalAlpha = 0.32 + 0.5 * sample(song.orbit, t);
    if (scene === "Lanterns")
      g.globalAlpha =
        0.3 + 0.32 * smooth(t / 143) * (1 - smooth((t - 170) / 12));
    g.drawImage(
      background,
      -640 * scale - F * 0.37 * dx + sin(clock * 0.05 + T * 0.029) * w * 0.09,
      -412 * scale - F * 0.4 * dy,
      1280 * scale,
      824 * scale,
    );
    g.globalAlpha = 1;
    for (let j = worlds.length - 1; j >= 0; j--) {
      const [u, a, b, r] = worlds[j],
        alpha = visibility(u - T);
      if (alpha === 0) continue;
      const [x, y, s] = project(u, a, b),
        radius = r * s;
      g.save();
      g.translate(x, y);
      g.rotate(0.12 * sin(j * 4 + t * 0.04));
      g.globalAlpha = alpha;
      g.scale(radius / 272, radius / 272);
      g.drawImage(textures[worlds[j][4]], -768, -640);
      g.restore();
    }
    g.globalCompositeOperation = "lighter";
    let horizon = project(T + 18);
    glow(
      g,
      horizon[0],
      horizon[1],
      F * (0.49 + 0.23 * radiance),
      accent,
      0.055 + 0.37 * radiance,
    );
    if (idle > 0)
      glow(
        g,
        horizon[0],
        horizon[1],
        F * 0.54,
        blue,
        idle * (0.12 + 0.05 * sin(intro.age * 1.35)),
      );
    scenery(T, F, horizon, project);
    for (let [z, a, r, k, l] of rocks) {
      let depth = (z - (T % 56) - (inScore ? intro.dust : 0) + 112) % 56;
      if (depth < 0.4 || k > style.dust) continue;
      let s = F / depth,
        x = (cos(a) * r - ox * 0.13) * s - F * dx,
        y = (sin(a) * r - oy * 0.13) * s - F * dy;
      if (abs(x) > w * 0.9 || abs(y) > h * 0.96) continue;
      g.globalAlpha =
        (far
          ? 0.22 + 0.78 * smooth(t / 175) * (1 - smooth((t - 215) / 85))
          : 1) *
        clamp((56 - depth) / 10) *
        (0.25 + 0.68 * l) *
        (0.5 + 0.56 * radiance);
      g.strokeStyle = l < 0.35 ? "#89ceff" : l > 0.86 ? "#ffcd97" : "#e5e8ff";
      g.lineWidth = min(2.4, 0.42 + s * 0.012 * k);
      let v = (running ? 0.028 * song.speed : 0.013 + 0.035 * approach) / depth;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (x + dx * F) * v + 0.38, y + (y + dy * F) * v + 0.4);
      g.stroke();
    }
    g.globalAlpha = 1;
    const spacing =
      scene === "Crystal Vault"
        ? 5.5
        : scene === "Neon Arcade"
          ? 7
          : scene === "Still Orbit"
            ? 9.9
            : 19;
    for (
      let u =
        far || scene === "Lanterns" ? 0 : floor((T + 37) / spacing) * spacing;
      u > T + 0.45;
      u -= spacing
    ) {
      if (u > T + 37) continue;
      let [x, y, s] = project(u),
        r = 2.9 * s;
      let alpha = smooth((37 - u + T) / 18) * smooth((u - T - 0.45) / 2) * 0.29;
      g.save();
      g.translate(x, y);
      g.rotate(
        scene === "Neon Arcade"
          ? 0
          : scene === "Crystal Vault"
            ? Math.PI / 8
            : u * 0.64 + clock * 0.13,
      );
      for (let j = 0; j < 3; j++) {
        g.globalAlpha = alpha * (j === 0 ? 0.85 : 0.38);
        g.lineWidth = max(0.6, r * (j === 1 ? 0.021 : 0.005));
        g.strokeStyle = j === 1 ? blue : gold;
        g.beginPath();
        if (scene === "Crystal Vault" || scene === "Neon Arcade") {
          let sides = scene === "Crystal Vault" ? 8 : 4;
          for (let n = 0; n <= sides; n++) {
            let a = (tau * n) / sides + Math.PI / 4;
            g.lineTo(r * cos(a) * (1 + j * 0.05), r * sin(a) * (1 + j * 0.05));
          }
        } else g.arc(0, 0, r * (1 + j * 0.05), j * 2, j * 2 + 4.66);
        g.stroke();
      }
      for (let j = 0; j < 36; j++) {
        let a = (j * tau) / 36;
        g.globalAlpha = alpha;
        g.fillStyle = "#ffeed0";
        g.fillRect(r * cos(a), r * sin(a), j % 3 ? 1 : 3, j % 3 ? 1 : 3);
      }
      g.restore();
    }
    targets = [];
    const labels = [];
    // Keep both trails and note highlights in the same camera projection.
    // The focus plane is reached on the audio onset, independent of flight speed.
    const strike = 3.65,
      cr = cos(roll),
      sr = sin(roll);
    function rail(u, l, j = 0, p = 0) {
      const a =
        song.twist * sin(u * 0.123 + phase) +
        0.27 * cos(u * 0.29) +
        (scene === "Infinite Helix" ? u * 0.17 : 0) +
        l * Math.PI +
        0.17 * j;
      const radius = (1.02 + 0.13 * cos(u * 0.39)) * (1 + j * 0.035);
      const [x, y, scale] = project(
        u,
        cos(a) * radius,
        sin(a) * radius + 0.29 - p * 0.047,
      );
      const depth = u - T;
      // Return to full perspective as the camera passes the focus plane.
      const weight = smooth((depth - 1.05) / 1.8) * smooth((14 - depth) / 7);
      if (!weight) return [x, y, scale];
      const screenX = cx - w / 2 + x * cr - y * sr,
        screenY = cy - h / 2 + x * sr + y * cr;
      const shiftX =
        weight * (w * 0.32 * Math.tanh(screenX / (w * 0.32)) - screenX);
      const shiftY =
        weight * (h * 0.265 * Math.tanh(screenY / (h * 0.265)) - screenY);
      return [
        x + shiftX * cr + shiftY * sr,
        y - shiftX * sr + shiftY * cr,
        scale,
      ];
    }
    for (let l of [1, 0]) {
      let col = l ? gold : blue,
        arr = l ? bass : mel;
      for (let j = -3; j <= 3; j++) {
        g.beginPath();
        for (let u = T + 34; u > T + 0.33; u -= 0.145) {
          let [x, y] = rail(u, l, j);
          g.lineTo(x, y);
        }
        g.strokeStyle = col;
        for (let k of j ? [1] : [14, 5, 1.65]) {
          g.globalAlpha =
            (j ? 0.145 : k === 14 ? 0.045 : k === 5 ? 0.13 : 0.82) *
            (0.55 + 0.62 * radiance);
          g.lineWidth = k;
          g.stroke();
        }
      }
      g.globalAlpha = 1;
      // A pair of soft pulses runs from the vanishing point toward the keyboard.
      if (intro.waiting)
        for (const [q, alpha] of [
          [smooth(intro.age / 3.5), idle * 0.32],
          [intro.launch, 0.55],
        ]) {
          const strength = sin(Math.PI * q) * alpha;
          if (strength > 0.001)
            for (let k = 0; k < 18; k++) {
              const u = T + 24 * pow(0.065, q) + k * 0.18;
              const [x, y] = rail(u, l);
              glow(g, x, y, 4 + F * 0.024, col, strength * (1 - k / 18) * 0.34);
            }
        }
      for (let i = arr.length - 1; i >= 0; i--) {
        const m = arr[i],
          age = T - m.z;
        const { u, z } = notePosition(m, T, strike);
        if (z <= 0.38 || z >= 32 || t >= m.release + tailSeconds) continue;
        let [x, y, s] = rail(u, l, 0, m.p - (l ? 50 : 69)),
          [rx, ry] = rail(u, l);
        const envelope = noteLight(m, t);
        const nearFade = smooth((z - 0.38) / 0.8);
        const light = envelope.light * nearFade,
          tail = envelope.tail * nearFade;
        const unit = min(w, h);
        const intensity = noteIntensity(m.power, gain);
        const r =
          min(11, unit * 0.024, max(2.4, 0.065 * min(s, F / strike))) *
          (0.62 + 0.52 * intensity);
        const fade = smooth((32 - z) / 14) * tail;
        g.globalAlpha = fade * (0.14 + 0.27 * intensity);
        g.strokeStyle = col;
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(rx, ry);
        g.stroke();
        glow(g, x, y, r * 4.6, col, 0.075 * fade + 0.42 * intensity * light);
        glow(g, x, y, r * 2.35, col, 0.23 * fade + 0.76 * intensity * light);
        g.globalAlpha = 0.38 * fade + 0.62 * intensity * light;
        dot(g, x, y, r * (0.58 + 0.21 * light), "#fff9ef");
        if (light > 0)
          glow(
            g,
            x,
            y,
            min(r * (5 + 3 * intensity), unit * 0.16),
            col,
            0.29 * light * intensity,
          );
        if (age >= 0 && age < 0.8 && (!intro.waiting || running)) {
          g.fillStyle = col;
          g.globalAlpha = 0.88 * intensity * (1 - age / 0.8) * tail;
          for (let k = 0; k < 12 + 56 * intensity; k++) {
            let a = k * 2.4,
              rr =
                min(unit * 0.17, (0.04 + age * 0.53) * s) *
                (0.45 + 0.53 * abs(sin(53 * k))) *
                (0.61 + 0.39 * intensity);
            g.fillRect(x + rr * cos(a), y + rr * sin(a), 1.9, 1.9);
          }
        }
        if (
          age > -0.92 &&
          age < 0.69 &&
          arr[i + 1]?.t !== m.t &&
          !labels.some(([a, b]) => abs(a - x) < 44 && abs(b - y) < 25)
        ) {
          labels.push([x, y]);
          g.save();
          g.translate(x, y);
          g.rotate(-roll);
          g.globalAlpha = smooth((age + 0.92) * 1.6) * smooth((0.69 - age) * 2);
          g.font = "600 13px system-ui";
          g.fillStyle = "#fff7e6";
          g.textAlign = "center";
          g.fillText(m.label, 0, -r - 11);
          g.restore();
        }
        if (tail > 0.22)
          targets.push({
            x: cx + x * cos(roll) - y * sin(roll),
            y: cy + x * sin(roll) + y * cos(roll),
            m,
          });
      }
    }
    g.restore();
    let sh = g.createRadialGradient(
      w / 2,
      h / 2,
      min(w, h) * 0.3,
      w / 2,
      h / 2,
      Math.hypot(w, h) * 0.52,
    );
    sh.addColorStop(0, "#02041100");
    sh.addColorStop(1, "#02030abc");
    g.fillStyle = sh;
    g.fillRect(0, 0, w, h);
  }
  const nameOf = (p) =>
    ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"][p % 12] +
    (Math.floor(p / 12) - 1);
  function sheet() {
    if (!w || !h) return;
    const reading =
      R.classList.contains("reading") && !R.classList.contains("focus");
    let str =
      '<defs><linearGradient id="elivory" x2="0" y2="1"><stop stop-color="#c5bcae"/><stop offset=".09" stop-color="#fffaf0"/><stop offset="1" stop-color="#e2dbcc"/></linearGradient><linearGradient id="elebony" x2="0" y2="1"><stop stop-color="#423a37"/><stop offset="1" stop-color="#090808"/></linearGradient></defs>';
    function txt(xx, y, v, c, size) {
      str +=
        '<text x="' +
        xx +
        '" y="' +
        y +
        '" text-anchor="middle" fill="' +
        c +
        '" font-size="' +
        size +
        '">' +
        v +
        "</text>";
    }
    function rect(xx, y, width, height, c, r = 2) {
      str +=
        '<rect x="' +
        xx +
        '" y="' +
        y +
        '" width="' +
        width +
        '" height="' +
        height +
        '" rx="' +
        r +
        '" fill="' +
        c +
        '"/>';
    }
    let active = new Map(),
      lights = new Map();
    for (let m of events) {
      let c = m.h === 2 ? gold : blue,
        on = t >= m.t && t < m.t + m.d;
      if (on) active.set(m.p, m.label);
      if (t >= m.t && t < m.release + tailSeconds) {
        const strength = (on ? 1 : 0.64) * noteLight(m, t).tail;
        if (strength > (lights.get(m.p)?.strength || 0))
          lights.set(m.p, { strength, c });
      }
    }
    if (reading) {
      let lo = w < 700 ? 33 : 21,
        hi = w < 700 ? 81 : 108,
        white = [],
        black = [];
      for (let p = lo; p <= hi; p++)
        if (semi.includes(p % 12)) white.push(p);
        else black.push([p, white.length]);
      let k = w / white.length;
      function keyLight(p, x, y, width, height) {
        const light = lights.get(p);
        if (!light) return;
        rect(
          x,
          y,
          width,
          height,
          light.c +
            Math.round(light.strength * 255)
              .toString(16)
              .padStart(2, "0"),
        );
      }
      rect(0, 0, w, 4, "#841e24", 0);
      white.forEach((p, j) => {
        rect(j * k + 0.55, 4, k - 1.1, 124, "url(#elivory)");
        keyLight(p, j * k + 0.55, 4, k - 1.1, 124);
        if (k > 13 && (p % 12 === 0 || active.has(p)))
          txt(
            (j + 0.5) * k,
            118,
            active.get(p) ?? nameOf(p),
            "#453a2c",
            Math.min(11, k * 0.63),
          );
      });
      for (let [p, j] of black) {
        rect((j - 0.3) * k, 4, k * 0.6, 77, "url(#elebony)");
        keyLight(p, (j - 0.3) * k, 4, k * 0.6, 77);
      }
      S.setAttribute("viewBox", "0 0 " + w + " 130");
      S.innerHTML = str;
    }
    out.value =
      (reading ? "" : song.chapters[section()][1] + "   ·   ") +
      ([...active.values()].join(" + ") || "—");
  }

  let frameIndex = -1;
  function wake() {
    if (!raf && !signal.aborted) raf = requestAnimationFrame(frame);
  }
  function frame(now) {
    raf = 0;
    const dt = stamp ? min(0.06, max(0, (now - stamp) / 1000)) : 0;
    stamp = now;
    running = !audio.paused && !audio.ended;
    const source = audio.currentTime;
    // Follow the media clock without transmitting small timestamp steps to the camera.
    if (
      !running ||
      !dt ||
      audio.seeking ||
      audio.readyState < 3 ||
      abs(source - t) > 0.12
    )
      t = source;
    else {
      const predicted = t + dt * audio.playbackRate;
      t = max(t, predicted + clamp(dt * 8) * (source - predicted));
    }
    animateIntro(dt);
    if (running || intro.waiting) clock += dt;
    if (frameIndex !== floor(t * 24)) {
      sheet();
      frameIndex = floor(t * 24);
    }
    paint();
    if (running || intro.waiting) wake();
  }
  function sync() {
    t = audio.currentTime;
    stamp = 0;
    frameIndex = -1;
    wake();
  }
  function mode() {
    finishIntro();
    if (!audio.currentTime && audio.paused) resetIntro();
    resize();
    sync();
  }
  configureRoute(track);
  for (const key of [
    "playing",
    "pause",
    "seeking",
    "seeked",
    "volumechange",
    "ended",
    "ratechange",
  ])
    audio.addEventListener(key, sync, { signal });
  C.addEventListener(
    "click",
    (e) => {
      const rect = C.getBoundingClientRect();
      const hit = targets.find(
        (p) =>
          Math.hypot(p.x - e.clientX + rect.left, p.y - e.clientY + rect.top) <
          20,
      );
      if (hit && !R.classList.contains("focus")) {
        audio.currentTime = hit.m.t;
        e.stopPropagation();
      }
    },
    { signal },
  );
  const observer = new ResizeObserver(() => resize(true));
  observer.observe(C);
  mode();
  return {
    mode,
    dispose() {
      controller.abort();
      observer.disconnect();
      cancelAnimationFrame(raf);
    },
  };
}
