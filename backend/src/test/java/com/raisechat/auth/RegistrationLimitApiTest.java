package com.raisechat.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.raisechat.PostgresTestConfig;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** 公開中の登録の人数の上限（ADR-0013） */
@SpringBootTest(properties = "raisechat.registration.max-users=3")
@AutoConfigureMockMvc
@Import(PostgresTestConfig.class)
class RegistrationLimitApiTest {

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcTemplate jdbc;

	@BeforeEach
	void clean() {
		jdbc.update("DELETE FROM users");
	}

	private ResultActions register(String loginId) throws Exception {
		return mvc.perform(post("/api/auth/register").with(csrf()).contentType(MediaType.APPLICATION_JSON)
				.content("{\"loginId\":\"%s\",\"password\":\"court-sample-2026!\"}".formatted(loginId)));
	}

	private int userCount() {
		return jdbc.queryForObject("SELECT count(*) FROM users", Integer.class);
	}

	@Test
	void 上限の人数までは登録でき次の人は理由つきで断る() throws Exception {
		for (String loginId : List.of("user1", "user2", "user3")) {
			register(loginId).andExpect(status().isCreated());
		}
		register("user4").andExpect(status().isForbidden())
				.andExpect(jsonPath("$.detail").value("登録できる人数の上限に達しました"));
		assertThat(userCount()).isEqualTo(3);
	}

	@Test
	void 同時に登録しても上限を超えない() throws Exception {
		List<Callable<Integer>> calls = new ArrayList<>();
		for (int i = 0; i < 8; i++) {
			String loginId = "user" + i;
			calls.add(() -> register(loginId).andReturn().getResponse().getStatus());
		}
		List<Integer> statuses = new ArrayList<>();
		try (ExecutorService pool = Executors.newFixedThreadPool(calls.size())) {
			for (Future<Integer> result : pool.invokeAll(calls)) {
				statuses.add(result.get());
			}
		}
		assertThat(statuses).filteredOn(s -> s == 201).hasSize(3);
		assertThat(statuses).filteredOn(s -> s == 403).hasSize(5);
		assertThat(userCount()).isEqualTo(3);
	}
}
