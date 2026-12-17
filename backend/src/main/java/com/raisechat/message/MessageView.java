package com.raisechat.message;

import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import tools.jackson.databind.json.JsonMapper;

/** メッセージの形（design.md §4.1。REST の答えと STOMP の通知で共通） */
record MessageView(long id, long channelId, Long parentId, Author author, String body, Instant createdAt,
		Instant editedAt, int replyCount, List<Reaction> reactions, List<String> mentions, List<Attachment> attachments) {

	/** 中身は GET /api/attachments/{id}。名前は利用者が付けたもの（表示とダウンロードの名前にだけ使う） */
	record Attachment(long id, String name, String contentType, long size) {
	}

	private static final JsonMapper JSON = new JsonMapper();

	record Author(String loginId, String displayName, boolean hasAvatar) {
	}

	/** 付けた人の ID を並べる。数と「自分が付けたか」は画面が数える（全員に同じ通知を配るため） */
	record Reaction(String emoji, List<String> users) {
	}

	static MessageView of(MessageRow row) {
		return new MessageView(row.id(), row.channelId(), row.parentId(),
				new Author(row.loginId(), row.displayName(), row.hasAvatar()), row.body(), row.createdAt(),
				row.editedAt(), row.replyCount(), reactions(row.reactionList()),
				row.mentionList() == null ? List.of() : List.of(row.mentionList().split(",")),
				row.attachmentList() == null ? List.of()
						: List.of(JSON.readValue(row.attachmentList(), Attachment[].class)));
	}

	private static List<Reaction> reactions(String list) {
		if (list == null) {
			return List.of();
		}
		Map<String, List<String>> byEmoji = new LinkedHashMap<>();
		for (String entry : list.split(",")) {
			String[] pair = entry.split(":", 2);
			byEmoji.computeIfAbsent(pair[0], emoji -> new ArrayList<>()).add(pair[1]);
		}
		return byEmoji.entrySet().stream().map(e -> new Reaction(e.getKey(), e.getValue())).toList();
	}
}
