import { writeFile, cp, mkdir } from "node:fs/promises";
import { CATEGORIES } from "./categories.mjs";

const SUPABASE_JS = "node_modules/@supabase/supabase-js/dist/umd/supabase.js";

const esc = (s = "") => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const categoryName = (code) => CATEGORIES.find((c) => c.code === code)?.name ?? "기타";
const newsLink = (a, text) => `<a href="${esc(a.link)}" target="_blank" rel="noopener" title="${esc(a.title)}">${esc(text)}</a>`;
// 저장 버튼은 로그인 기능이 켜졌을 때만 home.js가 보여준다.
const saveButton = (n) => `<button type="button" class="save-btn" data-id="${n.id}" aria-pressed="false" hidden>저장</button>`;

const page = ({ title, description = "", body, scripts = "" }) => `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
${description && `<meta name="description" content="${esc(description)}">`}
<link rel="stylesheet" href="./style.css">
</head>
<body>
<main>
${body}
</main>
${scripts}
</body>
</html>`;

const withLogin = (script) => `<script src="./supabase-js.js"></script>\n<script type="module" src="./${script}"></script>`;

function summaryBox(n) {
  const s = n.summary;
  const inner = s
    ? `<p class="summary-lead">${esc(s.lead)}</p>
          <ul class="summary-points">${s.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
          <p class="summary-footer">AI가 ${esc(s.basedOn.join(", "))} 글을 바탕으로 요약</p>`
    : `<p>아직 요약이 없어요. 아래 언론사 원문을 확인해 주세요.</p>
          <ul class="title-list">${n.articles.map((a) => `<li>${newsLink(a, a.title)} <span>${esc(a.source)}</span></li>`).join("")}</ul>`;
  return `<div class="summary-box" id="summary-${n.id}" hidden>
          ${inner}
        </div>`;
}

const card = (n, i) => `
    <li class="card with-rank">
      <div class="rank">${i + 1}</div>
      <div class="card-content">
        <div class="card-head">
          <h2><button type="button" aria-expanded="false" aria-controls="summary-${n.id}">${esc(n.title)}</button></h2>
          ${saveButton(n)}
        </div>
        <p class="meta">${esc(categoryName(n.category))} · <b>${n.sourceCount}개 언론사</b> 보도</p>
        ${summaryBox(n)}
        <div class="links">${n.articles.map((a) => newsLink(a, a.source)).join("")}</div>
      </div>
    </li>`;

const line = (n) => `
    <li>
      <div>${newsLink(n.articles[0], n.title)} <span>${esc(n.articles.map((a) => a.source).join(", "))}</span></div>
      ${saveButton(n)}
    </li>`;

export function renderIndex(top, rest, meta) {
  const data = JSON.stringify([...top, ...rest]).replace(/</g, "\\u003c");
  return page({
    title: `오늘의 경제뉴스 · ${meta.dateLabel}`,
    description: "여러 언론사가 함께 다룬 오늘의 중요한 경제뉴스",
    body: `  <header>
    <h1>오늘의 경제뉴스</h1>
    <nav class="header-right">
      <a href="saved.html" id="saved-link" hidden>저장한 뉴스<span id="saved-count"></span></a>
      <button type="button" id="auth-btn" hidden>로그인</button>
    </nav>
  </header>
  <p class="update-time">${esc(meta.dateLabel)} · ${esc(meta.timeLabel)} 업데이트 · 언론사 ${meta.feedCount}곳, 기사 ${meta.articleCount}개 분석</p>
  <ol>${top.map(card).join("")}</ol>
  <h3>그 밖에 2곳 이상 보도한 뉴스</h3>
  <ul class="rest">${rest.map(line).join("") || "<li>없음</li>"}</ul>
  <footer>
    ${top.some((n) => n.summary)
      ? "제목을 누르면 요약이 펼쳐지고, 언론사 이름을 누르면 원문으로 이동해요. 요약은 AI가 만들어 틀릴 수 있으니 중요한 내용은 원문을 확인하세요."
      : "제목을 누르면 언론사별 기사 제목이 펼쳐지고, 언론사 이름을 누르면 원문으로 이동해요."} 기사 저작권은 각 언론사에 있어요.
    <p><a href="privacy.html">개인정보 안내</a></p>
  </footer>`,
    scripts: `<script type="application/json" id="news-data">${data}</script>\n${withLogin("home.js")}`,
  });
}

const renderSaved = () => page({
  title: "저장한 뉴스 · 오늘의 경제뉴스",
  body: `  <header>
    <a class="back" href="index.html">← 오늘의 뉴스</a>
    <nav class="header-right"><button type="button" id="auth-btn" hidden>로그인</button></nav>
  </header>
  <h1 id="saved-heading">저장한 뉴스</h1>
  <div id="saved-container"></div>
  <footer><a href="privacy.html">개인정보 안내</a></footer>`,
  scripts: withLogin("saved.js"),
});

const renderPrivacy = () => page({
  title: "개인정보 안내 · 오늘의 경제뉴스",
  body: `  <header><a class="back" href="index.html">← 오늘의 뉴스</a></header>
  <h1>개인정보 안내</h1>
  <p>뉴스를 보기만 할 때는 로그인이 필요 없어요. Google로 로그인하면 아래 정보가 저장돼요.</p>
  <ul>
    <li>저장하는 정보: Google 계정의 이메일, 이름, 프로필 사진 주소, 직접 저장한 뉴스 목록</li>
    <li>쓰는 곳: 로그인 확인, 여러 기기에서 저장한 뉴스 보여주기</li>
    <li>보관 기간: 탈퇴를 요청할 때까지</li>
    <li>보관하는 곳: Supabase (데이터베이스 서비스)</li>
  </ul>
  <p>저장한 뉴스는 "저장한 뉴스" 페이지에서 언제든 직접 지울 수 있어요. 탈퇴와 계정 정보 삭제는 아래로 요청해 주세요.</p>
  <p>문의: <a href="mailto:grartl5959@gmail.com">grartl5959@gmail.com</a></p>`,
});

export async function render(top, rest, meta) {
  await mkdir("docs", { recursive: true });
  await cp("src/web", "docs", { recursive: true });
  await cp("src/config.mjs", "docs/config.mjs");
  await cp("src/categories.mjs", "docs/categories.mjs");
  await cp(SUPABASE_JS, "docs/supabase-js.js"); // 없으면 빌드 실패: npm ci를 먼저 실행
  await writeFile("docs/index.html", renderIndex(top, rest, meta));
  await writeFile("docs/saved.html", renderSaved());
  await writeFile("docs/privacy.html", renderPrivacy());
  await writeFile("docs/data.json", JSON.stringify({ updatedAt: new Date().toISOString(), ...meta, top, rest }, null, 2));
}
