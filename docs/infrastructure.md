# インフラ設計: RaiseChat

> 有料サービスの利用・外部への公開は、実行前に本人へ確認する。

公開の形を選んだ理由・却下した案・費用の出どころは [ADR-0006](adr/0006-公開の構成と費用.md) が正本。ここは「その形をどう組むか」の細部を書く。実際に作るのは Phase 10（Phase 7-d の後に、AWS の上で先に確かめる分だけ短い時間作る。下の表）。

## 構成

公開の構成のコードは [terraform/](../terraform/README.md)。

### 手元（開発）
| 部品 | 動かし方 | ポート |
|---|---|---|
| 画面（Vite の開発サーバー） | `npm run dev` | 5173 |
| API・WebSocket（Spring Boot） | `./gradlew bootRun` | 8080 |
| PostgreSQL 18.7 | Docker Compose（公式の `postgres:18.7` の入れ物） | 5432 |
| 添付の置き場 | ディスクのフォルダ（Git の管理外） | — |

- ブラウザは 5173 だけを開く。Vite が `/api` と `/ws` を 8080 へ中継するので、画面・API・WebSocket が同じオリジンになる（ADR-0002。Cookie と CSRF を素直に使うため）
- ポートは CLAUDE.md の表で固定する。使用中でも別のポートで代わりに起動しない（CLAUDE.md）

### CI（GitHub Actions）
| ジョブ | 中身 |
|---|---|
| gitleaks | 秘密情報の混入を調べる（§5 の安全（秘密情報）） |
| 文書の試験 | `tests/` の pytest（要件・機能・法令の書き漏れ） |
| フロント | lint・型の確認・テスト・ビルド（Phase 5 で中身を入れる） |
| バック | ビルド・テスト。DB を使うテストのために、ジョブに `services: postgres`（`postgres:18.7`）を足す（Phase 5） |
| 自動コードレビュー | claude-code-action（法令の観点を含む prompt） |

CI はクラウドに何も作らない。公開の作業（Terraform）は手元から本人の確認の後に行う（CD は作らない。期間限定の公開で、自動で作られると費用が予定外に出るため）。

### 公開（Phase 10・確認期間だけ）

```mermaid
flowchart LR
  U[ブラウザ] -- HTTPS --> CF[CloudFront]
  CF -- "HTTPS<br>/api/* と /ws<br>＋秘密のヘッダー" --> ALB[ALB]
  CF -- "それ以外（画面）" --> S3W[(S3: 画面の静的ファイル)]
  ALB -- "秘密のヘッダーが合うときだけ" --> APP[ECS Fargate<br>Spring Boot 1 タスク]
  APP --> RDS[(RDS for PostgreSQL 18<br>db.t4g.micro 1 台)]
  APP --> S3F[(S3: 添付・非公開)]
  APP -.-> SM[Secrets Manager]
```

| 部品 | 設定の要点 | 理由 |
|---|---|---|
| CloudFront | HTTPS だけ（HTTP は HTTPS へ転送）。`/api/*`・`/ws` は ALB へ、キャッシュしない・Cookie とヘッダーを全部渡す。それ以外は S3 へ、知らないパスは `index.html` を返す（画面の中の移動のため）。**この置き換えは CloudFront の「カスタムエラーレスポンス」では作らない**。カスタムエラーレスポンスは配信全体（`/api/*` を含む）に効くので、API の 403・404 が `index.html` の 200 に化け、画面が権限の拒否を見分けられなくなる（実物でも確認済み＝ADR-0012）。代わりに、画面（S3）の振り分けにだけ CloudFront Functions を付け、拡張子の無いパスを `/index.html` に書き換える | ADR-0002（Cookie）・ADR-0004（通知は HTTPS が前提） |
| CloudFront → ALB のヘッダー | ①自分の CloudFront だけが付ける**秘密のヘッダー**（値は Terraform が乱数で作る。読む相手がいないので Secrets Manager には置かない）②`CloudFront-Viewer-Address`（送り元の IP。オリジンリクエストポリシーで渡す） | ADR-0008（IP の偽装を防ぐ） |
| CloudFront → ALB の暗号化 | `origin.<ドメイン>` と ACM の証明書で HTTPS だけにする。ALB は 443 だけを開ける | ADR-0014 |
| ALB | セキュリティグループは CloudFront のマネージドプレフィックスリストだけを許可。**さらにリスナーの規則で秘密のヘッダーを確かめ、無い・違うときは 403**。アイドルタイムアウトは WebSocket が切れにくいよう 300 秒（推測。Phase 10 で確かめる） | プレフィックスリストは他人の CloudFront も通すため（ADR-0008） |
| ECS Fargate | タスクは 1 つに固定（自動で増やさない）。0.25vCPU・0.5GB から始め、足りなければ 0.5vCPU・1GB。足りるかは Phase 7-d の後に同じ大きさのタスクで測る（Argon2id の 1 回の照合・添付の中身の判定・51MB の送信。design.md §4.1） | ADR-0001（内蔵ブローカー）・ADR-0002（メモリのセッション） |
| RDS | 公開しない（アプリのセキュリティグループからだけ）。自動バックアップ 1 日 1 回・保存 1 日以上。暗号化を有効にする | §5 の復旧（RPO 24 時間） |
| S3（添付） | すべての公開アクセスを止める。アプリのロールだけが読み書きできる（最小権限）。取得は 5 分の署名つき URL | ADR-0005・AC-38 |
| S3（画面） | 公開アクセスは止め、CloudFront（OAC）からだけ読める | |
| アクセスログ | **CloudFront と ALB のアクセスログは有効にしない** | 送り元の IP が残るため（F-02 の法令確認・ADR-0006）。障害はアプリのログ（IP・本文を出さない。design.md §5）で調べる |
| アプリのログ | CloudWatch Logs。保存は 7 日（推測。確認期間に足りる長さ） | 消し忘れても残る量を小さくする |
| 新規登録 | 10 人まで受け付ける（`RAISECHAT_REGISTRATION_MAXUSERS=10`）。止めるときは `RAISECHAT_REGISTRATION_ENABLED=false` | ADR-0013（R-01） |

