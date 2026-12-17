package com.raisechat.channel;

import com.raisechat.realtime.UserEvent;
import com.raisechat.user.User;
import com.raisechat.user.UserMapper;
import com.raisechat.workspace.AccessPolicy;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** DM の一覧と開始（F-18）。中身の読み書きはチャンネルと同じ API を使う（design.md §4.1） */
@RestController
@RequestMapping("/api/workspaces/{wsId}/dms")
class DmController {

	private static final Logger log = LoggerFactory.getLogger(DmController.class);

	private final DmMapper dms;
	private final ChannelMapper channels;
	private final UserMapper users;
	private final AccessPolicy access;
	private final ApplicationEventPublisher events;

	DmController(DmMapper dms, ChannelMapper channels, UserMapper users, AccessPolicy access,
			ApplicationEventPublisher events) {
		this.dms = dms;
		this.channels = channels;
		this.users = users;
		this.access = access;
		this.events = events;
	}

	@GetMapping
	List<Dm> list(@PathVariable long wsId, Principal principal) {
		long userId = Long.parseLong(principal.getName());
		access.requireMember(wsId, userId);
		return dms.findByUser(wsId, userId);
	}

	@PostMapping
	@Transactional
	ResponseEntity<Dm> start(@PathVariable long wsId, @Valid @RequestBody DmRequest request, Principal principal) {
		long userId = Long.parseLong(principal.getName());
		access.requireMember(wsId, userId);
		User partner = users.findByLoginId(request.loginId());
		if (partner != null && partner.id() == userId) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "自分とは DM を始められません");
		}
		// 番号の小さい順に押さえる（互いに同時に始めても、待ち合わせが輪にならない）
		if (partner == null || !access.lockMember(wsId, Math.min(userId, partner.id()))
				|| !access.lockMember(wsId, Math.max(userId, partner.id()))) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "その人はこのワークスペースにいません");
		}
		Long created = dms.insert(wsId, userId, partner.id());
		if (created != null) {
			channels.addMember(created, userId);
			channels.addMember(created, partner.id());
			events.publishEvent(new UserEvent(partner.id(), Map.of("type", "MEMBERSHIP_CHANGED")));
			log.info("DM を始めた userId={} channelId={}", userId, created);
		}
		Dm dm = dms.findByUser(wsId, userId).stream().filter(d -> d.loginId().equals(partner.loginId())).findFirst()
				.orElseThrow();
		return ResponseEntity.status(created == null ? HttpStatus.OK : HttpStatus.CREATED).body(dm);
	}
}
