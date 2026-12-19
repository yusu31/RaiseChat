"""色の案を 48 本つくり、今の A・B と合わせた 50 本を 5 つの軸で採点する（RaiseChat Issue #98・2026-12-19）。
重み: ①未読30 ②読みやすさ25 ③差別化20 ④慣れ15 ⑤意味の色10（本人が承認）。

使い方: python score_colors.py scores.json（numpy が要る。文書の試験の CI には入れない）
計算式の検証: python verify_formulas.py
"""
import json
import math
import sys

import numpy as np

# ---------- 色の変換 ----------
def hex2rgb(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])

def rgb2hex(c):
    return '#' + ''.join(f'{int(round(max(0, min(1, x)) * 255)):02x}' for x in c)

def to_lin(c):
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)

def from_lin(c):
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(np.clip(c, 0, None), 1 / 2.4) - 0.055)

M = np.array([[0.4124564, 0.3575761, 0.1804375], [0.2126729, 0.7151522, 0.0721750], [0.0193339, 0.1191920, 0.9503041]])
Minv = np.linalg.inv(M)
WHITE = np.array([0.95047, 1.0, 1.08883])

def f(t):
    return np.where(t > (6 / 29) ** 3, np.cbrt(t), t / (3 * (6 / 29) ** 2) + 4 / 29)

def finv(t):
    return np.where(t > 6 / 29, t ** 3, 3 * (6 / 29) ** 2 * (t - 4 / 29))

def rgb2lab(c):
    x = M @ to_lin(c) / WHITE
    fx, fy, fz = f(x)
    return np.array([116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)])

def lch2rgb(L, C, H):
    a, b = C * math.cos(math.radians(H)), C * math.sin(math.radians(H))
    fy = (L + 16) / 116
    xyz = np.array([finv(fy + a / 500), finv(fy), finv(fy - b / 200)]) * WHITE
    lin = Minv @ xyz
    return from_lin(lin), bool(np.all(lin >= -1e-4) and np.all(lin <= 1 + 1e-4))

def lch_of(hexc):
    L, a, b = rgb2lab(hex2rgb(hexc))
    return L, math.hypot(a, b), math.degrees(math.atan2(b, a)) % 360

def in_gamut_lch(L, C, H):
    """色域に入る最大の彩度まで C を下げる"""
    while C > 0:
        rgb, ok = lch2rgb(L, C, H)
        if ok:
            return rgb2hex(rgb), C
        C -= 0.5
    return rgb2hex(lch2rgb(L, 0, H)[0]), 0

# ---------- 指標 ----------
def wcag(a, b):
    la = float(np.dot([0.2126, 0.7152, 0.0722], to_lin(hex2rgb(a))))
    lb = float(np.dot([0.2126, 0.7152, 0.0722], to_lin(hex2rgb(b))))
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)

def apca(txt, bg):
    def Y(h):
        c = hex2rgb(h)
        y = float(np.dot([0.2126729, 0.7151522, 0.0721750], c ** 2.4))
        return y + (0.022 - y) ** 1.414 if y < 0.022 else y
    yt, yb = Y(txt), Y(bg)
    if yb > yt:
        s = (yb ** 0.56 - yt ** 0.57) * 1.14
        return 0 if s < 0.1 else (s - 0.027) * 100
    s = (yb ** 0.65 - yt ** 0.62) * 1.14
    return 0 if s > -0.1 else (s + 0.027) * 100

