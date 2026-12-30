package com.raisechat.workspace;

/** メンバー一覧の 1 行（design.md §4.1 の #10） */
record Member(String loginId, String displayName, String statusText, boolean hasAvatar, String role, boolean online) {
}
