"""機能ごとの法令確認（docs/features.md「## 法令確認」）の形を確かめる試験。

講義 No.46「法令違反になるものはちょこちょこ出てくる。事前確認が必要」を、実装の前に落ちる検査にする。
決まり: 機能一覧のすべての F 番号に `| F-01 | 関わる法令（または 該当なし） | 確認したこと・理由 | 出典 |` を1行書く。
「該当なし」でも、なぜ該当しないかの理由を書く（空欄でないだけで素通りさせないため）。
"""
import re

from test_features import feature_rows, read_features, section

ROW = re.compile(r"^\|\s*(F-\d+)\s*\|(.*)$", re.M)


def legal_rows() -> dict[str, list[str]]:
    """法令確認の表を {F番号: [法令, 確認したこと・理由, 出典]} で返す。"""
    body = section(read_features(), "法令確認")
    rows = {}
    for f, rest in ROW.findall(body):
        rows[f] = [c.strip() for c in rest.strip().rstrip("|").split("|")]
    return rows


def test_every_feature_has_a_legal_check_row():
    """機能一覧のすべての F 番号に、法令確認の行がある。"""
    listed = [f for f, _, _ in feature_rows(read_features())]
    assert listed, "機能一覧が空"
    missing = [f for f in listed if f not in legal_rows()]
    assert missing == [], f"法令確認の行が無い機能: {missing}"


def test_every_legal_check_row_is_filled():
    """各行の「法令」「確認したこと・理由」「出典」が空でない（該当なしにも理由と出典）。"""
    blanks = [
        f"{f}: {name}"
        for f, cells in legal_rows().items()
        for name, value in zip(["法令", "確認したこと・理由", "出典"], (cells + ["", "", ""])[:3])
        if not value
    ]
    assert blanks == [], f"法令確認の空欄: {blanks}"


def test_legal_check_rows_belong_to_listed_features():
    """法令確認の表に、機能一覧に無い F 番号が無い。"""
    listed = {f for f, _, _ in feature_rows(read_features())}
    orphan = sorted(set(legal_rows()) - listed)
    assert orphan == [], f"機能一覧に無い F 番号: {orphan}"