def de2000(l1, l2):
    L1, a1, b1 = l1
    L2, a2, b2 = l2
    C1, C2 = math.hypot(a1, b1), math.hypot(a2, b2)
    Cb = (C1 + C2) / 2
    G = 0.5 * (1 - math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7)))
    a1p, a2p = (1 + G) * a1, (1 + G) * a2
    C1p, C2p = math.hypot(a1p, b1), math.hypot(a2p, b2)
    h1p = math.degrees(math.atan2(b1, a1p)) % 360
    h2p = math.degrees(math.atan2(b2, a2p)) % 360
    dLp, dCp = L2 - L1, C2p - C1p
    dh = h2p - h1p
    if C1p * C2p == 0:
        dh = 0
    elif dh > 180:
        dh -= 360
    elif dh < -180:
        dh += 360
    dHp = 2 * math.sqrt(C1p * C2p) * math.sin(math.radians(dh / 2))
    Lbp, Cbp = (L1 + L2) / 2, (C1p + C2p) / 2
    if C1p * C2p == 0:
        hbp = h1p + h2p
    elif abs(h1p - h2p) <= 180:
        hbp = (h1p + h2p) / 2
    else:
        hbp = (h1p + h2p + 360) / 2 if h1p + h2p < 360 else (h1p + h2p - 360) / 2
    T = 1 - 0.17 * math.cos(math.radians(hbp - 30)) + 0.24 * math.cos(math.radians(2 * hbp)) + 0.32 * math.cos(math.radians(3 * hbp + 6)) - 0.20 * math.cos(math.radians(4 * hbp - 63))
    dth = 30 * math.exp(-(((hbp - 275) / 25) ** 2))
    Rc = 2 * math.sqrt(Cbp ** 7 / (Cbp ** 7 + 25 ** 7))
    Sl = 1 + 0.015 * (Lbp - 50) ** 2 / math.sqrt(20 + (Lbp - 50) ** 2)
    Sc, Sh = 1 + 0.045 * Cbp, 1 + 0.015 * Cbp * T
    Rt = -math.sin(math.radians(2 * dth)) * Rc
    return math.sqrt((dLp / Sl) ** 2 + (dCp / Sc) ** 2 + (dHp / Sh) ** 2 + Rt * (dCp / Sc) * (dHp / Sh))

# Machado ほか 2009、重さ 1.0（線形 RGB に掛ける）
CVD = {
    'P型': np.array([[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]]),
    'D型': np.array([[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]]),
    'T型': np.array([[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]]),
}

def sim(hexc, m):
    return rgb2hex(from_lin(np.clip(m @ to_lin(hex2rgb(hexc)), 0, 1)))

def de(a, b):
    return de2000(rgb2lab(hex2rgb(a)), rgb2lab(hex2rgb(b)))

def hue_dist(h1, h2):
    d = abs(h1 - h2) % 360
    return min(d, 360 - d)

# ---------- 比べる相手（docs/design-benchmark.md。Slack・Discord は公開のブランド色で、画面の実測ではない） ----------
REFS = [
    ('Zulip', '#4f86db', 'light'),
    ('Rocket.Chat', '#156ff5', 'light'),
    ('Mattermost', '#1c58d9', 'dark'),
    ('Element', '#007a61', 'light'),
    ('Teams', '#5b5fc7', 'light'),
    ('Slack（参考）', '#4a154b', 'dark'),
    ('Discord（参考）', '#5865f2', 'dark'),
]
DANGER, SUCCESS = '#b3261e', '#1e8e3e'  # 成功の緑は design-system に無いので、一般的な緑で代用（仮置き）

# ---------- 候補をつくる ----------
def make(h, mode):
    # アクセント: 白の上で 4.5 以上になる、いちばん明るい L（彩度は色域の最大まで、上限 70）
    best = None
    for L10 in range(700, 200, -5):
        L = L10 / 10
        hx, C = in_gamut_lch(L, 70, h)
        if wcag(hx, '#ffffff') >= 4.5:
            best = hx
            break
    if best is None:
        raise ValueError(f'色相 {h}° では白の上で 4.5 を満たす色が見つからない')
    acc = best
    if mode == 'light':
        side, _ = in_gamut_lch(97, 3, h)
        stext, smuted = '#242424', '#5c5c5c'
        badge, btext = acc, '#ffffff'
    else:
        side, _ = in_gamut_lch(22, 22, h)
        stext, smuted = '#ffffff', in_gamut_lch(84, 8, h)[0]
        badge, _ = in_gamut_lch(88, 60, h)
        btext = side
    return dict(hue=h, mode=mode, accent=acc, sidebar=side, sidebar_text=stext, sidebar_muted=smuted, badge=badge, badge_text=btext)

