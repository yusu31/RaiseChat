package com.raisechat.message;

import com.raisechat.storage.StorageService;
import com.raisechat.workspace.AccessPolicy;
import java.nio.charset.StandardCharsets;
import java.security.Principal;
import java.util.UUID;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** 添付の取得。読める人だけ（AC-38）。読めない物は、無い物と同じ 404 */
@RestController
class AttachmentController {

	private final AttachmentMapper attachments;
	private final AccessPolicy access;
	private final StorageService storage;

	AttachmentController(AttachmentMapper attachments, AccessPolicy access, StorageService storage) {
		this.attachments = attachments;
		this.access = access;
		this.storage = storage;
	}

	// Resource で返すと、動画の途中からの取得（Range）に Spring が応える
	@GetMapping("/api/attachments/{attachmentId}")
	ResponseEntity<Resource> get(@PathVariable long attachmentId, Principal principal) {
		AttachmentMapper.Stored found = attachments.find(attachmentId);
		if (found == null || !access.canRead(found.channelId(), Long.parseLong(principal.getName()))) {
			throw notFound();
		}
		byte[] content = storage.load(UUID.fromString(found.storageKey())).orElseThrow(AttachmentController::notFound);
		boolean inline = found.contentType().startsWith("image/") || found.contentType().startsWith("video/");
		ContentDisposition disposition = (inline ? ContentDisposition.inline() : ContentDisposition.attachment())
				.filename(found.originalName(), StandardCharsets.UTF_8).build();
		return ResponseEntity.ok()
				.header(HttpHeaders.CONTENT_TYPE, found.contentType())
				.header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
				.body(new ByteArrayResource(content));
	}

	private static ResponseStatusException notFound() {
		return new ResponseStatusException(HttpStatus.NOT_FOUND, "このファイルは見られません");
	}
}
