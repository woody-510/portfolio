# 長谷川 優 ポートフォリオ

就活用のポートフォリオサイト。作品のデータのファイルから、公開用のHTMLを組み立てる。

## 作品を足すとき（これだけでよい）

1. `content/works/_template.md` をコピーして、`content/works/` に置く。
   - ファイル名は英数字とハイフン（例：`my-game.md`）。名前がそのままページのURL（`works/my-game.html`）になる。
2. 中身を書き換える（書き方はひな形の中の説明のとおり）。
3. 画像やPDFがあれば、`images/` や `pdf/` に入れて、その場所を書く。
4. 組み立てる：

   ```
   node build.mjs
   ```

   `dist/` にサイトができる。`dist/index.html` をブラウザで開くと確かめられる。

作品のカード、作品ページ、年表、入口の「○作品」、数字の帯の「作品」の数は、自動で増える。
ほかのファイルは触らなくてよい。

## そのほかを変えるとき

| 変えたいもの | ファイル |
|---|---|
| 名前、自己紹介、連絡先、数字の帯、入口、そのほかに作ったもの、年表の出来事（授業など）、できること | `content/site.json` |
| 見た目（色、文字、余白） | `assets/style.css`（いちばん上の変数で色を変えられる） |
| 入口の絞り込み、表示の切り替えの動き | `assets/app.js` |
| ページの作り（音楽、AIとの作り方、自己紹介など） | `build.mjs` |

## 公開前の確認

```
node build.mjs --check
```

文章に `【要確認】` が1つでも残っていると、止まって場所を表示する。本人が確認した文から `【要確認】` を消していく。

- 全ページに `<meta name="robots" content="noindex, nofollow">` が入っている（検索に出さない）。robots.txt では止めない（止めると noindex が読まれず、URLだけ検索に出ることがあるため）。
- 秘密情報（`.env`、APIキーなど）はこのフォルダに入れない。

## 公開のしくみ

GitHubのリポジトリに置くと、`.github/workflows/pages.yml` が `node build.mjs --check` で組み立てて、GitHub Pages に公開する。
`【要確認】` が残っていると公開されない（わざとそうしている）。

## 注意

- Node.js だけで動く。ほかに入れるものはない。
- このPCの Node.js（v24 の Windows 版）は、日本語を含む場所で `fs.cpSync` を使うと異常終了する。`build.mjs` では自前のコピーを使っている。

## 自動で変わる数字

`scripts/fetch-live.mjs` が YouTube と GitHub の数字を取り、`content/live.json` に書きます（GitHub では毎朝6時に自動）。
文章の中に `{{live:youtube.videos|314}}` と書くと、取れた数字に置きかわります（取れなければ `|` のうしろ）。
`{{live:youtube.subscribers||登録者#人・}}` のように3つ目を書くと、取れたときだけ `#` を数字にして出します。`{{live:date}}` は取った日です。
YouTube の数字には APIキー（GitHub の Secrets の `YT_API_KEY`）が要ります。手順は `管理\手順_YouTubeの数字を自動で出す.md`。
