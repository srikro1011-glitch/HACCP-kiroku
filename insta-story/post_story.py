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

IDS = ['9333', '9415', '9547', '9566', '9653', '9709']
# 文ちがい29枚（同じ写真で文を変えたもの）。値＝元の写真
VARS = {'var_30':'h01','var_31':'h01','var_32':'h02','var_33':'h04','var_34':'h05','var_35':'h01','var_36':'h07','var_37':'h12','var_38':'h02','var_39':'h12',"var_01": "s1", "var_02": "s2", "var_03": "9333", "var_04": "9415", "var_05": "s2", "var_06": "s1", "var_07": "9415", "var_08": "9333", "var_09": "9333", "var_10": "9415", "var_11": "9547", "var_12": "9566", "var_13": "9653", "var_14": "9709", "var_15": "9653", "var_16": "9415", "var_17": "9547", "var_18": "9566", "var_19": "9333", "var_20": "9547", "var_21": "9709", "var_22": "9566", "var_23": "9333", "var_24": "s2", "var_25": "9333", "var_26": "9547", "var_27": "9566", "var_28": "9709", "var_29": "s2"}

MAIN = [f'var_{i}' for i in range(30, 40)]  # 平岡さん写真の寄り＋説明文つき（毎日1枚目に必ず入れる）

def pool(main=False):
    # main=True: 主役10枚 / main=False: 商品18枚＋文ちがい29枚＝47枚。{名前: 元の写真}
    d = {f"item_{p}{i + 1}": IDS[i] for p in 'ABC' for i in range(6)}
    d.update(VARS)
    return {k: v for k, v in d.items() if (k in MAIN) == main}

def sequence(k, main=False):
    # k周目の並び（周ごとに順番をシャッフル、日付で決まるので毎回同じ結果）
    import random
    names = sorted(pool(main))
    random.Random((2000 if main else 1000) + k).shuffle(names)
    return names

def pick(pos, cnt, main=False):
    # pos番目から、同じ写真がかぶらないように cnt 枚えらぶ。次の pos も返す
    P = pool(main); got, photos = [], set()
    L = len(P)
    while len(got) < cnt:
        name = sequence(pos // L, main)[pos % L]
        pos += 1
        if P[name] in photos:
            continue
        got.append(name); photos.add(P[name])
    return got, pos

def pick_day(pa, pb, cnt):
    # 1枚目は主役10枚から、残りは47枚から
    if cnt == 0:
        return [], pa, pb
    a, pa = pick(pa, 1, True)
    b, pb = pick(pb, cnt - 1)
    return a + b, pa, pb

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
    pa, pb, x = 0, 0, START
    while x < d:
        _, pa, pb = pick_day(pa, pb, n_items(x))
        x += datetime.timedelta(days=1)
    goods, _, _ = pick_day(pa, pb, n_items(d))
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
