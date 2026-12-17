package com.raisechat.message;

import com.raisechat.workspace.AccessPolicy;
import java.security.Principal;
import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** 検索（F-16）。検索の語は本文の一部とみなし、ログに出さない */
@RestController
class SearchController {

	private final SearchMapper search;
	private final AccessPolicy access;

	SearchController(SearchMapper search, AccessPolicy access) {
		this.search = search;
		this.access = access;
	}

	record Hit(long messageId, long channelId, String channelKind, String channelName, String dmPartner,
			Long parentId, MessageView.Author author, String body, Instant createdAt) {
	}

	@GetMapping("/api/workspaces/{wsId}/search")
	List<Hit> search(@PathVariable long wsId, @RequestParam String q, Principal principal) {
		long userId = Long.parseLong(principal.getName());
		access.requireMember(wsId, userId);
		if (q.isBlank() || q.codePointCount(0, q.length()) > 100 || q.indexOf(0) >= 0) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "検索の語は 1〜100 文字で入力してください");
		}
		// % と _ は、ただの文字として探す
		String pattern = "%" + q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
		return search.search(wsId, userId, pattern).stream()
				.map(r -> new Hit(r.messageId(), r.channelId(), r.channelKind(), r.channelName(), r.dmPartner(),
						r.parentId(), new MessageView.Author(r.loginId(), r.displayName(), r.hasAvatar()), r.body(),
						r.createdAt()))
				.toList();
	}
}
