package com.raisechat.storage;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import java.util.Optional;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/** ディスクに置く。名前は UUID だけなので、利用者の入力でパスが変わることはない */
@Component
@ConditionalOnProperty(name = "raisechat.storage.type", havingValue = "disk", matchIfMissing = true)
class DiskStorageService implements StorageService {

	private final Path dir;

	DiskStorageService(@Value("${raisechat.storage.dir}") Path dir) {
		this.dir = dir;
	}

	@Override
	public void save(UUID key, byte[] content) {
		try {
			Files.createDirectories(dir);
			Files.write(dir.resolve(key.toString()), content);
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	@Override
	public Optional<byte[]> load(UUID key) {
		try {
			return Optional.of(Files.readAllBytes(dir.resolve(key.toString())));
		}
		catch (NoSuchFileException e) {
			return Optional.empty();
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}

	@Override
	public void delete(UUID key) {
		try {
			Files.deleteIfExists(dir.resolve(key.toString()));
		}
		catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}
}
