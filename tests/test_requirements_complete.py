"""要件定義書に書き残しが無いことを確かめる試験。

雛形の説明コメントが残ったまま承認に進んだり、機能がユースケースに出てこなかったりするのを落とす。
"""
import re

from test_docs import REQUIREMENTS
from test_features import FEATURES, feature_rows, read_features, section


def test_no_template_comments_left():
    """requirements.md と features.md に、雛形の `<!-- -->` が残っていない。"""
    left = [
        path.name
        for path in (REQUIREMENTS, FEATURES)
        if "<!--" in path.read_text(encoding="utf-8")
    ]
    assert left == [], f"雛形のコメントが残っている: {left}"


def test_every_required_feature_appears_in_a_use_case():
    """必須の機能すべてが、どれかのユースケース（`### UC-xx`）に出てくる。"""
    text = read_features()
    blocks = [
        b for b in re.split(r"^### ", section(text, "ユースケース"), flags=re.M)[1:]
        if b.startswith("UC-")
    ]
    assert blocks, "「## ユースケース」に `### UC-xx` の見出しが無い"
    used = {f for b in blocks for f in re.findall(r"F-\d+", b)}
    missing = [f for f, _, c in feature_rows(text) if c == "必須" and f not in used]
    assert missing == [], f"どのユースケースにも無い必須の機能: {missing}"


def test_additions_are_listed_in_readme():
    """「🟦 追加」の前提（P-xx）は、README の追加一覧にも載っている（講義の指定: 追加した分を分かるようにする）。"""
    added = re.findall(r"^\| (P-\d+) \| 🟦 追加", REQUIREMENTS.read_text(encoding="utf-8"), re.M)
    assert added, "requirements.md に「🟦 追加」の前提が無い"
    readme = (REQUIREMENTS.parent.parent / "README.md").read_text(encoding="utf-8")
    listed = section(readme, "こちらの判断で追加したもの")
    missing = [p for p in added if p not in listed]
    assert missing == [], f"README の追加一覧に無い: {missing}"
