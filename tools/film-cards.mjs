// Renders the 1200 × 627 link preview card of each Cinema film to public/share/film-<slug>.jpg,
// from its cover in public/art, in the style of the journey cards (tools/cards.mjs).
// Run the dev server first. Usage: node tools/film-cards.mjs [slug...]
import { chromium } from "playwright";
import { films } from "./films.mjs";
const base = process.env.VOYAGE_URL || "http://127.0.0.1:5187/";
const browser = await chromium.launch({ channel: "chrome", args: ["--mute-audio"] });
try {
  const p = await browser.newPage({ viewport: { width: 1200, height: 627 } });
  for (const film of films) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(film.slug)) continue;
    // The site's own page supplies the fonts and the --serif variable.
    await p.goto(base + "?page=cinema");
    await p.evaluate(async (film) => {
      document.body.innerHTML = `<div class="card"><aside><div><img src="/mark.svg">VOYAGE</div><p></p><em></em><small></small></aside></div>`;
      const style = document.createElement("style");
      style.textContent = `
body{margin:0;background:#04050f}
.card{position:fixed;inset:0;overflow:hidden;background:url(/art/${film.art}.jpg) center/cover}
.card:before{content:"";position:absolute;inset:0;background:linear-gradient(100deg,rgba(4,5,21,.93),rgba(4,5,21,.7) 36%,transparent 64%)}
aside{position:absolute;top:64px;left:70px;color:#fff4e3;text-shadow:0 2px 15px #10102b;width:500px}
aside div{display:flex;align-items:center;font-size:24px;letter-spacing:9px;gap:14px;font-weight:600}
aside img{width:50px}
aside p{font:500 74px/.99 var(--serif);margin:38px 0 0;letter-spacing:-1.6px;text-wrap:balance}
aside em{display:block;font:italic 500 38px/1.12 var(--serif);margin-top:16px;color:#ccdcff;text-wrap:balance}
aside small{display:block;font-size:21px;letter-spacing:.5px;margin-top:26px;opacity:.92;white-space:nowrap}`;
      document.head.append(style);
      const panel = document.querySelector("aside");
      panel.querySelector("p").textContent = film.scene;
      panel.querySelector("em").textContent = film.line;
      panel.querySelector("small").textContent = film.song;
      await panel.querySelector("img").decode();
      const art = new Image();
      art.src = "/art/" + film.art + ".jpg";
      await art.decode();
      await document.fonts.ready;
      const title = panel.querySelector("p");
      for (let size = 74; size > 49 && (title.offsetHeight > 150 || title.scrollWidth > 500); size -= 2)
        title.style.fontSize = size + "px";
    }, film);
    await p.waitForTimeout(200);
    await p.screenshot({ path: "public/share/film-" + film.slug + ".jpg", quality: 92 });
    console.log(film.slug);
  }
} finally {
  await browser.close();
}
