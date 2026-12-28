import { supabase, signIn, signOut, onUserChange } from "./auth.js";
import { CATEGORIES } from "./categories.mjs";
import { createStore } from "./store.js";
import { groupSaved, isSafeLink } from "./logic.js";
import { el, toast, toggleExpand } from "./ui.js";

const container = document.getElementById("saved-container");
const authBtn = document.getElementById("auth-btn");
const heading = document.getElementById("saved-heading");
const store = supabase && createStore(supabase);
const categoryName = (code) => CATEGORIES.find((c) => c.code === code)?.name ?? "기타";

let user = null;
let rows = [];
let filter = "all";
const opened = new Set(); // 펼쳐 둔 뉴스. 다시 그려도 유지한다.

function message(text, ...extra) {
  heading.textContent = "저장한 뉴스";
  container.replaceChildren(el("div", { class: "empty-state" }, el("p", {}, text), ...extra));
}

function articleLinks(row) {
  return el("div", { class: "links" }, ...row.articles.filter((a) => isSafeLink(a.link)).map((a) =>
    el("a", { href: a.link, target: "_blank", rel: "noopener", title: a.title ?? "" }, a.source ?? "원문")));
}

function item(row) {
  const boxId = `saved-${row.id}`;
  const box = el("div", { class: "summary-box", id: boxId });
  if (row.summary) {
    box.append(
      el("p", { class: "summary-lead" }, row.summary.lead),
      el("ul", { class: "summary-points" }, ...row.summary.points.map((p) => el("li", {}, p))),
      el("p", { class: "summary-footer" }, `AI가 ${row.summary.basedOn.join(", ")} 글을 바탕으로 요약`),
    );
  } else {
    box.append(el("p", {}, "저장할 때 요약이 없던 뉴스예요. 아래 언론사 원문을 확인해 주세요."));
  }
  box.append(articleLinks(row));
  box.hidden = !opened.has(row.id);

  const headline = el("button", {
    type: "button", "aria-expanded": String(opened.has(row.id)), "aria-controls": boxId,
    onclick: () => (toggleExpand(headline) ? opened.add(row.id) : opened.delete(row.id)),
  }, row.title);
  const del = el("button", { type: "button", class: "save-btn danger", onclick: () => removeOne(row, del) }, "삭제");
  return el("li", { class: "card" }, el("div", { class: "card-head" }, el("h2", {}, headline), del), box);
}

function draw() {
  if (rows.length === 0) {
    message("아직 저장한 뉴스가 없어요.", el("a", { href: "index.html" }, "오늘의 뉴스 보기"));
    return;
  }
  heading.textContent = `저장한 뉴스 ${rows.length}`;
  const groups = groupSaved(rows);
  if (!groups.some((g) => g.category === filter)) filter = "all";

  const tab = (code, label) => el("button", {
    type: "button", class: filter === code ? "active" : "", "aria-pressed": String(filter === code),
    onclick: () => { filter = code; draw(); },
  }, label);

  container.replaceChildren(
    el("div", { class: "category-tabs" },
      tab("all", `전체 ${rows.length}`),
      ...groups.map((g) => tab(g.category, `${categoryName(g.category)} ${g.count}`))),
    ...groups.filter((g) => filter === "all" || g.category === filter).map((g) =>
      el("section", { class: "timeline-group" },
        el("h3", {}, `${categoryName(g.category)} (${g.count})`),
        ...g.days.flatMap(({ day, items }) => [
          el("h4", { class: "day-label" }, day),
          el("ul", { class: "timeline-day" }, ...items.map(item)),
        ]))),
    el("div", { class: "saved-actions" },
      el("button", { type: "button", class: "save-btn danger", onclick: removeEverything }, "저장한 뉴스 모두 삭제")),
  );
}

async function load({ quiet = false } = {}) {
  const owner = user?.id;
  if (!quiet) message("불러오는 중...");
  try {
    const next = await store.list();
    if (owner !== user?.id) return;
    rows = next;
    draw();
  } catch (e) {
    console.error(e);
    if (!quiet && owner === user?.id) {
      message("저장한 뉴스를 불러오지 못했어요.", el("button", { type: "button", class: "plain-btn", onclick: () => load() }, "다시 시도"));
    }
  }
}

async function removeOne(row, button) {
  button.disabled = true;
  try {
    await store.remove(row.id);
  } catch (e) {
    console.error(e);
    button.disabled = false;
    toast("삭제하지 못했어요. 다시 눌러 주세요.");
    return;
  }
  rows = rows.filter((r) => r.id !== row.id);
  draw();
  toast("삭제했어요", "되돌리기", async () => {
    try {
      await store.restore(row);
      await load({ quiet: true });
    } catch (e) {
      console.error(e);
      toast("되돌리지 못했어요.");
    }
  });
}

async function removeEverything() {
  if (!confirm(`저장한 뉴스 ${rows.length}개를 모두 삭제할까요? 되돌릴 수 없어요.`)) return;
  try {
    await store.removeAll();
    rows = [];
    draw();
  } catch (e) {
    console.error(e);
    toast("삭제하지 못했어요. 다시 눌러 주세요.");
  }
}

if (supabase) {
  authBtn.hidden = false;
  authBtn.addEventListener("click", () => (user ? signOut() : signIn("saved.html")));
  onUserChange((next) => {
    user = next;
    rows = [];
    opened.clear();
    filter = "all";
    authBtn.textContent = user ? "로그아웃" : "로그인";
    if (user) load();
    else message("로그인하면 어느 기기에서나 저장한 뉴스를 볼 수 있어요.",
      el("button", { type: "button", class: "plain-btn", onclick: () => signIn("saved.html") }, "Google로 로그인"));
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && user) load({ quiet: true });
  });
} else {
  message("저장 기능을 아직 준비하고 있어요.", el("a", { href: "index.html" }, "오늘의 뉴스 보기"));
}
