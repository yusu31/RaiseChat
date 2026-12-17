package com.raisechat.spike;

import java.util.Queue;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.regex.Matcher;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessageType;
import org.springframework.messaging.support.ChannelInterceptor;

/** 届ける直前の確認（ADR-0009 の B） */
class DeliveryGuard implements ChannelInterceptor {

	private final Membership membership;
	private final ConnectionRegistry registry;
	/** テストで「B が無いとき」を作るための切り替え */
	volatile boolean enabled = true;
	/** 1 通の確認にかかった時間（ナノ秒） */
	final Queue<Long> checkNanos = new ConcurrentLinkedQueue<>();

	DeliveryGuard(Membership membership, ConnectionRegistry registry) {
		this.membership = membership;
		this.registry = registry;
	}

	@Override
	public Message<?> preSend(Message<?> message, MessageChannel channel) {
		var headers = SimpMessageHeaderAccessor.wrap(message);
		if (!enabled || headers.getMessageType() != SimpMessageType.MESSAGE || headers.getDestination() == null) {
			return message;
		}
		Matcher destination = SubscriptionGuard.CHANNEL.matcher(headers.getDestination());
		if (!destination.matches()) {
			return message;
		}
		long started = System.nanoTime();
		Long userId = registry.userOf(headers.getSessionId());
		boolean readable = userId != null && membership.canRead(Long.parseLong(destination.group(1)), userId);
		checkNanos.add(System.nanoTime() - started);
		if (readable) {
			return message;
		}
		// 捨てるだけだと順番を守る仕組みがそこで止まるので、接続も切る
		registry.close(headers.getSessionId());
		return null;
	}
}
