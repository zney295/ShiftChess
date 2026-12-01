import type { Locale } from "./copy";
import { icons } from "./icons";
import { SHIFT_PAGES, STORY_CHAPTERS, TRAILER_SCENES, TRAILER_STARTS, type ShiftPage } from "./story-data";

export type CodexPageId = ShiftPage["id"] | "story";

function esc(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function renderShiftCodexShell(): string {
  return `
    <div class="codex-shell">
      <header class="codex-header">
        <div class="codex-header-left">
          <button id="codex-back" class="back-button" type="button">
            <span class="back-arrow" aria-hidden="true">←</span>
            <span id="codex-back-label" data-copy="back"></span>
          </button>
          <div>
            <h1 id="codex-title" data-copy="codexTitle"></h1>
            <p class="codex-subtitle muted" data-copy="codexSubtitle"></p>
          </div>
        </div>
        <div id="codex-header-actions" class="codex-header-actions">
          <button id="codex-open-story" class="secondary-button" type="button" data-copy="codexReadStory"></button>
          <button id="codex-play-now" class="primary" type="button" data-copy="start"></button>
        </div>
      </header>

      <nav id="codex-tabs" class="codex-tabs" role="tablist" aria-label="SHIFT">
        <button type="button" class="codex-tab" role="tab" data-codex-tab="overview" aria-selected="true"></button>
        <button type="button" class="codex-tab" role="tab" data-codex-tab="swap" aria-selected="false"></button>
        <button type="button" class="codex-tab" role="tab" data-codex-tab="slide" aria-selected="false"></button>
        <button type="button" class="codex-tab" role="tab" data-codex-tab="clash" aria-selected="false"></button>
        <button type="button" class="codex-tab" role="tab" data-codex-tab="story" aria-selected="false"></button>
      </nav>

      <div id="codex-body" class="codex-body" role="tabpanel"></div>
    </div>
  `;
}

export function syncCodexTabLabels(container: HTMLElement, lang: Locale, active: CodexPageId) {
  const labels: Record<CodexPageId, string> = {
    overview: SHIFT_PAGES[0].tabLabel[lang],
    swap: SHIFT_PAGES[1].tabLabel[lang],
    slide: SHIFT_PAGES[2].tabLabel[lang],
    clash: SHIFT_PAGES[3].tabLabel[lang],
    story: lang === "vi" ? "Cốt truyện" : "Story",
  };
  for (const tab of container.querySelectorAll<HTMLButtonElement>("[data-codex-tab]")) {
    const id = tab.dataset.codexTab as CodexPageId;
    tab.id = `codex-tab-${id}`;
    tab.textContent = labels[id];
    tab.setAttribute("aria-selected", String(id === active));
    tab.setAttribute("aria-controls", "codex-body");
    tab.tabIndex = id === active ? 0 : -1;
  }
}

export function renderShiftCodexPage(pageId: CodexPageId, lang: Locale, allowLaunch: boolean): string {
  if (pageId === "story") {
    const readFullLabel = lang === "vi" ? "Đọc từng chương toàn màn hình" : "Open full story reader";
    const playLabel = lang === "vi" ? "Chọn chế độ chơi →" : "Choose game mode →";
    const chaptersHtml = STORY_CHAPTERS.map((ch, idx) => `
      <article class="codex-story-card">
        <figure class="codex-story-figure">
          <img src="${esc(ch.image)}" alt="${esc(ch.title[lang])}" loading="lazy">
          <span class="codex-figure-badge">${esc(ch.numeral)} · ${esc(ch.location[lang])}</span>
        </figure>
        <div class="codex-story-copy">
          <h2>${esc(ch.title[lang])}</h2>
          <p class="codex-story-lead">${esc(ch.lead[lang])}</p>
          <p>${esc(ch.paragraphs[lang][0])}</p>
          <p>${esc(ch.paragraphs[lang][1])}</p>
          <blockquote class="codex-note">
            <span>${esc(ch.note[lang])}</span>
            <cite>— Aurel Maren</cite>
          </blockquote>
          <div class="codex-card-actions">
            <button type="button" class="secondary-button" data-codex-chapter-read="${idx}">${esc(lang === "vi" ? "Xem chương này" : "Read chapter")}</button>
            ${allowLaunch ? `<button type="button" class="primary" data-codex-launch="${esc(ch.launchEffect)}">${esc(ch.launchCta[lang])} →</button>` : ""}
          </div>
        </div>
      </article>
    `).join("");

    return `
      <div class="codex-story-intro">
        <div>
          <h2>${esc(lang === "vi" ? "Biên niên sử Valcourt" : "The Valcourt Chronicle")}</h2>
        </div>
        <div class="codex-story-intro-actions">
          <button type="button" class="secondary-button" data-codex-chapter-read="0">${esc(readFullLabel)}</button>
          ${allowLaunch ? `<button type="button" class="primary" data-codex-goto-mode="true">${esc(playLabel)}</button>` : ""}
        </div>
      </div>
      <div class="codex-story-grid">${chaptersHtml}</div>
    `;
  }

  const page = SHIFT_PAGES.find((p) => p.id === pageId) ?? SHIFT_PAGES[0];
  const ruleIcons = page.id === "slide"
    ? [icons.slideArrow, icons.shiftGrid, icons.shield]
    : page.id === "clash"
      ? [icons.clashBurst, icons.history, icons.shield]
      : [icons.swapArrows, icons.shiftGrid, icons.shield];
  const rulesHtml = page.rules[lang].map((rule, i) =>
    `<li><span class="rule-icon">${ruleIcons[i % ruleIcons.length]}</span><span>${esc(rule)}</span></li>`,
  ).join("");

  const videoBlock = page.video
    ? `
      <section class="codex-trailer-block">
        <div class="codex-trailer-head">
          <h2>${esc(lang === "vi" ? "Video giới thiệu" : "Introduction trailer")}</h2>
        </div>
        <div class="codex-video-frame">
          <video id="codex-trailer-video" controls playsinline preload="metadata" poster="${esc(page.poster ?? page.image)}">
            <source src="${esc(page.video)}" type="video/webm">
            <track kind="subtitles" srclang="vi" label="Tiếng Việt" src="./media/shiftchess-intro-vi.vtt"${lang === "vi" ? " default" : ""}>
          </video>
        </div>
        <div class="codex-scene-strip" aria-label="${esc(lang === "vi" ? "Các phân cảnh video" : "Trailer scenes")}">
          ${TRAILER_SCENES.map((scene, idx) => `
            <button type="button" class="codex-scene-thumb" data-trailer-seek="${TRAILER_STARTS[idx]}"${idx === 0 ? ' aria-current="true"' : ""}>
              <img src="${esc(scene.image)}" alt="" loading="lazy">
              <span><strong>${esc(scene.tag[lang])}</strong><em>${esc(scene.headline[lang])}</em></span>
            </button>
          `).join("")}
        </div>
      </section>
    `
    : "";

  const secondaryMedia = page.secondaryImage
    ? `
      <figure class="codex-secondary-figure">
        <img src="${esc(page.secondaryImage)}" alt="${esc(lang === "vi" ? "Ảnh chụp bàn cờ 3D trong ván đấu thực tế" : "Actual 3D board capture during an active SHIFT")}" loading="lazy">
        <figcaption>${esc(lang === "vi" ? "Ảnh chụp trực tiếp bàn cờ 3D khi cặp ô A báo trước ở nước 18 và vào lượt đi cùng lúc." : "Live 3D board capture when pair A locks in at ply 18 and enters Simultaneous Turn.")}</figcaption>
      </figure>
    `
    : "";

  const extraDoubleButton = page.id === "slide"
    ? `<button type="button" class="secondary-button" data-codex-launch="double">${esc(lang === "vi" ? "Thử chế độ Đổi kép (Double) →" : "Try Double SHIFT →")}</button>`
    : "";

  return `
    ${videoBlock}
    <section class="codex-feature-grid" data-codex-effect="${esc(page.id)}">
      <div class="codex-media-col">
        <figure class="codex-hero-figure">
          <img src="${esc(page.image)}" alt="${esc(page.title[lang])}">
        </figure>
        ${secondaryMedia}
      </div>
      <div class="codex-info-col">
        <h2>${esc(page.title[lang])}</h2>
        <p class="codex-lead">${esc(page.subtitle[lang])}</p>
        <p class="codex-summary">${esc(page.summary[lang])}</p>
        <ul class="codex-rule-list">${rulesHtml}</ul>
        <div class="codex-example-box">
          <strong>${esc(page.exampleTitle[lang])}</strong>
          <p>${esc(page.exampleBody[lang])}</p>
        </div>
        ${allowLaunch ? `<div class="codex-cta-row">
          <button type="button" class="primary" data-codex-launch="${esc(page.launchEffect)}">${esc(page.cta[lang])} →</button>
          ${extraDoubleButton}
          <button type="button" class="ghost-button" data-codex-goto-mode="true">${esc(lang === "vi" ? "Chọn chế độ 2P / Online" : "Pick 2P / Online mode")}</button>
        </div>` : ""}
      </div>
    </section>
  `;
}
