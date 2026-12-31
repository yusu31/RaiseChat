package com.raisechat.realtime;

import com.raisechat.user.User;
import com.raisechat.user.UserMapper;
import com.raisechat.workspace.AccessPolicy;
import java.security.Principal;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.stereotype.Controller;

/**
 * 入力中（F-22・ADR-0015）。画面からの SEND で受け付けるのはこれだけで、保存しない。
 * 送られてきた中身は読まない（書きかけの文を配らない）。書き込めない人の分は、答えずに捨てる
 */
@Controller
class TypingController {

	private static final Logger log = LoggerFactory.getLogger(TypingController.class);

	record Typing(String type, long channelId, String loginId, String displayName) {
	}

	private final TypingThrottle throttle;
	private final AccessPolicy access;
	private final UserMapper users;
	private final ApplicationEventPublisher events;

	TypingController(TypingThrottle throttle, AccessPolicy access, UserMapper users, ApplicationEventPublisher events) {
		this.throttle = throttle;
		this.access = access;
		this.users = users;
		this.events = events;
	}

	@MessageMapping("/channels/{channelId}/typing")
	void typing(@DestinationVariable long channelId, Principal principal) {
		long userId = Long.parseLong(principal.getName());
		if (!throttle.tryAcquire(userId, channelId)) {
			return;
		}
		if (!access.canWrite(channelId, userId)) {
			log.warn("書き込めない人の入力中を捨てた userId={} channelId={}", userId, channelId);
			return;
		}
		User user = users.findById(userId);
		var typing = new Typing("TYPING", channelId, user.loginId(), user.displayName());
		List<Long> dm = access.dmRecipients(channelId);
		if (dm.isEmpty()) {
			events.publishEvent(new ChannelEvent(channelId, typing));
		}
		else {
			dm.stream().filter(id -> id != userId).forEach(id -> events.publishEvent(new DmEvent(id, typing)));
		}
	}
}
