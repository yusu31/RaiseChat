package com.raisechat.storage;

import java.net.URI;
import java.util.Optional;
import java.util.UUID;

/** ファイルの置き場（ADR-0005）。手元はディスク、公開では S3 の実装に差し替える */
public interface StorageService {

	void save(UUID key, byte[] content);

	Optional<byte[]> load(UUID key);

	void delete(UUID key);

	/** 置き場から直接受け取れるときの、期限つきの URL。無い置き場では空（API が中身を返す） */
	default Optional<URI> downloadUrl(UUID key, String contentType, String contentDisposition) {
		return Optional.empty();
	}
}
