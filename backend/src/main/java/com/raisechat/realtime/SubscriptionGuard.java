package com.raisechat.realtime;

import com.raisechat.workspace.AccessPolicy;
import java.util.Set;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessageType;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.stereotype.Component;

/** 入口の確認: 決まった 4 つの形の購読と、入力中の SEND だけを通す（design.md §4.2・ADR-0015） */
@Component
class SubscriptionGuard implements ChannelInterceptor {

	// 受け付け済みの返事（/app/ready）はチャンネルの情報を返さないので、ログインしていれば誰でもよい
	private static final Set<String> FIXED = Set.of("/user/queue/dm", "/user/queue/notifications", "/app/ready");

	private final AccessPolicy access;

	SubscriptionGuard(AccessPolicy access) {
		this.access = access;
	}

	@Override
	public Message<?> preSend(Message<?> message, MessageChannel channel) {
		var headers = SimpMessageHeaderAccessor.wrap(message);
		// 送ってよい相手かは TypingController が確かめて、だめなら捨てる
		if (headers.getMessageType() == SimpMessageType.MESSAGE && !Destinations.isTyping(headers.getDestination())) {
			throw new MessageDeliveryException("この宛先への SEND は受け付けない");
		}
		if (headers.getMessageType() == SimpMessageType.SUBSCRIBE && !allowed(headers)) {
			throw new MessageDeliveryException("この宛先は購読できない");
		}
		return message;
	}

	private boolean allowed(SimpMessageHeaderAccessor headers) {
		String destination = headers.getDestination();
		if (destination == null) {
			return false;
		}
		if (FIXED.contains(destination)) {
			return true;
		}
		Long channelId = Destinations.channelId(destination);
		return channelId != null && headers.getUser() != null
				&& access.canSubscribe(channelId, Long.parseLong(headers.getUser().getName()));
	}
}
