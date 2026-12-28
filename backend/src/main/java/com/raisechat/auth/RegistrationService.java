package com.raisechat.auth;

import com.raisechat.user.UserMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** 登録できる人数の上限（ADR-0013）。0 は上限なし（手元とテスト） */
@Service
class RegistrationService {

	private final UserMapper users;
	private final int maxUsers;

	RegistrationService(UserMapper users, @Value("${raisechat.registration.max-users}") int maxUsers) {
		this.users = users;
		this.maxUsers = maxUsers;
	}

	void requireRoom() {
		if (maxUsers > 0 && users.count() >= maxUsers) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "登録できる人数の上限に達しました");
		}
	}

	@Transactional
	public void insert(String loginId, String passwordHash) {
		// 数えてから足すまでの間に、ほかの登録が入ると上限を超えるので、順番に通す
		if (maxUsers > 0) {
			users.lockForInsert();
		}
		requireRoom();
		users.insert(loginId, passwordHash);
	}
}
