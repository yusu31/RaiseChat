package com.raisechat.message;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.raisechat.PostgresTestConfig;
import java.util.List;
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
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** スレッド・リアクション・メンション（design.md §3.2・§3.3 の A-14・A-15・A-17） */
@SpringBootTest
@AutoConfigureMockMvc
@Import(PostgresTestConfig.class)
class ThreadReactionMentionApiTest {

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcTemplate jdbc;

	// sato と suzuki は参加者、ito はメンバーだが参加していない
	private String sato;
	private String suzuki;
	private String ito;
	private long ws;
	private long channel;
	private long elsewhere;

	@BeforeEach
	void setUp() {
		clean();
		sato = insert("sato");
		suzuki = insert("suzuki");
		ito = insert("ito");
		ws = jdbc.queryForObject("INSERT INTO workspaces (name, owner_id) VALUES ('開発', ?) RETURNING id",
				Long.class, Long.parseLong(sato));
		for (String id : List.of(sato, suzuki, ito)) {
			jdbc.update("INSERT INTO workspace_members (workspace_id, user_id) VALUES (?, ?)", ws, Long.parseLong(id));
		}
		channel = channel("雑談");
		elsewhere = channel("別");
		for (String id : List.of(sato, suzuki)) {
			jdbc.update("INSERT INTO channel_members (channel_id, user_id) VALUES (?, ?)", channel, Long.parseLong(id));
			jdbc.update("INSERT INTO channel_members (channel_id, user_id) VALUES (?, ?)", elsewhere,
					Long.parseLong(id));
		}
	}

	@AfterEach
	void clean() {
		for (String table : List.of("reactions", "mentions", "messages", "channel_members", "channels",
				"workspace_members", "workspaces", "users")) {
			jdbc.update("DELETE FROM " + table);
		}
	}

	private String insert(String loginId) {
		return jdbc.queryForObject("""
				INSERT INTO users (login_id, password_hash, display_name) VALUES (?, 'x', ?) RETURNING id""",
				Long.class, loginId, loginId).toString();
	}

	private long channel(String name) {
		return jdbc.queryForObject(
				"INSERT INTO channels (workspace_id, kind, name, created_by) VALUES (?, 'PUBLIC', ?, ?) RETURNING id",
				Long.class, ws, name, Long.parseLong(sato));
	}

	private long message(long channelId, Long parentId) {
		return jdbc.queryForObject("""
				INSERT INTO messages (channel_id, author_id, parent_id, body) VALUES (?, ?, ?, 'm') RETURNING id""",
				Long.class, channelId, Long.parseLong(sato), parentId);
	}

	private int count(String table) {
		return jdbc.queryForObject("SELECT count(*) FROM " + table, Integer.class);
	}

	private List<String> mentioned() {
		return jdbc.queryForList(
				"SELECT u.login_id FROM mentions m JOIN users u ON u.id = m.user_id ORDER BY 1", String.class);
	}

	private ResultActions send(MockHttpServletRequestBuilder request, String as) throws Exception {
		return mvc.perform(request.with(user(as)).with(csrf()));
	}

	private ResultActions reply(String as, long channelId, long parentId, String body) throws Exception {
		return send(post("/api/channels/{id}/messages", channelId).contentType(MediaType.APPLICATION_JSON)
				.content("{\"body\":\"%s\",\"parentId\":%d}".formatted(body, parentId)), as);
	}

	private ResultActions say(String as, String body) throws Exception {
		return send(post("/api/channels/{id}/messages", channel).contentType(MediaType.APPLICATION_JSON)
				.content("{\"body\":\"%s\"}".formatted(body)), as);
	}

	private ResultActions replies(String as, long parentId) throws Exception {
		return send(get("/api/messages/{id}/replies", parentId), as);
	}

	private ResultActions list(String as) throws Exception {
		return send(get("/api/channels/{id}/messages", channel), as);
	}

	private ResultActions react(String as, long id, String emoji) throws Exception {
		return send(put("/api/messages/{id}/reactions/{emoji}", id, emoji), as);
	}

	private ResultActions unreact(String as, long id, String emoji) throws Exception {
		return send(delete("/api/messages/{id}/reactions/{emoji}", id, emoji), as);
	}

