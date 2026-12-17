package com.raisechat.message;

import java.time.Instant;

record MessageRow(long id, long channelId, Long parentId, long authorId, String loginId, String displayName,
		boolean hasAvatar, String body, Instant createdAt, Instant editedAt) {
}
