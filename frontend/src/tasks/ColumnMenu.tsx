import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "../ui/Icon";

export function ColumnMenu({ label, busy, add, sort }: {
  label: string;
  busy: boolean;
  add: (trigger: HTMLElement) => void;
  sort: () => void;
}) {
  const id = useId();
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [open]);

  function close() {
    menu.current?.hidePopover();
    trigger.current?.focus({ preventScroll: true });
  }

  function position() {
    const anchor = trigger.current;
    const panel = menu.current;
    if (!anchor || !panel) return;
    const rect = anchor.getBoundingClientRect();
    const available = document.documentElement.clientWidth;
    const remaining = document.documentElement.clientHeight - rect.bottom;
    panel.style.top = (remaining >= panel.offsetHeight + 10 ? rect.bottom + 5 : Math.max(5, rect.top - panel.offsetHeight - 5)) + "px";
    panel.style.left = Math.max(8, Math.min(rect.right - panel.offsetWidth, available - panel.offsetWidth - 8)) + "px";
  }

  function onMenuKey(event: KeyboardEvent) {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const items = Array.from(menu.current?.querySelectorAll<HTMLButtonElement>("button") ?? []);
      const current = items.indexOf(document.activeElement as HTMLButtonElement);
      const offset = event.key === "ArrowDown" ? 1 : -1;
      items[(current + offset + items.length) % items.length]?.focus();
    } else if (event.key === "Tab") {
      close();
    }
  }

  return <>
    <button ref={trigger} type="button" className="icon-button lane-menu" aria-label={label + " options"}
      aria-haspopup="menu" aria-expanded={open} aria-controls={id} popoverTarget={id} disabled={busy}
      onKeyDown={(event) => {
        if (event.key !== "ArrowDown" || open) return;
        event.preventDefault();
        menu.current?.showPopover();
      }}>
      <Icon name="dots" />
    </button>
    <div ref={menu} className="popup" id={id} role="menu" aria-label={label + " options"} popover="auto"
      onKeyDown={onMenuKey}
      onToggle={(event) => {
        const shown = event.currentTarget.matches(":popover-open");
        setOpen(shown);
        if (shown) {
          position();
          event.currentTarget.querySelector("button")?.focus({ preventScroll: true });
        }
      }}>
      <button type="button" className="popup-option" role="menuitem" onClick={() => {
        const anchor = trigger.current;
        close();
        if (anchor) add(anchor);
      }}><Icon name="plus" />Add task</button>
      <button type="button" className="popup-option" role="menuitem" onClick={() => { close(); sort(); }}><Icon name="sort" />Sort by title</button>
    </div>
  </>;
}
