package com.raisechat.auth;

import com.raisechat.user.User;
import com.raisechat.user.UserMapper;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

/** ログインのときに、入力されたユーザーID の利用者を探す */
@Service
class LoginUserDetailsService implements UserDetailsService {

	private final UserMapper users;

	LoginUserDetailsService(UserMapper users) {
		this.users = users;
	}

	@Override
	public UserDetails loadUserByUsername(String loginId) {
		User user = users.findByLoginId(loginId);
		if (user == null) {
			throw new UsernameNotFoundException("unknown user");
		}
		// ログイン後の利用者名は ID の数字にする（大文字小文字の違いで取り違えないため）
		return org.springframework.security.core.userdetails.User
				.withUsername(Long.toString(user.id()))
				.password(user.passwordHash())
				.build();
	}
}
