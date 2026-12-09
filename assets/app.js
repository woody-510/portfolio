// 入口の絞り込み、「作品の紹介／技術の中身」の切り替え、メールのコピー
(() => {
  const body = document.body;
  const names = (() => { try { return JSON.parse(document.getElementById("ent-names")?.textContent || "{}"); } catch { return {}; } })();
  const cards = [...document.querySelectorAll(".card")];
  const tiles = [...document.querySelectorAll(".tile")];
  const title = document.querySelector("[data-list-title]");
  const reset = document.querySelector(".reset");

  // ---- 入口（#dev のようにURLに残すので、そのまま人に送れる）
  function show(key) {
    if (!cards.length) return;
    const valid = key && names[key];
    let n = 0;
    for (const c of cards) {
      const hit = !valid || c.dataset.ent.split(" ").includes(key);
      c.hidden = !hit; if (hit) n++;
      for (const w of c.querySelectorAll(".why")) w.style.display = valid && w.dataset.for === key ? "block" : "";
    }
    for (const t of tiles) t.setAttribute("aria-pressed", String(valid && t.dataset.ent === key));
    if (title) title.textContent = valid ? `${names[key]}の作品（${n}）` : "すべての作品（新しい順）";
    if (reset) reset.hidden = !valid;
  }
  const fromHash = () => show(decodeURIComponent(location.hash.slice(1)));
  document.addEventListener("click", e => {
    const t = e.target.closest("button[data-ent]");
    if (!t) return;
    const key = t.dataset.ent;
    const next = key && location.hash.slice(1) !== key ? `#${key}` : " ";
    history.replaceState(null, "", next === " " ? location.pathname : next);
    fromHash();
    if (key) document.getElementById("list-h")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  });
  addEventListener("hashchange", fromHash);
  fromHash();

  // ---- 表示の切り替え（見た人ごとに覚えておく）
  const segs = [...document.querySelectorAll(".seg button")];
  function mode(m) {
    body.classList.toggle("mode-tech", m === "tech");
    for (const b of segs) b.setAttribute("aria-pressed", String(b.dataset.mode === m));
    try { localStorage.setItem("pf-mode", m); } catch {}
  }
  for (const b of segs) b.addEventListener("click", () => mode(b.dataset.mode));
  try { const m = localStorage.getItem("pf-mode"); if (m === "tech" && segs.length) mode("tech"); } catch {}

  // ---- メールアドレスのコピー
  for (const b of document.querySelectorAll("[data-copy]")) {
    b.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = "コピーしました"; }
      catch { const r = document.createRange(); const m = b.parentElement.querySelector(".mail"); if (m) { r.selectNodeContents(m); getSelection().removeAllRanges(); getSelection().addRange(r); } b.textContent = "選択しました"; }
      setTimeout(() => (b.textContent = "コピー"), 2000);
    });
  }
})();
