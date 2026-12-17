package com.raisechat.user;

/** 自分の情報（design.md §4.1 の #4） */
public record MeResponse(String loginId, String displayName, String statusText, boolean hasAvatar) {

	public static MeResponse from(User user) {
		return new MeResponse(user.loginId(), user.displayName(), user.statusText(), user.hasAvatar());
	}
}
