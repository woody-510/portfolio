# 本人の話し言葉の引用を、polite_map.py の対応表で敬語の形に置きかえる。
# 使い方：python scripts/apply-polite.py   （作品ページ、PDFの元、site.json を書きかえる）
import os, glob, sys, re
HERE = os.path.dirname(os.path.abspath(__file__)); SITE = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from polite_map import MAP

def apply(text):
    # 長いものから置きかえる（短い引用が長い引用の一部のことがあるため）
    for k in sorted(MAP, key=len, reverse=True):
        text = text.replace('「' + k + '」', '「' + MAP[k] + '」')
    return text

files = glob.glob(os.path.join(SITE, 'content', 'works', '*.md')) + glob.glob(os.path.join(SITE, 'pdf-src', '*.md')) + [os.path.join(SITE, 'content', 'site.json')]
n = 0
for f in files:
    t = open(f, encoding='utf-8').read(); u = apply(t)
    if u != t:
        open(f, 'w', encoding='utf-8').write(u); n += 1
print('changed files:', n)
