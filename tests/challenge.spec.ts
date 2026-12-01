import { expect, test } from "@playwright/test";
import { clickMove } from "./board";

test("the lobby challenge plays a clash, a morph, and a queen capture on the 3D board", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("shiftchess-preferences", JSON.stringify({ quality: "low", muted: true }));
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Try SHIFT" }).click();
  await expect(page.locator("#match-board-mount canvas")).toBeVisible({ timeout: 20_000 });
  await expect(page.locator("#simultaneous-title")).toHaveText("1/2 · Intercept on d4");
  await expect(page.locator("#lock-b")).toHaveAttribute("data-locked", "true");
  await expect(page.locator("#captured-white")).toBeHidden();

  await clickMove(page, "d1", "d4");
  await expect(page.locator("#simultaneous-title")).toHaveText("2/2 · Take Black’s queen");
  await expect(page.locator("#log")).toContainText("CLASH: Rxr d4");
  await expect(page.locator("#log")).toContainText("SHIFT");
  await expect(page.locator('[data-square="g5"]')).toHaveAttribute("aria-label", "g5, White Bishop");
  await expect(page.locator("#shift-countdown")).toHaveText("Shift complete");

  await clickMove(page, "g5", "e7");
  await expect(page.getByRole("dialog", { name: "Challenge complete!" })).toBeVisible();
  await expect(page.locator("#log")).toContainText("Bxe7");
  await expect(page.locator("#result-rating")).toBeHidden();
  await page.getByRole("button", { name: "Play a full match" }).click();
  await expect(page.locator("#mode-screen")).toBeVisible();
  await expect(page.locator("#mode-profile-elo")).toHaveText("1200");
  await page.locator("#local-mode").click();
  await page.locator("#accept-shift").click();
  await expect(page.locator("#turn")).toHaveText("White to move");
  await expect(page.locator("#captured-white")).toHaveJSProperty("hidden", false);
});

test("the challenge offers clear retries on a compact touch board without WebGL", async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 320, height: 480 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  try {
    const page = await context.newPage();
    await page.addInitScript(() => {
      localStorage.setItem("shiftchess-preferences", JSON.stringify({ language: "vi", uiSize: "large", muted: true }));
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind: string, ...options: unknown[]) {
        return kind === "webgl" || kind === "webgl2" ? null : Reflect.apply(original, this, [kind, ...options]);
      } as typeof original;
    });
    await page.goto("/");
    await page.getByRole("button", { name: "Thử SHIFT" }).tap();
    const square = (name: string) => page.locator(`[data-square="${name}"]`);
    const tapMove = async (from: string, to: string) => {
      await square(from).tap();
      await square(to).tap();
    };
    await expect(page.locator("#board-grid")).toBeInViewport({ ratio: 1 });
    await expect(page.locator("#simultaneous-title")).toBeInViewport({ ratio: 1 });
    await expect(square("b1")).toHaveAttribute("data-shift", "A");

    await tapMove("b1", "c3");
    await expect(page.getByRole("dialog", { name: "Chưa đạt mục tiêu" })).toBeVisible();
    await expect(page.locator("#result-detail")).toContainText("Xe Trắng vào d4");
    await page.getByRole("button", { name: "Thử lại", exact: true }).tap();
    await expect(page.locator("#simultaneous-title")).toHaveText("1/2 · Chặn Xe Đen ở d4");

    await tapMove("d1", "d4");
    await expect(page.locator("#simultaneous-title")).toHaveText("2/2 · Bắt Hậu Đen");
    await tapMove("g5", "h4");
    await expect(page.getByRole("dialog", { name: "Chưa đạt mục tiêu" })).toBeVisible();
    await expect(page.locator("#result-detail")).toContainText("Tượng ở g5");
    await page.getByRole("button", { name: "Thử lại", exact: true }).tap();
    await tapMove("d1", "d4");
    await tapMove("g5", "e7");
    await expect(page.getByRole("dialog", { name: "Hoàn thành thử thách!" })).toBeVisible();
  } finally {
    await context.close();
  }
});
