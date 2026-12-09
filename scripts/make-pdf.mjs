// 紹介PDFを作る。先に node build.mjs で dist/print/作品.html を作っておく。
//   node scripts/make-pdf.mjs            … pdf-src にある全部
//   node scripts/make-pdf.mjs office-escape … 1本だけ
// Microsoft Edge を画面なしで動かして A4 の PDF にし、pdf/作品.pdf に置く（サイトにはそのまま載る）。
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const EDGE = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find(p => fs.existsSync(p));
if (!EDGE) { console.error("Microsoft Edge が見つかりません"); process.exit(1); }

const only = process.argv[2];
const slugs = fs.readdirSync(path.join(ROOT, "pdf-src")).filter(f => f.endsWith(".md")).map(f => f.replace(/\.md$/, "")).filter(s => !only || s === only);

fs.mkdirSync(path.join(ROOT, "pdf"), { recursive: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "pdf-edge-"));
for (const slug of slugs) {
  const html = path.join(ROOT, "dist", "print", `${slug}.html`);
  if (!fs.existsSync(html)) { console.error(`${slug}: dist/print/${slug}.html がありません（先に node build.mjs）`); continue; }
  const out = path.join(ROOT, "pdf", `${slug}.pdf`);
  execFileSync(EDGE, ["--headless=new", "--disable-gpu", "--no-pdf-header-footer", "--virtual-time-budget=8000", `--user-data-dir=${profile}`, `--print-to-pdf=${out}`, pathToFileURL(html).href], { stdio: "ignore" });
  console.log(`${slug}: ${(fs.statSync(out).size / 1024 / 1024).toFixed(1)}MB`);
}
// まとめの1冊
if (!only || only === "digest") {
  const html = path.join(ROOT, "dist", "print", "digest.html");
  const out = path.join(ROOT, "pdf", "portfolio-digest.pdf");
  if (fs.existsSync(html)) {
    execFileSync(EDGE, ["--headless=new", "--disable-gpu", "--no-pdf-header-footer", "--virtual-time-budget=8000", `--user-data-dir=${profile}`, `--print-to-pdf=${out}`, pathToFileURL(html).href], { stdio: "ignore" });
    console.log(`digest: ${(fs.statSync(out).size / 1024 / 1024).toFixed(1)}MB`);
  }
}
fs.rmSync(profile, { recursive: true, force: true });
