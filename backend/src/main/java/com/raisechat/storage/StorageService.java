package com.raisechat.storage;

import java.util.Optional;
import java.util.UUID;

/** ファイルの置き場（ADR-0005）。手元はディスク、公開では S3 の実装に差し替える */
public interface StorageService {

	void save(UUID key, byte[] content);

	Optional<byte[]> load(UUID key);

	void delete(UUID key);
}
