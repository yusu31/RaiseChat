package com.raisechat.channel;

import com.raisechat.workspace.AccessPolicy;
import jakarta.validation.Valid;
import java.security.Principal;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** ワークスペースの中のチャンネルの一覧と追加（F-07・F-08） */
@RestController
@RequestMapping("/api/workspaces/{wsId}")
class WorkspaceChannelController {

	private static final Logger log = LoggerFactory.getLogger(WorkspaceChannelController.class);

	private final ChannelMapper channels;
	private final AccessPolicy access;

	WorkspaceChannelController(ChannelMapper channels, AccessPolicy access) {
		this.channels = channels;
		this.access = access;
	}

	@GetMapping("/channels")
	List<Channel> joined(@PathVariable long wsId, Principal principal) {
		long userId = Long.parseLong(principal.getName());
		access.requireMember(wsId, userId);
		return channels.findJoined(wsId, userId);
	}

	@GetMapping("/public-channels")
	List<PublicChannel> publicChannels(@PathVariable long wsId, Principal principal) {
		long userId = Long.parseLong(principal.getName());
		access.requireMember(wsId, userId);
		return channels.findPublic(wsId, userId);
	}

	// 作った人を参加者にするまでを 1 つにする
	@PostMapping("/channels")
	@ResponseStatus(HttpStatus.CREATED)
	@Transactional
	Channel create(@PathVariable long wsId, @Valid @RequestBody ChannelRequest request, Principal principal) {
		long userId = Long.parseLong(principal.getName());
		access.requireOwner(wsId, userId);
		long id = channels.insert(wsId, request.visibility(), request.name(), userId);
		channels.addMember(id, userId);
		log.info("チャンネルを追加した userId={} workspaceId={} channelId={}", userId, wsId, id);
		return new Channel(id, request.name(), request.visibility());
	}
}
