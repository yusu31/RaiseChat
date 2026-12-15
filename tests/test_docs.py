"""要件定義書（docs/requirements.md）の形を確かめる最初の試験。

kick の直後から CI を緑にするために置く（0件の pytest は失敗扱いになるため）。
ページ（本番のコード）ができたら、Playwright の試験をこの隣に足していく。
"""
import re
from pathlib import Path

REQUIREMENTS = Path(__file__).resolve().parent.parent / "docs" / "requirements.md"


def read_requirements() -> str:
    return REQUIREMENTS.read_text(encoding="utf-8")


def test_requirements_has_all_sections():
    """§1〜§13 の見出しがそろっている（§6〜9 は1つの見出しにまとまっている）。"""
    text = read_requirements()
    expected = ["1.", "2.", "3.", "4.", "5.", "6〜9.", "10.", "11.", "12.", "13."]
    missing = [n for n in expected if not re.search(rf"^## {re.escape(n)} ", text, re.M)]
    assert missing == [], f"見出しが足りない: {missing}"


def test_phase_table_starts_at_0_and_is_consecutive():
    """§11 のフェーズ表が Phase 0 から番号の抜けなく並んでいる。"""
    text = read_requirements()
    section = text.split("## 11. フェーズ", 1)[1].split("\n## ", 1)[0]
    phases = [int(n) for n in re.findall(r"^\| (\d+) \|", section, re.M)]
    assert phases, "§11 にフェーズ表の行が無い"
    assert phases == list(range(len(phases))), f"フェーズ表の番号: {phases}"
