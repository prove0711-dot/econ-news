import { supabase, signIn, signOut, onUserChange } from "./auth.js";
import { createStore } from "./store.js";
import { findSaved } from "./logic.js";
import { toast, toggleExpand } from "./ui.js";

const PENDING = "econ-news:pending-save"; // 로그인하러 가기 전에 누른 뉴스
const newsData = JSON.parse(document.getElementById("news-data").textContent);
const authBtn = document.getElementById("auth-btn");
const savedLink = document.getElementById("saved-link");
const savedCount = document.getElementById("saved-count");
const saveButtons = [...document.querySelectorAll(".save-btn")];

const store = supabase && createStore(supabase);
const savedIds = new Map(); // 뉴스 id → 저장된 DB 행 id
let user = null;
let count = null;

function draw() {
  authBtn.textContent = user ? "로그아웃" : "로그인";
  savedCount.textContent = user && count !== null ? ` ${count}` : "";
  for (const btn of saveButtons) {
    const saved = savedIds.has(btn.dataset.id);
    btn.textContent = saved ? "저장됨" : "저장";
    btn.setAttribute("aria-pressed", String(saved));
  }
}

async function refresh() {
  const owner = user?.id;
  try {
    const rows = await store.list();
    if (owner !== user?.id) return; // 불러오는 사이 로그아웃함
    savedIds.clear();
    for (const news of newsData) {
      const row = findSaved(news, rows);
      if (row) savedIds.set(news.id, row.id);
    }
    count = rows.length;
  } catch (e) {
    console.error("저장 목록을 불러오지 못했습니다:", e);
  }
  draw();
}

async function toggleSave(btn) {
  const news = newsData.find((n) => n.id === btn.dataset.id);
  if (!user) {
    sessionStorage.setItem(PENDING, JSON.stringify(news));
    if (!(await signIn("index.html"))) sessionStorage.removeItem(PENDING);
    return;
  }
  const rowId = savedIds.get(news.id);
  btn.disabled = true;
  try {
    if (rowId) await store.remove(rowId);
    else await store.save(news);
    await refresh();
  } catch (e) {
    console.error(e);
    toast(rowId ? "저장을 취소하지 못했어요. 다시 눌러 주세요." : "저장하지 못했어요. 다시 눌러 주세요.");
  } finally {
    btn.disabled = false;
  }
}

async function savePending() {
  const pending = sessionStorage.getItem(PENDING);
  if (!pending) return;
  sessionStorage.removeItem(PENDING);
  try {
    await store.save(JSON.parse(pending));
    toast("저장했어요.");
  } catch (e) {
    console.error(e);
    toast("저장하지 못했어요. 다시 눌러 주세요.");
  }
}

document.addEventListener("click", (e) => {
  const headline = e.target.closest("h2 button");
  if (headline) toggleExpand(headline);
});

if (supabase) {
  for (const node of [authBtn, savedLink, ...saveButtons]) node.hidden = false;
  for (const btn of saveButtons) btn.addEventListener("click", () => toggleSave(btn));
  authBtn.addEventListener("click", () => (user ? signOut() : signIn("index.html")));
  onUserChange(async (next) => {
    user = next;
    savedIds.clear();
    count = null;
    draw();
    if (!user) return sessionStorage.removeItem(PENDING); // 로그인을 취소하고 돌아온 경우
    await savePending();
    await refresh();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && user) refresh();
  });
}
