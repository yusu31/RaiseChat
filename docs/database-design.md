# データベース設計: RaiseChat

PostgreSQL 18（手元・CI・RDS で同じ版。[tech-stack.md](tech-stack.md)）。権限の考え方は [design.md §3](design.md) が正本で、ここは「その判定に使う表」を書く。

## 方針
- 時刻はすべて `timestamptz`（UTC で保存。P-17）
- 番号は `bigint generated always as identity`。添付の置き場の名前だけ UUID（[ADR-0005](adr/0005-添付ファイルの置き場.md)）
- メッセージとチャンネルは**論理削除**（`deleted_at` に日時を入れる。P-03・AC-21・AC-32）。削除した物は API がどこにも返さない（design.md §3.3）
- 文字数の上限は DB の制約でも持つ（API の検査をすり抜けた値を DB で止める）。値は [ADR-0008](adr/0008-総当たり対策と上限の数値.md)
- DM は「種類が DM のチャンネル」として持つ（design.md §6 の却下案）
- オーナーは `workspaces.owner_id` だけで決める。メンバーの表に役割の列は持たない（AC-13: オーナーは作った人に固定で、譲る操作が無い。役割の列があると、書き換えでオーナーが増える穴になる）
- ログイン失敗の回数（ADR-0008）とセッション（ADR-0002）はメモリに持ち、DB に表を作らない

## ER 図

```mermaid
erDiagram
  users ||--o{ workspaces : "owns"
  users ||--o{ workspace_members : ""
  workspaces ||--o{ workspace_members : ""
  workspaces ||--o{ channels : ""
  channels ||--o{ channel_members : ""
  users ||--o{ channel_members : ""
  channels ||--o{ messages : ""
  users ||--o{ messages : "author"
  messages ||--o{ messages : "replies (1 段だけ)"
  messages ||--o{ attachments : ""
  messages ||--o{ reactions : ""
  users ||--o{ reactions : ""
  messages ||--o{ mentions : ""
  users ||--o{ mentions : "mentioned"
```

## テーブル一覧
| テーブル | 役割 | AC |
|---|---|---|
| users | 利用者。ユーザーID・パスワードのハッシュ・プロフィール | F-01〜F-03 |
| workspaces | ワークスペース。作った人がオーナー | F-04 |
| workspace_members | ワークスペースのメンバー（オーナーも 1 行持つ） | F-05・F-06 |
| channels | 公開・非公開のチャンネルと DM | F-07・F-18 |
| channel_members | チャンネルの参加者・DM の当事者。最後に読んだ所も持つ | F-08・F-09・F-19 |
| messages | メッセージとスレッドの返信 | F-10・F-11・F-17 |
| attachments | 添付ファイルの情報（中身は置き場に置く） | F-13 |
| reactions | 絵文字のリアクション | F-14 |
| mentions | メッセージの中のメンション（誰あてか） | F-15・F-19・F-20 |

## カラム定義

### users
| カラム | 型 | NULL | 制約 | 説明 |
|---|---|---|---|---|
| id | bigint | ✕ | PK・identity | |
| login_id | varchar(20) | ✕ | 一意（`lower(login_id)` の一意の索引）・`CHECK (login_id ~ '^[A-Za-z0-9_]{3,20}$')` | ユーザーID（AC-01〜03）。大文字と小文字だけ違う ID は同じとみなす（`@Yamada` と `@yamada` を別人にしない） |
| password_hash | varchar(255) | ✕ | | Argon2id のハッシュ（`$argon2id$...` の形。AC-04・ADR-0002）。平文の列は無い |
| display_name | varchar(30) | ✕ | `CHECK (char_length(display_name) BETWEEN 1 AND 30)` | 表示名（AC-08）。登録したときは login_id と同じ値を入れる |
| status_text | varchar(100) | ○ | | ステータス（AC-10）。消去は NULL |
| avatar_key | uuid | ○ | | アバター画像の置き場の名前（AC-09）。NULL なら画面が既定の画像を出す |
| created_at | timestamptz | ✕ | 既定 `now()` | |
| updated_at | timestamptz | ✕ | 既定 `now()` | |

### workspaces
| カラム | 型 | NULL | 制約 | 説明 |
|---|---|---|---|---|
| id | bigint | ✕ | PK・identity | |
| name | varchar(30) | ✕ | `CHECK (char_length(name) BETWEEN 1 AND 30)` | 名前（長さは prototype/v3 の入力欄と同じ。推測） |
| owner_id | bigint | ✕ | FK → users.id | オーナー（AC-12・AC-13）。作った後は変えない |
| icon | varchar(40) | ✕ | 既定 `messages-square`・`CHECK (icon ~ '^[a-z0-9]+(-[a-z0-9]+)*$')` | 絵の名前（lucide）。一覧は画面側が持つ（AC-14b・V7） |
| color | varchar(10) | ✕ | 既定 `sky`・`CHECK (color IN ('sky','leaf','amber','sakura','wisteria'))` | 色（AC-14b・V7） |
| created_at | timestamptz | ✕ | 既定 `now()` | |

