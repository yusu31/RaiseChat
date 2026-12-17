package com.raisechat.realtime;

import com.raisechat.workspace.AccessPolicy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessageType;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.stereotype.Component;

/** 届ける直前の確認（ADR-0009 の B） */
@Component
class DeliveryGuard implements ChannelInterceptor {

	private static final Logger log = LoggerFactory.getLogger(DeliveryGuard.class);

	private final AccessPolicy access;
	private final ConnectionRegistry connections;

	DeliveryGuard(AccessPolicy access, ConnectionRegistry connections) {
		this.access = access;
		this.connections = connections;
	}

	@Override
	public Message<?> preSend(Message<?> message, MessageChannel channel) {
		var headers = SimpMessageHeaderAccessor.wrap(message);
		if (headers.getMessageType() != SimpMessageType.MESSAGE) {
			return message;
		}
		Long channelId = Destinations.channelId(headers.getDestination());
		if (channelId == null) {
			return message;
		}
		Long userId = connections.userOf(headers.getSessionId());
		if (userId != null && access.canSubscribe(channelId, userId)) {
			return message;
		}
		log.warn("読めない人への配信を止めた userId={} channelId={}", userId, channelId);
		// 捨てるだけだと順番を守る仕組みがそこで止まるので、接続も切る
		connections.close(headers.getSessionId());
		return null;
	}
}
