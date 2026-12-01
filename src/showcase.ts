export function renderShowcaseBoards(): string {
  return ["swap", "slide", "clash"]
    .map(
      (id) => `<div class="showcase-scene scene-${id}" aria-hidden="true"><img class="showcase-photo" src="./media/showcase-${id}.png" width="240" height="120" alt="" decoding="async"></div>`,
    )
    .join("");
}