	@Test
	void 返信は親の下にまとまり古い順で親に返信の数が出る() throws Exception {
		long parent = message(channel, null);
		reply(suzuki, channel, parent, "1つ目").andExpect(status().isCreated())
				.andExpect(jsonPath("$.parentId").value(parent));
		reply(sato, channel, parent, "2つ目").andExpect(status().isCreated());
		replies(suzuki, parent).andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2))
				.andExpect(jsonPath("$[0].body").value("1つ目"))
				.andExpect(jsonPath("$[1].body").value("2つ目"));
		list(sato).andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].replyCount").value(2));
		long second = jdbc.queryForObject("SELECT max(id) FROM messages", Long.class);
		send(delete("/api/messages/{id}", second), sato).andExpect(status().isNoContent());
		list(sato).andExpect(jsonPath("$[0].replyCount").value(1));
	}

	@Test
	void 返信への返信と別のチャンネルの親と消した親には返信できない() throws Exception {
		long parent = message(channel, null);
		long child = message(channel, parent);
		long other = message(elsewhere, null);
		reply(sato, channel, child, "x").andExpect(status().isBadRequest());
		reply(sato, channel, other, "x").andExpect(status().isNotFound());
		reply(sato, channel, parent + 999, "x").andExpect(status().isNotFound());
		jdbc.update("UPDATE messages SET deleted_at = now() WHERE id = ?", parent);
		reply(sato, channel, parent, "x").andExpect(status().isNotFound());
		assertThat(count("messages")).isEqualTo(3);
	}

	@Test
	void 親を消すと返信は読むことも直すことも反応することもできない() throws Exception {
		long parent = message(channel, null);
		long child = message(channel, parent);
		send(delete("/api/messages/{id}", parent), sato).andExpect(status().isNoContent());
		replies(sato, parent).andExpect(status().isNotFound());
		send(patch("/api/messages/{id}", child).contentType(MediaType.APPLICATION_JSON).content("{\"body\":\"y\"}"),
				sato).andExpect(status().isNotFound());
		send(delete("/api/messages/{id}", child), sato).andExpect(status().isNotFound());
		react(sato, child, "👍").andExpect(status().isNotFound());
		assertThat(jdbc.queryForObject("SELECT deleted_at IS NULL FROM messages WHERE id = ?", Boolean.class, child))
				.isTrue();
	}

	@Test
	void 同じ人の同じ絵文字は1回で付けた人が絵文字ごとに出て外せる() throws Exception {
		long id = message(channel, null);
		react(sato, id, "👍").andExpect(status().isNoContent());
		react(sato, id, "👍").andExpect(status().isNoContent());
		react(suzuki, id, "👍").andExpect(status().isNoContent());
		react(suzuki, id, "🎉").andExpect(status().isNoContent());
		list(sato).andExpect(jsonPath("$[0].reactions.length()").value(2))
				.andExpect(jsonPath("$[0].reactions[0].emoji").value("👍"))
				.andExpect(jsonPath("$[0].reactions[0].users.length()").value(2))
				.andExpect(jsonPath("$[0].reactions[1].users[0]").value("suzuki"));
		unreact(sato, id, "👍").andExpect(status().isNoContent());
		unreact(sato, id, "👍").andExpect(status().isNoContent());
		list(sato).andExpect(jsonPath("$[0].reactions[0].users.length()").value(1));
	}

	@ParameterizedTest
	@ValueSource(strings = { "😀", "a", "👍👍" })
	void 一覧に無い絵文字は400(String emoji) throws Exception {
		long id = message(channel, null);
		react(sato, id, emoji).andExpect(status().isBadRequest());
		assertThat(count("reactions")).isZero();
	}

	@Test
	void 参加していない人は返信も返信の一覧もリアクションもできない() throws Exception {
		long parent = message(channel, null);
		reply(ito, channel, parent, "x").andExpect(status().isForbidden());
		replies(ito, parent).andExpect(status().isForbidden());
		react(ito, parent, "👍").andExpect(status().isForbidden());
		unreact(ito, parent, "👍").andExpect(status().isForbidden());
		assertThat(count("reactions")).isZero();
		assertThat(count("messages")).isEqualTo(1);
	}

	@ParameterizedTest
	@CsvSource({ "@suzuki, true", "こんにちは@Suzuki さん, true", "(@suzuki), true", "a@suzuki, false",
			"foo_@suzuki, false", "@suzuki2, false", "@su, false", "@ito, false", "@sato, false",
			"@channel, false" })
	void 参加している他の人のIDだけがメンションになる(String body, boolean expected) throws Exception {
		say(sato, body).andExpect(status().isCreated());
		assertThat(mentioned()).isEqualTo(expected ? List.of("suzuki") : List.of());
	}

	@Test
	void 同じ人は1回で編集するとメンションを作り直す() throws Exception {
		say(sato, "@suzuki @SUZUKI").andExpect(status().isCreated()).andExpect(jsonPath("$.mentions.length()").value(1))
				.andExpect(jsonPath("$.mentions[0]").value("suzuki"));
		long id = jdbc.queryForObject("SELECT id FROM messages", Long.class);
		send(patch("/api/messages/{id}", id).contentType(MediaType.APPLICATION_JSON).content("{\"body\":\"消した\"}"),
				sato).andExpect(status().isOk()).andExpect(jsonPath("$.mentions.length()").value(0));
		assertThat(mentioned()).isEmpty();
	}
}
