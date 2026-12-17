package com.raisechat.message;

import com.raisechat.realtime.ChannelEvent;
import com.raisechat.workspace.AccessPolicy;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** 送受信と編集・削除（F-10・F-11）。本文はログに出さない */
@RestController
@RequestMapping("/api")
class MessageController {

	private static final Logger log = LoggerFactory.getLogger(MessageController.class);

	private final MessageMapper messages;
	private final AccessPolicy access;
	private final ApplicationEventPublisher events;

	MessageController(MessageMapper messages, AccessPolicy access, ApplicationEventPublisher events) {
		this.messages = messages;
		this.access = access;
		this.events = events;
	}

	@GetMapping("/channels/{channelId}/messages")
	List<MessageView> list(@PathVariable long channelId, @RequestParam(required = false) Long before,
			Principal principal) {
		long userId = Long.parseLong(principal.getName());
		access.requireParticipant(access.visibleChannel(channelId, userId), userId);
		return messages.findPage(channelId, before).stream().map(MessageView::of).toList();
	}

	@PostMapping("/channels/{channelId}/messages")
	@ResponseStatus(HttpStatus.CREATED)
	@Transactional
	MessageView create(@PathVariable long channelId, @Valid @RequestBody MessageRequest request,
			Principal principal) {
		long userId = Long.parseLong(principal.getName());
		access.requireWriter(channelId, userId);
		MessageView created = MessageView.of(messages.find(messages.insert(channelId, userId, request.body())));
		events.publishEvent(new ChannelEvent(channelId, MessageEvent.created(created)));
		return created;
	}

	@PatchMapping("/messages/{messageId}")
	@Transactional
	MessageView edit(@PathVariable long messageId, @Valid @RequestBody MessageRequest request, Principal principal) {
		MessageRow message = own(messageId, Long.parseLong(principal.getName()));
		if (messages.updateBody(messageId, request.body()) == 0) {
			throw notFound();
		}
		MessageView updated = MessageView.of(messages.find(messageId));
		events.publishEvent(new ChannelEvent(message.channelId(), MessageEvent.updated(updated)));
		return updated;
	}

	@DeleteMapping("/messages/{messageId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	@Transactional
	void delete(@PathVariable long messageId, Principal principal) {
		long userId = Long.parseLong(principal.getName());
		MessageRow message = own(messageId, userId);
		if (messages.markDeleted(messageId) == 1) {
			events.publishEvent(
					new ChannelEvent(message.channelId(), MessageEvent.deleted(message.channelId(), messageId)));
		}
	}

	/** 読める人で、かつ投稿者だけ（A-16。オーナーでも他人の物は変えられない） */
	private MessageRow own(long messageId, long userId) {
		MessageRow message = messages.find(messageId);
		if (message == null) {
			throw notFound();
		}
		access.requireWriter(message.channelId(), userId);
		if (message.authorId() != userId) {
			log.warn("他人の投稿への操作を止めた userId={} messageId={}", userId, messageId);
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "自分の投稿だけ編集・削除できます");
		}
		return message;
	}

	private static ResponseStatusException notFound() {
		return new ResponseStatusException(HttpStatus.NOT_FOUND, "このメッセージは見られません");
	}
}
