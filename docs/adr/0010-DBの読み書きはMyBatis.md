# ADR-0010: DB の読み書きは MyBatis で行う

| 日付 | 決めた人 | 関連 |
|---|---|---|
| 2026-12-17 | Claude（Phase 5 は本人の指示で止まらずに進めるため、事後に本人が確認する） | Issue #38・tech-stack.md |

## 状態
採用（比較済み・2026-12-17）

## 状況
- 設計には、行のロック（`FOR SHARE`）・`ON CONFLICT DO NOTHING`・`GREATEST`／`LEAST`・`ILIKE` のように、SQL を直接書く読み書きがある（design.md・database-design.md）
- 表は Flyway の SQL で作る

## 決定
MyBatis（`mybatis-spring-boot-starter` 4.1.0）を使う。値は必ず `#{}` で渡し、`${}`（文字列の連結）は使わない。

公式の対応表は Spring Boot 4.1 までだが、4.2.0 で起動と読み書きのテストが通ることを確かめた（2026-12-17）。

## 検討した代替案
| 案 | 良い点 | 悪い点 | 採用／却下の理由 |
|---|---|---|---|
| A（採用）MyBatis | 書いた SQL がそのまま動く。行を型に詰める手間が少ない。前の制作物（RaiseTimeLine）で使った | SQL を自分で全部書く。Spring Boot の新しい版への対応が後から来る | 設計の SQL をそのまま書ける |
| B Spring の `JdbcClient` | 追加の部品が要らない | 行を型に詰めるコードを自分で書く | MyBatis が Spring Boot の版に合わなくなったときの代案 |
| C Spring Data JPA | 単純な読み書きは書かなくてよい。前の制作物（TaskManagement）で使った | 上の SQL はほとんど生の SQL になる。関連の読み込みで SQL の回数が増えやすい | 2 つの書き方が混ざる |
| D Spring Data JDBC | JPA より単純 | 権限の絞り込みや結合は結局 SQL を書く | 利点が小さい |

## 結果
- **良くなること**: どの SQL が流れるかがコードから分かる
- **悪くなること・引き受けるリスク**: 列を足すと SQL を直す場所が増える
- **見直す条件**: Spring Boot の版を上げて MyBatis が動かなくなったとき（B へ）
