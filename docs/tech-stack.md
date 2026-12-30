# 技術スタック: RaiseChat

型: web-react-spring

## 採用する技術
版は 2026-12-17 に実在と最新版を確かめた（Maven Central・npm・endoflife.date）。「Spring Boot が版を決める」部品の数字は、実際にビルドに入っている版（2026-12-30 に `gradlew dependencies` で確認）。リリース後は固定する。方式の比較と却下した案は docs/adr/ に 1 判断 1 ファイルで書いた。

| 役割 | 技術 | 版 | 選んだ理由 | 比較した状況 |
|---|---|---|---|---|
| 言語（バックエンド） | Java（Eclipse Temurin） | 25（LTS） | 新しい LTS。Spring Boot 4.2 が対応（17〜27）。サポートは 2030-09 まで | 比較済み（21 は 2028-09 まで。新規なら長い方） |
| バックエンド | Spring Boot | 4.2.0 | 主軸の技術を深め、課題の本題（リアルタイム・権限・レビュー）に集中する。4.2 の無償サポートは 2027-12 まで（4.0 は 2026-12 で終わる） | 比較済み |
| 認証・認可 | Spring Security（Spring Boot が版を決める） | 7.2.0 | 標準のセッション＋CSRF（`csrf.spa()`）。パスワードは Argon2id | 比較済み（[ADR-0002](adr/0002-ログインの方式.md)） |
| WebSocket の認可 | `spring-security-messaging` | 7.2.0（Spring Boot が決める） | Spring Security の WebSocket 用の部品（CONNECT の CSRF・利用者の確認） | 比較なし（Spring Security の標準の部品） |
| リアルタイム通信 | Spring WebSocket＋STOMP（`spring-boot-starter-websocket`）／画面は `@stomp/stompjs` | 4.2.0（中身の Spring Framework は 7.1.0）／7.5.0 | Spring の標準。宛先ごとの配信と購読の認可 | 比較済み（[ADR-0001](adr/0001-リアルタイム通信の方式.md)） |
| フロントエンド | React | 19.3.1 | 型（web-react-spring）の選択に含まれる | 比較済み |
| 型 | TypeScript | 6.0.3 | 型つきの lint（typescript-eslint 8.76.0）が対応するのは 6.1 未満のため。最新の 7.0.2 は lint が未対応 | 比較済み |
| 画面の組み立て | Vite | 8.4.4 | 手元で `/api`・`/ws` をバックエンドへ中継し、同じオリジンにできる（ADR-0002） | 比較なし（型に含まれる。Phase 5 で使って問題があれば比べる） |
| データベース | PostgreSQL | 18.7（手元・CI・テスト。RDS は 18 系を指定） | 前の制作物で使っている。RDS が 18.7 に対応（19 は RDS ではまだ試用版） | 比較済み（検索の方式は [ADR-0003](adr/0003-日本語の部分一致検索.md)） |
| DB のマイグレーション | Flyway（`spring-boot-starter-flyway`） | 12.11.0（Spring Boot が決める。Flyway だけの最新は 13.15.0・2026-12-17 確認） | SQL のファイルをそのまま書けて、適用済みの書き換えを検出して止まる（[database-design.md](database-design.md)）。RaiseTimeLine で使い、Spring Boot 4 では専用の starter が要ることも分かっている | 比較済み（下の却下案） |
| DB の読み書き | MyBatis（`mybatis-spring-boot-starter`） | 4.1.0（中身の MyBatis は 3.5.19） | 設計の SQL（行のロックなど）をそのまま書ける | 比較済み（[ADR-0010](adr/0010-DBの読み書きはMyBatis.md)） |
| ログインの失敗回数の記録 | Caffeine（メモリのキャッシュ） | 3.3.1（Spring Boot が決める） | 期限と件数の上限を持て、時計を差し替えてテストできる（[ADR-0008](adr/0008-総当たり対策と上限の数値.md)） | 比較なし（ADR-0008 で例に挙げた部品。自作の Map だと期限切れの掃除と件数の上限を自分で作ることになる） |
| 画面の切り替え | React Router（`react-router`） | 8.5.5 | React で広く使われ、URL ごとの画面とログインの移動を書ける | 比較済み（下の却下案） |
| テスト用の DB | Testcontainers（`testcontainers-postgresql`） | 2.0.5（Spring Boot が決める） | テストのたびに空の PostgreSQL 18 を立て、手元と CI で同じになる | 比較済み（下の却下案） |
| ビルド（バックエンド） | Gradle（Wrapper） | 9.9.4（2026-12-10。Spring Boot 4.2 と組めるかは Phase 5 で確かめる） | RaiseTimeLine・TaskManagement で使った。Wrapper で版をリポジトリに固定できる | 比較済み（下の却下案） |
| 入れ物（手元の DB・CI・公開のアプリ） | Docker／Docker Compose（`postgres:18.7`） | 18.7（イメージの版を 2026-12-30 に固定。それまでは `postgres:18` で、手元は 18.6 のままだった） | 手元・CI・RDS の DB の版をそろえる。公開の ECS Fargate は入れ物の形が前提（ADR-0006） | 比較済み（下の却下案） |
| ブラウザ通知 | Notification API（Service Worker の `showNotification()`） | ブラウザの標準 | 開いている間だけ通知。サーバーの部品が要らない | 比較済み（[ADR-0004](adr/0004-ブラウザ通知の送り方.md)） |
| 添付の置き場 | Amazon S3（公開）／ディスク（手元） | — | API で検査して保存。取得は参加者だけ | 比較済み（[ADR-0005](adr/0005-添付ファイルの置き場.md)） |
| S3 の操作 | AWS SDK for Java 2.x（`s3`） | 2.61.2（BOM） | 署名つき URL を作れる公式の部品。鍵はタスクのロールから取る | 比較なし（AWS の公式の SDK） |
| 本文の装飾 | react-markdown・remark-gfm・remark-breaks | 10.1.0・4.0.1・4.0.0 | 生の HTML を文字のまま出せる | 比較済み（[F-12 の詳細設計](features/マークダウン.md)） |
| CI・自動レビュー | GitHub Actions・claude-code-action・gitleaks | ワークフローで SHA 固定 | 講師の指定（自動コードレビュー） | 導入済み |
| 公開 | AWS（CloudFront・ALB・ECS Fargate・RDS・S3）・Terraform | Terraform 1.15.5・AWS の部品 6.75.0・random の部品 3.9.1（`.terraform.lock.hcl`） | 前作で作成・削除を実機で通した形。確認期間だけ動かす（2 週間で約 $27） | 比較済み（[ADR-0006](adr/0006-公開の構成と費用.md)） |
| テスト（バックエンド） | JUnit（`spring-boot-starter-webmvc-test`） | JUnit 6.1.3・AssertJ 3.27.7（Spring Boot が決める） | Spring Boot の公式の雛形に含まれる | 比較なし（雛形の標準。困ったら比べる） |
| テスト（フロントエンド） | Vitest・Testing Library・jsdom | 5.1.2・16.3.3・31.3.0 | Vite の設定をそのまま使える | 比較済み（下の却下案） |
| lint（フロントエンド） | ESLint・typescript-eslint・eslint-plugin-react-hooks | 10.17.0・8.76.0・7.1.1 | 型の情報を使う検査ができる（TypeScript の版の決定の前提） | 比較済み（下の却下案） |
| E2E テスト | Playwright（`@playwright/test`）・`@axe-core/playwright` | 1.66.0・4.14.1 | 2人分の画面を同時に動かせて、リアルタイムの確認ができる。axe でアクセシビリティも同じ道具で見る | 比較済み（下の却下案） |
| JDK の取得 | foojay-resolver-convention（Gradle の部品） | 1.0.0 | JDK 25 が無い PC でも Gradle が取得する。`JAVA_HOME` を変えない | 比較済み（下の却下案） |

