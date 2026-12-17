package com.raisechat.spike;

import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessageType;
import org.springframework.messaging.support.ChannelInterceptor;

/** 入口の確認: 決まった 3 つの形の購読だけを通し、画面からの SEND はすべて断る（design.md §4.2） */
class SubscriptionGuard implements ChannelInterceptor {

	static final Pattern CHANNEL = Pattern.compile("^/topic/channels/([1-9][0-9]{0,18})$");
	private static final Set<String> USER_QUEUES = Set.of("/user/queue/dm", "/user/queue/notifications");

	private final Membership membership;

	SubscriptionGuard(Membership membership) {
		this.membership = membership;
	}

	@Override
	public Message<?> preSend(Message<?> message, MessageChannel channel) {
		var headers = SimpMessageHeaderAccessor.wrap(message);
		if (headers.getMessageType() == SimpMessageType.MESSAGE) {
			throw new MessageDeliveryException("SEND は受け付けない");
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
		if (USER_QUEUES.contains(destination)) {
			return true;
		}
		Matcher channel = CHANNEL.matcher(destination);
		return channel.matches() && headers.getUser() != null
				&& membership.canRead(Long.parseLong(channel.group(1)), Long.parseLong(headers.getUser().getName()));
	}
}
