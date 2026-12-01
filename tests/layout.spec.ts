import { expect, test, type Page } from "@playwright/test";
import { boardPoint, clickMove } from "./board";

async function fitsScreen(page: Page, selectors: string[]) {
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  const { width, height } = page.viewportSize()!;
  for (const selector of selectors) {
    const bounds = await page.locator(selector).boundingBox();
    expect(bounds, selector).not.toBeNull();
    expect(bounds!.x, selector).toBeGreaterThanOrEqual(0);
    expect(bounds!.y, selector).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width, selector).toBeLessThanOrEqual(width + 1);
    expect(bounds!.y + bounds!.height, selector).toBeLessThanOrEqual(
      height + 1,
    );
  }
  expect(
    await page.evaluate(() => ({
      width: document.scrollingElement!.scrollWidth,
      height: document.scrollingElement!.scrollHeight,
    })),
  ).toEqual({ width, height });
}

async function switchLanguage(page: Page, language: "en" | "vi", entrance = "#play-settings") {
  await page.locator(entrance).click();
  await page.locator('[data-settings="play"]').click();
  await page.locator("#language").selectOption(language);
  await page.keyboard.press("Escape");
}

test("touch play uses the bottom toolbar, confirms taps on release, and accepts a close miss", async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 320, height: 480 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  try {
    const page = await context.newPage();
    await page.addInitScript(() => {
      Object.defineProperty(document, "fullscreenEnabled", { value: false });
      localStorage.setItem("shiftchess-preferences", JSON.stringify({
        uiSize: "large", localFlip: false, theme: "park", quality: "low", muted: true,
      }));
    });
    await page.goto("/");
    for (const selector of ["#start", "#local-mode", "#accept-shift"]) await page.locator(selector).tap();
    await expect(page.locator("#board-focus")).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("#play-settings")).toBeHidden();
    await fitsScreen(page, [".board-tools", "#viewport canvas", "#shift-countdown", "#white-player"]);
    const dock = (await page.locator(".board-tools").boundingBox())!;
    const nearPlayer = (await page.locator("#white-player").boundingBox())!;
    expect(dock.y).toBeGreaterThan(nearPlayer.y + nearPlayer.height);
    for (const button of await page.locator(".board-tools button:visible").all()) {
      const bounds = (await button.boundingBox())!;
      expect(bounds.height).toBeGreaterThanOrEqual(48);
      expect(bounds.width).toBeGreaterThanOrEqual(48);
    }

    const input = await context.newCDPSession(page);
    const begin = (position: { x: number; y: number }) =>
      input.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [position] });
    const finish = (type: "touchEnd" | "touchCancel" = "touchEnd") =>
      input.send("Input.dispatchTouchEvent", { type, touchPoints: [] });

    await begin(await boardPoint(page, "e2", { height: 0.66 }));
    await expect(page.locator("#piece")).toHaveValue("");
    await finish();
    await expect(page.locator("#piece")).toHaveValue("e2");

    await begin(await boardPoint(page, "e4"));
    await expect(page.locator("#log li")).toHaveCount(0);
    await finish("touchCancel");
    await expect(page.locator("#piece")).toHaveValue("e2");
    await expect(page.locator("#log li")).toHaveCount(0);

    await begin(await boardPoint(page, "e4"));
    const outside = await boardPoint(page, "f4");
    await input.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [outside] });
    await finish();
    await expect(page.locator("#log li")).toHaveCount(0);

    await begin(await boardPoint(page, "e4", { offsetX: 0.58 }));
    await finish();
    await expect(page.locator("#log li")).toHaveCount(1);
    await expect(page.locator("#turn")).toHaveText("Black to move");

    const destination = await boardPoint(page, "e5");
    await begin(await boardPoint(page, "e7", { height: 0.66 }));
    await input.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [destination] });
    await finish();
    await expect(page.locator("#log li")).toHaveCount(2);
    await expect(page.locator("#turn")).toHaveText("White to move");
    await expect(page.locator("#piece")).toBeEnabled();

    await page.locator(".coordinates-link").tap();
    await expect(page.locator("#moves-dialog")).toBeVisible();
    await page.locator("#moves-dialog [data-close]").tap();
    await expect(page.locator("#moves-dialog")).toBeHidden();
    await page.locator("#menu").tap();
    await page.locator("#settings").tap();
    await expect(page.locator("#preferences-dialog")).toBeVisible();
    await page.locator("#preferences-dialog [data-close]").tap();
    await expect(page.locator("#preferences-dialog")).toBeHidden();
    await page.locator("#menu-dialog .close-button").tap();
    await expect(page.locator("#menu-dialog")).toBeHidden();
    await page.setViewportSize({ width: 667, height: 375 });
    await fitsScreen(page, [".board-tools", "#viewport canvas", "#shift-countdown", "#white-player", "#black-player"]);
    const landscapeBoard = (await page.locator("#match-board-mount").boundingBox())!;
    const farPlayer = (await page.locator("#black-player").boundingBox())!;
    expect(farPlayer.x + farPlayer.width).toBeLessThan(landscapeBoard.x);
    expect(landscapeBoard.height).toBeGreaterThan(280);
  } finally {
    await context.close();
  }
});

