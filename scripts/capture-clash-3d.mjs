import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { writeFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const html = `<!doctype html><meta charset="utf-8"><title>ShiftChess 3D art</title>
  <style>
    @font-face { font-family: "Bricolage Grotesque"; font-weight: 600 800;
      src: url("/src/assets/bricolage-latin.woff2") format("woff2"); }
    :root, body { margin: 0; overflow: hidden; background: #edf3fa; }
    #board { width: 100vw; height: 100vh; }
    canvas { display: block; }
  </style>
  <div id="board"></div><script type="module" src="/scripts/clash-scene.ts"></script>`;

const server = await createServer({
  root,
  server: { host: "127.0.0.1", port: 48691, strictPort: true },
  logLevel: "error",
  plugins: [{
    name: "shiftchess-art",
    configureServer(app) {
      app.middlewares.use("/capture-art", (_request, response) => {
        response.setHeader("Content-Type", "text/html; charset=utf-8");
        response.end(html);
      });
    },
  }],
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({
    headless: true,
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
  page.on("pageerror", (error) => console.error(error.stack));
  page.on("console", (message) => {
    if (message.type() === "error") console.error(message.text());
  });
  await page.goto("http://127.0.0.1:48691/capture-art");
  await page.waitForFunction(() => window.shiftchessCapture);
  await page.evaluate(() => document.fonts.load('800 80px "Bricolage Grotesque"', "ShiftChess"));
  const png = (buffer) => `data:image/png;base64,${buffer.toString("base64")}`;
  const board = page.locator("#board canvas");
  const buffer = (dataUrl) => Buffer.from(dataUrl.split(",")[1], "base64");
  const save = async (relative, data) => {
    await writeFile(path.join(root, relative), data);
    console.log(relative);
  };
  const still = async (kind, options) => {
    await page.evaluate((kind) => window.shiftchessCapture.showBoard(kind), kind);
    return board.screenshot(options);
  };
  const compose = async (kind, frames) =>
    buffer(await page.evaluate(({ kind, frames }) => window.shiftchessCapture.compose(kind, frames), { kind, frames }));

  await save("public/media/story-01-valcourt-workshop.jpg", await compose("story1"));
  await save("public/media/story-02-clockwork-table.jpg", await compose("story2"));
  await save("public/media/story-03-library-park-legacy.jpg", await compose("story3"));
  await save("public/media/shift-simultaneous-clash.jpg", await compose("clash"));
  await save("public/media/shift-live-3d.png", await still("live"));
  const swap = png(await still("swap"));
  await save("public/media/shift-swap-morph.jpg", await compose("morph", [swap]));
  const slide = png(await still("slide"));
  const double = png(await still("double"));
  await save("public/media/shift-slide-double.jpg", await compose("slide", [slide, double]));
  const hero = png(await still("hero"));
  await save("src/assets/board-preview.jpg", await board.screenshot({ type: "jpeg", quality: 89 }));
  await save("public/social-preview.jpg", await compose("social", [hero]));
  for (const [size, file] of [[32, "favicon"], [192, "icon-192"], [512, "icon-512"]]) {
    const data = await page.evaluate((size) => window.shiftchessCapture.icon(size), size);
    await save(`public/${file}.png`, buffer(data));
  }
  for (const kind of ["swap", "slide", "clash"]) {
    const data = await page.evaluate((kind) => window.shiftchessCapture.showcase(kind), kind);
    await save(`public/media/showcase-${kind}.png`, buffer(data));
  }
} finally {
  await browser?.close();
  await server.close();
}
