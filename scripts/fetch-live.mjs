// 変わる数字（YouTube の登録者数など）を取ってきて content/live.json に書く。
// GitHub Actions で毎日、build.mjs の前に動く（.github/workflows/pages.yml）。
// 鍵（YouTube の APIキー）は GitHub の Secrets に YT_API_KEY として入れる。ファイルには書かない。
// 鍵がない・取れなかったときは、その項目を書かない（ページは site.json の手で書いた数字を出す）。
import fs from "node:fs";

const OUT = new URL("../content/live.json", import.meta.url);
const YT_HANDLE = process.env.YT_HANDLE || "@WoodyClass";
const GH_USER = process.env.GH_USER || "woody-510";

const live = { fetchedAt: new Date().toISOString() };
let prev = {};
try { prev = JSON.parse(fs.readFileSync(OUT, "utf8")); } catch {}

async function getJSON(url, headers = {}) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
}

// YouTube：登録者数・投稿本数・総再生回数
if (process.env.YT_API_KEY) {
  try {
    const u = new URL("https://www.googleapis.com/youtube/v3/channels");
    u.search = new URLSearchParams({ part: "statistics", forHandle: YT_HANDLE, key: process.env.YT_API_KEY });
    const data = await getJSON(u);
    const st = data.items?.[0]?.statistics;
    if (!st) throw new Error("チャンネルが見つからない");
    live.youtube = {
      subscribers: st.hiddenSubscriberCount ? null : Number(st.subscriberCount),
      videos: Number(st.videoCount),
      views: Number(st.viewCount),
    };
    console.log("YouTube:", live.youtube);
  } catch (e) {
    console.warn("YouTube の数字を取れなかった：", e.message);
    if (prev.youtube) live.youtube = prev.youtube;
  }
} else {
  console.log("YT_API_KEY がないので YouTube は取らない");
  if (prev.youtube) live.youtube = prev.youtube;
}

// GitHub：公開しているリポジトリの数
try {
  const headers = process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {};
  const u = await getJSON(`https://api.github.com/users/${GH_USER}`, headers);
  live.github = { publicRepos: u.public_repos };
  console.log("GitHub:", live.github);
} catch (e) {
  console.warn("GitHub の数字を取れなかった：", e.message);
  if (prev.github) live.github = prev.github;
}

fs.writeFileSync(OUT, JSON.stringify(live, null, 2) + "\n");