def score(c):
    a, s = c['accent'], c['sidebar']
    # ① 未読が見つかる: バッジと地の ΔE（通常＋3 つの色覚の型のうち最小）。40 で満点
    des = [de(c['badge'], s)] + [de(sim(c['badge'], m), sim(s, m)) for m in CVD.values()]
    s1 = min(min(des) / 40, 1) * 100
    # ② 読みやすさ: アクセントを白の上の文字にしたときの APCA（75 で満点）と、サイドバーの彩度（20 以下で満点、60 で 0）
    lc = abs(apca(a, '#ffffff'))
    _, sc, _ = lch_of(s)
    s2 = 0.5 * min(lc / 75, 1) * 100 + 0.5 * max(0, min(1, (60 - sc) / 40)) * 100
    # ③ 差別化: いちばん近い相手との距離（アクセントの ΔE。同じ明暗のサイドバーなら半分に数える）。30 で満点
    dists = []
    for _, ra, rm in REFS:
        d = de(a, ra)
        dists.append(d * (0.5 if rm == c['mode'] else 1))
    s3 = min(min(dists) / 30, 1) * 100
    # ④ 慣れ: アクセントの色相が相手の ±30° に入る割合と、サイドバーの明暗が同じ割合の平均
    ah = lch_of(a)[2]
    near = sum(hue_dist(ah, lch_of(ra)[2]) <= 30 for _, ra, _ in REFS) / len(REFS)
    same = sum(rm == c['mode'] for _, _, rm in REFS) / len(REFS)
    s4 = (near + same) / 2 * 100
    # ⑤ 意味の色とぶつからない: 危険・成功の色相からの距離の小さいほう（45° で満点）
    s5 = min(min(hue_dist(ah, lch_of(DANGER)[2]), hue_dist(ah, lch_of(SUCCESS)[2])) / 45, 1) * 100
    total = 0.30 * s1 + 0.25 * s2 + 0.20 * s3 + 0.15 * s4 + 0.10 * s5
    gates = wcag(a, '#ffffff') >= 4.5 and wcag(c['sidebar_text'], s) >= 4.5 and wcag(c['sidebar_muted'], s) >= 4.5 and wcag(c['badge_text'], c['badge']) >= 4.5
    return dict(c, s1=s1, s2=s2, s3=s3, s4=s4, s5=s5, total=total, gate=gates,
                min_de=min(des), apca=lc, side_chroma=sc, nearest=min(dists), accent_hue=ah)

def current():
    # 今の案 A・B も同じ物差しで測る
    A = dict(hue=None, mode='light', accent='#1c58d9', sidebar='#f7f8fa', sidebar_text='#242424', sidebar_muted='#616161', badge='#1c58d9', badge_text='#ffffff')
    B = dict(hue=None, mode='dark', accent='#0e3b43', sidebar='#0e3b43', sidebar_text='#ffffff', sidebar_muted='#c9d6d8', badge='#c6f432', badge_text='#0e3b43')
    return [('今の A', A), ('今の B', B)]

def final():
    # design-review の後に theme.css に入れた値（C のサイドバー・D のバッジを手で直した）。同じ物差しで測り直す
    C = dict(make(90, 'dark'), sidebar='#3a3112', badge_text='#3a3112')
    D = dict(make(75, 'light'), badge='#8a5a00')
    return [('C 直した後', C), ('D 直した後', D)]

if __name__ == '__main__':
    rows = [score(make(h, m)) for h in range(0, 360, 15) for m in ('light', 'dark')]
    for name, c in current():
        rows.append(dict(score(c), name=name))
    for name, c in final():
        rows.append(dict(score(c), name=name))
    if len(sys.argv) < 2:
        sys.exit('使い方: python score_colors.py <出力する JSON のパス>')
    with open(sys.argv[1], 'w', encoding='utf-8') as fp:
        json.dump(rows, fp, ensure_ascii=False, indent=1)
    ok = sorted([r for r in rows if r['gate']], key=lambda r: -r['total'])
    print('門（WCAG 4.5）を通った数:', len(ok), '/', len(rows))
    print('順位 名前/色相 明暗 アクセント 地 バッジ | ①未読 ②読み ③差別 ④慣れ ⑤意味 | 合計')
    for i, r in enumerate(ok, 1):
        nm = r.get('name') or f"{r['hue']:>3}°"
        print(f"{i:>2} {nm:>5} {r['mode']:<5} {r['accent']} {r['sidebar']} {r['badge']} | {r['s1']:5.1f} {r['s2']:5.1f} {r['s3']:5.1f} {r['s4']:5.1f} {r['s5']:5.1f} | {r['total']:5.1f}")
