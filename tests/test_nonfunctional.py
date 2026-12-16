"""非機能要件（docs/requirements.md §5）の形を確かめる試験。

§5 の決まり「測り方が書けない項目は要件にしない」を、文章の決まりではなく落ちる検査にする。
表の1行が1項目。列は | 項目 | 目標値 | 根拠 | 測り方 |。
"""
import re
from pathlib import Path

REQUIREMENTS = Path(__file__).resolve().parent.parent / "docs" / "requirements.md"


def nonfunctional_rows() -> list[list[str]]:
    """§5 の表の本文の行を、セルの一覧で返す（見出し行と区切り行は除く）。"""
    text = REQUIREMENTS.read_text(encoding="utf-8")
    parts = text.split("\n## 5. 非機能要件\n", 1)
    assert len(parts) == 2, "requirements.md に「## 5. 非機能要件」の見出しが無い"
    section = parts[1].split("\n## ", 1)[0]
    rows = []
    for line in section.splitlines():
        if not line.startswith("|"):
            continue
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if cells[0] == "項目" or re.fullmatch(r"-+", cells[0]):
            continue
        rows.append(cells)
    return rows


def test_nonfunctional_table_is_not_empty():
    """表に項目が1つ以上ある（0行で緑にならない）。"""
    assert nonfunctional_rows(), "§5 の表に項目が無い"


def test_every_nonfunctional_row_has_target_reason_and_method():
    """各項目の目標値・根拠・測り方が空でない。"""
    blanks = [
        f"{cells[0]}: {name}"
        for cells in nonfunctional_rows()
        for name, value in zip(["目標値", "根拠", "測り方"], (cells + ["", "", ""])[1:4])
        if not value
    ]
    assert blanks == [], f"§5 の空欄: {blanks}"


def test_every_nonfunctional_row_has_exactly_four_columns():
    """表の列は 項目・目標値・根拠・測り方 の4つ。セルに `|` が混ざると列がずれて空欄検査をすり抜ける。"""
    bad = [f"{cells[0]}: {len(cells)}列" for cells in nonfunctional_rows() if len(cells) != 4]
    assert bad == [], f"列数が4でない行: {bad}"


def test_every_target_value_contains_a_number():
    """目標値に数字がある（「確かめられる数値で書く」という §5 の決まりを検査にする）。"""
    # 「P-13」「AC-01」のような参照番号の数字は、目標値の数字として数えない
    no_number = [
        cells[0] for cells in nonfunctional_rows()
        if not re.search(r"\d", re.sub(r"[A-Z]+-\d+", "", cells[1]))
    ]
    assert no_number == [], f"目標値に数字が無い項目: {no_number}"


def test_password_length_matches_between_requirements_and_features():
    """§5 の「安全（パスワード）」と features.md の AC-03 で、パスワードの最小・最大文字数が同じ。"""
    row = next(c for c in nonfunctional_rows() if c[0] == "安全（パスワード）")
    want = re.search(r"(\d+) 文字以上.*?(\d+) 文字まで", row[1])
    assert want, f"§5 の目標値から文字数を読めない: {row[1]}"
    features = (REQUIREMENTS.parent / "features.md").read_text(encoding="utf-8")
    ac = next(l for l in features.splitlines() if l.startswith("- AC-03:"))
    got = re.search(r"パスワードは\s*(\d+)〜(\d+)\s*文字", ac)
    assert got, f"AC-03 から文字数を読めない: {ac}"
    assert got.groups() == want.groups(), f"AC-03 {got.groups()} と §5 {want.groups()} が違う"
