package com.raisechat.message;

import com.raisechat.workspace.AccessPolicy;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import java.security.Principal;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** 未読の数と「読んだ所」（F-19）。自分の分だけで、相手が読んだかは出さない（AC-52） */
@RestController
class UnreadController {

	private final UnreadMapper unread;
	private final AccessPolicy access;

	UnreadController(UnreadMapper unread, AccessPolicy access) {
		this.unread = unread;
		this.access = access;
	}

	record ReadRequest(@NotNull @PositiveOrZero Long lastMessageId) {
	}

	@GetMapping("/api/workspaces/{wsId}/unread")
	List<UnreadMapper.Count> list(@PathVariable long wsId, Principal principal) {
		long userId = Long.parseLong(principal.getName());
		access.requireMember(wsId, userId);
		return unread.count(wsId, userId);
	}

	@PutMapping("/api/channels/{channelId}/read")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void read(@PathVariable long channelId, @Valid @RequestBody ReadRequest request, Principal principal) {
		long userId = Long.parseLong(principal.getName());
		if (!access.canRead(channelId, userId)) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "この場所は見られません");
		}
		unread.markRead(channelId, userId, request.lastMessageId());
	}
}
