let hideTimer;

function createToast() {
  const element = document.createElement("div");
  element.className = "toast";
  element.setAttribute("role", "status");
  document.body.append(element);
  return element;
}

/** A short notice, with an optional action: { label, run }. */
export function toast(message, action) {
  const element = document.querySelector(".toast") ?? createToast();
  const hide = () => element.classList.remove("is-visible");
  const text = document.createElement("span");
  text.textContent = message;
  element.replaceChildren(text);

  if (action) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = action.label;
    button.addEventListener("click", () => {
      hide();
      action.run();
    });
    element.append(button);
  }

  // The next frame, so that a new toast is animated and announced.
  requestAnimationFrame(() => element.classList.add("is-visible"));
  clearTimeout(hideTimer);
  hideTimer = setTimeout(hide, action ? 6000 : 2500);
}
