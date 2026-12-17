package com.raisechat.message;

import java.time.Instant;

/** reactionList は「絵文字:ID」、mentionList は ID を「,」でつないだ物（ID と絵文字には「,」「:」が無い） */
record MessageRow(long id, long channelId, Long parentId, long authorId, String loginId, String displayName,
		boolean hasAvatar, String body, Instant createdAt, Instant editedAt, int replyCount, String reactionList,
		String mentionList, String attachmentList) {
}