### そのほかの部品の版（2026-12-30 追記）
上の表に行が無かった物。Spring Boot が一緒に入れる物も、不具合や脆弱性を調べるときに要るので書く。

| 役割 | 技術 | 版 |
|---|---|---|
| 画面のビルドと CI の実行環境 | Node.js | 24（CI は `24`、手元は 24.15.0） |
| パスワードの計算（Argon2id。[ADR-0002](adr/0002-ログインの方式.md)） | Bouncy Castle（`bcprov-jdk18on`） | 1.87 |
| サーバー本体 | Tomcat（Spring Boot が決める） | 11.0.27 |
| DB への接続 | PostgreSQL の JDBC ドライバー（Spring Boot が決める） | 42.7.14 |
| JSON の読み書き | Jackson（Spring Boot が決める） | 3.1.8 |
| ログ | Logback（Spring Boot が決める） | 1.6.6 |
| 依存の版をそろえる Gradle の部品 | `io.spring.dependency-management` | 1.1.7 |
| React を Vite で使う部品 | `@vitejs/plugin-react` | 6.3.1 |
| lint の標準の規則・型の一覧 | `@eslint/js`・`globals` | 10.0.1・17.15.0 |
| 型の定義 | `@types/react`・`@types/react-dom`・`@types/node` | 19.3.4・19.3.0・24.19.5 |

版を固定している正本は、画面が `frontend/package-lock.json`・`e2e/package-lock.json`、サーバーが `backend/build.gradle`、クラウドが `terraform/.terraform.lock.hcl`。この文書は読む人のための写しなので、版を上げる PR で一緒に直す。

