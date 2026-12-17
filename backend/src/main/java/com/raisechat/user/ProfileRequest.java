package com.raisechat.user;

import jakarta.validation.constraints.Pattern;

/**
 * 送られた項目だけを変える（null は変えない）。正規表現は文字を数えるので、絵文字も 1 文字になる。
 * NUL は PostgreSQL が保存できないので断る
 */
record ProfileRequest(
		@Pattern(regexp = "(?sU)(?=.*\\S)[^\\x00]{1,30}", message = "表示名は 1〜30 文字で入力してください") String displayName,
		@Pattern(regexp = "[^\\x00]{0,100}", message = "ステータスは 100 文字までです") String statusText) {
}
