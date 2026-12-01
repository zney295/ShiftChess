type Direction = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";

const directions = [
  { key: "ArrowUp", button: 12, x: 0, y: -1 },
  { key: "ArrowDown", button: 13, x: 0, y: 1 },
  { key: "ArrowLeft", button: 14, x: -1, y: 0 },
  { key: "ArrowRight", button: 15, x: 1, y: 0 },
] as const;

const focusable = "button, input, select, textarea, summary, a[href], video[controls], [tabindex]";

function controls(root: HTMLElement) {
  return [...root.querySelectorAll<HTMLElement>(focusable)].filter((element) =>
    element.tabIndex >= 0 && !element.matches(":disabled") && !element.closest("[hidden], [inert]") &&
    element.getClientRects().length > 0 && getComputedStyle(element).visibility === "visible",
  );
}

function changeValue(element: HTMLElement, key: Direction) {
  if (key !== "ArrowLeft" && key !== "ArrowRight") return false;
  const step = key === "ArrowRight" ? 1 : -1;
  if (element instanceof HTMLSelectElement) {
    const previous = element.selectedIndex;
    element.selectedIndex = Math.max(0, Math.min(element.length - 1, previous + step));
    if (element.selectedIndex !== previous) element.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }
  if (element instanceof HTMLInputElement && element.type === "range") {
    if (step > 0) element.stepUp();
    else element.stepDown();
    element.dispatchEvent(new Event("input", { bubbles: true }));
    return true;
  }
  return false;
}

function moveFocus(root: HTMLElement, active: HTMLElement, direction: typeof directions[number]) {
  if (changeValue(active, direction.key)) return;
  const event = new KeyboardEvent("keydown", { key: direction.key, bubbles: true, cancelable: true });
  if (!active.dispatchEvent(event)) return;
  const center = (element: HTMLElement) => {
    const rect = element.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  };
  const origin = center(active);
  let bestDistance = Infinity;
  let next: HTMLElement | undefined;
  for (const element of controls(root)) {
    if (element === active) continue;
    const position = center(element);
    const x = position.x - origin.x;
    const y = position.y - origin.y;
    const along = x * direction.x + y * direction.y;
    if (along < 4) continue;
    const across = Math.abs(x * direction.y - y * direction.x);
    const distance = along + across * 3;
    // Keep DOM order when fractional layout gives equivalent choices slightly different scores.
    if (distance < bestDistance - 0.5) {
      bestDistance = distance;
      next = element;
    }
  }
  next?.focus();
}

export function bindGamepad(root: () => HTMLElement, back: () => void) {
  if (!navigator.getGamepads) return;
  let frame = 0;
  let previous: boolean[] = [];
  let lastDirection: Direction | undefined;
  let nextRepeat = 0;

  function poll(now: number) {
    frame = 0;
    if (document.hidden) return;
    let gamepads: ReturnType<Navigator["getGamepads"]>;
    try {
      gamepads = navigator.getGamepads();
    } catch {
      return;
    }
    const pad = gamepads.find((item) => item?.connected && item.mapping === "standard");
    if (!pad) {
      previous = [];
      lastDirection = undefined;
      return;
    }
    const pressed = pad.buttons.map((button) => button.pressed);
    const justPressed = (index: number) => pressed[index] && !previous[index];
    const direction = directions.find(({ button, x, y }) =>
      pressed[button] || pad.axes[0] * x + pad.axes[1] * y > 0.65,
    );
    if (direction || [0, 1, 4, 5].some(justPressed)) {
      document.documentElement.dataset.input = "gamepad";
    }
    if (justPressed(1)) {
      back();
    } else if (direction || [0, 4, 5].some(justPressed)) {
      const screen = root();
      const active = document.activeElement;
      if (!(active instanceof HTMLElement) || !screen.contains(active)) {
        controls(screen)[0]?.focus();
      } else if (justPressed(0)) {
        if (active instanceof HTMLVideoElement) {
          if (active.paused) void active.play().catch(() => {});
          else active.pause();
        } else active.click();
      } else if (justPressed(4) || justPressed(5)) {
        const items = controls(screen);
        const index = items.indexOf(active) + (justPressed(4) ? -1 : 1);
        items[(index + items.length) % items.length]?.focus();
      } else if (direction && (lastDirection !== direction.key || now >= nextRepeat)) {
        moveFocus(screen, active, direction);
        nextRepeat = now + (lastDirection === direction.key ? 140 : 330);
      }
    }
    lastDirection = direction?.key;
    previous = pressed;
    frame = requestAnimationFrame(poll);
  }

  function start() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(poll);
  }
  window.addEventListener("gamepadconnected", start);
  document.addEventListener("visibilitychange", start);
  document.addEventListener("pointerdown", () => { delete document.documentElement.dataset.input; });
  start();
}
