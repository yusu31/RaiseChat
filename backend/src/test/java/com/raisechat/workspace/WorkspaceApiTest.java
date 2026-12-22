package com.raisechat.workspace;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.raisechat.PostgresTestConfig;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

@SpringBootTest
@AutoConfigureMockMvc
@Import(PostgresTestConfig.class)
class WorkspaceApiTest {

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcTemplate jdbc;

	private String me;
	private String other;

	@BeforeEach
	void setUp() {
		clean();
		me = insert("yamada");
		other = insert("sato");
	}

	// 他の試験は users を消すので、参照する行を残さない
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

	private ResultActions create(String as, String name) throws Exception {
		return mvc.perform(post("/api/workspaces").with(user(as)).with(csrf())
				.contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"%s\"}".formatted(name)));
	}

	private ResultActions list(String as) throws Exception {
		return mvc.perform(get("/api/workspaces").with(user(as)));
	}

	private int count(String table) {
		return jdbc.queryForObject("SELECT count(*) FROM " + table, Integer.class);
	}

	@ParameterizedTest
	@CsvSource({ "a, 1", "a, 30", "山, 30", "😀, 30" })
	void 名前は1から30文字で作れて作った人がオーナー兼メンバーになる(String unit, int length) throws Exception {
		create(me, unit.repeat(length)).andExpect(status().isCreated())
				.andExpect(jsonPath("$.name").value(unit.repeat(length)))
				.andExpect(jsonPath("$.isOwner").value(true));
		assertThat(jdbc.queryForObject("""
				SELECT count(*) FROM workspaces w JOIN workspace_members m ON m.workspace_id = w.id
				WHERE w.owner_id = ? AND m.user_id = w.owner_id""", Integer.class, Long.parseLong(me))).isEqualTo(1);
	}

	@ParameterizedTest
	@ValueSource(strings = { "", " ", "　", "1234567890123456789012345678901", "a\\u0000" })
	void 範囲外の名前は400で行が増えない(String name) throws Exception {
		create(me, name).andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors[0].field").value("name"));
		assertThat(count("workspaces")).isZero();
		assertThat(count("workspace_members")).isZero();
	}

	@Test
	void 名前を送らないと400() throws Exception {
		mvc.perform(post("/api/workspaces").with(user(me)).with(csrf())
				.contentType(MediaType.APPLICATION_JSON).content("{}"))
				.andExpect(status().isBadRequest());
		assertThat(count("workspaces")).isZero();
	}

	@Test
	void 一覧は自分が入っている物だけで_オーナーかどうかが分かる() throws Exception {
		create(me, "開発").andExpect(status().isCreated());
		create(other, "他人の場").andExpect(status().isCreated());
		create(other, "招かれた場").andExpect(status().isCreated());
		jdbc.update("""
				INSERT INTO workspace_members (workspace_id, user_id)
				SELECT id, ? FROM workspaces WHERE name = '招かれた場'""", Long.parseLong(me));

		list(me).andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2))
				.andExpect(jsonPath("$[0].name").value("開発"))
				.andExpect(jsonPath("$[0].isOwner").value(true))
				.andExpect(jsonPath("$[1].name").value("招かれた場"))
				.andExpect(jsonPath("$[1].isOwner").value(false));
	}

	private ResultActions createStyled(String as, String body) throws Exception {
		return mvc.perform(post("/api/workspaces").with(user(as)).with(csrf())
				.contentType(MediaType.APPLICATION_JSON).content(body));
	}

	private ResultActions restyle(String as, long id, String body) throws Exception {
		return mvc.perform(patch("/api/workspaces/" + id).with(user(as)).with(csrf())
				.contentType(MediaType.APPLICATION_JSON).content(body));
	}

	private long insertWorkspace(String ownerId) {
		return jdbc.queryForObject("INSERT INTO workspaces (name, owner_id) VALUES ('w', ?) RETURNING id", Long.class,
				Long.parseLong(ownerId));
	}

	private String style(long id) {
		return jdbc.queryForObject("SELECT icon || '/' || color FROM workspaces WHERE id = ?", String.class, id);
	}

	@Test
	void 絵と色を送ると保存され_送らないと既定になる() throws Exception {
		createStyled(me, "{\"name\":\"a\",\"icon\":\"guitar\",\"color\":\"sakura\"}")
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.icon").value("guitar"))
				.andExpect(jsonPath("$.color").value("sakura"));
		createStyled(me, "{\"name\":\"b\"}").andExpect(status().isCreated())
				.andExpect(jsonPath("$.icon").value("messages-square"))
				.andExpect(jsonPath("$.color").value("sky"));
		list(me).andExpect(jsonPath("$[0].icon").value("guitar")).andExpect(jsonPath("$[1].color").value("sky"));
	}

	@ParameterizedTest
	@ValueSource(strings = { "sky", "leaf", "amber", "sakura", "wisteria" })
	void 許す5色は更新できる(String color) throws Exception {
		long id = insertWorkspace(me);
		jdbc.update("INSERT INTO workspace_members (workspace_id, user_id) VALUES (?, ?)", id, Long.parseLong(me));
		restyle(me, id, "{\"icon\":\"book-open\",\"color\":\"%s\"}".formatted(color)).andExpect(status().isOk())
				.andExpect(jsonPath("$.color").value(color));
		assertThat(style(id)).isEqualTo("book-open/" + color);
	}

	@ParameterizedTest
	@CsvSource(delimiter = '|', value = { "red|guitar", "SKY|guitar", "sky|Guitar", "sky|gui tar", "sky|-a",
			"sky|aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" })
	void 範囲外の絵と色は400で値が変わらない(String color, String icon) throws Exception {
		long id = insertWorkspace(me);
		jdbc.update("INSERT INTO workspace_members (workspace_id, user_id) VALUES (?, ?)", id, Long.parseLong(me));
		String body = "{\"icon\":\"%s\",\"color\":\"%s\"}".formatted(icon, color);
		restyle(me, id, body).andExpect(status().isBadRequest());
		assertThat(style(id)).isEqualTo("messages-square/sky");
		createStyled(me, "{\"name\":\"a\",\"icon\":\"%s\",\"color\":\"%s\"}".formatted(icon, color))
				.andExpect(status().isBadRequest());
		assertThat(count("workspaces")).isEqualTo(1);
	}

	@Test
	void 上限ちょうど40文字の絵の名前は通る() throws Exception {
		long id = insertWorkspace(me);
		jdbc.update("INSERT INTO workspace_members (workspace_id, user_id) VALUES (?, ?)", id, Long.parseLong(me));
		String forty = "a".repeat(40);
		restyle(me, id, "{\"icon\":\"%s\",\"color\":\"sky\"}".formatted(forty)).andExpect(status().isOk());
		assertThat(style(id)).isEqualTo(forty + "/sky");
	}

	@Test
	void メンバーは403_外の人は404で値が変わらない() throws Exception {
		long id = insertWorkspace(me);
		jdbc.update("INSERT INTO workspace_members (workspace_id, user_id) VALUES (?, ?)", id, Long.parseLong(me));
		jdbc.update("INSERT INTO workspace_members (workspace_id, user_id) VALUES (?, ?)", id, Long.parseLong(other));
		String body = "{\"icon\":\"guitar\",\"color\":\"leaf\"}";
		restyle(other, id, body).andExpect(status().isForbidden());
		String outsider = insert("outsider");
		restyle(outsider, id, body).andExpect(status().isNotFound());
		assertThat(style(id)).isEqualTo("messages-square/sky");
	}

	@Test
	void 更新は未ログインが401でCSRFなしが403() throws Exception {
		long id = insertWorkspace(me);
		jdbc.update("INSERT INTO workspace_members (workspace_id, user_id) VALUES (?, ?)", id, Long.parseLong(me));
		String body = "{\"icon\":\"guitar\",\"color\":\"leaf\"}";
		mvc.perform(patch("/api/workspaces/" + id).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(body))
				.andExpect(status().isUnauthorized());
		mvc.perform(patch("/api/workspaces/" + id).with(user(me)).contentType(MediaType.APPLICATION_JSON)
				.content(body)).andExpect(status().isForbidden());
		assertThat(style(id)).isEqualTo("messages-square/sky");
	}

	@Test
	void 未ログインは401でCSRFなしは403() throws Exception {
		mvc.perform(get("/api/workspaces")).andExpect(status().isUnauthorized());
		mvc.perform(post("/api/workspaces").with(csrf()).contentType(MediaType.APPLICATION_JSON)
				.content("{\"name\":\"a\"}")).andExpect(status().isUnauthorized());
		mvc.perform(post("/api/workspaces").with(user(me)).contentType(MediaType.APPLICATION_JSON)
				.content("{\"name\":\"a\"}")).andExpect(status().isForbidden());
		assertThat(count("workspaces")).isZero();
	}
}
