// ポートフォリオの組み立てスクリプト
//   node build.mjs          … dist/ に公開用のHTMLを作る
//   node build.mjs --check  … 公開前の確認。【要確認】が残っていたら止まる
//
// 作品を足すときは content/works/ に .md を1つ足すだけ（README.md を参照）。
// 外部のライブラリは使わない（Node.js だけで動く）。

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(ROOT, "content");
const OUT = path.join(ROOT, "dist");
const CHECK = process.argv.includes("--check");

// ---------------------------------------------------------------- 小物
const esc = (s = "") => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ym = d => (d || "").replace(/^(\d{4})-(\d{2}).*/, "$1.$2");
// フォルダを丸ごとコピーする。fs.cpSync は日本語を含む場所で Node.js（v24 の Windows 版）が異常終了するので使わない
const copyDir = (from, to) => {
  fs.mkdirSync(to, { recursive: true });
  for (const d of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, d.name), b = path.join(to, d.name);
    if (d.isDirectory()) copyDir(a, b); else fs.copyFileSync(a, b);
  }
};
const write = (rel, text) => { const p = path.join(OUT, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };

// ---------------------------------------------------------------- 作品ファイルの読み込み
// 先頭の --- と --- の間は「見出し: 値」の形。値の決まりは README.md に書いてある。
function parseFront(text, file) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) throw new Error(`${file}: 先頭の --- が見つかりません`);
  const data = {};
  let key = null;
  for (const raw of m[1].split(/\r?\n/)) {
    if (!raw.trim() || raw.trim().startsWith("#")) continue;
    const list = raw.match(/^\s+-\s+(.*)$/);
    const child = raw.match(/^\s+([A-Za-z0-9_-]+):\s*(.*)$/);
    const top = raw.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (list && key) { (Array.isArray(data[key]) ? data[key] : (data[key] = [])).push(list[1].trim()); }
    else if (child && key) { if (typeof data[key] !== "object" || Array.isArray(data[key])) data[key] = {}; data[key][child[1]] = child[2].trim(); }
    else if (top) {
      key = top[1];
      const v = top[2].trim();
      if (v === "") data[key] = "";
      else if (/^\[.*\]$/.test(v)) data[key] = v.slice(1, -1).split(",").map(s => s.trim()).filter(Boolean);
      else if (v === "true" || v === "false") data[key] = v === "true";
      else data[key] = v;
    } else throw new Error(`${file}: 読めない行があります → ${raw}`);
  }
  return { data, body: m[2] };
}