### Phase 7-d の後に AWS で確かめること（#42。2026-12-18 に確認済み＝[ADR-0012](adr/0012-AWSの実物で確かめた結果.md)）

設計レビュー（2026-12-17）で Phase 6 に入れたが、本番のコードに `/ws` が無いうちは試す物が無いので後ろへ移した。Phase 10 まで待たないのは、直しが公開の直前に集まらないようにするため。

- CloudFront → ALB → Fargate を短い時間だけ作り（費用は**実行の直前に本人へ確認**。確かめたら destroy）、WebSocket が CloudFront 越しにつながる・心拍で 5 分以上切れない・Origin の確認が公開の URL で通り、他のオリジンで断られる（design.md §4.2）
- API の 403・404 が `index.html` に化けない（上の CloudFront の行）
- S3 の署名つき URL で返したときの `Content-Type`・`Content-Disposition`・`nosniff` の有無（design.md §4.1）

### 確かめること（Phase 10 の確認の表に入れる）
- 添付の置き場（S3）に実物が無いアバターを読むと、500 ではなく 404 になる（`s3:ListBucket` が効いている。#42 では確かめていない）
- ALB へ直接送ったとき・秘密のヘッダー無しで送ったときに、どちらも届かない（403）
- 利用者が `CloudFront-Viewer-Address` を付けて送っても、CloudFront の値で上書きされる（ADR-0008 の推論）
- WebSocket が CloudFront と ALB を通ってつながり、5 分以上何も送らなくても切れない（切れても画面がつなぎ直す）
- RDS のバックアップから戻す手順を 1 回試し、かかった時間を記録する（§5 の RTO 2 時間）
- CloudWatch Logs に、IP・本文・検索の語・添付の署名つき URL が出ていない（公開の環境で主な操作をした後にログを検索して 0 件。Phase 8 の手元の確認とは別に、公開の設定でもう一度）

## 費用の見積もり
内訳と出どころは [ADR-0006](adr/0006-公開の構成と費用.md)。

| 項目 | 月額の目安 | 本人確認 |
|---|---|---|
| 手元・CI | $0（GitHub Actions は公開リポジトリの無料枠） | 不要 |
| Phase 7-d の後の AWS の確認（S3 に数回置く・Fargate を短時間。作ったら消す） | 1 回 約 $0.2（約 25 円。2 時間動かす見込み。時間単価は下の行。推測） | **実行の直前に確認** |
| 公開（時間で課金される部分。約 $0.080／時） | 2 週間で約 $27（動かし続けると 730 時間で約 $58） | **Phase 10 の apply の直前に確認**（無料プランか有料プランかも一緒に） |
| CloudFront・S3・通信量 | 数円（確認の規模。推測） | 同上 |

費用の見張りは、すでにある AWS Budgets（実績 $0.01 超でメール）。止め方は [operations.md](operations.md)。

## 秘密情報の扱い
値はここにもリポジトリにも書かない（`.env` は Git の管理外。置くのは `.env.example` の名前だけ）。

| 秘密 | 手元 | CI | 公開 |
|---|---|---|---|
| DB のパスワード | `.env` | CI の中だけの使い捨ての値（ワークフローに書いてよい。外から届かない入れ物のため） | Secrets Manager（RDS が作る管理パスワード） |
| CloudFront → ALB の秘密のヘッダーの値 | 不要 | 不要 | Terraform が乱数で作る（state と AWS の設定の中だけ） |
| 自動コードレビューのトークン | 不要 | GitHub の Secrets（`CLAUDE_CODE_OAUTH_TOKEN`） | 不要 |
| Terraform の state（秘密のヘッダーの値が平文で入る） | 不要 | 不要 | 本人の手元のファイル（`*.tfstate` を `.gitignore` に入れる。リポジトリに入れない）。destroy の後に消す |
| AWS の鍵 | 本人の手元の AWS の設定（ルートユーザーは使わない・MFA） | **置かない**（CI からクラウドを触らない） | タスクのロール（鍵を持たせない） |
| 確認用のアカウントのパスワード（ADR-0013） | — | — | 本人が講師に直接渡す。リポジトリ・Issue・PR に書かない |
