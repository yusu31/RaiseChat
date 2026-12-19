"""score_colors.py の計算式を、答えの分かっている値で確かめる（Issue #98）。
使い方: python verify_formulas.py（失敗すると AssertionError で止まる）
- ΔE2000: Sharma, Wu, Dalal (2005) の検証用データの 2 組
- APCA: 0.0.98G の公表の例 3 つ
- WCAG: #1c58d9 と白（design-system.md の値）
"""
import score_colors as s

checks = [
    ('ΔE2000 組 1', s.de2000((50, 2.6772, -79.7751), (50, 0, -82.7485)), 2.0425, 0.0001),
    ('ΔE2000 組 2', s.de2000((50, 3.1571, -77.2803), (50, 0, -82.7485)), 2.8615, 0.0001),
    ('APCA #888 / #fff', s.apca('#888888', '#ffffff'), 63.06, 0.01),
    ('APCA #000 / #fff', s.apca('#000000', '#ffffff'), 106.04, 0.01),
    ('APCA #fff / #000', s.apca('#ffffff', '#000000'), -107.88, 0.01),
    ('WCAG #1c58d9 / #fff', s.wcag('#1c58d9', '#ffffff'), 6.09, 0.005),
]
for name, got, want, tol in checks:
    assert abs(got - want) <= tol, f'{name}: {got} != {want}'
    print(f'OK {name}: {got:.4f}（期待 {want}）')
print(f'{len(checks)} 件すべて一致')