### 画面の部品・アイコン・書体（2026-12-18 追記。Issue #92）
Phase 2・3 で選んでいなかったため、見た目の作り直しの前に決める。根拠の計測は [design-benchmark.md](design-benchmark.md)、値の決まりは [design-system.md](design-system.md)。版は 2026-12-18 に npm で確かめた。**導入は本人の確認の後**（Phase 9 はあらかじめ承認された範囲の外）。

| 役割 | 技術 | 版 | 選んだ理由 | 比較した状況 |
|---|---|---|---|---|
| UI 部品 | shadcn/ui（CLI `shadcn`）＋ Base UI（`@base-ui/react`） | 4.24.1・1.10.0 | 部品のソースが手元にコピーされ、見た目をトークンで変えられる。ダイアログ・メニュー・ツールチップのキーボード操作と focus の扱いが入っている（今は自作）。FitLog で同じ組み合わせ（style `base-nova`）を使った | 比較済み（下の却下案） |
| スタイル | Tailwind CSS（`tailwindcss`・`@tailwindcss/vite`） | 4.3.5 | shadcn/ui の前提。トークン（`@theme`）の外の値を使うと目立つので、CI で直書きを見つけやすい | 比較済み（下の却下案） |
| アバターの切り抜き（#130） | react-easy-crop（MIT） | 6.2.5（版を固定） | 受け入れ確認で本人が「切り抜き・移動を必ず」。ドラッグ・2 本指・ホイールの拡大と、矢印キーでの移動（`keyboardStep`）がそろう。範囲は画素で返るので、描き直しは自前の `cropImage.ts` | 比較済み（react-image-crop＝四角を引く方式で拡大が無い／react-avatar-editor＝キーボードで動かせない／cropperjs v2＝Web Components で組み込みが重い／自作＝2 本指の拡大まで作ると大きい） |
| 未設定のアバターの絵（#136） | `@dicebear/core`（MIT）＋`@dicebear/styles` の thumbs（CC0） | 11.2.1（版を固定） | 本人が見本で選んだ「燐光」の元の絵。ログイン ID から同じ絵が決まり、サーバーに画像を持たない。顔が部品に分かれているので、目で追う動きを付けられる。使う絵の定義は thumbs の 1 つだけを読み込む | 比較済み（見本 `design-preview/c/avatar-more.html`: Boring Avatars・ドット絵・線の顔など。9 系は見本を作った版だが、古い書き方なので 11 系にした） |
| アイコン | lucide-react | 1.94.0 | shadcn/ui の既定。線の太さがそろった 1 つの部品で、今の絵文字（📎 など）を置き換える。FitLog で使った | 比較済み（下の却下案） |
| クラス名の結合 | cn（shadcn/ui の公式）・class-variance-authority | 0.5.2・0.7.1 | shadcn/ui の CLI が部品と一緒に入れる。`cn` は clsx＋tailwind-merge の 2 つを 1 つにした物（出典: npm の maintainer が shadcn、リポジトリ github.com/shadcn-ui/cn、README「It replaces tailwind-merge and clsx」。2026-12-18 確認。Node 22 以上が要る＝手元・CI とも 24）。動きは `src/lib/utils.test.ts` で確かめる | 比較なし（CLI が選ぶ。clsx＋tailwind-merge は役目が重なるので外した） |
| 書体 | Noto Sans JP（`@fontsource-variable/noto-sans-jp`。OFL-1.1） | 5.3.2 | 日本語と英数字が 1 つの書体でそろう。自分の配信で読み込み、文字の範囲ごとに分けて配られる。今は `M PLUS Rounded 1c` を指定しているが読み込んでいない | 比較済み（[design-system.md](design-system.md) §2 の却下案） |
| 書体（#108 で本番に。上の行に足す） | `@fontsource/zen-kaku-gothic-new`（本文）・`@fontsource/ibm-plex-mono`（見出し・時刻・数字。すべて OFL-1.1） | 5.3.2 | 作風 12h の決定（[design-system.md](design-system.md) §2）。Noto Sans JP は日本語の落ち先として残す | 比較済み（design-system.md §2 の却下案） |
| サイドバーのディザ（#104 で見本に入れ、#108 で本番に） | `@paper-design/shaders-react`（Apache-2.0） | 0.0.84（0.0.x のため版を固定） | 作風 12h のサイドバーのディザを GPU で 1 回描く（`SidebarDither.tsx`。遅れて読み込み・WebGL2 が無ければ描かない）。CSS の繰り返しや自作の簡単な SVG はフリー素材のように見えると本人に却下された（#102） | 比較済み（下の却下案・[design-system.md](design-system.md) §0） |
| ~~見本の書体~~（#108 の片付けで外した） | Zen Old Mincho・しっぽり明朝・Klee One・DotGothic16・M PLUS Rounded 1c・Kaisei Decol | ― | 作風 12h を選んだので、使う 2 つ（上の行）以外を外した | ― |
| ~~見本のアイコン~~（#108 の片付けで外した） | `@phosphor-icons/react` | ― | 見本の空の状態の絵だけに使っていた。本番は lucide-react | ― |
| ~~見本の実写の質感~~（#108 の片付けで外した） | ambientCG の紙・布（CC0 1.0） | ― | 12h は実写の質感を使わないので、`frontend/src/preview/textures/` ごと外した | ― |

