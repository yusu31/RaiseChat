package com.raisechat.auth;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.raisechat.PostgresTestConfig;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@Import(PostgresTestConfig.class)
class LoginLimitApiTest {

	@Autowired
	MockMvc mvc;

	private ResultActions send(String path, String loginId, String password) throws Exception {
		return mvc.perform(post(path).with(csrf()).contentType(MediaType.APPLICATION_JSON)
				.content("{\"loginId\":\"%s\",\"password\":\"%s\"}".formatted(loginId, password)));
	}

	@Test
	void 十回失敗すると正しいパスワードでも429になる() throws Exception {
		send("/api/auth/register", "limit_user", "court-sample-2026!").andExpect(status().isCreated());
		for (int i = 0; i < 10; i++) {
			send("/api/auth/login", "limit_user", "wrong-password-2026!").andExpect(status().isUnauthorized());
		}
		send("/api/auth/login", "limit_user", "court-sample-2026!")
				.andExpect(status().isTooManyRequests())
				.andExpect(jsonPath("$.detail").value("しばらくしてから試してください"));
	}
}
