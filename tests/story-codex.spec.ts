import { expect, test } from "@playwright/test";

test("illustrated SHIFT pages, real HD trailer video, and story-to-game flow work end-to-end", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem(
      "shiftchess-preferences",
      JSON.stringify({ theme: "library", language: "vi" }),
    );
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");

  // 1. Start screen showcase uses real artwork images (not SVG animations)
  const swapImg = page.locator('#shift-showcase .scene-swap img.showcase-photo');
  await expect(swapImg).toBeVisible();
  await expect
    .poll(() => swapImg.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
    .toBe(true);

  // 2. Open SHIFT Codex & Intro Trailer screen
  await page.locator("#open-codex").click();
  await expect(page.locator("#codex-screen")).toBeVisible();
  const video = page.locator("#codex-trailer-video");
  await expect(video).toBeVisible();
  await expect(video.locator("source")).toHaveAttribute("src", "./media/shiftchess-intro.webm");
  await expect(page.locator(".codex-scene-thumb")).toHaveCount(6);

  // 3. Switch to Swap & Morph page (verify real artwork + real 3D capture loaded)
  await page.locator('[data-codex-tab="swap"]').click();
  const heroSwap = page.locator("#codex-body .codex-hero-figure img");
  const live3d = page.locator("#codex-body .codex-secondary-figure img");
  await expect(heroSwap).toBeVisible();
  await expect(live3d).toBeVisible();
  await expect
    .poll(() => heroSwap.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
    .toBe(true);
  await expect
    .poll(() => live3d.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
    .toBe(true);

  // 4. Switch to Slide & Double page, then Clash page
  await page.locator('[data-codex-tab="slide"]').click();
  await expect(page.locator('#codex-body [data-codex-launch="double"]')).toBeVisible();

  await page.locator('[data-codex-tab="clash"]').click();
  await expect(page.locator("#codex-body")).toContainText("Clash");

  // 5. Switch to Story Chronicle page -> open full story reader -> advance all 4 chapters into game!
  await page.locator('[data-codex-tab="story"]').click();
  await expect(page.locator(".codex-story-card")).toHaveCount(4);

  await page.locator("#codex-open-story").click();
  await expect(page.locator("#prologue-overlay")).toBeVisible();
  const prologueArt = page.locator("#prologue-art");
  await expect
    .poll(() => prologueArt.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
    .toBe(true);
  await expect(page.locator("#prologue-text")).toContainText("Valcourt");

  // Advance Chapter I -> II -> III -> IV -> Enter Mode Selection
  await page.locator("#prologue-action").click();
  await expect(page.locator("#prologue-text")).toContainText("Aurel Maren");
  await page.locator("#prologue-action").click();
  await page.locator("#prologue-action").click();
  await expect(page.locator("#prologue-numeral")).toHaveText("IV");
  await page.locator("#prologue-action").click();

  // Final chapter leads directly into the game mode screen
  await expect(page.locator("#prologue-overlay")).toBeHidden();
  await expect(page.locator("#mode-screen")).toBeVisible();

  // Go back to Codex and test 1-click launch into a Slide match directly from the SHIFT page!
  await page.locator("#mode-back").click();
  await page.locator("#open-codex").click();
  await page.locator('[data-codex-tab="slide"]').click();
  await page.locator('#codex-body [data-codex-launch="slide"]').click();
  await expect(page.locator("#briefing")).toBeVisible({ timeout: 20000 });
  await expect(page.locator("#briefing-title")).toContainText("Trượt ô");

  expect(errors).toEqual([]);
});
