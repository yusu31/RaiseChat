package com.raisechat.workspace;

/** メンバー一覧の 1 行の、DB にある分。在席は DB に無いので、答えを作るときに足す（ADR-0015） */
record MemberRow(long id, String loginId, String displayName, String statusText, boolean hasAvatar, String role) {

	Member with(boolean online) {
		return new Member(loginId, displayName, statusText, hasAvatar, role, online);
	}
}