test("click, drag, and 2D switch work across languages", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 600 });
  await page.addInitScript(() => {
    if (!localStorage.getItem("shiftchess-preferences")) {
      localStorage.setItem("shiftchess-preferences", JSON.stringify({
        quality: "low", muted: true,
      }));
    }
  });
  await page.goto("/");
  await fitsScreen(page, ["#start", "#start-settings"]);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(
    page.getByRole("button", { name: "Start", exact: true }),
  ).toBeVisible();
  await switchLanguage(page, "vi", "#start-settings");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "vi");
  await expect(page.locator("#viewport canvas")).toBeVisible();
  await page.getByRole("button", { name: "Bắt đầu", exact: true }).click();
  await page.locator("#local-mode").click();
  await expect(page.locator("#briefing")).toBeVisible();
  await page.locator("#accept-shift").click();
  await expect(page.locator("#turn")).toHaveText("Lượt Trắng");
  await expect(page.locator("#piece")).toBeEnabled();
  const [head, e4] = await Promise.all([
    boardPoint(page, "e2", { height: 0.73 }), boardPoint(page, "e4"),
  ]);
  await page.mouse.move(head.x, head.y);
  await page.mouse.down();
  await expect(page.locator("#piece")).toHaveValue("e2");
  await page.mouse.up();
  await page.mouse.click(e4.x, e4.y);
  await expect(page.locator("#turn")).toHaveText("Lượt Đen");
  const [e7, e5, blocked] = await Promise.all([
    boardPoint(page, "e7", { height: 0.45 }), boardPoint(page, "e5"), boardPoint(page, "e4"),
  ]);
  await page.mouse.move(e7.x, e7.y);
  await page.mouse.down();
  await expect(page.locator("#piece")).toHaveValue("e7");
  await page.mouse.move(blocked.x, blocked.y, { steps: 2 });
  await page.mouse.up(); // Illegal drop returns the pawn to e7.
  await expect(page.locator("#piece")).toHaveValue("e7");
  await expect(page.locator("#turn")).toHaveText("Lượt Đen");
  await page.mouse.move(e7.x, e7.y);
  await page.mouse.down();
  await page.mouse.move(e5.x, e5.y, { steps: 2 });
  await page.mouse.up();
  await expect(page.locator("#turn")).toHaveText("Lượt Trắng");
  await page.locator("#play-settings").click();
  await page.locator('[data-settings="visual"]').click();
  await page.locator("#view").selectOption("2d");
  await page.keyboard.press("Escape");
  await expect(page.locator("canvas")).toHaveAttribute("data-flat-side", "w");
  await switchLanguage(page, "en");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("#turn")).toHaveText("White to move");
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
  await page.keyboard.press("f");
  await expect(page.locator("#play-fullscreen")).toHaveAccessibleName("Fullscreen");
});

