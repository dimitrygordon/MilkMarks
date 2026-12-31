export function openDialog(dialog, onClose) {
  const previous = document.activeElement;
  const focusables = () =>
    [...dialog.querySelectorAll("button, [href], input, select, textarea")].filter(
      (el) => !el.disabled && el.offsetParent !== null
    );

  const first = focusables()[0];
  if (first) first.focus();

  function onKey(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      cleanup();
      onClose();
      return;
    }
    if (e.key !== "Tab") return;
    const list = focusables();
    if (!list.length) return;
    const index = list.indexOf(document.activeElement);
    if (e.shiftKey && index <= 0) {
      e.preventDefault();
      list[list.length - 1].focus();
    } else if (!e.shiftKey && index === list.length - 1) {
      e.preventDefault();
      list[0].focus();
    }
  }

  function cleanup() {
    document.removeEventListener("keydown", onKey);
    if (previous && previous.focus) previous.focus();
  }

  document.addEventListener("keydown", onKey);
  return cleanup;
}
