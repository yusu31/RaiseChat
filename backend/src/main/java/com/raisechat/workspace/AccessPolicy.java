package com.raisechat.workspace;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/**
 * 権限の判定を 1 か所に集める（design.md §3）。存在を知られてはいけない物は 404、
 * 見えているが操作できないものは 403
 */
@Component
public class AccessPolicy {

	private static final Logger log = LoggerFactory.getLogger(AccessPolicy.class);

	private final WorkspaceMapper workspaces;

	AccessPolicy(WorkspaceMapper workspaces) {
		this.workspaces = workspaces;
	}

	/** 外の人（キックされた人を含む）には、無いのと同じ答えを返す */
	public void requireMember(long workspaceId, long userId) {
		ownerOrNot(workspaceId, userId);
	}

	public void requireOwner(long workspaceId, long userId) {
		if (!ownerOrNot(workspaceId, userId)) {
			log.warn("権限が無い操作を止めた userId={} workspaceId={}", userId, workspaceId);
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "オーナーだけができる操作です");
		}
	}

	private boolean ownerOrNot(long workspaceId, long userId) {
		Boolean owner = workspaces.findOwnership(workspaceId, userId);
		if (owner == null) {
			log.warn("入っていない場所への操作を止めた userId={} workspaceId={}", userId, workspaceId);
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "この場所は見られません");
		}
		return owner;
	}
}
