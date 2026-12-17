package com.raisechat.message;

/** 本人あての知らせ。本文は載せない（OS の通知欄やロック画面に出さないため。design.md §4.2） */
record MentionNotice(String type, long channelId, long messageId, Long parentId, String from, String channelKind,
		String channelName) {
}
