/**
 * Real-Artwork SHIFT Showcase for the Start Screen.
 * Replaces CSS/SVG animations with authentic generated illustrations
 * and crisp static visual badges; clicking any scene opens the full SHIFT Codex page.
 */

export function renderShowcaseBoards(): string {
  const scenes: {
    id: "swap" | "slide" | "clash";
    image: string;
    badge: string;
    chip: string;
    alt: string;
  }[] = [
    {
      id: "swap",
      image: "./media/shift-swap-morph.jpg",
      badge: "A",
      chip: "♞ ⇄ ♝",
      alt: "SHIFT Swap and Square Morph on wooden chessboard",
    },
    {
      id: "slide",
      image: "./media/shift-slide-double.jpg",
      badge: "A · B",
      chip: "♜ → □",
      alt: "SHIFT Slide and Double swap on wooden chessboard",
    },
    {
      id: "clash",
      image: "./media/shift-simultaneous-clash.jpg",
      badge: "20",
      chip: "×2",
      alt: "Simultaneous Turn head-on collision clash on wooden chessboard",
    },
  ];

  return scenes
    .map(
      (scene) => `
        <div class="showcase-scene scene-${scene.id}" data-showcase-open="${scene.id}">
          <img class="showcase-photo" src="${scene.image}" alt="${scene.alt}" loading="${scene.id === "swap" ? "eager" : "lazy"}" decoding="async">
          <div class="showcase-photo-badges" aria-hidden="true">
            <span class="showcase-photo-key">${scene.badge}</span>
            <span class="showcase-photo-chip">${scene.chip}</span>
          </div>
        </div>
      `,
    )
    .join("");
}
