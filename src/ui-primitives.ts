export function bindRovingTablist<T extends HTMLElement>(
  tabs: T[],
  onSelect: (tab: T) => void,
) {
  const activate = (target: T, focus = false) => {
    for (const tab of tabs) {
      const selected = tab === target;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
    }
    onSelect(target);
    if (focus) target.focus();
  };

  tabs.forEach((tab, index) => {
    const selected = tab.getAttribute("aria-selected") === "true";
    tab.tabIndex = selected ? 0 : -1;
    tab.addEventListener("click", () => activate(tab, false));
    tab.addEventListener("keydown", (event) => {
      const last = tabs.length - 1;
      const map: Record<string, number | undefined> = {
        ArrowLeft: index === 0 ? last : index - 1,
        ArrowRight: index === last ? 0 : index + 1,
        Home: 0,
        End: last,
      };
      const nextIndex = map[event.key];
      if (nextIndex === undefined) return;
      event.preventDefault();
      activate(tabs[nextIndex], true);
    });
  });

  return { activate };
}

export class DialogStack {
  private stack: HTMLDialogElement[] = [];
  private readonly invokers = new Map<HTMLDialogElement, HTMLElement>();

  get top() {
    for (let i = this.stack.length - 1; i >= 0; i--) {
      if (this.stack[i].open) return this.stack[i];
    }
  }

  get entrance() {
    const first = this.stack.find((dialog) => dialog.open);
    return first && this.invokers.get(first);
  }

  add(dialog: HTMLDialogElement, dismissOnBackdrop: boolean) {
    dialog.addEventListener("close", () => {
      if (dialog.open) return;
      const invoker = this.invokers.get(dialog);
      this.invokers.delete(dialog);
      this.refresh();
      const top = this.top;
      if (invoker?.getClientRects().length && (!top || top.contains(invoker))) {
        invoker.focus({ preventScroll: true });
      }
    });
    if (!dismissOnBackdrop) return;
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog || dialog !== this.top) return;
      const { left, right, top, bottom } = dialog.getBoundingClientRect();
      if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
        dialog.close();
      }
    });
  }

  open(dialog: HTMLDialogElement, invoker = document.activeElement) {
    if (dialog.open) return;
    this.refresh();
    if (invoker instanceof HTMLElement) {
      this.invokers.set(dialog, invoker);
    }
    dialog.showModal();
    this.stack.push(dialog);
    this.refresh();
  }

  closeAll() {
    this.invokers.clear();
    while (this.top) this.top.close();
    this.refresh();
  }

  private refresh() {
    const top = this.top;
    for (const dialog of this.stack) {
      dialog.toggleAttribute("data-covered", dialog.open && dialog !== top);
    }
    this.stack = this.stack.filter((dialog) => dialog.open);
  }
}
