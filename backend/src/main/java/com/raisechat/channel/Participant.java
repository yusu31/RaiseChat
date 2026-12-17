package com.raisechat.channel;

/** 参加者の一覧の 1 行（#20） */
record Participant(String loginId, String displayName, boolean hasAvatar) {
}
