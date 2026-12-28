// el("a", { href: "..." }, "글자", 다른요소): 글자는 항상 글자로만 들어가서 HTML로 실행되지 않는다.
export function el(name, props = {}, ...children) {
  const node = document.createElement(name);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value);
  }
  node.append(...children);
  return node;
}

export function toggleExpand(button) {
  const open = button.getAttribute("aria-expanded") !== "true";
  button.setAttribute("aria-expanded", String(open));
  document.getElementById(button.getAttribute("aria-controls")).hidden = !open;
  return open;
}

let timer;
export function toast(message, actionLabel, onAction) {
  document.querySelector(".toast")?.remove();
  clearTimeout(timer);
  const box = el("div", { class: "toast", role: "status" }, message);
  if (actionLabel) box.append(el("button", { type: "button", onclick: () => { box.remove(); onAction(); } }, actionLabel));
  document.body.append(box);
  timer = setTimeout(() => box.remove(), 5000);
}