ライブラリの細かい部品（ルーター・データ取得・マークダウンの表示・ファイルの種類の判定など）は、使う機能を作る Phase で比較して足す。

> 「比較なし」「仮置き」は前提にしない。使う前に比較する。

## 採用しなかった技術（却下案と理由）
| 技術 | 理由 |
|---|---|
| Next.js + NestJS | 前の制作物で経験済み。今回は Java / Spring Boot を深める |
| Magic UI・Aceternity UI（見本の質感） | Magic UI は入れ方のコマンドを公式で確認できず、Aceternity UI はライセンスの原文を取得できなかった（#104 の調査） |
| unDraw（空の状態のイラスト） | 帰属表示は不要だが、素材集としての再配布が禁止。公開リポジトリへの同梱が抵触するおそれ |
| 和柄の素材集（freesvg.org など） | 使ってよいと確かめられる質の高いセットが見つからなかった。ジェネレータ系は規約が明文化されていない |
| Hero Patterns | CC BY 4.0 で帰属表示が必須。幾何学の繰り返しは #102 で「フリー素材みたい」と却下された作りそのもの |
| 既成のチャット基盤（サービス） | 認証・権限・DB の設計が課題の目的なので、任せると学べない |
| Spring Boot 4.0／3.5 | 4.0 の無償サポートは 2026-12-31、3.5 は 2026-06-30 で終わる |
| TypeScript 7.0 | 型つきの lint（typescript-eslint）が 6.1 未満までしか対応していない（2026-12-17） |
| PostgreSQL 19 | RDS ではまだ試用版で、公開と手元の版をそろえられない |
| JWT・Web Push・pg_trgm・App Runner ほか | 各 ADR の「検討した代替案」 |
| Liquibase | 変更を XML・YAML でも書ける分、覚えることが多い。SQL を直接書く Flyway で足りる |
| Cypress（E2E） | 1つのテストで2人分の画面を同時に扱いにくく、招待やリアルタイムの確認に向かない |
| `schema.sql`（Spring Boot の起動時の SQL） | どこまで流したかを覚えないので、公開中の DB に足していく変更が管理できない |
| Jest | Vite とは別に変換の設定が要る |
| oxlint（Vite の雛形の標準） | 速いが、型の情報を使う検査は typescript-eslint で決めていた（TypeScript 6.0.3 の前提） |
| JDK 25 を PC に入れる | PATH・`JAVA_HOME` が変わると、Java 21 の前の制作物に影響しうる |
| TanStack Router | 型の検査が強いが、画面が 9 つの今の規模では覚えることの方が多い |
| 画面の切り替えを自分で書く | 戻る操作や URL の値の扱いを作ることになる |
| テストで共用の DB を使う（CI の services） | データが残って結果が変わりうる。手元と CI で準備の書き方が 2 つになる |
| H2（メモリの DB） | PostgreSQL と SQL が違う（`ILIKE`・`FOR SHARE`・部分索引） |
| 手書きの CSS のまま続ける（UI 部品） | ダイアログ・メニューのキーボード操作と focus を自分で作り続けることになる。hover・動きの決まりが無いまま 521 行になった（2026-12-18 の調査） |
| shadcn/ui ＋ Radix（`radix-ui` 1.9.1） | 部品の作りは同等。前作 FitLog で Base UI 版を使っており、覚える物を増やさない |
| Mantine 9.9.1 | 部品はそろうが、見た目が Mantine の既定に寄り、トークンを Tailwind と 2 重に持つことになる。土台を shadcn/ui・Tailwind にする方針（作者の開発の型）と違う |
| Phosphor Icons（`@phosphor-icons/react` 2.1.10） | 線の太さを 6 段から選べるが、shadcn/ui の既定ではなく、部品ごとに差し替えが要る |
| 絵文字のアイコン（今） | OS ごとに絵が変わり、色と太さが周りの文字とそろわない |
| Maven | 前作の 2 つが Gradle。同じ道具にして、ビルドの設定で迷う時間を減らす |
| PostgreSQL を手元に直接入れる | CI・RDS と版をそろえにくい。消して作り直すのも面倒 |

## 導入前に確認したこと
- [x] 実在と最新版（`gh` や `npm view` などで確認。2026-12-17）
- [ ] ライセンスと商用可否（`docs/licenses.md` に記入）
- [ ] 有料・外部送信の有無（あれば本人確認）
