package com.raisechat.channel;

import com.raisechat.realtime.DisconnectEvent;
import com.raisechat.realtime.UserEvent;
import com.raisechat.user.User;
import com.raisechat.user.UserMapper;
import com.raisechat.workspace.AccessPolicy;
import com.raisechat.workspace.ChannelAccess;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** チャンネルの削除・参加・退出・招待（F-07〜F-09）。権限の表は design.md §3.3 の A-09・A-12・A-13 */
@RestController
@RequestMapping("/api/channels/{channelId}")
class ChannelController {

	private static final Logger log = LoggerFactory.getLogger(ChannelController.class);

	private final ChannelMapper channels;
	private final UserMapper users;
	private final AccessPolicy access;

	private final ApplicationEventPublisher events;

	ChannelController(ChannelMapper channels, UserMapper users, AccessPolicy access,
			ApplicationEventPublisher events) {
		this.events = events;
		this.channels = channels;
		this.users = users;
		this.access = access;
	}

	@DeleteMapping
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void delete(@PathVariable long channelId, Principal principal) {
		long userId = Long.parseLong(principal.getName());
		ChannelAccess channel = access.operableChannel(channelId, userId);
		access.requireOwner(channel.workspaceId(), userId);
		channels.markDeleted(channelId);
		// 切られた画面はつなぎ直して、一覧を取り直す
		channels.findParticipantIds(channelId).forEach(id -> events.publishEvent(new DisconnectEvent(id)));
		log.info("チャンネルを削除した userId={} channelId={}", userId, channelId);
	}

	// 非公開は参加者しかここに来ないので、何も足されない
	@PutMapping("/membership")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	@Transactional
	void join(@PathVariable long channelId, Principal principal) {
		long userId = Long.parseLong(principal.getName());
		ChannelAccess channel = access.operableChannel(channelId, userId);
		if (access.lockMember(channel.workspaceId(), userId) && channels.addMember(channelId, userId) == 1) {
			log.info("チャンネルに参加した userId={} channelId={}", userId, channelId);
		}
	}

	@DeleteMapping("/membership")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void leave(@PathVariable long channelId, Principal principal) {
		long userId = Long.parseLong(principal.getName());
		ChannelAccess channel = access.operableChannel(channelId, userId);
		if (channel.kind().equals("PRIVATE")) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "非公開のチャンネルは退出できません");
		}
		channels.removeMember(channelId, userId);
		events.publishEvent(new DisconnectEvent(userId));
		log.info("チャンネルを退出した userId={} channelId={}", userId, channelId);
	}

	@GetMapping("/members")
	List<Participant> participants(@PathVariable long channelId, Principal principal) {
		long userId = Long.parseLong(principal.getName());
		access.requireParticipant(access.visibleChannel(channelId, userId), userId);
		return channels.findParticipants(channelId);
	}

	@PostMapping("/members")
	@ResponseStatus(HttpStatus.CREATED)
	@Transactional
	void invite(@PathVariable long channelId, @Valid @RequestBody ChannelInviteRequest request,
			Principal principal) {
		long userId = Long.parseLong(principal.getName());
		ChannelAccess channel = access.operableChannel(channelId, userId);
		access.requireParticipant(channel, userId);
		access.requireOwner(channel.workspaceId(), userId);
		if (channel.kind().equals("PUBLIC")) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "公開チャンネルは自分で参加します");
		}
		User user = users.findByLoginId(request.loginId());
		if (user == null || !access.lockMember(channel.workspaceId(), user.id())) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "その人はこのワークスペースにいません");
		}
		if (channels.addMember(channelId, user.id()) == 0) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "すでに参加しています");
		}
		events.publishEvent(new UserEvent(user.id(), Map.of("type", "MEMBERSHIP_CHANGED")));
		log.info("チャンネルに招待した userId={} channelId={} targetId={}", userId, channelId, user.id());
	}
}
