package com.raisechat.auth;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

/** 登録の入力（AC-03） */
record RegisterRequest(
		@NotNull(message = "ユーザーID を入力してください")
		@Pattern(regexp = "^[A-Za-z0-9_]{3,20}$", message = "ユーザーID は半角英数字と _ の 3〜20 文字にしてください")
		String loginId,

		// 正規表現の . は絵文字なども 1 文字と数える
		@NotNull(message = "パスワードを入力してください")
		@Pattern(regexp = "(?s)^.{15,64}$", message = "パスワードは 15〜64 文字にしてください")
		String password) {

	// パスワードがログに出ないようにする
	@Override
	public String toString() {
		return "RegisterRequest[loginId=" + loginId + "]";
	}
}
