package com.raisechat.user;

import java.security.Principal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class MeController {

	private final UserMapper users;

	MeController(UserMapper users) {
		this.users = users;
	}

	@GetMapping("/api/me")
	MeResponse me(Principal principal) {
		// 利用者名は users.id の数字（design.md §4.1）
		return MeResponse.from(users.findById(Long.parseLong(principal.getName())));
	}
}
