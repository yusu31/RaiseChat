# RaiseChat

<!-- 1〜2行で何を作るか（読む人が最初に見る一文） -->

作成日: 2026-12-15 ／ 型: web-react-spring

<!-- CI バッジ: GitHub に push したら次の行を有効にする（OWNER/REPO を直す）
[![CI](https://github.com/OWNER/REPO/actions/workflows/ci.yml/badge.svg)](https://github.com/OWNER/REPO/actions/workflows/ci.yml) -->

> **この README は2段階で育てる。** kick の直後は「作業する人向け」（下の「5分で始める」）が主。**公開の工程で、見る人（採用担当・他の人）向けに書き換える**: 「デモ」から「ライセンス」までの空の節（`<!-- -->` だけの節）を埋め、使わない節は消す。公開前に、この案内の引用も消す。

## 5分で始める

1. この README と `CLAUDE.md` を読む（プロジェクトの約束事）
2. `docs/requirements.md` の §11 で、今どのフェーズか確認する
3. 次にやることを GitHub の Issue にする（Issue テンプレを使う）

## 現在の状況
<!-- 今どこまでできているか（フェーズと、動くもの・まだ動かないもの）を数行。更新日を添える。`rt progress` の1行を貼ってもよい -->

## デモ

本物のアプリを動かした録画を置く（例: `docs/demo/demo.gif`）。撮り方は [納品書](docs/delivery.md) §3 の台本 `e2e/demo/demo.spec.ts`（Playwright）で、何度でも撮り直せる。

<!-- ![デモ](docs/demo/demo.gif) -->

## 主な機能

| 機能 ID | 機能 | 状態 |
|---|---|---|
| F-01 |  |  |

<!-- 正本は docs/features.md。ここは見る人向けの要約（機能の数より、なぜ作ったかが伝わるように） -->

## こちらの判断で追加したもの

講師の要件には無く、こちらの判断で足したもの（🟦）。追加するたびに、この表に 1 行足す。機能を追加するときは、先に講師・メンターへ Discord で確認する。今の時点で、**追加した機能は 0 件**（下の表は、文書の整理と作り方の決まりの追加）。

| 🟦 追加したもの | 種類 | 理由 | 詳しく |
|---|---|---|---|
| ペルソナ 2 人 | 文書の整理 | 画面の流れと優先度を考えるため | requirements.md §3 |
| ユースケース UC-01〜06 | 文書の整理 | 誰が何をするかで、機能の抜けを確かめるため（中の機能は講師の要件のまま） | features.md |
| P-16: スマホのブラウザでも崩れずに使える | 画面の作り | Slack はスマホでも使える（アプリは作らない） | requirements.md §4・§5 |
| P-17: 時刻は UTC で保存し、端末の時刻で表示する | 作り方の決まり | 並び順と表示がずれにくい | requirements.md §4 |

## 画面

画面ごとに見出しと1枚の画像（`docs/screens/`）を置く（2×2 の表でもよい）。

<!-- ### 一覧
![一覧](docs/screens/list.png) -->

## 構成図
<!-- 全体の構成を1枚（Mermaid か画像）。公開しない・常時稼働させない理由があるなら、ここに書く -->

## 技術スタック

| 分野 | 技術と版 |
|---|---|
| バックエンド | Java 25・Spring Boot 4.2.0・Spring Security 7.2.0・MyBatis 3.5.19・Flyway 12.11.0・Gradle 9.9.4 |
| リアルタイム | Spring WebSocket＋STOMP（Spring Framework 7.1.0）・@stomp/stompjs 7.5.0 |
| フロントエンド | React 19.3.1・TypeScript 6.0.3・Vite 8.4.4・React Router 8.5.5・Tailwind CSS 4.3.5・Base UI 1.10.0・Node.js 24 |
| データベース | PostgreSQL 18.7 |
| テスト | JUnit 6.1.3・Testcontainers 2.0.5・Vitest 5.1.2・Testing Library 16.3.3・Playwright 1.66.0 |
| CI | GitHub Actions・claude-code-action（自動レビュー）・gitleaks |
| 公開 | AWS（CloudFront・ALB・ECS Fargate・RDS・S3）・Terraform 1.15.5 |

選んだ理由・採用しなかった技術・細かい部品の版は [docs/tech-stack.md](docs/tech-stack.md)。

## 起動手順

必要なもの: Docker（起動しておく）・Node.js 24・Java 21 以上（ビルドに使う JDK 25 は Gradle が取得する）。

```bash
cp .env.example .env              # 初回だけ。中のパスワードを好きな値にする
docker compose up -d              # DB
(cd backend && sh ./gradlew bootRun)                 # API（8080）
(cd frontend && npm ci && npm run dev)               # 画面（別の端末。5173）
```

ブラウザで http://localhost:5173 を開く（動作確認は Chromium 系。Safari は http の手元では Cookie が付かない可能性があり、未確認）。

Windows で受け入れ確認をするときは、リポジトリ直下の `受け入れ確認を始める.cmd` をダブルクリックすると、上の起動とブラウザの窓の準備を一度に行う（詳しくは docs/delivery.md §4）。

外部への公開の手順と注意は Phase 10 でまとめる。

### 環境変数
| 名前 | 意味 |
|---|---|
| `POSTGRES_PASSWORD` | 手元の DB のパスワード（`.env` に書く。`.env` は Git に入れない） |

## 使い方

<!-- 画面の操作を、触る順に3〜5行 -->

## 工夫した点・設計判断
<!-- 「なぜそう作ったか」を3〜5点。採用した案と、却下した案の理由（正本は docs/adr/）。機能の数より、ここが伝わる -->

## 詰まった点と解決
<!-- 詰まったこと → 原因 → どう解決したか。実際にあったことだけを書く -->

## 既知の制限
<!-- 今できないこと・見送ったこと（正本は納品書 docs/delivery.md §5） -->

## テスト
<!-- 品質チェックのコマンド（CLAUDE.md が正本）と、実行件数。例: 「41 件 全て合格（実行日）」 -->

## 開発ワークフロー
Issue → branch → PR → merge の順で進める。ブランチ名・コミットの書き方は `CLAUDE.md` を参照。

## ドキュメント一覧

| 文書 | 内容 |
|---|---|
| [docs/requirements.md](docs/requirements.md) | 要件定義とフェーズ |
| [docs/features.md](docs/features.md) | 機能一覧と受け入れ条件 |
| [docs/tech-stack.md](docs/tech-stack.md) | 使う技術と、採用しなかった技術 |
| [docs/testing-design.md](docs/testing-design.md) | テストの設計 |
| [docs/delivery.md](docs/delivery.md) | 納品書（AC の対照・デモ・既知の不具合・本人の判定） |
| [docs/glossary.md](docs/glossary.md) | 用語集 |
| [docs/licenses.md](docs/licenses.md) / [docs/credits.md](docs/credits.md) | 採用物のライセンスと出典 |

## 設定

`.harness.json` に merge の方針・guard の強さ・学習モードがある。**変更できるのは本人だけ**（AI は書き換えない）。
自分だけの指示（ローカルのパスなど）は `CLAUDE.local.md` に書く。Git 管理外（`.gitignore` 済み）なので共有されない。
GitHub 側の設定は [docs/ruleset.md](docs/ruleset.md) を参照。

## 名前の由来（任意）
<!-- 名前に込めた意味。無ければこの節を消す -->

## 課題提出（任意）
<!-- RaiseTech の課題のときだけ書く。提出するファイルと提出先。課題でなければこの節を消す -->

## ライセンス
<!-- 例: MIT。採用物のライセンスは docs/licenses.md -->
