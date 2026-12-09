# 作品ページの本文と、作品メモ・企画メモから、紹介PDFの元の文章（pdf-src/作品.md）を作る。
# 使い方：python scripts/gen-pdf-src.py   （office-escape は手で書いたので作り直さない）
import os, re, glob, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from polite_map import MAP as POLITE
def apply_polite(t):
    for k in sorted(POLITE, key=len, reverse=True): t = t.replace('「' + k + '」', '「' + POLITE[k] + '」')
    return t

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(HERE)
J = os.path.dirname(SITE)
M = os.path.join(J, '作品メモ')
W = os.path.join(SITE, 'content', 'works')
O = os.path.join(SITE, 'pdf-src')
B = chr(92)

MAP = {
 'ai-trap-pdf': ['作品メモ_AIトラップPDF_調査レポート版_Claude.md'],
 'analysis': ['作品メモ_解析学大全_ClaudeCode.md'],
 'basketball': ['作品メモ_バスケ大会サイトの編集マニュアル_Claude.md'],
 'haunted-spot': ['作品メモ_心霊スポット潜入のネタ動画（3D）_Claude Code.md'],
 'kairo-cinema': ['作品メモ_回廊シネマ（動画作品サイトの背景と公開）_Claude Code.md'],
 'katachi-synth': ['企画メモ_Katachi_Claude.md'],
 'konton': ['企画メモ_Konton_Claude.md'],
 'monaka': ['企画メモ_Webコメントレイヤー_Claude.md', '企画メモ_monaka_Claude Code.md', '作品メモ_monaka_Claude Code.md'],
 'morning-news': ['企画メモ_朝のニュース番組のネタ動画（めざましいテレビ）_Claude Code.md', '作品メモ_朝のニュース番組のネタ動画（めざましいテレビ）_Claude Code.md'],
 'neta-douga': ['企画メモ_ネタ動画シリーズの作り方（指示書と反省文の仕組み）_Claude Code.md'],
 'online-briefing': ['企画メモ_Zoom会社説明会のネタ動画_Claude Code.md', '作品メモ_Zoom会社説明会のネタ動画_Claude Code.md'],
 'ramen-video': ['企画メモ_料理YouTuber風のネタ動画（豚骨醤油ラーメン）_Claude Code.md', '作品メモ_料理YouTuber風のネタ動画（豚骨醤油ラーメン）_Claude Code.md'],
 'ronpa': ['企画メモ_Ronpa_Claude.md'],
 'satapuyo': ['作品メモ_さたぷよ_ClaudeCode.md'],
 'study-videos': ['企画メモ_授業動画の指示書_Claude.md', '作品メモ_データ科学テスト対策動画（第1-6章）_Claude Code.md'],
 'toitsu': ['企画メモ_トーイツ_Claude.md', '作品メモ_トーイツ_ClaudeCode.md'],
 'tsuzumi-beats': ['企画メモ_Tsuzumi_Claude.md', '作品メモ_Woody Tsuzumi Beats_Claude Code.md', '作品メモ_Woody Tsuzumi Beats（1.1.0アップデート）_Claude Code.md'],
 'tv-shopping': ['企画メモ_ムトーカ堂テレビショッピング_Claude Code.md', '作品メモ_ムトーカ堂テレビショッピング_Claude Code.md'],
 'wasei-chords': ['企画メモ_WAON_Hibiki_Narashi_Claude.md'],
 'wedding-video': ['企画メモ_結婚披露宴の記録ビデオ（ネタ動画）_Claude Code.md'],
 'youtube-woody-class': ['作品メモ_YouTube解説動画_Claude Code.md'],
}
SEC = [('企画の流れ', '企画の流れ'), ('決めたことと、その理由', '決めたことと、その理由'), ('考えが変わったところ', '考えが変わったところ'),
       ('指示書の工夫', '指示書の工夫'), ('作った流れ', '制作の流れ'), ('工夫した指示', 'AIへの指示の工夫'), ('修正の記録', '修正の記録'),
       ('苦労したこと・どう解決したか', '苦労したことと、どう解決したか'), ('使ったツール・技術', '使ったツールと技術'), ('数字', '数字')]
DROP = re.compile(r'不明|推測|要確認|本人に聞|未確認|わからない|分からない')
# ネタ動画は、笑いの中身（使った言葉、セリフ、ボケ）に触れる行を外す（本物の番組として見せる方針）
NETA = {'haunted-spot','morning-news','online-briefing','ramen-video','tv-shopping','wedding-video','neta-douga'}
NETA_DROP = re.compile(r'ワード|攻撃|ボケ|お前|笑|ネタ|悪口|天丼|オチ|大喜利|触れない間違い|崩|ふざけ|「|『|高橋|メッシ|日高屋|ちいかわ|ウソ|うそ|変な|割り込|わざと|おかしい|ずれ|ずら|まじめ|真面目|崩壊|脱線|花ではない|言葉の候補|候補を番号|過去の回|過去のワード|指定|寿司|化粧品|言葉も使う|いじ|コーンマヨ|スーパーカー')
# サイトに出さない言葉（友人の名前など）。見つかったら止める
NG = re.compile(r'佐太郎|さたろう|よだし|大川|ゆうたろう|ゆたうろう|吉田|水沼|琉空|亮介|りょうすけ|佐野太郎')

def clean(l):
    l = l.replace('本人', '自分').replace('このチャット', 'この制作').replace('チャット', 'やりとり')
    return l.replace('C:' + B + 'Users' + B + 'yu_hs' + B, '')

def sections(text):
    out, cur = {}, None
    for ln in text.split('\n'):
        m = re.match(r'^## (.+?)\s*$', ln)
        if m:
            cur = re.sub(r'（.*?）', '', m.group(1)).strip(); out.setdefault(cur, []); continue
        if cur is not None: out[cur].append(ln)
    return out

for f in sorted(glob.glob(os.path.join(W, '*.md'))):
    slug = os.path.basename(f)[:-3]
    if slug in ('_template', 'songs', 'office-escape'): continue
    body = open(f, encoding='utf-8').read().split('---', 2)[2].strip()
    extra = []
    for mf in MAP.get(slug, []):
        secs = sections(open(os.path.join(M, mf), encoding='utf-8').read())
        for key, title in SEC:
            if key not in secs: continue
            lines = [clean(l) for l in secs[key] if l.strip() and not DROP.search(l) and not (slug in NETA and NETA_DROP.search(l))]
            fixed = []
            for l in lines:
                l = re.sub(r'^(\s*)\d+\.\s+', r'\1- ', l)  # 1. の行は箇条書きにする（サイトの書式に番号つきの行がないため）
                if re.match(r'^\s*(- )?\*\*[^*]+\*\*\s*[：:]?\s*$', l): continue  # 中身の消えた見出しだけの行
                if re.search(r'[：:]\s*$', l): continue  # 「：」で終わって中身がない行
                fixed.append(l)
            if fixed: extra.append(f'### {title}\n\n' + '\n'.join(fixed) + '\n')
    md = body + '\n\n'
    if extra:
        md += '## 制作の記録（詳しく）\n\nAIとやりとりした記録から、流れ、決めたこと、指示の工夫、直したことをまとめた。\n\n' + '\n'.join(extra)
    md = apply_polite(md)
    hit = NG.search(md)
    if hit: print('!! NG', slug, hit.group(0)); continue
    open(os.path.join(O, slug + '.md'), 'w', encoding='utf-8').write(md)
    print(slug, len(md), 'memo' if extra else 'page')
