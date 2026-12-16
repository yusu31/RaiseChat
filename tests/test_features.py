"""機能一覧（docs/features.md）の形を確かめる試験。

Phase 1 の完了条件「必須の機能に受け入れ条件（AC）がある」を、文章の決まりではなく
落ちる検査にする（docs/requirements.md §11）。

features.md の決まり:
- 「## 機能一覧」の表に、1機能1行で `| F-01 | 機能名 | 区分 | ... |` と書く（区分は 必須／できれば）
- 「## 受け入れ条件」の下に、機能ごとに `### F-01 機能名` の見出しを置き、
  `- AC-01: 確かめられる条件` を1つ以上書く
"""
import re
from pathlib import Path

FEATURES = Path(__file__).resolve().parent.parent / "docs" / "features.md"

ROW = re.compile(r"^\|\s*(F-\d+)\s*\|\s*([^|]*?)\s*\|\s*([^|]*?)\s*\|", re.M)
AC = re.compile(r"^- (AC-\d+):(.*)$", re.M)


def read_features() -> str:
    return FEATURES.read_text(encoding="utf-8")


def section(text: str, heading: str) -> str:
    """`## heading` から次の `## ` 見出しの手前までを返す。無ければ空文字。"""
    parts = text.split(f"\n## {heading}\n", 1)
    if len(parts) < 2:
        return ""
    return parts[1].split("\n## ", 1)[0]


def feature_rows(text: str) -> list[tuple[str, str, str]]:
    """機能一覧の表の行を (F番号, 機能名, 区分) で返す。"""
    return ROW.findall(section(text, "機能一覧"))


def acs_by_feature(text: str) -> dict[str, list[tuple[str, str]]]:
    """受け入れ条件の節を `### F-xx` ごとに分け、(AC番号, 本文) の一覧を返す。"""
    result: dict[str, list[tuple[str, str]]] = {}
    body = section(text, "受け入れ条件")
    for block in re.split(r"^### ", body, flags=re.M)[1:]:
        m = re.match(r"(F-\d+)", block)
        if m:
            result[m.group(1)] = [(n, t.strip()) for n, t in AC.findall(block)]
    return result


def test_feature_list_is_not_empty():
    """機能一覧が空でない（0件で検査が素通りしないように）。"""
    rows = feature_rows(read_features())
    assert rows, "機能一覧の表に F- の行が無い"


def test_every_feature_has_valid_category():
    """区分は「必須」か「できれば」のどちらか。"""
    bad = [(f, c) for f, _, c in feature_rows(read_features()) if c not in ("必須", "できれば")]
    assert bad == [], f"区分が 必須／できれば 以外: {bad}"


def test_every_required_feature_has_acceptance_criteria():
    """区分が「必須」の機能すべてに、中身のある AC が1つ以上ある。"""
    text = read_features()
    acs = acs_by_feature(text)
    missing = [
        f for f, _, c in feature_rows(text)
        if c == "必須" and not any(body for _, body in acs.get(f, []))
    ]
    assert missing == [], f"AC が無い必須の機能: {missing}"


def test_acceptance_criteria_ids_are_unique():
    """AC の番号が重複しない（テストやPRから番号で指すため）。"""
    ids = AC.findall(section(read_features(), "受け入れ条件"))
    names = [n for n, _ in ids]
    dup = sorted({n for n in names if names.count(n) > 1})
    assert dup == [], f"重複した AC 番号: {dup}"


def test_feature_ids_are_unique():
    """機能の F 番号が重複しない（同じ番号を2行書いても緑になる穴を塞ぐ）。"""
    ids = [f for f, _, _ in feature_rows(read_features())]
    dup = sorted({f for f in ids if ids.count(f) > 1})
    assert dup == [], f"重複した F 番号: {dup}"


def test_every_acceptance_section_belongs_to_a_listed_feature():
    """AC の節の F 番号は、すべて機能一覧にある（打ち間違いの見出しを残さない）。"""
    text = read_features()
    listed = {f for f, _, _ in feature_rows(text)}
    orphan = sorted(set(acs_by_feature(text)) - listed)
    assert orphan == [], f"機能一覧に無い F 番号の AC 節: {orphan}"
