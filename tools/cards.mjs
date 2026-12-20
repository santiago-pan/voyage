import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
const catalog = JSON.parse(
  await readFile(new URL("../src/catalog.json", import.meta.url)),
);
const base = process.env.VOYAGE_URL || "http://127.0.0.1:5187/";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1200, height: 627 } });
  const times = {
    "moonlight-sonata-1": 104,
    "the-light-you-left-on": 162,
    "clair-de-lune": 142,
  };
  for (const [index, item] of catalog.entries()) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(item.id))
      continue;
    const t =
      times[item.id] ??
      Math.round(item.duration * (0.24 + 0.055 * (index % 9)));
    await p.goto(base + "?journey=" + item.id + "&mode=score");
    await p.waitForFunction(
      () =>
        document.querySelector("audio")?.duration > 1 &&
        document.querySelector(".keys rect"),
    );
    await p.addStyleTag({
      content: `
.bar,.transport,.stage [role=status]{display:none!important}
.keys{height:112px!important}
.stage:before{content:"";position:absolute;inset:0;background:linear-gradient(100deg,rgba(4,5,21,.93),rgba(4,5,21,.62) 30%,transparent 56%)}
aside{position:absolute;top:64px;left:70px;color:#fff4e3;text-shadow:0 2px 15px #10102b;width:475px}
aside div{display:flex;align-items:center;font-size:24px;letter-spacing:9px;gap:14px;font-weight:600}
aside img{width:50px}
aside p{font:500 74px/.99 var(--serif);margin:38px 0 0;letter-spacing:-1.6px;text-wrap:balance}
aside em{display:block;font:italic 500 41px/1.1 var(--serif);margin-top:9px;}
aside small{display:block;font-size:25px;letter-spacing:.6px;margin-top:24px}
`,
    });
    await p.evaluate(
      async ({ item, t }) => {
        const m = document.querySelector("audio");
        m.pause();
        m.currentTime = t;
        const panel = document.createElement("aside");
        panel.innerHTML =
          '<div><img src="/mark.svg">VOYAGE</div><p></p><em></em><small></small>';
        const [main, ...detail] = item.title.split(", ");
        panel.querySelector("p").textContent = main.replaceAll("-", "‑");
        panel.querySelector("em").textContent = detail.join(", ");
        panel.querySelector("small").textContent = item.composer;
        panel.querySelector("em").style.color = item.colors[0];
        document.querySelector(".stage").append(panel);
        await panel.querySelector("img").decode();
        await document.fonts.ready;
        const title = panel.querySelector("p");
        for (
          let size = 74;
          size > 49 && (title.offsetHeight > 150 || title.scrollWidth > 475);
          size -= 2
        )
          title.style.fontSize = size + "px";
      },
      { item, t },
    );
    await p.waitForFunction(() => !document.querySelector("audio").seeking);
    await p.waitForTimeout(280);
    await p.screenshot({
      path: "public/share/" + item.id + ".jpg",
      quality: 94,
    });
    console.log(item.id, t);
  }
} finally {
  await browser.close();
}