test("compact viewports keep HUD, board, coordinate dialog, and start screen in frame", async ({ page }) => {
  const desktop = { width: 1280, height: 720 };
  const compact = [
    { width: 360, height: 640 },
    { width: 320, height: 480 },
    { width: 667, height: 375 },
  ];
  await page.setViewportSize(desktop);
  await page.addInitScript(() => {
    localStorage.setItem("shiftchess-preferences", JSON.stringify({
      boardView: "2d", quality: "low", muted: true,
    }));
  });
  await page.goto("/");
  await page.locator("#start").click();
  await expect(page.locator("#mode-screen")).toBeVisible();
  for (const viewport of compact) {
    await page.setViewportSize(viewport);
    await fitsScreen(page, ["#mode-title", "#local-mode", "#mode-back"]);
  }
  await page.setViewportSize(desktop);
  await page.locator("#local-mode").click();
  await page.locator("#accept-shift").click();
  await expect(page.locator("#shift-heading")).toHaveText(/SHIFT/);
  const focusToggle = page.locator("#board-focus");
  await expect(focusToggle).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".match-moves")).toBeHidden();
  await focusToggle.click();
  await expect(focusToggle).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".match-moves")).toBeVisible();
  await focusToggle.click();
  await expect(focusToggle).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("f");
  await expect(page.locator("#play-fullscreen")).toHaveAccessibleName("Fullscreen");

  for (const viewport of compact) {
    await page.setViewportSize(viewport);
    await fitsScreen(page, [
      "#viewport canvas",
      "#play-settings",
      "#play-fullscreen",
      "#board-focus",
      "#white-player",
      "#black-player",
      "#shift-pips",
      "#shift-countdown",
      ".history-link",
    ]);
  }
  await page.keyboard.press("g");
  await fitsScreen(page, [
    "#moves-dialog",
    "#piece",
    "#target",
    "#confirm-move",
  ]);
  await page.locator("#piece").selectOption("g1");
  await page.locator("#target").selectOption("f3");
  await page.getByRole("button", { name: "Move", exact: true }).click();
  await expect(page.locator("#turn")).toHaveText("Black to move");
  await expect(page.locator("#moves-dialog")).toBeHidden();
  await expect(page.locator("#viewport canvas")).toHaveAttribute("data-flat-side", "b");
  await clickMove(page, "g8", "f6");
  await expect(page.locator("#turn")).toHaveText("White to move");

  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Return to main menu" }).click();
  await page.locator("#leave").click();
  await expect(page.locator("#viewport canvas")).toBeVisible();
  await expect(page.locator("#play-screen")).toBeHidden();
  await page.setViewportSize(desktop);
  await fitsScreen(page, ["#start", "#start-settings"]);
  await page.setViewportSize({ width: 320, height: 480 });
  await fitsScreen(page, ["#start", "#start-settings", "#try-shift", "#start-guide"]);
  const trial = (await page.locator("#try-shift").boundingBox())!;
  const guide = (await page.locator("#start-guide").boundingBox())!;
  expect(guide.y).toBe(trial.y);
  expect(guide.height).toBe(trial.height);
});

test("local flips keep the 3D camera and coordinates in sync when changing themes", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 560 });
  await page.addInitScript(() => {
    Object.defineProperty(document, "fullscreenEnabled", { value: false });
    localStorage.setItem("shiftchess-preferences", JSON.stringify({
      theme: "park", localFlip: true, quality: "low", muted: true,
    }));
  });
  await page.clock.install();
  await page.goto("/");
  for (const selector of ["#start", "#local-mode", "#accept-shift"]) await page.locator(selector).click();

  const app = page.locator("#app");
  const canvas = page.locator("#viewport canvas");
  const picker = page.locator("#piece");
  const theme = page.locator("#board-theme");
  const expectFacing = async (side: "w" | "b") => {
    await expect(app).toHaveAttribute("data-facing", side);
    await expect(canvas).toHaveAttribute("data-coordinate-side", side);
    const [x, , z] = JSON.parse((await canvas.getAttribute("data-camera-position"))!);
    expect(Math.abs(x)).toBeLessThan(0.01);
    expect(Math.sign(z)).toBe(side === "w" ? 1 : -1);
    const near = await page.locator(side === "w" ? "#white-player" : "#black-player").boundingBox();
    const far = await page.locator(side === "w" ? "#black-player" : "#white-player").boundingBox();
    expect(near!.y).toBeGreaterThan(far!.y);
  };

  await expect(picker).toBeEnabled();
  await clickMove(page, "e2", "e4");
  await expect(page.locator("#turn")).toHaveText("Black to move");
  await expectFacing("b");
  await page.locator("#play-settings").click();
  await page.locator('[data-settings="play"]').click();
  await theme.selectOption("library");
  await expect(app).toHaveAttribute("data-setting", "library");
  await page.keyboard.press("Escape");
  await expectFacing("b");

  await page.locator("#menu").click();
  await page.locator("#settings").click();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 3_000));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.clock.fastForward(31_000);
  await expect(picker).toBeDisabled();
  await theme.selectOption("park");
  await expect(app).toHaveAttribute("data-setting", "park");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.resume();
  await expect(picker).toBeEnabled();
  await expect(page.locator("#log li")).toHaveCount(2);
  await expectFacing("w");
});
