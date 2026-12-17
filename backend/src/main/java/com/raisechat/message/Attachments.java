package com.raisechat.message;

import com.raisechat.storage.AttachmentSniffer;
import com.raisechat.storage.StorageService;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

/** 添付の保存。順番は「全部の中身を確かめる → 置き場に保存 → DB に書く」（design.md §4.1） */
@Component
class Attachments {

	private static final Logger log = LoggerFactory.getLogger(Attachments.class);

	private static final int MAX_FILES = 5;
	private static final int MAX_NAME = 255;

	private final AttachmentMapper mapper;
	private final StorageService storage;

	Attachments(AttachmentMapper mapper, StorageService storage) {
		this.mapper = mapper;
		this.storage = storage;
	}

	private record Checked(MultipartFile file, String name, String contentType) {
	}

	/** トランザクションの中で呼ぶ。取り消されたら、置いた物を消す */
	void save(long messageId, List<MultipartFile> files) {
		if (files.size() > MAX_FILES) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "添付は 5 つまでです");
		}
		List<Checked> checked = files.stream().map(Attachments::check).toList();
		List<UUID> saved = new ArrayList<>();
		TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
			@Override
			public void afterCompletion(int status) {
				if (status != STATUS_COMMITTED) {
					saved.forEach(Attachments.this::deleteQuietly);
				}
			}
		});
		for (Checked attachment : checked) {
			UUID key = UUID.randomUUID();
			saved.add(key);
			storage.save(key, bytes(attachment.file()));
			mapper.insert(messageId, key.toString(), attachment.name(), attachment.contentType(),
					attachment.file().getSize());
		}
	}

	private static Checked check(MultipartFile file) {
		if (file.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "中身の無いファイルは送れません");
		}
		String name = fileName(file.getOriginalFilename());
		// 送る側が申告した種類は使わず、拡張子と中身の両方で決める（ADR-0005）
		String type = AttachmentSniffer.detect(name, bytes(file))
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE,
						"送れない種類のファイルです（画像・動画・PDF・テキスト・Office の文書を選んでください）"));
		return new Checked(file, name, type);
	}

	/** フォルダの部分と改行などを落とし、長すぎるときは後ろ（拡張子の側）を残す */
	private static String fileName(String original) {
		String name = original == null ? "" : original.replaceAll(".*[/\\\\]", "").replaceAll("\\p{Cntrl}", "");
		if (name.length() <= MAX_NAME) {
			return name;
		}
		int from = name.length() - MAX_NAME;
		return name.substring(Character.isLowSurrogate(name.charAt(from)) ? from + 1 : from);
	}

	private static byte[] bytes(MultipartFile file) {
		try {
			return file.getBytes();
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	/** 消せなくても利用者への答えは変えない。残ったファイルは公開の終わりにまとめて消す */
	private void deleteQuietly(UUID key) {
		try {
			storage.delete(key);
		}
		catch (RuntimeException e) {
			log.warn("置き場のファイルを消せなかった key={}", key, e);
		}
	}
}
