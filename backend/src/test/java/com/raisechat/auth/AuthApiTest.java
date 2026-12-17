package com.raisechat.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.raisechat.PostgresTestConfig;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@Import(PostgresTestConfig.class)
@ExtendWith(OutputCaptureExtension.class)
class AuthApiTest {

	private static final String PASSWORD = "court-sample-2026!";

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcTemplate jdbc;

	@BeforeEach
	void clean() {
		jdbc.update("DELETE FROM users");
	}

	private static String body(String loginId, String password) {
		return "{\"loginId\":\"%s\",\"password\":\"%s\"}".formatted(loginId, password);
	}

	private ResultActions register(String loginId, String password) throws Exception {
		return mvc.perform(post("/api/auth/register").with(csrf())
				.contentType(MediaType.APPLICATION_JSON).content(body(loginId, password)));
	}

	private ResultActions login(String loginId, String password, MockHttpSession session) throws Exception {
		return mvc.perform(post("/api/auth/login").with(csrf()).session(session)
				.contentType(MediaType.APPLICATION_JSON).content(body(loginId, password)));
	}

	private int userCount() {
		return jdbc.queryForObject("SELECT count(*) FROM users", Integer.class);
	}

	// AC-04 の「ログにも残らない」
	@Test
	void 登録とログインと失敗のどのログにもパスワードが出ない(CapturedOutput output) throws Exception {
		register("yamada", PASSWORD).andExpect(status().isCreated());
		login("yamada", PASSWORD, new MockHttpSession()).andExpect(status().isOk());
		login("yamada", "wrong-password-2026!", new MockHttpSession()).andExpect(status().isUnauthorized());
		// ログを取れていることを確かめてから、出ないことを見る
		assertThat(output).contains("利用者を登録した", "ログインした", "ログインに失敗した")
				.doesNotContain(PASSWORD, "wrong-password-2026!");
	}

	// AC-03 の境界値: ユーザーID は 3〜20 文字、パスワードは 15〜64 文字
	@ParameterizedTest
	@CsvSource({
			"2, 15, 400", "3, 15, 201", "20, 15, 201", "21, 15, 400",
			"5, 14, 400", "5, 15, 201", "5, 64, 201", "5, 65, 400" })
	void 長さの境界で登録できるかが変わる(int idLength, int passwordLength, int expected) throws Exception {
		register("a".repeat(idLength), "p".repeat(passwordLength)).andExpect(status().is(expected));
		assertThat(userCount()).isEqualTo(expected == 201 ? 1 : 0);
	}

	@Test
	void 使えない文字のユーザーIDは登録できず項目の名前が返る() throws Exception {
		register("ya-mada", PASSWORD)
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors[0].field").value("loginId"));
		assertThat(userCount()).isZero();
	}

	@Test
	void 大文字小文字だけ違うIDは使用済みになる() throws Exception {
		register("yamada", PASSWORD).andExpect(status().isCreated());
		register("Yamada", PASSWORD)
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.detail").value("このユーザーID はすでに使われています"));
		assertThat(userCount()).isEqualTo(1);
	}

	@Test
	void パスワードはArgon2idのハッシュで保存する() throws Exception {
		register("yamada", PASSWORD).andExpect(status().isCreated());
		String hash = jdbc.queryForObject("SELECT password_hash FROM users", String.class);
		assertThat(hash).startsWith("$argon2id$").doesNotContain(PASSWORD);
	}

	@Test
	void CSRFトークンが無い登録は403でDBが変わらない() throws Exception {
		mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
				.content(body("yamada", PASSWORD)))
				.andExpect(status().isForbidden());
		assertThat(userCount()).isZero();
	}

	@Test
	void ログインすると自分の情報が取れる() throws Exception {
		register("yamada", PASSWORD);
		MockHttpSession session = new MockHttpSession();
		login("YAMADA", PASSWORD, session)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.loginId").value("yamada"))
				.andExpect(jsonPath("$.displayName").value("yamada"))
				.andExpect(jsonPath("$.passwordHash").doesNotExist());
		mvc.perform(get("/api/me").session(session))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.loginId").value("yamada"));
	}

	@ParameterizedTest
	@CsvSource({ "yamada, wrong-password-2026!", "nobody, court-sample-2026!" })
	void IDとパスワードのどちらが違っても同じ答えになる(String loginId, String password) throws Exception {
		register("yamada", PASSWORD);
		MockHttpSession session = new MockHttpSession();
		login(loginId, password, session)
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.detail").value("ユーザーID かパスワードが違います"));
		mvc.perform(get("/api/me").session(session)).andExpect(status().isUnauthorized());
	}

	@Test
	void ログアウトすると使えなくなる() throws Exception {
		register("yamada", PASSWORD);
		MockHttpSession session = new MockHttpSession();
		login("yamada", PASSWORD, session).andExpect(status().isOk());
		mvc.perform(post("/api/auth/logout").with(csrf()).session(session)).andExpect(status().isNoContent());
		assertThat(session.isInvalid()).isTrue();
	}

	@Test
	void ログインしていなければ401() throws Exception {
		mvc.perform(get("/api/me")).andExpect(status().isUnauthorized());
	}
}