### workspace_members
| カラム | 型 | NULL | 制約 | 説明 |
|---|---|---|---|---|
| workspace_id | bigint | ✕ | PK の 1 つ目・FK → workspaces.id | |
| user_id | bigint | ✕ | PK の 2 つ目・FK → users.id | 索引 `(user_id)`（自分が入っている一覧。AC-14） |
| joined_at | timestamptz | ✕ | 既定 `now()` | |

キック（AC-18）はこの行を**物理的に消す**。同じ操作の中で、そのワークスペースの公開・非公開チャンネルの channel_members の行も消す。DM の channel_members の行は残す（AC-55。残った側が読むため。キックされた側は、この表に行が無いので design.md §3 の判定で 404 になる）。

### channels
| カラム | 型 | NULL | 制約 | 説明 |
|---|---|---|---|---|
| id | bigint | ✕ | PK・identity | |
| workspace_id | bigint | ✕ | FK → workspaces.id | |
| kind | varchar(10) | ✕ | `CHECK (kind IN ('PUBLIC','PRIVATE','DM'))` | 種類 |
| name | varchar(30) | ○ | `CHECK ((kind = 'DM') = (name IS NULL))`・長さ 1〜30 | DM は名前を持たない |
| dm_user_low | bigint | ○ | FK → users.id | DM の 2 人のうち番号の小さい方 |
| dm_user_high | bigint | ○ | FK → users.id・`CHECK (dm_user_low < dm_user_high)` | 番号の大きい方。2 人の組を 1 つに決める |
| created_by | bigint | ✕ | FK → users.id | 作った人 |
| created_at | timestamptz | ✕ | 既定 `now()` | |
| deleted_at | timestamptz | ○ | | 削除した日時（AC-21） |

- `CHECK ((kind = 'DM') = (dm_user_low IS NOT NULL AND dm_user_high IS NOT NULL))`
- 一意の索引 `(workspace_id, dm_user_low, dm_user_high) WHERE kind = 'DM'`: 同じワークスペースの同じ 2 人の DM は 1 つだけ（AC-48）
- 索引 `(workspace_id, kind) WHERE deleted_at IS NULL`: 公開チャンネルの一覧（AC-24）
- 同じ名前のチャンネルを禁じる制約は付けない（AC に無い。prototype/v3 も確かめていない）

### channel_members
| カラム | 型 | NULL | 制約 | 説明 |
|---|---|---|---|---|
| channel_id | bigint | ✕ | PK の 1 つ目・FK → channels.id | |
| user_id | bigint | ✕ | PK の 2 つ目・FK → users.id | 索引 `(user_id)`（参加している一覧・検索の絞り込み） |
| joined_at | timestamptz | ✕ | 既定 `now()` | |
| last_read_message_id | bigint | ✕ | 既定 0・`CHECK (last_read_message_id >= 0)` | 最後に読んだメッセージの番号（AC-51）。**参加した時点のそのチャンネルのいちばん新しい番号（無ければ 0）を入れる**（参加する前の過去ログを全部未読にしないため。design.md §4.1）。外部キーは付けない（0 を入れるため。番号の比べ合いにだけ使う） |

この行があることが「参加者」（design.md §3.1）。どの読み書きの前にも、**この行と workspace_members の行の両方**があるかを確かめる。書き込みのときは、この 2 つの行を `FOR SHARE` で読む（同時のキックと書き込みの順番を決めるため。design.md §1）。

「最後に読んだ所」の更新（#33）は `last_read_message_id = GREATEST(last_read_message_id, LEAST(:sent, (そのチャンネルの最大の id)))`。前より小さくせず、まだ無い番号にもしない。

### messages
| カラム | 型 | NULL | 制約 | 説明 |
|---|---|---|---|---|
| id | bigint | ✕ | PK・identity | 新しいほど大きい。並べ替えと未読の境目に使う |
| channel_id | bigint | ✕ | FK → channels.id | |
| author_id | bigint | ✕ | FK → users.id | 投稿者（AC-30 の判定） |
| parent_id | bigint | ○ | FK → messages.id | スレッドの親。NULL なら親のメッセージ |
| body | text | ✕ | `CHECK (char_length(body) <= 4000)` | 本文（AC-29）。添付だけのときは空文字 |
| created_at | timestamptz | ✕ | 既定 `now()` | |
| edited_at | timestamptz | ○ | | 編集した日時。NULL でなければ「編集済み」（AC-31） |
| deleted_at | timestamptz | ○ | | 削除した日時（AC-32・P-03） |

