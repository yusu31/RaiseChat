# 画面の計測表（似たチャットサービス）

> Issue #92。見た目の作り直しの根拠（作者の開発の型の別紙 A「見本」）。自作の見本だけを根拠にしないために、実在のサービスを数値で測った。
> 計測は 2026-12-18。サブエージェントが測り、Fluent 2 の動きの時間（`durations.ts`）と Rocket.Chat の面の色の割り当て（`surface.json`）は原典を開いて一致を確かめた。そのほかの値は出典の欄から辿れる。
> 値の使い道は [design-system.md](design-system.md)。

凡例: 【実測】= chat.zulip.org を Playwright で開き getComputedStyle で測定（2026-12-18、ゲスト閲覧 spectator、ログインなし・入力なし）。【ソース】= 公開リポジトリの値（ブランチ main/master の 2026-12-18 時点）。「未確認（理由）」= 測れていない。

## 測れたサービス / 測れなかったサービス

| サービス | 方法 | 到達度 |
|---|---|---|
| Zulip | 実測＋CSSソース | 本文・名前・時刻・コントロール・リアクション・色変数。ゲスト表示のためサイドバーのチャンネル一覧は空で、サイドバー項目・入力欄の高さは測れず |
| Rocket.Chat | Fuselage トークン/SCSS | 色・書体・角丸・サイドバー項目・hover。実画面は未計測 |
| Mattermost | webapp のテーマ定義/SCSS | 色（Denim テーマ）・書体名・一部の高さ。本文サイズ・メッセージ余白は未取得 |
| Element (Matrix) | Compound トークン CSS | 書体・サイズ・余白の基準・文字色・アクセント。サイドバー/メッセージ個別の寸法は無し（アプリ本体 element-web は未調査） |
| Microsoft Teams | Fluent UI 2 トークン (teamsLightTheme) | 書体・サイズ・角丸・色・影・時間/easing。Teams 画面の個別寸法（メッセージ余白など）はトークンに無く未確認 |
| Slack | 未確認（公式ヘルプが 429 / リダイレクト過多で取得できず。ログインが必要な画面は測らない約束） | 全項目 未確認 |
| Discord | 未確認（公開ソースなし、ログイン必要） | 全項目 未確認 |
| Revolt/Stoat | 試していない（時間と範囲の都合） | 未確認 |

## 1. 色（ライトテーマ）

