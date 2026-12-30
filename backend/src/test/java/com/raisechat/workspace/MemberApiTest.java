package com.raisechat.workspace;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.raisechat.PostgresTestConfig;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** design.md §3.3 の A-03・A-05〜A-07 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(PostgresTestConfig.class)
class MemberApiTest {

	@TempDir
	static Path uploads;

	@DynamicPropertySource
	static void storage(DynamicPropertyRegistry registry) {
		registry.add("raisechat.storage.dir", uploads::toString);
	}

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcTemplate jdbc;

	private String owner;
	private String member;
	private String outsider;
	private long ws;

	@BeforeEach
	void setUp() {
		clean();
		owner = insert("yamada");
		member = insert("sato");
		outsider = insert("tanaka");
		ws = jdbc.queryForObject("INSERT INTO workspaces (name, owner_id) VALUES ('開発', ?) RETURNING id",
				Long.class, Long.parseLong(owner));
		join(owner);
		join(member);
	}

	@AfterEach
	void clean() {
		jdbc.update("DELETE FROM workspace_members");
		jdbc.update("DELETE FROM workspaces");
		jdbc.update("DELETE FROM users");
	}

	private String insert(String loginId) {
		return jdbc.queryForObject("""
				INSERT INTO users (login_id, password_hash, display_name) VALUES (?, 'x', ?) RETURNING id""",
				Long.class, loginId, loginId).toString();
	}

	private void join(String userId) {
		jdbc.update("INSERT INTO workspace_members (workspace_id, user_id) VALUES (?, ?)", ws, Long.parseLong(userId));
	}

	private List<String> members() {
		return jdbc.queryForList("""
				SELECT u.login_id FROM workspace_members m JOIN users u ON u.id = m.user_id
				WHERE m.workspace_id = ? ORDER BY u.id""", String.class, ws);
	}

	private ResultActions list(String as, long workspace) throws Exception {
		return mvc.perform(get("/api/workspaces/{ws}/members", workspace).with(user(as)));
	}

	private ResultActions invite(String as, String loginId) throws Exception {
		return mvc.perform(post("/api/workspaces/{ws}/members", ws).with(user(as)).with(csrf())
				.contentType(MediaType.APPLICATION_JSON).content("{\"loginId\":\"%s\"}".formatted(loginId)));
	}

	private ResultActions kick(String as, String loginId) throws Exception {
		return mvc.perform(delete("/api/workspaces/{ws}/members/{id}", ws, loginId).with(user(as)).with(csrf()));
	}

	@Test
	void 一覧はメンバーなら見られて役割と表示名とステータスが出る() throws Exception {
		jdbc.update("UPDATE users SET display_name = '佐藤', status_text = '作業中' WHERE id = ?",
				Long.parseLong(member));
		for (String as : List.of(owner, member)) {
			list(as, ws).andExpect(status().isOk())
					.andExpect(jsonPath("$.length()").value(2))
					.andExpect(jsonPath("$[0].loginId").value("yamada"))
					.andExpect(jsonPath("$[0].role").value("OWNER"))
					.andExpect(jsonPath("$[1].displayName").value("佐藤"))
					.andExpect(jsonPath("$[1].statusText").value("作業中"))
					.andExpect(jsonPath("$[1].hasAvatar").value(false))
					.andExpect(jsonPath("$[1].role").value("MEMBER"))
					.andExpect(jsonPath("$[1].online").value(false))
					.andExpect(jsonPath("$[1].passwordHash").doesNotExist());
		}
	}

	@Test
	void 外の人と無いワークスペースは404() throws Exception {
		list(outsider, ws).andExpect(status().isNotFound());
		list(owner, ws + 999).andExpect(status().isNotFound());
	}

	@Test
	void オーナーは大文字小文字を区別せず招待できる() throws Exception {
		invite(owner, "TANAKA").andExpect(status().isCreated());
		assertThat(members()).containsExactly("yamada", "sato", "tanaka");
		list(outsider, ws).andExpect(status().isOk());
	}

	@ParameterizedTest
	@CsvSource({ "nobody, 404, そのユーザーID の人はいません", "sato, 409, すでにメンバーです",
			"yamada, 409, すでにメンバーです" })
	void 招待できない相手は理由を返す(String loginId, int code, String detail) throws Exception {
		invite(owner, loginId).andExpect(status().is(code)).andExpect(jsonPath("$.detail").value(detail));
		assertThat(members()).containsExactly("yamada", "sato");
	}

	@ParameterizedTest
	@ValueSource(strings = { "", "ab", "a b c", "a\\u0000bc", "123456789012345678901" })
	void ユーザーIDの形でないものは400(String loginId) throws Exception {
		invite(owner, loginId).andExpect(status().isBadRequest());
		assertThat(members()).containsExactly("yamada", "sato");
	}

	@Test
	void 招待とキックはメンバー403で外の人404で変わらない() throws Exception {
		invite(member, "tanaka").andExpect(status().isForbidden());
		invite(member, "nobody").andExpect(status().isForbidden());
		invite(outsider, "tanaka").andExpect(status().isNotFound());
		kick(member, "yamada").andExpect(status().isForbidden());
		kick(outsider, "sato").andExpect(status().isNotFound());
		assertThat(members()).containsExactly("yamada", "sato");
	}

	@Test
	void キックされた人は見られなくなりもう一度招待できる() throws Exception {
		kick(owner, "Sato").andExpect(status().isNoContent());
		assertThat(members()).containsExactly("yamada");
		list(member, ws).andExpect(status().isNotFound());
		mvc.perform(get("/api/workspaces").with(user(member))).andExpect(jsonPath("$.length()").value(0));
		invite(owner, "sato").andExpect(status().isCreated());
		list(member, ws).andExpect(status().isOk());
	}

	@ParameterizedTest
	@CsvSource({ "yamada, 400", "tanaka, 404", "nobody, 404" })
	void 自分とメンバーでない人はキックできない(String loginId, int code) throws Exception {
		kick(owner, loginId).andExpect(status().is(code));
		assertThat(members()).containsExactly("yamada", "sato");
	}

	@Test
	void 未ログインは401でCSRFなしは403() throws Exception {
		mvc.perform(get("/api/workspaces/{ws}/members", ws)).andExpect(status().isUnauthorized());
		mvc.perform(delete("/api/workspaces/{ws}/members/sato", ws).with(user(owner)))
				.andExpect(status().isForbidden());
		assertThat(members()).containsExactly("yamada", "sato");
	}

	@Test
	void アバターは同じワークスペースの人だけが見られる() throws Exception {
		byte[] png = { (byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 1 };
		mvc.perform(multipart(HttpMethod.PUT, "/api/me/avatar")
				.file(new MockMultipartFile("file", "a.png", null, png)).with(user(member)).with(csrf()))
				.andExpect(status().isOk());

		avatar(owner, "sato").andExpect(status().isOk());
		avatar(outsider, "sato").andExpect(status().isNotFound());
		kick(owner, "sato").andExpect(status().isNoContent());
		avatar(owner, "sato").andExpect(status().isNotFound());
		avatar(member, "sato").andExpect(status().isOk());
	}

	private ResultActions avatar(String as, String loginId) throws Exception {
		return mvc.perform(get("/api/users/{loginId}/avatar", loginId).with(user(as)));
	}
}
