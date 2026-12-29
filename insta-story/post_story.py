#!/usr/bin/env python3
"""コメドロボー三ノ宮 インスタストーリー自動投稿（毎日10:16 JST、1日3〜5枚）
認証はプロジェクトのNetwork secret（graph.facebook.com の Authorization ヘッダー、tsumugi-post-link のシステムユーザートークン）がプロキシで付く。
使い方: python3 post_story.py [--dry] [--date 2027-01-05]
"""
import sys, json, time, datetime, urllib.request, urllib.parse

BASE = 'https://raw.githubusercontent.com/srikro1011-glitch/haccp-kiroku/claude/project-thread-n06tj4/insta-story/img/'
API = 'https://graph.facebook.com/v21.0'
IG = '17841416427078309'  # @komedorobo.2026
# 休み（定休日の木曜以外）
OFF = {'2026-12-31', '2027-01-01', '2027-01-02'}
NENMATSU = {'2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'}
# 祝日の木曜は営業（2027年の木曜の祝日。その都度確認）
THU_OPEN = {'2027-02-11', '2027-04-29', '2027-09-23'}
START = datetime.date(2026, 12, 30)
# お店紹介5枚を流す日（毎週月曜。足したい日は SHOUKAI_EXTRA へ）。この日は商品の代わりにお店紹介
SHOUKAI_EXTRA = set()

def is_shoukai(x):
    return x.weekday() == 0 or x.isoformat() in SHOUKAI_EXTRA

def items():
    # 18枚: 毎日ちがう品・ちがう型になる順番
    return [f"item_{'ABC'[(k // 6 + k) % 3]}{k % 6 + 1}" for k in range(18)]

def is_off(x):
    xs = x.isoformat()
    return xs in OFF or (x.weekday() == 3 and xs not in THU_OPEN)

def n_items(x):
    # 1日3〜5枚: 営業日=案内1＋商品3（4枚）、休み=案内1＋商品2（3枚）、月曜=お店紹介5枚
    xs = x.isoformat()
    if is_off(x):
        return 2
    if is_shoukai(x) and xs not in NENMATSU:
        return 0
    return 3

def plan(d):
    s = d.isoformat()
    # これまでに使った商品の数（START から前日まで）で続きを回す
    n, x = 1, START  # 1から＝12/29のテストで流した item_A1 は後回し
    while x < d:
        n += n_items(x)
        x += datetime.timedelta(days=1)
    k = n_items(d)
    goods = [items()[(n + i) % 18] for i in range(k)]
    if s == '2027-01-01':
        return ['info_shinnen'] + goods  # 元日だけ新年のあいさつ
    if is_off(d):
        return (['info_nenmatsu'] if s in NENMATSU else ['info_oyasumi']) + goods
    if is_shoukai(d) and s not in NENMATSU:
        return [f'shoukai_{i}' for i in range(1, 6)]
    info = 'info_nenmatsu' if s in NENMATSU else 'info_yoyaku'
    return [info] + goods

def call(method, path, params):
    url = f"{path if path.startswith('http') else API + path}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url, method=method, headers={'Authorization': 'Bearer dummy'})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"{e.code} {e.read().decode()[:500]}")

def post(name):
    c = call('POST', f'/{IG}/media', {'image_url': BASE + name + '.jpg', 'media_type': 'STORIES'})
    cid = c['id']
    for _ in range(20):
        st = call('GET', f'/{cid}', {'fields': 'status_code'}).get('status_code')
        if st == 'FINISHED':
            break
        if st == 'ERROR':
            raise RuntimeError(f'container error {name}')
        time.sleep(3)
    return call('POST', f'/{IG}/media_publish', {'creation_id': cid})['id']

if __name__ == '__main__':
    args = sys.argv[1:]
    d = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).date()
    if '--date' in args:
        d = datetime.date.fromisoformat(args[args.index('--date') + 1])
    p = plan(d)
    print(d, p)
    if '--dry' in args:
        sys.exit(0)
    for name in p:
        print(name, '->', post(name))
