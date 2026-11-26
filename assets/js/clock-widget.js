const widget = document.querySelector("[data-clock-widget]");

if (widget) {
  const handle = widget.querySelector("[data-clock-handle]");
  const reset = widget.querySelector("[data-clock-reset]");
  const clock = widget.querySelector("[data-site-clock]");
  const storageKey = "site-clock-position-v1";
  const margin = 8;
  let position = null;
  let drag = null;

  const clockFormat = new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const updateClock = () => {
    const now = new Date();
    clock.textContent = clockFormat.format(now);
    clock.dateTime = now.toISOString();
  };

  const moveTo = (x, y) => {
    const rect = widget.getBoundingClientRect();
    const maxX = Math.max(margin, document.documentElement.clientWidth - rect.width - margin);
    const maxY = Math.max(margin, window.innerHeight - rect.height - margin);
    position = {
      x: Math.min(maxX, Math.max(margin, x)),
      y: Math.min(maxY, Math.max(margin, y)),
    };
    widget.style.left = `${position.x}px`;
    widget.style.top = `${position.y}px`;
    widget.classList.add("is-positioned");
  };

  const savePosition = () => {
    try {
      if (position) localStorage.setItem(storageKey, JSON.stringify(position));
      else localStorage.removeItem(storageKey);
    } catch (_) {
      // Dragging still works when browser storage is unavailable.
    }
  };

  const finishDrag = (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    drag = null;
    widget.classList.remove("is-dragging");
    if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId);
    savePosition();
  };

  const resetPosition = () => {
    if (drag) finishDrag({ pointerId: drag.id });
    position = null;
    widget.classList.remove("is-positioned");
    widget.style.removeProperty("left");
    widget.style.removeProperty("top");
    savePosition();
  };

  handle.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    const rect = widget.getBoundingClientRect();
    drag = { id: event.pointerId, offsetX: event.clientX - rect.left, offsetY: event.clientY - rect.top };
    handle.setPointerCapture(event.pointerId);
    handle.focus({ preventScroll: true });
    widget.classList.add("is-dragging");
    event.preventDefault();
  });

  handle.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    moveTo(event.clientX - drag.offsetX, event.clientY - drag.offsetY);
  });
  handle.addEventListener("pointerup", finishDrag);
  handle.addEventListener("pointercancel", finishDrag);
  handle.addEventListener("lostpointercapture", finishDrag);

  handle.addEventListener("keydown", (event) => {
    if (event.key === "Home") {
      event.preventDefault();
      resetPosition();
      return;
    }
    const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    const step = event.shiftKey ? 40 : 10;
    const rect = widget.getBoundingClientRect();
    moveTo(rect.left + direction[0] * step, rect.top + direction[1] * step);
    savePosition();
  });
  reset.addEventListener("click", resetPosition);

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) moveTo(saved.x, saved.y);
  } catch (_) {
    // Invalid or blocked storage falls back to the default corner position.
  }

  window.addEventListener("resize", () => {
    if (position) {
      moveTo(position.x, position.y);
      savePosition();
    }
  });
  updateClock();
  window.setInterval(updateClock, 1000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) updateClock();
  });
}