| 項目 | Zulip | Rocket.Chat | Mattermost (Denim) | Element (Compound) | Teams (Fluent 2) |
|---|---|---|---|---|---|
| ページ/本文の背景 | #FFFFFF（message_row 実測）／アプリ地 #F0F0F0 | #FFFFFF（surface-room） | #FFFFFF (centerChannelBg) | 未確認（bg-canvas は theme-bg 参照で値未追跡） | #FFFFFF (NeutralBackground1) |
| サイドバー背景 | 透過（アプリ地 #F0F0F0 の上）。ゲスト表示のため値は不確か | #E4E7EA (n400, surface-sidebar) | #1E325C (暗い青) | 未確認 | #FAFAFA (NeutralBackground2 想定は未確認) |
| 面（ヘッダー/トピック帯） | #F0F0F0（message_header 実測） | #F7F8FA (n100 tint) | ヘッダー #192A4D (sidebarHeaderBg) | #F0F2F5 (gray-300, subtle-secondary) | #F5F5F5 (Background3) |
| 本文文字 | #262626 (message_content) | #2F343D (n800) / 見出し #1F2329 | #3F4350 | #1B1D22 (gray-1400, text-primary) | #242424 (Foreground1) |
| 補助文字 | rgba(38,38,38,0.75)（時刻） | #6C737A (n700) | 未確認（本文文字の透過で作る方式かは未確認） | #656D77 (gray-900, text-secondary) | #616161 (Foreground3) |
| 枠線 | rgba(0,0,0,0.16)（message_row 下辺/左右 実測） | stroke light = n500 / extraLight = n250（hex は未取得） | 未確認 | 未確認 | #D1D1D1 (Stroke1) / #E0E0E0 (Stroke2) |
| アクセント | リンク色は未取得。未読マーカー hsl(217,64%,59%) ≒ #4F86DB | #156FF5 (b500) / hover側 #095AD2 (b600) | #1C58D9 (buttonBg/linkColor) | #007A61 (緑 green-900, text-action-accent) | #5B5FC7 (brandTeams 80) |
| hover 背景 | message_row は hover しても #FFFFFF のまま（実測。変化はコントロール表示のみ）／サイドバー行 hover: light #F7F7F7 相当 hsl(0,0%,97%) | #F2F3F5 (n200, surface-hover) | サイドバー行 #28427B | 未確認 | #F5F5F5 (Background1Hover) |
| 選択中の項目 | サイドバー active: #FFFFFF (hsl 0 0% 100%) | #D7DBE0 (n450, surface-selected)＋文字 #1F2329・weight 500 | 左のバー #5D89EA ＋ 文字 #FFFFFF | 未確認 | #EBEBEB (Background1Selected) |
| 未読の見せ方 | 数字カウンタの丸角(4px)バッジ: 背景 hsl(240,10%,50%)@20% 通常 / @70% 強調（ソース）。実測 .unread_count 背景 rgb(71,71,133)・角丸4px | 未確認（トークンのみ。badge.json 未読） | 白文字(sidebarUnreadText #FFFFFF)・メンションは白いバッジ(mentionBg #FFFFFF, 文字 #1E325C) | 未確認 | 未確認 |
| 危険/エラー | 未確認 | #EC0D2A (r500) | #D24B4E | text-critical = red-900（hex 未取得） | 未確認 |

## 2. 文字

| 項目 | Zulip | Rocket.Chat | Mattermost | Element | Teams (Fluent 2) |
|---|---|---|---|---|---|
| font-family | "Source Sans 3 VF", sans-serif（実測） | Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, … Meiryo UI, Arial | 'Open Sans', sans-serif（本文）／ Metropolis（見出し） | Inter（＋ Helvetica Neue / Segoe UI / Roboto 等のフォールバック） | -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui（Teams版） |
| 本文サイズ / 行の高さ | 16px / 22.4px（=1.4、実測） | 14px / 20px (p2) ※メッセージ本文が p2 かは未確認、p1=16/24 も有り | 未確認 | 15px (body-md 0.9375rem) / 1.5 | 14px / 20px (Base300)。Base400=16/22 |
| 名前（送信者） | 16px / 太さ700（実測 .sender_name） | 未確認（c2=12px/700 は定義のみ） | 未確認 | 未確認 | 未確認 |
| 時刻 | 14.7px / 600 / 色 rgba(38,38,38,.75)（実測。日付帯 recipient_row_date） | c1 = 12px/16px/400 の定義（使用箇所は未確認） | 未確認 | body-xs 11px / body-sm 13px の定義 | Base200 = 12px / 16px |
| サイドバー項目 | 14px（ソース。実測の行は取得不可） | 14px / 20px (p2、SidebarItem) | 未確認 | 未確認 | 未確認 |
| 太さの段階 | 400 / 600 / 700 | 400 / 500 / 700 / 800 | 400 / 600 | 400 / 500 / 600 | 400 / 500 / 600 / 700 |

## 3. 余白・大きさ

| 項目 | Zulip | Rocket.Chat | Mattermost | Element | Teams |
|---|---|---|---|---|---|
| メッセージ1件の余白 | messagebox の padding: 上5px 下4px 左3px 右5px（実測）。1件の高さは本文量しだい（例: 3行で約94〜145px、日付/名前行込み） | 未確認（Message の margin は spacing 変数で値未解決） | 未確認 | 未確認 | 未確認 |
| アバター | 40×40、角丸4px（実測 .inline_profile_picture）。メッセージ側の枠は53px | 未確認 | 未確認 | 未確認 | 未確認（Avatar サイズは未調査） |
| サイドバー項目の高さと左右余白 | 左サイドバー幅 約326px(1280幅時)、左padding 8px、アイコン列幅 1em（変数）。項目高さは未確認 | padding 上下4px(縦)・左右16px(横) 目安（SidebarItem.styles.scss L71-72 から 4px 16px、border 1px 差し引き式）、角丸2px | 行高 32px（_sidebar-left.scss L858, L1018）、左padding 15px(L172)、角丸4px | 空間の基準 1x=4px, 2x=8, 3x=12, 4x=16, 6x=24 | 未確認 |
| 入力欄 | 高さは未確認（ゲストでは非表示/高さ0）。textarea の角丸 3px 3px 0 0、padding 上5 左5 右24（実測） | 未確認 | 最小高 46px・最大 560px・角丸4px（_post.scss 冒頭の規則、対象要素は未特定） | 未確認 | 未確認 |
| スペーシング基準 | 変数 --left-sidebar-padding-left: 8px、--left-sidebar-right-margin: 12px | 4px 刻み | 4/8 px 多用 | 4px 刻み (space-scale) | 4px 刻み（spacings.ts は未精読） |

## 4. 角丸と影

| 項目 | Zulip | Rocket.Chat | Mattermost | Element | Teams |
|---|---|---|---|---|---|
| 小さい要素（ボタン/入力欄） | 3〜4px（textarea 3px、アバター/サイドバー行 4px） | small 2px / medium 4px（ツールバー） | 4px（sidebar 行・入力） | 未確認（pill 等は未取得） | Medium 4px / Large 6px |
| 大きい要素（ダイアログ等） | 5〜7px（recipient_row 5px、message_row 下角 7px） | large 8px / extra-large 20px | 12px（_post.scss L252 下角） | 未確認 | XLarge 8px / 2XLarge 12px |
| 丸バッジ | リアクション 21px（ほぼ丸） | full 9999px | 未確認 | 未確認 | Circular 10000px |
| メニュー/ポップオーバーの影 | 0 2.78px 4.11px /6% 〜 0 41px 80px /13% の6段重ね（app_variables.css L2390） | elevation 色 rgba(47,52,61,.08〜.12)（値の組み方は未取得） | variables.$elevation-1（値は未取得） | 未確認 | ambient rgba(0,0,0,.12) / key rgba(0,0,0,.14)（lightColor.ts L184-186） |

## 5. 動き

| 項目 | Zulip | Rocket.Chat | Mattermost | Element | Teams (Fluent 2) |
|---|---|---|---|---|---|
| hover で出る操作 | メッセージに hover すると .message_control_button（star/リアクション/…）が opacity 0→1。場所は右側に常に確保（レイアウトが動かない）。ゲスト実測では opacity 0 のままで、ログインが無いと出ない可能性あり（未確認） | MessageToolbar は hover 時に display 切替・opacity 1（Message/MessageToolbar.styles.scss L20-31） | 未確認（_post-menu.scss に box-shadow elevation-1 あり） | 未確認 | 未確認 |
| transition | opacity 0.2s ease（ソース L621-622 / 実測 "opacity 0.2s, visibility 0.2s"）。リアクション: transform 0.1s linear（実測）。メッセージ一覧の一部 opacity 0.3s ease-out | 未確認 | 0.3s ease-in(0.3s遅延) / 0.6s ease（_post.scss L103,193,231。要素未特定） | 未確認 | 時間: 50/100/150/200/250/300/400/500ms の8段。easing: easyEase cubic-bezier(.33,0,.67,1)、decelerateMid (0,0,0,1) など |

## 6. 空・読込・エラー、アイコン

| 項目 | Zulip | Rocket.Chat | Mattermost | Element | Teams |
|---|---|---|---|---|---|
| 空・読込・エラー | 空のとき .empty_feed_notice（ゲスト実測では文面なし）。詳細は未確認 | 未確認（時間不足） | 未確認 | 未確認 | 未確認 |
| アイコン部品 | 独自アイコンフォント "zulip-icons"（実測 font-family）、約22.4px | Fuselage 付属のアイコン（icon セットの名称は未確認） | 独自（compass-icons と見られるが未確認） | Compound のアイコン（@vector-im/compound-web。本調査では未確認） | Fluent UI System Icons（Fluent 2 の標準。本調査では未確認） |

## 出典

- 実測: https://chat.zulip.org/#narrow/channel/9-issues （#issues、実測 2026-12-18、メッセージ126件読込済み）
- Zulip ソース: https://github.com/zulip/zulip の web/styles/app_variables.css（hover L905-914、未読カウンタ L1112-1121、ポップオーバー影 L2390-2396、サイドバー余白 L284-358）、web/styles/message_row.css（L80-92 padding・hover、L577-625 コントロール transition）
- Rocket.Chat: https://github.com/RocketChat/fuselage の packages/fuselage-tokens/src/{colors/base.json,colors/surface.json,colors/font.json,colors/stroke.json,typography.json,border.json}、packages/fuselage/src/components/Sidebar/{variables.scss,SidebarItem/SidebarItem.styles.scss}、Message/{Messages.styles.scss,MessageToolbar/MessageToolbar.styles.scss}
- Mattermost: https://github.com/mattermost/mattermost の webapp/channels/src/packages/mattermost-redux/src/constants/preferences.ts（Denim L98-125）、webapp/channels/src/sass/{components/_post.scss,layout/_sidebar-left.scss,base/_typography.scss,components/_post-menu.scss}
- Element: https://github.com/element-hq/compound-design-tokens の assets/web/css/{cpd-common-base.css,cpd-common-semantic.css,cpd-theme-light-base.css}
- Teams: https://github.com/microsoft/fluentui の packages/tokens/src/{global/borderRadius.ts,fonts.ts,durations.ts,curves.ts,brandColors.ts,alias/lightColor.ts,alias/teamsFontFamilies.ts,themes/teams/lightTheme.ts}

注意: Teams は teamsLightTheme（brandTeams 80 = #5B5FC7）の「ベースはライトテーマ lightColor.ts」の値で、Teams アプリ画面の実測ではない。Mattermost はテーマ値（Denim=既定）で CSS の実寸は一部のみ。

## 多くのサービスに共通する値（測れた範囲の要約）

| 項目 | 値の幅 | 中央値/傾向 | 根拠サービス数 |
|---|---|---|---|
| 本文サイズ | 14〜16px | 14〜15px。行の高さは 1.4〜1.5 倍（20〜22.5px） | Zulip 16、RC 14、Element 15、Teams 14（4） |
| 補助文字（時刻等）サイズ | 12〜14.7px | 12〜13px（Zulip の 14.7 は外れ値） | 4 |
| 書体 | Inter 系（RC・Element）／Segoe UI 系（Teams）／Open Sans・Source Sans 系（MM・Zulip） | 本文は 400、強調は 600〜700。日本語は Meiryo UI を足している例あり（RC） | 5 |
| 本文背景 | #FFFFFF | 全員白（Zulip の地のみ #F0F0F0） | 4 |
| 本文文字色 | #1B1D22〜#3F4350（純黒を使わない） | #242424〜#2F343D 付近 | 5 |
| 補助文字色 | #616161〜#6C737A | #656D77 付近 | 3 |
| 枠線・区切り | 1px、#D1D1D1〜#E0E0E0 か rgba(0,0,0,.16) | 薄いグレー | 3 |
| アクセント色 | 青系が多数（#156FF5、#1C58D9）。例外: 緑 #007A61（Element）、紫 #5B5FC7（Teams） | 青 | 5 |
| hover 背景 | #F2F3F5〜#F5F5F5 | 本文背景より 4〜5% 暗いグレー | 3 |
| 選択中 | #D7DBE0（RC）〜#EBEBEB（Teams）、または白＋濃色（Zulip） | hover よりさらに一段暗い | 3 |
| 小さい角丸 | 2〜4px | 4px（アバター・ボタン・サイドバー行） | 5 |
| 大きい角丸 | 8〜12px | 8px | 3 |
| 余白の刻み | 4px 刻み（8/12/16/24） | 4px | 4 |
| hover の操作 | メッセージ hover でツールバー/ボタン表示。Zulip は場所を確保して opacity だけ変える（ずれない） | 0.2s 程度（Zulip 0.2s、Fluent 標準 200ms） | 3 |
| transition 時間 | 100〜300ms | 200ms ease | 3 |
| 未読 | Zulip は数字バッジ（丸角4px・灰紫の半透明）、MM は白文字＋白バッジ（暗い背景） | 色ではなく「数字バッジ＋強調」が主流（根拠は2例のみ） | 2 |

未確認の主な空白: Slack・Discord 全項目、メッセージ1件の縦余白とアバターの大きさ（Zulip 以外）、入力欄の高さ、空・読込・エラー表示、各サービスのアイコンセット名。