- 索引 `(channel_id, id DESC) WHERE parent_id IS NULL AND deleted_at IS NULL`: 親のメッセージの一覧（新しい順に 50 件）と未読の数
- 索引 `(parent_id, id) WHERE parent_id IS NOT NULL`: スレッドの返信と返信の数（AC-45・AC-47）
- 「返信への返信は作れない」（AC-46）と「親と同じチャンネル」は、DB の CHECK では書けない（他の行を見るため）。Service で確かめ、テストで守る
- 親を削除しても返信の `deleted_at` は書き換えない。読むときに「親が削除されていない」ことを条件にする（design.md §3.2 の 6）。親を消した後に返信の行まで書き換えると、消した記録と返信の記録が混ざるため
- 本文の検索は `body LIKE '%…%' ESCAPE '\'` で、索引は付けない（[ADR-0003](adr/0003-日本語の部分一致検索.md)）。遅ければ pg_bigm の索引を足す
- 削除しても本文の列は消さない（P-03 の「データは残す」）。**運営者がこの列を読む画面・API は作らない**（design.md §3.2）。本当に消す運用（例: 公開の終わりに DB ごと消す）は [operations.md](operations.md)

### attachments
| カラム | 型 | NULL | 制約 | 説明 |
|---|---|---|---|---|
| id | bigint | ✕ | PK・identity | API の番号 |
| message_id | bigint | ✕ | FK → messages.id | 親のメッセージにだけ付く（design.md §4.1） |
| storage_key | uuid | ✕ | 一意 | 置き場の名前。サーバーが付ける（ADR-0005） |
| original_name | varchar(255) | ✕ | | 利用者が付けた名前。表示とダウンロードの名前にだけ使う |
| content_type | varchar(100) | ✕ | | 中身から判定した種類（拡張子の申告ではない。ADR-0005） |
| size_bytes | integer | ✕ | `CHECK (size_bytes BETWEEN 1 AND 10485760)` | 10MB まで（AC-37） |
| created_at | timestamptz | ✕ | 既定 `now()` | |

索引 `(message_id)`。

### reactions
| カラム | 型 | NULL | 制約 | 説明 |
|---|---|---|---|---|
| message_id | bigint | ✕ | PK の 1 つ目・FK → messages.id | |
| user_id | bigint | ✕ | PK の 2 つ目・FK → users.id | |
| emoji | varchar(16) | ✕ | PK の 3 つ目 | 許可の一覧にある絵文字だけ（design.md §4.1） |
| created_at | timestamptz | ✕ | 既定 `now()` | |

主キーが `(message_id, user_id, emoji)` なので、同じ人が同じ絵文字を 2 回付けても 1 行（AC-40）。付ける API は `INSERT ... ON CONFLICT DO NOTHING`。

### mentions
| カラム | 型 | NULL | 制約 | 説明 |
|---|---|---|---|---|
| message_id | bigint | ✕ | PK の 1 つ目・FK → messages.id | |
| user_id | bigint | ✕ | PK の 2 つ目・FK → users.id | メンションされた人 |

索引 `(user_id, message_id)`: メンションの数（AC-54）。メッセージを編集したら、そのメッセージの行を作り直す（編集で増えた人だけに通知を送る）。

## よく使う読み方
| 用途 | 条件の要点 | AC |
|---|---|---|
| チャンネルの中を読めるか | `channel_members` に (channel, me) があり、`workspace_members` に (channel.workspace, me) があり、`channels.deleted_at IS NULL` | design.md §3.3 A-14 |
| DM に書けるか | 上に加えて、DM の 2 人とも `workspace_members` にいる | AC-55 |
| 未読の数 | 親のメッセージ・自分以外・削除していない・`id > last_read_message_id` | AC-51 |
| メンションの数 | `mentions.user_id = me`・`message_id > last_read_message_id`・削除していない・**返信なら親も削除していない**・自分の投稿ではない | AC-54 |
| 検索 | 自分の `channel_members` で絞り、そのワークスペース・削除していないチャンネルとメッセージの中で `body ILIKE`。**返信なら親も削除していない** | AC-43・AC-44 |

## マイグレーション方針
- 道具は **Flyway**（`spring-boot-starter-flyway`。比較と版は [tech-stack.md](tech-stack.md)）。ファイルは `backend/src/main/resources/db/migration/V{番号}__{説明}.sql`
- 起動したときに未適用のものを流す。手元・CI・公開で同じファイルを使う
- **一度 main に入ったマイグレーションは書き換えない**。直すときは新しい番号のファイルを足す（Flyway は適用済みのファイルの変化を検出して起動を止めるため）
- 元に戻せない変更（列・表の削除、データを捨てる型の変更）は、PR の前に本人へ確認する（CLAUDE.md の「元に戻せない操作」）。公開中の DB では、流す前に RDS のスナップショットを取る（[operations.md](operations.md)）
- 試験用のデータ（見本の利用者など）はマイグレーションに入れない。手元だけで流す別の SQL にする（公開の DB に見本の利用者を作らないため）
