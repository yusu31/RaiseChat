package com.raisechat.workspace;

import com.raisechat.realtime.DisconnectEvent;
import com.raisechat.realtime.Presence;
import com.raisechat.realtime.UserEvent;
import com.raisechat.user.User;
import com.raisechat.user.UserMapper;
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
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** メンバー一覧・招待・キック（F-05・F-06） */
@RestController
@RequestMapping("/api/workspaces/{wsId}/members")
class MemberController {

	private static final Logger log = LoggerFactory.getLogger(MemberController.class);

	private final WorkspaceMapper workspaces;
	private final UserMapper users;
	private final AccessPolicy access;
	private final Presence presence;
	private final ApplicationEventPublisher events;

	MemberController(WorkspaceMapper workspaces, UserMapper users, AccessPolicy access, Presence presence,
			ApplicationEventPublisher events) {
		this.presence = presence;
		this.events = events;
		this.workspaces = workspaces;
		this.users = users;
		this.access = access;
	}

	@GetMapping
	List<Member> list(@PathVariable long wsId, Principal principal) {
		access.requireMember(wsId, Long.parseLong(principal.getName()));
		return workspaces.findMembers(wsId).stream().map(row -> row.with(presence.isOnline(row.id()))).toList();
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	void invite(@PathVariable long wsId, @Valid @RequestBody InviteRequest request, Principal principal) {
		long ownerId = Long.parseLong(principal.getName());
		access.requireOwner(wsId, ownerId);
		User user = users.findByLoginId(request.loginId());
		if (user == null) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "そのユーザーID の人はいません");
		}
		// 同時に招待されても 1 行になるように、DB の主キーに任せる
		if (workspaces.addMemberIfAbsent(wsId, user.id()) == 0) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "すでにメンバーです");
		}
		log.info("招待した userId={} workspaceId={} targetId={}", ownerId, wsId, user.id());
	}

	@DeleteMapping("/{loginId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	@Transactional
	void kick(@PathVariable long wsId, @PathVariable String loginId, Principal principal) {
		long ownerId = Long.parseLong(principal.getName());
		access.requireOwner(wsId, ownerId);
		User user = users.findByLoginId(loginId);
		if (user != null && user.id() == ownerId) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "自分は退出させられません");
		}
		if (user == null || workspaces.removeMember(wsId, user.id()) == 0) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "その人はメンバーではありません");
		}
		workspaces.removeChannelMemberships(wsId, user.id());
		events.publishEvent(new DisconnectEvent(user.id()));
		// DM の相手の画面を「退出しました」に変える（AC-55）
		workspaces.findDmPartners(wsId, user.id()).forEach(
				id -> events.publishEvent(new UserEvent(id, Map.of("type", "MEMBERSHIP_CHANGED"))));
		log.info("退出させた userId={} workspaceId={} targetId={}", ownerId, wsId, user.id());
	}
}
