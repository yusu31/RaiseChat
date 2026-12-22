package com.raisechat.workspace;

import jakarta.validation.Valid;
import java.security.Principal;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** ワークスペースの一覧と作成（F-04）。ログインした人は誰でも作れる（AC-12） */
@RestController
@RequestMapping("/api/workspaces")
class WorkspaceController {

	private static final Logger log = LoggerFactory.getLogger(WorkspaceController.class);

	private final WorkspaceMapper workspaces;
	private final AccessPolicy access;

	WorkspaceController(WorkspaceMapper workspaces, AccessPolicy access) {
		this.workspaces = workspaces;
		this.access = access;
	}

	@GetMapping
	List<Workspace> list(Principal principal) {
		return workspaces.findByMember(Long.parseLong(principal.getName()));
	}

	// 作った人をメンバーにするまでを 1 つにする（メンバーのいないワークスペースを残さない）
	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	@Transactional
	Workspace create(@Valid @RequestBody WorkspaceRequest request, Principal principal) {
		long userId = Long.parseLong(principal.getName());
		String icon = request.icon() == null ? WorkspaceStyle.DEFAULT_ICON : request.icon();
		String color = request.color() == null ? WorkspaceStyle.DEFAULT_COLOR : request.color();
		long id = workspaces.insert(request.name(), userId, icon, color);
		workspaces.addMember(id, userId);
		log.info("ワークスペースを作った userId={} workspaceId={}", userId, id);
		return new Workspace(id, request.name(), true, icon, color);
	}

	/** 絵と色を変える。オーナーだけ（メンバーは 403・外の人は 404）。他人の画面へは配らない（再読み込みで反映） */
	@PatchMapping("/{wsId}")
	@Transactional
	Workspace restyle(@PathVariable long wsId, @Valid @RequestBody WorkspaceStyle style, Principal principal) {
		long userId = Long.parseLong(principal.getName());
		access.requireOwner(wsId, userId);
		workspaces.updateStyle(wsId, style.icon(), style.color());
		log.info("ワークスペースの絵と色を変えた userId={} workspaceId={}", userId, wsId);
		return workspaces.findOne(wsId, userId);
	}
}
