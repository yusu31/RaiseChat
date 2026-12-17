package com.raisechat.user;

import com.raisechat.storage.StorageService;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

/** アバターの差し替え。順番は「中身を確かめる → 置き場に保存 → DB に書く → 古いファイルを消す」 */
@Service
class AvatarService {

	private static final Logger log = LoggerFactory.getLogger(AvatarService.class);

	private final UserMapper users;
	private final StorageService storage;
	private final TransactionTemplate transaction;

	AvatarService(UserMapper users, StorageService storage, TransactionTemplate transaction) {
		this.users = users;
		this.storage = storage;
		this.transaction = transaction;
	}

	void replace(long userId, String fileName, byte[] content) {
		if (ImageType.of(content).filter(type -> type.matches(fileName)).isEmpty()) {
			throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE,
					"画像（JPEG・PNG・WebP・GIF）を選んでください");
		}
		UUID key = UUID.randomUUID();
		storage.save(key, content);
		String oldKey;
		try {
			// 行を押さえてから読むので、同時に送られても古い名前を取りこぼさない
			oldKey = transaction.execute(status -> {
				String current = users.lockAvatarKey(userId);
				users.updateAvatarKey(userId, key.toString());
				return current;
			});
		}
		catch (RuntimeException e) {
			deleteQuietly(key);
			throw e;
		}
		if (oldKey != null) {
			deleteQuietly(UUID.fromString(oldKey));
		}
	}

	/** 消せなくても利用者の操作は成功させる。残ったファイルは公開の終わりにまとめて消す */
	private void deleteQuietly(UUID key) {
		try {
			storage.delete(key);
		}
		catch (RuntimeException e) {
			log.warn("置き場のファイルを消せなかった key={}", key, e);
		}
	}
}
