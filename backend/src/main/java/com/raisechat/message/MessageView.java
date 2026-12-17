package com.raisechat.message;

import java.time.Instant;

/** メッセージの形（design.md §4.1。REST の答えと STOMP の通知で共通） */
record MessageView(long id, long channelId, Long parentId, Author author, String body, Instant createdAt,
		Instant editedAt) {

	record Author(String loginId, String displayName, boolean hasAvatar) {
	}

	static MessageView of(MessageRow row) {
		return new MessageView(row.id(), row.channelId(), row.parentId(),
				new Author(row.loginId(), row.displayName(), row.hasAvatar()), row.body(), row.createdAt(),
				row.editedAt());
	}
}