// ---------------------------------------------------------------- かんたんなMarkdown
function inline(s) {
  return esc(s)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|[^)\s]+\.html[^)\s]*)\)/g, (_, t, u) => `<a href="${u}"${/^https?:/.test(u) ? ' target="_blank" rel="noopener"' : ""}>${t}</a>`)
    .replace(/【要確認】/g, '<mark class="todo">【要確認】</mark>');
}
function markdown(md, base = "") {
  const lines = md.replace(/\r/g, "").split("\n");
  let html = "", i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    let h;
    if ((h = l.match(/^(#{2,4})\s+(.*)$/))) { const n = h[1].length; html += `<h${n}>${inline(h[2])}</h${n}>\n`; i++; continue; }
    if (/^!\[/.test(l)) {
      // ![説明](images/x.jpg) を続けて書くと、横に並べた画像になる
      const figs = [];
      while (i < lines.length && /^!\[/.test(lines[i])) { const m = lines[i].match(/^!\[([^\]]*)\]\(([^)\s]+)\)/); if (m) figs.push(m); i++; }
      html += `<div class="scene-figs n${Math.min(figs.length, 3)}">${figs.map(m => `<figure><img src="${base}${esc(m[2])}" alt="${esc(m[1])}" loading="lazy">${m[1] ? `<figcaption>${esc(m[1])}</figcaption>` : ""}</figure>`).join("")}</div>\n`;
      continue;
    }
    if (/^>\s?\S/.test(l) && /^>\s?[^|]+\|/.test(l)) {
      // > 見出し | 説明 を続けて書くと、年表のような「進み方」になる
      const steps = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) { const [t, ...d] = lines[i].replace(/^>\s?/, "").split("|"); steps.push([t.trim(), d.join("|").trim()]); i++; }
      html += `<ol class="steps">${steps.map(([t, d]) => `<li><span class="step-t">${inline(t)}</span><span class="step-d">${inline(d)}</span></li>`).join("")}</ol>\n`;
      continue;
    }
    if (/^\s*[-*]\s+/.test(l)) {
      html += "<ul>\n";
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        const item = inline(lines[i].replace(/^\s*[-*]\s+/, "")); i++;
        const sub = [];
        while (i < lines.length && /^\s{2,}[-*]\s+/.test(lines[i])) { sub.push(`<li>${inline(lines[i].replace(/^\s*[-*]\s+/, ""))}</li>`); i++; }
        html += `<li>${item}${sub.length ? `<ul>${sub.join("")}</ul>` : ""}</li>\n`;
      }
      html += "</ul>\n"; continue;
    }
    if (/^\|/.test(l)) {
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) { rows.push(lines[i]); i++; }
      const cells = r => r.replace(/^\||\|$/g, "").split("|").map(c => c.trim());
      const body = rows.filter(r => !/^\|[\s:|-]+\|$/.test(r));
      const [head, ...rest] = body;
      html += `<div class="table"><table><thead><tr>${cells(head).map(c => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>`;
      html += rest.map(r => `<tr>${cells(r).map((c, j) => j === 0 ? `<th scope="row">${inline(c)}</th>` : `<td>${inline(c)}</td>`).join("")}</tr>`).join("");
      html += "</tbody></table></div>\n"; continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(#{2,4}\s|\s*[-*]\s|\||!\[|>)/.test(lines[i])) { para.push(lines[i].trim()); i++; }
    html += `<p>${inline(para.join(""))}</p>\n`;
  }
  return html;
}

// ---------------------------------------------------------------- データ
// 変わる数字（scripts/fetch-live.mjs が毎日書く content/live.json）。
// 文章の中に {{live:youtube.videos|314}} と書くと、取れた数字に置きかわる（取れなければ | のうしろ）。
// {{live:youtube.subscribers||登録者#人・}} のように3つ目を書くと、取れたときだけ # を数字にして出す。
// {{live:date}} は数字を取った日（例：2026年12月2日）。
let LIVE = {};
try { LIVE = JSON.parse(fs.readFileSync(path.join(SRC, "live.json"), "utf8")); } catch {}
const LIVE_HAS = !!(LIVE.youtube || LIVE.github);
if (LIVE.fetchedAt) {
  const d = new Date(new Date(LIVE.fetchedAt).getTime() + 9 * 3600e3); // 日本時間
  LIVE.date = `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日`;
  LIVE.time = `${d.getUTCMonth() + 1}月${d.getUTCDate()}日 ${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}
function applyLive(text) {
  return text.replace(/\{\{live:([\w.]+)(?:\|([^|}]*))?(?:\|([^}]*))?\}\}/g, (m, p, fb = "", fmt) => {
    const v = p.split(".").reduce((o, k) => (o == null ? undefined : o[k]), LIVE);
    const has = typeof v === "number" || (p === "date" && LIVE_HAS && typeof v === "string");
    if (!has) return fb;
    const s = typeof v === "number" ? v.toLocaleString("ja-JP") : v;
    return fmt ? fmt.replace(/#/g, s) : s;
  });
}
const site = JSON.parse(applyLive(fs.readFileSync(path.join(SRC, "site.json"), "utf8")));
const ENT = Object.fromEntries(site.entrances.map(e => [e.key, e]));
const KIND_CLASS = { "ゲーム": "k-game", "アプリ・ツール": "k-app", "Web・拡張機能": "k-web", "音楽": "k-music", "映像": "k-video", "その他": "k-other" };

const works = fs.readdirSync(path.join(SRC, "works"))
  .filter(f => f.endsWith(".md") && !f.startsWith("_"))
  .map(f => {
    const file = path.join("content/works", f);
    const { data, body } = parseFront(applyLive(fs.readFileSync(path.join(SRC, "works", f), "utf8")), file);
    const need = ["title", "kind", "date", "summary"];
    for (const k of need) if (!data[k]) throw new Error(`${file}: 「${k}」がありません`);
    if (!KIND_CLASS[data.kind]) throw new Error(`${file}: kind は ${Object.keys(KIND_CLASS).join("／")} のどれかにしてください`);
    for (const e of data.entrances || []) if (!ENT[e]) throw new Error(`${file}: entrances の「${e}」は site.json にありません`);
    const slug0 = f.replace(/\.md$/, "");
    if (!data.pdf && fs.existsSync(path.join(ROOT, "pdf", slug0 + ".pdf"))) data.pdf = `pdf/${slug0}.pdf`;
    return { slug: slug0, ...data, entrances: data.entrances || [], points: data.points || {}, links: data.links || [], body, file };
  })
  .filter(w => !(w.hidden === true || w.hidden === "true"))
  .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, "ja"));

// ---------------------------------------------------------------- 共通の枠
const NAV = [["index.html", "作品"], ["timeline.html", "年表"], ["music.html", "音楽"], ["ai.html", "AIとの作り方"], ["about.html", "自己紹介"]].filter(([h]) => !(site.hideMusic && h === "music.html"));
function page({ title, current, body, depth = 0, description = "" }) {
  const up = "../".repeat(depth);
  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<title>${esc(title)}</title>
${description ? `<meta name="description" content="${esc(description)}">` : ""}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Zen+Kaku+Gothic+New:wght@400;500;700&family=Shippori+Mincho+B1:wght@600;800&family=IBM+Plex+Mono:wght@500;600&display=swap">
<link rel="stylesheet" href="${up}assets/style.css">
</head>
<body>
<a class="skip" href="#main">本文へ</a>
<header class="site-head"><div class="inner">
  <a class="brand" href="${up}index.html">${esc(site.name)}</a>
  <nav aria-label="ページ">${NAV.map(([href, label]) => `<a href="${up}${href}"${current === href ? ' aria-current="page"' : ""}>${label}</a>`).join("")}</nav>
</div></header>
<main id="main" class="inner">
${body}
</main>
<footer class="site-foot"><div class="inner">
  <span>${esc(site.name)}</span>
  <span>連絡先：<span class="mail">${esc(site.email)}</span></span>
</div></footer>
<script src="${up}assets/app.js" defer></script>
</body>
</html>
`;
}

// ---------------------------------------------------------------- 部品
const thumb = (w, up = "") => w.image
  ? `<img src="${up}${esc(w.image)}" alt="" loading="lazy">`
  : `<span class="ph ${KIND_CLASS[w.kind]}" aria-hidden="true"><span>${esc(w.kind)}</span></span>`;

function specList(w) {
  const rows = [["技術", w.tech], ["規模", w.lines], ["数", w.count], ["AI", w.ai]].filter(([, v]) => v);
  return `<dl class="spec">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${inline(v)}</dd>`).join("")}</dl>`;
}

function card(w) {
  const why = Object.entries(w.points).map(([k, v]) => `<p class="why" data-for="${esc(k)}"><span>${esc(ENT[k]?.name || k)}の見どころ</span>${inline(v)}</p>`).join("");
  return `<li class="card" data-ent="${w.entrances.join(" ")}">
  <a href="works/${w.slug}.html">
    <div class="face face-intro">
      <div class="thumb${w.imageFit === "contain" ? " fit" : ""}">${thumb(w)}</div>
      <div class="txt"><small>${ym(w.date)}・${esc(w.kind)}</small><b>${esc(w.title)}</b><p>${inline(w.summary)}</p>${why}</div>
    </div>
    <div class="face face-tech">
      <small>${ym(w.date)}・${esc(w.kind)}</small><b>${esc(w.title)}</b>${specList(w)}
    </div>
  </a>
</li>`;
}

// ---------------------------------------------------------------- トップ（作品）
function liveNote(withGithub = false) {
  const names = [LIVE.youtube && "YouTube", withGithub && LIVE.github && "GitHub"].filter(Boolean);
  return names.length && LIVE.date ? `<p class="live-note"><span class="live-dot" aria-hidden="true"></span>自動更新：印の付いた数字は、${names.join(" と ")} から毎朝自動で取り直しています（${esc(LIVE.time || LIVE.date)} 時点）</p>` : "";
}
function statsBand() {
  return `<div class="stats" role="list">${site.stats.filter(s => s.value !== "").map(s => {
    const v = s.value === "auto:works" ? String(works.length) : s.value;
    return `<div role="listitem"><b>${esc(v)}<small>${esc(s.unit)}</small></b><span>${esc(s.label)}${s.live && LIVE_HAS ? `<em class="live-tag"><span class="live-dot" aria-hidden="true"></span>自動更新</em>` : ""}</span></div>`;
  }).join("")}</div>${liveNote()}`;
}
function buildIndex() {
  const tiles = site.entrances.map(e => {
    const n = works.filter(w => w.entrances.includes(e.key)).length;
    return `<button type="button" class="tile" data-ent="${e.key}" aria-pressed="false"><b>${esc(e.name)}</b><span>${esc(e.desc)}</span><em>${n}作品</em></button>`;
  }).join("");
  const body = `
<section class="hello">
  <h1>${esc(site.name)}</h1>
  <p>${inline(site.selfIntro)}</p>
  <p class="to-about"><a href="about.html">自己紹介を見る</a><span aria-hidden="true">→</span></p>
  ${fs.existsSync(path.join(ROOT, "pdf", "portfolio-digest.pdf")) ? `<p class="digest-dl"><a class="btn btn-main" href="pdf/portfolio-digest.pdf">まとめPDFをダウンロード</a><span>自己紹介と作品の一覧を数ページにまとめたもの。あとから見返すときに</span></p>` : ""}
</section>
${statsBand()}
<section class="pick" aria-labelledby="pick-h">
  <h2 id="pick-h">どの視点で見ますか？</h2>
  <div class="tiles">${tiles}</div>
</section>
<section class="list" aria-labelledby="list-h">
  <div class="list-head">
    <h2 id="list-h"><span data-list-title>すべての作品（新しい順）</span></h2>
    <button type="button" class="reset" data-ent="" hidden>すべてに戻す</button>
    <div class="seg" role="group" aria-label="表示">
      <button type="button" data-mode="intro" aria-pressed="true">作品の紹介</button>
      <button type="button" data-mode="tech" aria-pressed="false">技術の中身</button>
    </div>
  </div>
  <ul class="cards">${works.map(card).join("\n")}</ul>
</section>
<section class="more" aria-labelledby="more-h">
  <h2 id="more-h">そのほかに作ったもの</h2>
  <ul>${site.more.map(m => `<li><b>${esc(m.title)}</b><span>${inline(m.note)}</span>${m.image ? `<img class="more-img" src="${esc(m.image)}" alt="${esc(m.imageAlt || m.title)}" loading="lazy">` : ""}</li>`).join("")}</ul>
</section>
<script type="application/json" id="ent-names">${JSON.stringify(Object.fromEntries(site.entrances.map(e => [e.key, e.name])))}</script>`;
  write("index.html", page({ title: `${site.name}の作品`, current: "index.html", body, description: "長谷川 優の作品集" }));
}

// ---------------------------------------------------------------- 作品ページ
function buildWork(w) {
  const links = w.links.map(l => { const [label, url] = l.split("|").map(s => s.trim()); return `<a class="btn" href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>`; }).join("");
  const pdf = w.pdf ? `<a class="btn btn-main" href="../${esc(w.pdf)}">紹介PDFをダウンロード</a>` : `<span class="btn btn-off">紹介PDF（準備中）</span>`;
  const chips = w.entrances.map(k => `<a class="chip" href="../index.html#${k}">${esc(ENT[k].name)}</a>`).join("");
  const body = `
<article class="work">
  <p class="crumb"><a href="../index.html">作品</a> ／ ${esc(w.kind)}</p>
  <h1>${esc(w.title)}</h1>
  <p class="meta"><span>${ym(w.date)}${w.dateNote ? esc(w.dateNote) : ""}</span><span>${esc(w.kind)}</span>${w.status ? `<span>${esc(w.status)}</span>` : ""}</p>
  <div class="hero${w.imageFit === "contain" ? " fit" : ""}">${thumb(w, "../")}</div>
  ${(w.gallery || []).length ? `<div class="gallery${w.imageFit === "contain" ? " fit" : ""}">${w.gallery.map(g => { const [src, cap] = g.split("|").map(s => s.trim()); return `<figure><img src="../${esc(src)}" alt="${esc(cap || "")}" loading="lazy">${cap ? `<figcaption>${esc(cap)}</figcaption>` : ""}</figure>`; }).join("")}</div>` : ""}
  <p class="lead">${inline(w.summary)}</p>
  <div class="actions">${pdf}${links}</div>
  <div class="work-grid">
    <div class="prose">${markdown(w.body, "../")}</div>
    <aside class="side">
      <h2>技術の中身</h2>
      ${specList(w)}
      <h2>入口</h2>
      <div class="chips">${chips}</div>
    </aside>
  </div>
</article>`;
  write(`works/${w.slug}.html`, page({ title: `${w.title}｜${site.name}`, current: "index.html", body, depth: 1, description: w.summary.replace(/【要確認】/g, "") }));
}

// ---------------------------------------------------------------- 紹介PDFのもと（pdf-src/作品.md があるときだけ）
// dist/print/作品.html を作る。scripts/make-pdf.mjs が Edge でこれを PDF にして pdf/ に置く
function buildPrint(w) {
  const src = path.join(ROOT, "pdf-src", `${w.slug}.md`);
  if (!fs.existsSync(src)) return;
  const md = fs.readFileSync(src, "utf8");
  const pts = Object.entries(w.points || {}).filter(([k]) => ENT[k]).map(([k, v]) => `<li><b>${esc(ENT[k].name)}</b>${inline(v)}</li>`).join("");
  const html = `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><title>${esc(w.title)}｜${esc(site.name)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Zen+Kaku+Gothic+New:wght@400;500;700&family=Shippori+Mincho+B1:wght@600;800&family=IBM+Plex+Mono:wght@500;600&display=swap">
<link rel="stylesheet" href="../assets/style.css"><link rel="stylesheet" href="../assets/print.css"></head>
<body class="print">
<section class="p-cover">
  <p class="p-name">${esc(site.name)}　作品紹介</p>
  <h1>${esc(w.title)}</h1>
  <p class="meta"><span>${ym(w.date)}${w.dateNote ? esc(w.dateNote) : ""}</span><span>${esc(w.kind)}</span>${w.status ? `<span>${esc(w.status)}</span>` : ""}</p>
  <div class="p-hero">${thumb(w, "../")}</div>
  <p class="lead">${inline(w.summary)}</p>
  <div class="p-cols">
    <div class="side p-spec"><h2>技術の中身</h2>${specList(w)}</div>
    ${pts ? `<div class="p-points"><h2>見どころ</h2><ul>${pts}</ul></div>` : ""}
  </div>
</section>
<section class="prose p-body">${markdown(md, "../")}</section>
<p class="p-foot">${esc(site.name)}　ポートフォリオ：https://woody-510.github.io/portfolio/</p>
</body></html>`;
  write(`print/${w.slug}.html`, html);
}

// ---------------------------------------------------------------- まとめの1冊（ダイジェスト）
// 自己紹介を中心に、趣味・できること・作品の一覧を数ページにまとめる。dist/print/digest.html → pdf/portfolio-digest.pdf
function buildDigest() {
  const a = site.about;
  const li = arr => (arr || []).map(x => `<li><b>${esc(x.name)}</b>${x.note ? inline(x.note) : ""}</li>`).join("");
  const skills = site.skills.map(k => `<tr><th>${esc(k.name)}</th><td>${esc(k.how.join("・"))}</td><td>${inline(k.note)}</td></tr>`).join("");
  const cards = works.map(w => `<div class="d-work"><div class="d-thumb">${thumb(w, "../")}</div><p class="d-wt">${esc(w.title)}</p><p class="d-wm">${ym(w.date)}・${esc(w.kind)}</p></div>`).join("");
  const stats = statsBand();
  const pillars = site.aiPage.sections.map((s, i) => `<li><b>${i + 1}. ${esc(s.h)}</b>${inline(s.p)}</li>`).join("");
  const html = `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><title>${esc(site.name)}　ポートフォリオ（まとめ）</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Zen+Kaku+Gothic+New:wght@400;500;700&family=Shippori+Mincho+B1:wght@600;800&family=IBM+Plex+Mono:wght@500;600&display=swap">
<link rel="stylesheet" href="../assets/style.css"><link rel="stylesheet" href="../assets/print.css"></head>
<body class="print digest">
<section class="p-cover">
  <p class="p-name">ポートフォリオ（まとめ）</p>
  <h1>${esc(site.name)}</h1>
  <p class="lead">${inline(site.selfIntro)}</p>
  <p class="d-small">${esc(a.school)}　／　呼び名：${esc(a.alias)}　／　連絡先：${esc(site.email)}<br>サイト：https://woody-510.github.io/portfolio/　（作品ごとの詳しい紹介PDFも、サイトから落とせます）</p>
  ${stats}
  <h2>わたしについて</h2>
  <p>${inline(a.story)}</p>
  <div class="d-cols">
    <div><h2>いいところ・弱いところ</h2><ul class="d-list">${li(a.personality)}</ul></div>
    <div><h2>英語・資格・アルバイト</h2><ul class="d-list"><li><b>英語</b>${inline(a.english.note)}</li>${li(a.licenses)}<li><b>${esc(a.job.title)}</b>${inline(a.job.note)}</li></ul></div>
  </div>
</section>
<section>
  <h2>好きなもの</h2><ul class="d-list">${li(a.favorites)}</ul>
  <h2>趣味</h2><ul class="d-list d-two">${li(a.hobbies)}</ul>
</section>
<section class="p-cover">
  <h2>できること</h2>
  <div class="table"><table><thead><tr><th>言語・道具</th><th>学び方</th><th>使ったもの</th></tr></thead><tbody>${skills}</tbody></table></div>
  <h2>使っている道具</h2><ul class="d-list">${li(a.tools)}</ul>
  <h2>使っているAI</h2><ul class="d-list">${li(a.ai)}</ul>
</section>
<section class="p-cover">
  <h2>作ったもの（${works.length}作品）</h2>
  <p class="d-small">ゲーム、アプリ、音楽ソフト、Webサービス、AIで作った動画など。くわしくはサイトの各ページと、作品ごとの紹介PDFをご覧ください。</p>
  <div class="d-works">${cards}</div>
</section>
<section>
  <h2>AIとの作り方</h2>
  <p>${inline(site.aiPage.lead)}</p>
  <ul class="d-list">${pillars}</ul>
  <h2>作るときに気をつけていること</h2>
  <ul class="d-list d-two">${li(a.craft)}</ul>
</section>
<p class="p-foot">${esc(site.name)}　ポートフォリオ：https://woody-510.github.io/portfolio/</p>
</body></html>`;
  write("print/digest.html", html);
}

// ---------------------------------------------------------------- 年表
function buildTimeline() {
  const items = [
    ...works.map(w => ({ date: w.date, title: w.title, note: w.summary, type: w.entrances.includes("hand") ? "hand" : "ai", href: `works/${w.slug}.html` })),
    ...site.history
  ].sort((a, b) => b.date.localeCompare(a.date));
  const years = {};
  for (const it of items) (years[it.date.slice(0, 4)] ||= []).push(it);
  const body = `
<section class="hello"><h1>年表</h1><p>高校入学から今まで。作品と、学んだこと、学校や趣味の出来事を時期の順に並べています。</p></section>
<p class="legend"><span class="dot hand"></span>ほぼ自分の手で <span class="dot ai"></span>AIと一緒に <span class="dot study"></span>授業・独学 <span class="dot life"></span>学校・趣味・資格（作品ではない出来事）</p>
<div class="tl">${Object.keys(years).sort().reverse().map(y => `
  <section class="year"><h2>${y}</h2><ol>${years[y].map(it => `
    <li class="${it.type}"><span class="mm">${it.when ? esc(it.when) : it.date.length > 4 ? `${it.date.slice(5, 7)}月` : ""}</span><div>${it.href ? `<a href="${it.href}"><b>${esc(it.title)}</b></a>` : `<b>${esc(it.title)}</b>`}<p>${inline(it.note || "")}</p></div></li>`).join("")}
  </ol></section>`).join("")}
</div>`;
  write("timeline.html", page({ title: `年表｜${site.name}`, current: "timeline.html", body }));
}

// ---------------------------------------------------------------- 音楽・AIとの作り方・自己紹介（骨組み）
function buildMusic() {
  const body = `
<section class="hello"><h1>音楽</h1><p>作曲した曲と、自作のプラグインで作ったBGMです。試聴だけで、ダウンロードはできません。</p></section>
<section class="block"><h2>作曲した曲</h2><p class="todo-note"><mark class="todo">【要確認】</mark>載せる曲は本人が選ぶ（段階4）。曲名は「曲1」「曲2」…に変え、サビ中心の30秒前後を試聴できるようにする。</p></section>
<section class="block"><h2>自作のプラグインで作ったBGM</h2><p class="todo-note"><mark class="todo">【要確認】</mark>Woody Class のプラグインで作ったBGM（さたぷよ、YouTube用など）。プラグインとさたぷよのページでも触れる。</p></section>`;
  write("music.html", page({ title: `音楽｜${site.name}`, current: "music.html", body }));
}
function buildAI() {
  const A = site.aiPage;
  const ul = items => `<ul class="ai-ex">${items.map(x => `<li>${inline(x)}</li>`).join("")}</ul>`;
  const body = `
<section class="hello"><h1>AIとの作り方</h1><p>${inline(A.lead)}</p></section>
<section class="block"><h2>いつもの流れ</h2><ol class="ai-flow">${A.flow.map(x => `<li>${inline(x)}</li>`).join("")}</ol></section>
${A.sections.map((sec, i) => `<section class="block"><h2><span class="num">${i + 1}</span>${esc(sec.h)}</h2><p>${inline(sec.p)}</p><p class="ai-ex-h">作品での例</p>${ul(sec.ex)}</section>`).join("")}
${A.others ? `<section class="block"><h2>作品以外でも</h2><p>${inline(A.others.p)}</p>${A.others.groups.map(g => `<p class="ai-ex-h">${esc(g.h)}</p>${ul(g.items)}`).join("")}</section>` : ""}
<section class="block"><h2>就活でも同じ考え方</h2><p>${inline(A.jobhunt.p)}</p>${ul(A.jobhunt.items)}</section>
<section class="block"><h2>このサイトもAIで作りました</h2><p>${inline(A.thissite.p)}</p><dl class="ai-say">${A.thissite.items.map(x => `<dt>「${inline(x.say)}」</dt><dd>${inline(x.why)}</dd>`).join("")}</dl></section>`;
  write("ai.html", page({ title: `AIとの作り方｜${site.name}`, current: "ai.html", body }));
}
function buildAbout() {
  const skills = site.skills.map(s => `<tr><th scope="row">${esc(s.name)}</th><td>${s.how.map(h => `<span class="how">${esc(h)}</span>`).join("")}</td><td>${inline(s.note)}</td></tr>`).join("");
  const a = site.about || {};
  const items = list => `<dl class="items">${(list || []).map(x => `<div><dt>${esc(x.name)}</dt><dd>${inline(x.note)}</dd></div>`).join("")}</dl>`;
  const body = `
<section class="hello"><h1>自己紹介</h1><p>${inline(site.selfIntro)}</p></section>
<section class="profile">
  <dl class="items">
    <div><dt>名前</dt><dd>${esc(site.name)}（${esc(site.nameKana)}）${a.alias ? `<span class="note">活動名は ${esc(a.alias)}。${inline(a.aliasNote || "")}</span>` : ""}</dd></div>
    <div><dt>大学</dt><dd>${inline(a.school || "")}</dd></div>
  </dl>
</section>
<section class="block"><h2>わたしについて</h2><p>${inline(a.story || "")}</p></section>
<section class="block wide"><h2>数字で見る自分</h2><div class="stats" role="list">${[...site.stats.map(s => ({ ...s, value: s.value === "auto:works" ? String(works.length) : s.value })), ...(a.numbers || [])].filter(n => n.value !== "").map(n => `<div role="listitem"><b>${esc(n.value)}<small>${esc(n.unit)}</small></b><span>${esc(n.label)}${n.live && LIVE_HAS ? `<em class="live-tag"><span class="live-dot" aria-hidden="true"></span>自動更新</em>` : ""}</span></div>`).join("")}</div>${liveNote(true)}</section>
<section class="block"><h2>性格</h2>${items(a.personality)}</section>
${a.craft ? `<section class="block"><h2>作るときに気をつけていること</h2>${items(a.craft)}</section>` : ""}
<section class="block"><h2>趣味</h2>${items(a.hobbies)}</section>
<section class="block"><h2>好きなもの</h2>${items(a.favorites)}</section>
<section class="block"><h2>特技</h2>${items(a.skills)}</section>
${a.english ? `<section class="block"><h2>${esc(a.english.title)}</h2><p>${inline(a.english.note)}</p></section>` : ""}
<section class="block"><h2>資格・免許</h2>${items(a.licenses)}</section>
${a.job ? `<section class="block"><h2>${esc(a.job.title)}</h2><p>${inline(a.job.note)}</p></section>` : ""}
<section class="block"><h2>使っている道具</h2>${items(a.tools)}</section>
<section class="block"><h2>使っているAIと使い分け</h2>${items(a.ai)}<p class="todo-note">くわしくは<a href="ai.html">AIとの作り方</a>のページにまとめています。</p></section>
<section class="block"><h2>できること</h2>${site.skillsNote ? `<p class="todo-note">${inline(site.skillsNote)}</p>` : ""}
<div class="table"><table><thead><tr><th>言語・道具</th><th>どう身につけたか</th><th>使ったもの</th></tr></thead><tbody>${skills}</tbody></table></div></section>
<section class="block"><h2>年表</h2><p><a href="timeline.html">年表のページ</a>に、2024年からの流れをまとめています。</p></section>
<section class="block"><h2>連絡先</h2><p class="mail-line"><span class="mail">${esc(site.email)}</span> <button type="button" class="copy" data-copy="${esc(site.email)}">コピー</button></p></section>`;
  write("about.html", page({ title: `自己紹介｜${site.name}`, current: "about.html", body }));
}

// ---------------------------------------------------------------- 組み立て
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
copyDir(path.join(ROOT, "assets"), path.join(OUT, "assets"));
for (const dir of ["images", "pdf", "audio"]) if (fs.existsSync(path.join(ROOT, dir))) copyDir(path.join(ROOT, dir), path.join(OUT, dir));
buildIndex(); works.forEach(buildWork); works.forEach(buildPrint); buildDigest(); buildTimeline(); if (!site.hideMusic) buildMusic(); buildAI(); buildAbout();
write("robots.txt", "User-agent: *\nAllow: /\n"); // 検索に出さないのは各ページの noindex で行う（robots.txt で止めると noindex が読まれないため）
write(".nojekyll", "");

// ---------------------------------------------------------------- 【要確認】の数え上げ
// できあがったページを直接調べる（どのファイルから来た文でも見落とさないように）
const todo = [];
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]);
for (const f of walk(OUT).filter(f => f.endsWith(".html"))) {
  const n = (fs.readFileSync(f, "utf8").match(/【要確認】/g) || []).length;
  if (n) todo.push([path.relative(OUT, f).replace(/\\/g, "/"), n]);
}
console.log(`作品 ${works.length} 本、ページ ${works.length + 5} 枚を dist/ に作りました。`);
if (todo.length) {
  console.log(`【要確認】が残っています（${todo.reduce((s, [, n]) => s + n, 0)} か所）:`);
  for (const [f, n] of todo) console.log(`  ${f}: ${n}`);
  if (CHECK) { console.error("公開前の確認：【要確認】をすべて消してから公開してください。"); process.exit(1); }
}
