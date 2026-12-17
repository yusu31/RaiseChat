package com.raisechat.message;

import java.util.List;

/** STOMP で配る通知。削除は番号だけで、本文は送らない */
record MessageEvent(String type, long channelId, long messageId, MessageView message, Integer replyCount,
		List<MessageView.Reaction> reactions) {

	static MessageEvent created(MessageView message) {
		return new MessageEvent("MESSAGE_CREATED", message.channelId(), message.id(), message, null, null);
	}

	static MessageEvent updated(MessageView message) {
		return new MessageEvent("MESSAGE_UPDATED", message.channelId(), message.id(), message, null, null);
	}

	static MessageEvent deleted(long channelId, long messageId) {
		return new MessageEvent("MESSAGE_DELETED", channelId, messageId, null, null, null);
	}

	static MessageEvent replyCount(long channelId, long parentId, int count) {
		return new MessageEvent("REPLY_COUNT_CHANGED", channelId, parentId, null, count, null);
	}

	static MessageEvent reactions(MessageView message) {
		return new MessageEvent("REACTIONS_CHANGED", message.channelId(), message.id(), null, null,
				message.reactions());
	}
}
