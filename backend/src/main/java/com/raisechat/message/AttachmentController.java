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
import org.springframework.web.bind.annotation.RequestParam;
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
	ResponseEntity<Resource> get(@PathVariable long attachmentId,
			@RequestParam(defaultValue = "false") boolean preview, Principal principal) {
		AttachmentMapper.Stored found = attachments.find(attachmentId);
		if (found == null || !access.canRead(found.channelId(), Long.parseLong(principal.getName()))) {
			throw notFound();
		}
		// PDF は頼まれたときだけ中で開く（#145）。頼まれなければ今まで通り保存の扱い。
		// 公開では置き場（アプリと別のオリジン）が返すので、PDF の中の仕掛けはログインの情報に触れない
		boolean inline = found.contentType().startsWith("image/") || found.contentType().startsWith("video/")
				|| preview && found.contentType().equals("application/pdf");
		ContentDisposition disposition = (inline ? ContentDisposition.inline() : ContentDisposition.attachment())
				.filename(found.originalName(), StandardCharsets.UTF_8).build();
		UUID key = UUID.fromString(found.storageKey());
		// 公開では置き場から直接受け取る（動画の途中再生も置き場が応える）
		var direct = storage.downloadUrl(key, found.contentType(), disposition.toString());
		if (direct.isPresent()) {
			return ResponseEntity.status(HttpStatus.FOUND).location(direct.get()).build();
		}
		byte[] content = storage.load(key).orElseThrow(AttachmentController::notFound);
		return ResponseEntity.ok()
				.header(HttpHeaders.CONTENT_TYPE, found.contentType())
				.header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
				.body(new ByteArrayResource(content));
	}

	private static ResponseStatusException notFound() {
		return new ResponseStatusException(HttpStatus.NOT_FOUND, "このファイルは見られません");
	}
}
