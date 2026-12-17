package com.raisechat.message;

import com.raisechat.realtime.ChannelEvent;
import com.raisechat.realtime.DmEvent;
import com.raisechat.realtime.UserEvent;
import com.raisechat.workspace.AccessPolicy;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.List;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

/** 送受信・編集・削除・スレッド・リアクション（F-10・F-11・F-14・F-15・F-17）。本文はログに出さない */
@RestController
@RequestMapping("/api")
class MessageController {

	private static final Logger log = LoggerFactory.getLogger(MessageController.class);

	/** 画面に出す絵文字だけを受け付ける（prototype/v3） */
	private static final Set<String> EMOJIS = Set.of("👍", "🎉", "👀");

	private final MessageMapper messages;
	private final AccessPolicy access;
	private final ApplicationEventPublisher events;
	private final Attachments attachments;

	MessageController(MessageMapper messages, AccessPolicy access, ApplicationEventPublisher events,
			Attachments attachments) {
		this.attachments = attachments;
		this.messages = messages;
		this.access = access;
		this.events = events;
	}

	@GetMapping("/channels/{channelId}/messages")
	List<MessageView> list(@PathVariable long channelId, @RequestParam(required = false) Long before,
			@RequestParam(required = false) Long around, Principal principal) {
		long userId = Long.parseLong(principal.getName());
		access.requireParticipant(access.visibleChannel(channelId, userId), userId);
		List<MessageRow> page = around == null ? messages.findPage(channelId, before)
				: messages.findAround(channelId, around);
		return page.stream().map(MessageView::of).toList();
	}

	@GetMapping("/messages/{messageId}/replies")
	List<MessageView> replies(@PathVariable long messageId, Principal principal) {
		long userId = Long.parseLong(principal.getName());
		MessageRow parent = visible(messageId, userId);
		access.requireParticipant(access.visibleChannel(parent.channelId(), userId), userId);
		return messages.findReplies(messageId).stream().map(MessageView::of).toList();
	}

	@PostMapping(path = "/channels/{channelId}/messages", consumes = MediaType.APPLICATION_JSON_VALUE)
	@ResponseStatus(HttpStatus.CREATED)
	@Transactional
	MessageView create(@PathVariable long channelId, @Valid @RequestBody MessageRequest request,
			Principal principal) {
		long userId = Long.parseLong(principal.getName());
		access.requireWriter(channelId, userId);
		return post(channelId, userId, request.parentId(), request.body(), List.of());
	}

