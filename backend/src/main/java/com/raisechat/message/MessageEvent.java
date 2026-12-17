package com.raisechat.message;

/** STOMP で配る通知。削除は番号だけで、本文は送らない */
record MessageEvent(String type, MessageView message, Long channelId, Long messageId) {

	static MessageEvent created(MessageView message) {
		return new MessageEvent("MESSAGE_CREATED", message, message.channelId(), message.id());
	}

	static MessageEvent updated(MessageView message) {
		return new MessageEvent("MESSAGE_UPDATED", message, message.channelId(), message.id());
	}

	static MessageEvent deleted(long channelId, long messageId) {
		return new MessageEvent("MESSAGE_DELETED", null, channelId, messageId);
	}
}
