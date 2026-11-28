import { chromium } from "@playwright/test";
import { createServer } from "vite";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OUT_CLASH = path.join(ROOT, "public", "media", "shift-simultaneous-clash.jpg");
const PORT = 48691;

const server = await createServer({
  root: ROOT,
  server: { host: "127.0.0.1", port: PORT, strictPort: true },
  logLevel: "silent",
});
await server.listen();

try {
  const baseUrl = `http://127.0.0.1:${PORT}`;
  const browser = await chromium.launch({
    headless: true,
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    reducedMotion: "no-preference",
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.error("PAGEERROR:", e));
  page.on("console", (m) => { if (m.type() === "error") console.error("CONSOLE:", m.text()); });
  await page.goto(baseUrl);
  await page.addScriptTag({ type: "module", url: `${baseUrl}/scripts/clash-scene.ts` });
  await page.waitForFunction(() => typeof window.__renderClash === "function", null, { timeout: 25000 });
  const dataUrl = await page.evaluate(() => window.__renderClash());
  const b64 = dataUrl.replace(/^data:image\/jpeg;base64,/, "");
  fs.writeFileSync(OUT_CLASH, Buffer.from(b64, "base64"));
  console.log("Captured authentic 3D Clash tabletop photograph:", OUT_CLASH);
  await browser.close();
} finally {
  await server.close();
}
