package com.raisechat.user;

/** users の 1 行。パスワードのハッシュを持つので、API の答えには使わない */
public record User(long id, String loginId, String passwordHash, String displayName, String statusText,
		boolean hasAvatar) {
}
