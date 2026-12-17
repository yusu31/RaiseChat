package com.raisechat.message;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.raisechat.PostgresTestConfig;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** 検索（F-16。AC-43・AC-44）と、検索の結果から移るための ?around= */
@SpringBootTest
@AutoConfigureMockMvc
@Import(PostgresTestConfig.class)
class SearchApiTest {

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcTemplate jdbc;

	private long sato;
	private long suzuki;
	private long owner;
	private long ws;
	private long channel;

	@BeforeEach
	void setUp() {
		clean();
		sato = insert("sato");
		suzuki = insert("suzuki");
		owner = insert("owner");
		ws = workspace(owner);
		for (long id : List.of(sato, suzuki, owner)) {
			jdbc.update("INSERT INTO workspace_members (workspace_id, user_id) VALUES (?, ?)", ws, id);
		}
		channel = channel(ws, "雑談", sato, suzuki);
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

	private long workspace(long ownerId) {
		return jdbc.queryForObject("INSERT INTO workspaces (name, owner_id) VALUES ('w', ?) RETURNING id", Long.class,
				ownerId);
	}

	private long channel(long workspaceId, String name, long... members) {
		long id = jdbc.queryForObject(
				"INSERT INTO channels (workspace_id, kind, name, created_by) VALUES (?, 'PUBLIC', ?, ?) RETURNING id",
				Long.class, workspaceId, name, members[0]);
		for (long member : members) {
			jdbc.update("INSERT INTO channel_members (channel_id, user_id) VALUES (?, ?)", id, member);
		}
		return id;
	}

	private long dm(long low, long high) {
		long id = jdbc.queryForObject("""
				INSERT INTO channels (workspace_id, kind, dm_user_low, dm_user_high, created_by)
				VALUES (?, 'DM', ?, ?, ?) RETURNING id""", Long.class, ws, low, high, low);
		for (long member : List.of(low, high)) {
			jdbc.update("INSERT INTO channel_members (channel_id, user_id) VALUES (?, ?)", id, member);
		}
		return id;
	}

	private long message(long channelId, Long parentId, String body) {
		return jdbc.queryForObject("""
				INSERT INTO messages (channel_id, author_id, parent_id, body) VALUES (?, ?, ?, ?) RETURNING id""",
				Long.class, channelId, sato, parentId, body);
	}

	private ResultActions search(long as, String q) throws Exception {
		return mvc.perform(get("/api/workspaces/{ws}/search", ws).param("q", q).with(user(Long.toString(as))));
	}

	@Test
	void 部分一致で新しい順に出て場所と返信の親が分かる() throws Exception {
		long parent = message(channel, null, "明日の会議です");
		long reply = message(channel, parent, "会議室はA");
		long secret = dm(sato, suzuki);
		long inDm = message(secret, null, "Meeting と会議");
		search(sato, "会議").andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(3))
				.andExpect(jsonPath("$[0].messageId").value(inDm))
				.andExpect(jsonPath("$[0].channelKind").value("DM"))
				.andExpect(jsonPath("$[0].dmPartner").value("suzuki"))
				.andExpect(jsonPath("$[1].messageId").value(reply))
				.andExpect(jsonPath("$[1].parentId").value(parent))
				.andExpect(jsonPath("$[2].channelName").value("雑談"))
				.andExpect(jsonPath("$[2].author.loginId").value("sato"))
				.andExpect(jsonPath("$[2].body").value("明日の会議です"));
		search(sato, "meeting").andExpect(jsonPath("$.length()").value(1));
	}

	@Test
	void 参加していない所と削除した物と他のワークスペースは出ない() throws Exception {
		message(channel, null, "合言葉");
		message(dm(sato, suzuki), null, "合言葉");
		long other = workspace(sato);
		jdbc.update("INSERT INTO workspace_members (workspace_id, user_id) VALUES (?, ?)", other, sato);
		message(channel(other, "別", sato), null, "合言葉");
		long deleted = message(channel, null, "消した合言葉");
		long parent = message(channel, null, "親");
		message(channel, parent, "親が消える合言葉");
		jdbc.update("UPDATE messages SET deleted_at = now() WHERE id IN (?, ?)", deleted, parent);
		search(sato, "合言葉").andExpect(jsonPath("$.length()").value(2));
		// オーナーでも、参加していない所は広がらない
		search(owner, "合言葉").andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
		search(insert("outsider"), "合言葉").andExpect(status().isNotFound());
	}

	@ParameterizedTest
	@CsvSource({ "100%, 1", "a_b, 1", "%, 1", "_, 1", "\\, 1", "x' OR 1=1 --, 0" })
	void 記号は文字として探す(String q, int expected) throws Exception {
		message(channel, null, "100% a_b \\");
		message(channel, null, "1000 axb");
		search(sato, q).andExpect(jsonPath("$.length()").value(expected));
	}

	@Test
	void 語は1から100文字で結果は50件まで() throws Exception {
		for (int i = 0; i < 51; i++) {
			message(channel, null, "x");
		}
		search(sato, "x").andExpect(jsonPath("$.length()").value(50));
		search(sato, "あ".repeat(100)).andExpect(status().isOk());
		search(sato, "あ".repeat(101)).andExpect(status().isBadRequest());
		search(sato, "").andExpect(status().isBadRequest());
		search(sato, "  ").andExpect(status().isBadRequest());
	}

	@Test
	void aroundはその投稿までの25件と後の26件までを新しい順に返す() throws Exception {
		List<Long> ids = java.util.stream.IntStream.range(0, 60).mapToObj(i -> message(channel, null, "m")).toList();
		mvc.perform(get("/api/channels/{id}/messages", channel).param("around", ids.get(29).toString())
				.with(user(Long.toString(sato))))
				.andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(51))
				.andExpect(jsonPath("$[0].id").value(ids.get(55))).andExpect(jsonPath("$[50].id").value(ids.get(5)));
		mvc.perform(get("/api/channels/{id}/messages", channel).param("around", ids.get(29).toString())
				.with(user(Long.toString(owner)))).andExpect(status().isForbidden());
	}

	@Test
	void 削除したチャンネルの本文は出ない() throws Exception {
		message(channel, null, "合言葉");
		search(sato, "合言葉").andExpect(jsonPath("$.length()").value(1));
		jdbc.update("UPDATE channels SET deleted_at = now() WHERE id = ?", channel);
		search(sato, "合言葉").andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
	}
}