	/** 添付つきの投稿。本文は空でもよい。添付は親のメッセージにだけ付く（design.md §4.1） */
	@PostMapping(path = "/channels/{channelId}/messages", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	@ResponseStatus(HttpStatus.CREATED)
	@Transactional
	MessageView createWithFiles(@PathVariable long channelId,
			@RequestParam(defaultValue = "") String body,
			@RequestParam(name = "files", required = false) List<MultipartFile> files, Principal principal) {
		long userId = Long.parseLong(principal.getName());
		access.requireWriter(channelId, userId);
		List<MultipartFile> attached = files == null ? List.of() : files;
		boolean blank = body.isBlank();
		if ((blank && attached.isEmpty()) || body.codePointCount(0, body.length()) > 4000 || body.indexOf(0) >= 0) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "本文は 1〜4,000 文字で入力してください");
		}
		return post(channelId, userId, null, blank ? "" : body, attached);
	}

	private MessageView post(long channelId, long userId, Long parentId, String body, List<MultipartFile> files) {
		if (parentId != null) {
			requireThreadParent(channelId, parentId);
		}
		long id = messages.insert(channelId, userId, parentId, body);
		messages.addMentions(id, channelId, userId, Mentions.names(body));
		if (!files.isEmpty()) {
			attachments.save(id, files);
		}
		MessageView created = view(id);
		publish(channelId, MessageEvent.created(created));
		notifyMentioned(created, messages.findMentioned(id));
		if (parentId != null) {
			publishReplyCount(channelId, parentId);
		}
		return created;
	}

	@PatchMapping("/messages/{messageId}")
	@Transactional
	MessageView edit(@PathVariable long messageId, @Valid @RequestBody MessageRequest request, Principal principal) {
		long userId = Long.parseLong(principal.getName());
		MessageRow message = own(messageId, userId);
		if (messages.updateBody(messageId, request.body()) == 0) {
			throw notFound();
		}
		List<Long> already = messages.findMentioned(messageId);
		messages.removeMentions(messageId);
		messages.addMentions(messageId, message.channelId(), userId, Mentions.names(request.body()));
		MessageView updated = view(messageId);
		publish(message.channelId(), MessageEvent.updated(updated));
		// 直して増えた相手にだけ知らせる
		notifyMentioned(updated, messages.findMentioned(messageId).stream().filter(id -> !already.contains(id)).toList());
		return updated;
	}

	@DeleteMapping("/messages/{messageId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	@Transactional
	void delete(@PathVariable long messageId, Principal principal) {
		long userId = Long.parseLong(principal.getName());
		MessageRow message = own(messageId, userId);
		if (message.parentId() != null) {
			messages.lock(message.parentId());
		}
		if (messages.markDeleted(messageId) == 1) {
			publish(message.channelId(), MessageEvent.deleted(message.channelId(), messageId));
			if (message.parentId() != null) {
				publishReplyCount(message.channelId(), message.parentId());
			}
		}
	}

	@PutMapping("/messages/{messageId}/reactions/{emoji}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	@Transactional
	void react(@PathVariable long messageId, @PathVariable String emoji, Principal principal) {
		long userId = Long.parseLong(principal.getName());
		requireReactable(messageId, emoji, userId);
		if (messages.addReaction(messageId, userId, emoji) == 1) {
			publishReactions(messageId);
		}
	}

	@DeleteMapping("/messages/{messageId}/reactions/{emoji}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	@Transactional
	void unreact(@PathVariable long messageId, @PathVariable String emoji, Principal principal) {
		long userId = Long.parseLong(principal.getName());
		requireReactable(messageId, emoji, userId);
		if (messages.removeReaction(messageId, userId, emoji) == 1) {
			publishReactions(messageId);
		}
	}

	private void requireReactable(long messageId, String emoji, long userId) {
		access.requireWriter(visible(messageId, userId).channelId(), userId);
		if (!EMOJIS.contains(emoji)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "この絵文字は使えません");
		}
		if (messages.lock(messageId) == null) {
			throw notFound();
		}
	}

	/** 返信できるのは、同じチャンネルの、削除していない親のメッセージだけ（AC-46） */
	private void requireThreadParent(long channelId, long parentId) {
		if (messages.lock(parentId) == null) {
			throw notFound();
		}
		MessageRow parent = found(parentId);
		if (parent.channelId() != channelId) {
			throw notFound();
		}
		if (parent.parentId() != null) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "返信には返信できません");
		}
	}

	private void publishReplyCount(long channelId, long parentId) {
		MessageRow parent = messages.find(parentId);
		if (parent != null) {
			publish(channelId, MessageEvent.replyCount(channelId, parentId, parent.replyCount()));
		}
	}

	private void publishReactions(long messageId) {
		MessageView message = view(messageId);
		publish(message.channelId(), MessageEvent.reactions(message));
	}

	private void publish(long channelId, MessageEvent event) {
		List<Long> dm = access.dmRecipients(channelId);
		if (dm.isEmpty()) {
			events.publishEvent(new ChannelEvent(channelId, event));
		}
		else {
			dm.forEach(id -> events.publishEvent(new DmEvent(id, event)));
		}
	}

	private void notifyMentioned(MessageView message, List<Long> userIds) {
		if (userIds.isEmpty()) {
			return;
		}
		MessageMapper.Place place = messages.findPlace(message.channelId());
		MentionNotice notice = new MentionNotice("MENTIONED", message.channelId(), message.id(), message.parentId(),
				message.author().displayName(), place.kind(), place.name());
		userIds.forEach(id -> events.publishEvent(new UserEvent(id, notice)));
	}

	private MessageView view(long messageId) {
		return MessageView.of(messages.find(messageId));
	}

	private MessageRow found(long messageId) {
		MessageRow message = messages.find(messageId);
		if (message == null) {
			throw notFound();
		}
		return message;
	}

	/** 番号で指す操作は、見えない投稿を無い投稿と同じ答えにする（design.md §3.2 の 3） */
	private MessageRow visible(long messageId, long userId) {
		MessageRow message = found(messageId);
		if (!access.canSee(message.channelId(), userId)) {
			log.warn("見えないメッセージへの操作を止めた userId={} messageId={}", userId, messageId);
			throw notFound();
		}
		return message;
	}

	/** 読める人で、かつ投稿者だけ（A-16。オーナーでも他人の物は変えられない） */
	private MessageRow own(long messageId, long userId) {
		MessageRow message = visible(messageId, userId);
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
