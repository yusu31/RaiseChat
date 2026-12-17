package com.raisechat.message;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.raisechat.PostgresTestConfig;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** 未読の数と読んだ所（F-19。AC-51・AC-54、design.md §4.1 の #32・#33） */
@SpringBootTest
@AutoConfigureMockMvc
@Import(PostgresTestConfig.class)
class UnreadApiTest {

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcTemplate jdbc;

	private long sato;
	private long suzuki;
	private long ito;
	private long ws;
	private long channel;

	@BeforeEach
	void setUp() {
		clean();
		sato = insert("sato");
		suzuki = insert("suzuki");
		ito = insert("ito");
		ws = jdbc.queryForObject("INSERT INTO workspaces (name, owner_id) VALUES ('w', ?) RETURNING id", Long.class,
				ito);
		for (long id : List.of(sato, suzuki, ito)) {
			jdbc.update("INSERT INTO workspace_members (workspace_id, user_id) VALUES (?, ?)", ws, id);
		}
		channel = jdbc.queryForObject(
				"INSERT INTO channels (workspace_id, kind, name, created_by) VALUES (?, 'PUBLIC', 'c', ?) RETURNING id",
				Long.class, ws, sato);
		for (long id : List.of(sato, suzuki)) {
			jdbc.update("INSERT INTO channel_members (channel_id, user_id) VALUES (?, ?)", channel, id);
		}
	}

	@AfterEach
	void clean() {
		for (String table : List.of("attachments", "reactions", "mentions", "messages", "channel_members", "channels",
				"workspace_members", "workspaces", "users")) {
			jdbc.update("DELETE FROM " + table);
		}
	}

	private long insert(String loginId) {
		return jdbc.queryForObject("""
				INSERT INTO users (login_id, password_hash, display_name) VALUES (?, 'x', ?) RETURNING id""",
				Long.class, loginId, loginId);
	}

	private long message(long author, Long parentId) {
		return jdbc.queryForObject("""
				INSERT INTO messages (channel_id, author_id, parent_id, body) VALUES (?, ?, ?, 'm') RETURNING id""",
				Long.class, channel, author, parentId);
	}

	private void mention(long messageId, long userId) {
		jdbc.update("INSERT INTO mentions (message_id, user_id) VALUES (?, ?)", messageId, userId);
	}

	private ResultActions unread(long as) throws Exception {
		return mvc.perform(get("/api/workspaces/{ws}/unread", ws).with(user(Long.toString(as))));
	}

	private ResultActions read(long as, String lastMessageId) throws Exception {
		return mvc.perform(put("/api/channels/{id}/read", channel).contentType(MediaType.APPLICATION_JSON)
				.content("{\"lastMessageId\":" + lastMessageId + "}").with(user(Long.toString(as))).with(csrf()));
	}

	private long lastRead(long userId) {
		return jdbc.queryForObject("SELECT last_read_message_id FROM channel_members WHERE user_id = ?", Long.class,
				userId);
	}

	@Test
	void 未読は他人の親の投稿だけでメンションは返信も数える() throws Exception {
		long first = message(sato, null);
		long deleted = message(sato, null);
		message(suzuki, null);
		long reply = message(sato, first);
		mention(reply, suzuki);
		mention(deleted, suzuki);
		jdbc.update("UPDATE messages SET deleted_at = now() WHERE id = ?", deleted);
		unread(suzuki).andExpect(status().isOk()).andExpect(jsonPath("$[0].channelId").value(channel))
				.andExpect(jsonPath("$[0].unread").value(1)).andExpect(jsonPath("$[0].mentions").value(1));
		// 親が消えた返信のメンションは数えない
		jdbc.update("UPDATE messages SET deleted_at = now() WHERE id = ?", first);
		unread(suzuki).andExpect(jsonPath("$[0].unread").value(0)).andExpect(jsonPath("$[0].mentions").value(0));
	}

	@Test
	void 読んだ所は前に戻らず今の最新を超えない() throws Exception {
		long first = message(sato, null);
		long second = message(sato, null);
		read(suzuki, Long.toString(first)).andExpect(status().isNoContent());
		unread(suzuki).andExpect(jsonPath("$[0].unread").value(1));
		read(suzuki, "999999999").andExpect(status().isNoContent());
		assertThat(lastRead(suzuki)).isEqualTo(second);
		read(suzuki, Long.toString(first)).andExpect(status().isNoContent());
		assertThat(lastRead(suzuki)).isEqualTo(second);
		unread(suzuki).andExpect(jsonPath("$[0].unread").value(0));
		assertThat(lastRead(sato)).isZero();
	}

	@ParameterizedTest
	@ValueSource(strings = { "-1", "null", "\"abc\"" })
	void 番号でない値は断る(String value) throws Exception {
		read(suzuki, value).andExpect(status().isBadRequest());
	}

	@Test
	void 参加していない人と外の人は使えない() throws Exception {
		message(sato, null);
		read(ito, "1").andExpect(status().isNotFound());
		unread(ito).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
		long outsider = insert("outsider");
		unread(outsider).andExpect(status().isNotFound());
		read(outsider, "1").andExpect(status().isNotFound());
	}

	@Test
	void 削除したチャンネルは未読の一覧に出ない() throws Exception {
		message(sato, null);
		unread(suzuki).andExpect(jsonPath("$.length()").value(1));
		jdbc.update("UPDATE channels SET deleted_at = now() WHERE id = ?", channel);
		unread(suzuki).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
	}
}
