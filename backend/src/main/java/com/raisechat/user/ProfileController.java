package com.raisechat.user;

import com.raisechat.storage.StorageService;
import jakarta.validation.Valid;
import java.io.IOException;
import java.security.Principal;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

/** プロフィール（F-03）。変える API は自分の分（/api/me）だけ（AC-11） */
@RestController
class ProfileController {

	private static final Logger log = LoggerFactory.getLogger(ProfileController.class);

	private final UserMapper users;
	private final AvatarService avatars;
	private final StorageService storage;

	ProfileController(UserMapper users, AvatarService avatars, StorageService storage) {
		this.users = users;
		this.avatars = avatars;
		this.storage = storage;
	}

	@PatchMapping("/api/me/profile")
	MeResponse update(@Valid @RequestBody ProfileRequest request, Principal principal) {
		long userId = Long.parseLong(principal.getName());
		users.updateProfile(userId, request.displayName(), request.statusText());
		log.info("プロフィールを変えた userId={}", userId);
		return MeResponse.from(users.findById(userId));
	}

	@PutMapping("/api/me/avatar")
	MeResponse avatar(@RequestPart("file") MultipartFile file, Principal principal) throws IOException {
		long userId = Long.parseLong(principal.getName());
		avatars.replace(userId, file.getOriginalFilename(), file.getBytes());
		log.info("アバターを変えた userId={}", userId);
		return MeResponse.from(users.findById(userId));
	}

	@GetMapping("/api/users/{loginId}/avatar")
	ResponseEntity<byte[]> avatarOf(@PathVariable String loginId, Principal principal) {
		User user = users.findByLoginId(loginId);
		// 本人か、同じワークスペースのメンバーだけ（design.md の A-03）
		long me = Long.parseLong(principal.getName());
		if (user == null || (user.id() != me && !users.sharesWorkspace(me, user.id()))) {
			throw notFound();
		}
		String key = users.findAvatarKey(user.id());
		byte[] content = key == null ? null : storage.load(UUID.fromString(key)).orElse(null);
		if (content == null) {
			throw notFound();
		}
		String type = ImageType.of(content).orElseThrow(ProfileController::notFound).contentType;
		return ResponseEntity.ok()
				.header(HttpHeaders.CONTENT_TYPE, type)
				.header(HttpHeaders.CONTENT_DISPOSITION, "inline")
				.body(content);
	}

	private static ResponseStatusException notFound() {
		return new ResponseStatusException(HttpStatus.NOT_FOUND, "画像がありません");
	}
}
