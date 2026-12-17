package com.raisechat.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** ログインの入力。長すぎる値は、重いハッシュの計算に渡す前に断る */
record LoginRequest(
		@NotBlank(message = "ユーザーID を入力してください") @Size(max = 20, message = "ユーザーID が長すぎます")
		String loginId,
		@NotBlank(message = "パスワードを入力してください") @Size(max = 128, message = "パスワードが長すぎます")
		String password) {

	@Override
	public String toString() {
		return "LoginRequest[loginId=" + loginId + "]";
	}
}
