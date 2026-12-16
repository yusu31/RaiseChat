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
    section = text.split("\n## 5. 非機能要件\n", 1)[1].split("\n## ", 1)[0]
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
