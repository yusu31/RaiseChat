package com.raisechat.message;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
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
import com.raisechat.workspace.AccessPolicy;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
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
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/** design.md §3.3 の A-14〜A-16 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(PostgresTestConfig.class)
class MessageApiTest {

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcTemplate jdbc;

	// yamada=オーナー（非公開には参加していない）、sato=投稿者、suzuki=公開だけの参加者、ito=どこにも入っていないメンバー、tanaka=外の人
	@Autowired
	AccessPolicy access;

	@Autowired
	PlatformTransactionManager transactions;

	private String owner;
	private String author;
	private String reader;
	private String other;
	private String outsider;
	private long ws;
	private long open;
	private long secret;

	@BeforeEach
	void setUp() {
		clean();
		owner = insert("yamada");
		author = insert("sato");
		reader = insert("suzuki");
		other = insert("ito");
		outsider = insert("tanaka");
		ws = jdbc.queryForObject("INSERT INTO workspaces (name, owner_id) VALUES ('開発', ?) RETURNING id",
				Long.class, Long.parseLong(owner));
		for (String id : List.of(owner, author, reader, other)) {
			jdbc.update("INSERT INTO workspace_members (workspace_id, user_id) VALUES (?, ?)", ws, Long.parseLong(id));
		}
		open = channel("PUBLIC", "雑談");
		secret = channel("PRIVATE", "秘密");
		for (String id : List.of(owner, author, reader)) {
			join(open, id);
		}
		join(secret, author);
	}

	@AfterEach
	void clean() {
		jdbc.update("DELETE FROM reactions");
		jdbc.update("DELETE FROM mentions");
		jdbc.update("DELETE FROM messages");
		jdbc.update("DELETE FROM channel_members");
		jdbc.update("DELETE FROM channels");
		jdbc.update("DELETE FROM workspace_members");
		jdbc.update("DELETE FROM workspaces");
		jdbc.update("DELETE FROM users");
	}

	private String insert(String loginId) {
		return jdbc.queryForObject("""
				INSERT INTO users (login_id, password_hash, display_name) VALUES (?, 'x', ?) RETURNING id""",
				Long.class, loginId, loginId).toString();
	}

	private long channel(String kind, String name) {
		return jdbc.queryForObject(
				"INSERT INTO channels (workspace_id, kind, name, created_by) VALUES (?, ?, ?, ?) RETURNING id",
				Long.class, ws, kind, name, Long.parseLong(owner));
	}

	private void join(long channelId, String userId) {
		jdbc.update("INSERT INTO channel_members (channel_id, user_id) VALUES (?, ?)", channelId,
				Long.parseLong(userId));
	}

	private long message(long channelId, String by, String body) {
		return jdbc.queryForObject("INSERT INTO messages (channel_id, author_id, body) VALUES (?, ?, ?) RETURNING id",
				Long.class, channelId, Long.parseLong(by), body);
	}

	private int count() {
		return jdbc.queryForObject("SELECT count(*) FROM messages", Integer.class);
	}

	private String body(long id) {
		return jdbc.queryForObject("SELECT body FROM messages WHERE id = ?", String.class, id);
	}

	private boolean deleted(long id) {
		return jdbc.queryForObject("SELECT deleted_at IS NOT NULL FROM messages WHERE id = ?", Boolean.class, id);
	}

	private ResultActions send(MockHttpServletRequestBuilder request, String as) throws Exception {
		return mvc.perform(request.with(user(as)).with(csrf()));
	}

	private static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder request, String body) {
		return request.contentType(MediaType.APPLICATION_JSON).content("{\"body\":\"%s\"}".formatted(body));
	}

	private ResultActions post_(String as, long channelId, String text) throws Exception {
		return send(json(post("/api/channels/{id}/messages", channelId), text), as);
	}

	private ResultActions list(String as, long channelId, String query) throws Exception {
		return send(get("/api/channels/" + channelId + "/messages" + query), as);
	}

	private ResultActions edit(String as, long id, String text) throws Exception {
		return send(json(patch("/api/messages/{id}", id), text), as);
	}

	private ResultActions remove(String as, long id) throws Exception {
		return send(delete("/api/messages/{id}", id), as);
	}

	@Test
	void 参加者は送れて投稿者の情報が返る() throws Exception {
		jdbc.update("UPDATE users SET display_name = '佐藤' WHERE id = ?", Long.parseLong(author));
		post_(author, open, "こんにちは").andExpect(status().isCreated())
				.andExpect(jsonPath("$.channelId").value(open))
				.andExpect(jsonPath("$.body").value("こんにちは"))
				.andExpect(jsonPath("$.author.loginId").value("sato"))
				.andExpect(jsonPath("$.author.displayName").value("佐藤"))
				.andExpect(jsonPath("$.author.hasAvatar").value(false))
				.andExpect(jsonPath("$.createdAt").exists())
				.andExpect(jsonPath("$.editedAt").doesNotExist());
		assertThat(count()).isEqualTo(1);
	}

	@ParameterizedTest
	@ValueSource(strings = { "", " ", "\\n　", "a\\u0000b" })
	void 空のメッセージは送れない(String text) throws Exception {
		post_(author, open, text).andExpect(status().isBadRequest());
		assertThat(count()).isZero();
	}

	@Test
	void 本文は4000文字まで絵文字は1文字() throws Exception {
		post_(author, open, "😀".repeat(4000)).andExpect(status().isCreated());
		post_(author, open, "a".repeat(4001)).andExpect(status().isBadRequest());
		post_(author, open, "  前後と\\n改行はそのまま  ").andExpect(status().isCreated())
				.andExpect(jsonPath("$.body").value("  前後と\n改行はそのまま  "));
		assertThat(count()).isEqualTo(2);
	}

	// 公開に参加していないメンバーは 403、非公開は 404（オーナーでも）。外の人は 404
	@ParameterizedTest
	@CsvSource({ "ito, open, 403", "ito, secret, 404", "yamada, secret, 404", "suzuki, secret, 404",
			"tanaka, open, 404", "tanaka, secret, 404" })
	void 参加していない人は送ることも読むこともできない(String who, String where, int code) throws Exception {
		String as = who.equals("ito") ? other : who.equals("yamada") ? owner : who.equals("suzuki") ? reader : outsider;
		long channelId = where.equals("open") ? open : secret;
		message(channelId, author, "前の投稿");
		post_(as, channelId, "x").andExpect(status().is(code));
		list(as, channelId, "").andExpect(status().is(code)).andExpect(jsonPath("$[0].body").doesNotExist());
		assertThat(count()).isEqualTo(1);
	}

	@Test
	void 一覧は新しい順に50件で削除した物は出ずbeforeで前へ() throws Exception {
		long first = message(open, author, "m1");
		for (int i = 2; i <= 52; i++) {
			message(open, author, "m" + i);
		}
		long gone = message(open, author, "消した");
		jdbc.update("UPDATE messages SET deleted_at = now() WHERE id = ?", gone);
		list(reader, open, "").andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(50))
				.andExpect(jsonPath("$[0].body").value("m52"))
				.andExpect(jsonPath("$[49].body").value("m3"));
		list(reader, open, "?before=" + (first + 2)).andExpect(jsonPath("$.length()").value(2))
				.andExpect(jsonPath("$[0].body").value("m2"))
				.andExpect(jsonPath("$[1].body").value("m1"));
		list(reader, open, "?before=abc").andExpect(status().isBadRequest());
	}

	@Test
	void 投稿者は編集と削除ができて本文の列は残る() throws Exception {
		long id = message(open, author, "前");
		edit(author, id, "後").andExpect(status().isOk())
				.andExpect(jsonPath("$.body").value("後"))
				.andExpect(jsonPath("$.editedAt").exists());
		list(reader, open, "").andExpect(jsonPath("$[0].editedAt").exists());
		remove(author, id).andExpect(status().isNoContent());
		assertThat(deleted(id)).isTrue();
		assertThat(body(id)).isEqualTo("後");
		list(reader, open, "").andExpect(jsonPath("$.length()").value(0));
		edit(author, id, "戻す").andExpect(status().isNotFound());
		remove(author, id).andExpect(status().isNotFound());
	}

	@ParameterizedTest
	@CsvSource({ "yamada, 403", "suzuki, 403", "ito, 403", "tanaka, 404" })
	void 他人の投稿はオーナーでも編集も削除もできない(String who, int code) throws Exception {
		String as = who.equals("ito") ? other : who.equals("yamada") ? owner : who.equals("suzuki") ? reader : outsider;
		long id = message(open, author, "前");
		edit(as, id, "後").andExpect(status().is(code));
		remove(as, id).andExpect(status().is(code));
		assertThat(body(id)).isEqualTo("前");
		assertThat(deleted(id)).isFalse();
	}

	@Test
	void 退出した後は自分の投稿も変えられない() throws Exception {
		long id = message(open, author, "前");
		long hidden = message(secret, author, "秘密の投稿");
		jdbc.update("DELETE FROM channel_members WHERE user_id = ?", Long.parseLong(author));
		edit(author, id, "後").andExpect(status().isForbidden());
		edit(author, hidden, "後").andExpect(status().isNotFound());
		assertThat(body(id)).isEqualTo("前");
	}

	@Test
	void 削除したチャンネルと無いメッセージは404() throws Exception {
		long id = message(open, author, "前");
		jdbc.update("UPDATE channels SET deleted_at = now() WHERE id = ?", open);
		list(author, open, "").andExpect(status().isNotFound());
		post_(author, open, "x").andExpect(status().isNotFound());
		edit(author, id, "後").andExpect(status().isNotFound());
		remove(author, id + 999).andExpect(status().isNotFound());
	}

	@Test
	void 編集の本文も同じ決まり() throws Exception {
		long id = message(open, author, "前");
		edit(author, id, "").andExpect(status().isBadRequest());
		edit(author, id, "a".repeat(4001)).andExpect(status().isBadRequest());
		assertThat(body(id)).isEqualTo("前");
	}

	@Test
	void 参加した時点の最新の番号を最後に読んだ所にする() throws Exception {
		message(open, author, "1");
		long latest = message(open, author, "2");
		send(put("/api/channels/{id}/membership", open), other).andExpect(status().isNoContent());
		assertThat(jdbc.queryForObject(
				"SELECT last_read_message_id FROM channel_members WHERE channel_id = ? AND user_id = ?", Long.class,
				open, Long.parseLong(other))).isEqualTo(latest);
	}

	// 同時のキックや退出は、書き込みの確定を待つ（design.md §1）
	@Test
	void 書き込みの確認の後の退出は確定まで待たされる() throws Exception {
		var removal = new CompletableFuture<Integer>();
		new TransactionTemplate(transactions).executeWithoutResult(status -> {
			access.requireWriter(open, Long.parseLong(author));
			new Thread(() -> removal.complete(jdbc.update(
					"DELETE FROM channel_members WHERE channel_id = ? AND user_id = ?", open, Long.parseLong(author))))
					.start();
			assertThatThrownBy(() -> removal.get(500, TimeUnit.MILLISECONDS)).isInstanceOf(TimeoutException.class);
		});
		assertThat(removal.get(5, TimeUnit.SECONDS)).isEqualTo(1);
	}

	@Test
	void 参加させる前の確認の後のキックは確定まで待たされる() throws Exception {
		var removal = new CompletableFuture<Integer>();
		new TransactionTemplate(transactions).executeWithoutResult(status -> {
			assertThat(access.lockMember(ws, Long.parseLong(other))).isTrue();
			new Thread(() -> removal.complete(jdbc.update(
					"DELETE FROM workspace_members WHERE workspace_id = ? AND user_id = ?", ws, Long.parseLong(other))))
					.start();
			assertThatThrownBy(() -> removal.get(500, TimeUnit.MILLISECONDS)).isInstanceOf(TimeoutException.class);
		});
		assertThat(removal.get(5, TimeUnit.SECONDS)).isEqualTo(1);
	}

	@Test
	void DMに書き込んでいる間は相手のキックが確定まで待たされる() throws Exception {
		long dm = jdbc.queryForObject("""
				INSERT INTO channels (workspace_id, kind, dm_user_low, dm_user_high, created_by)
				VALUES (?, 'DM', ?, ?, ?) RETURNING id""", Long.class, ws, Long.parseLong(author),
				Long.parseLong(reader), Long.parseLong(author));
		join(dm, author);
		join(dm, reader);
		var removal = new CompletableFuture<Integer>();
		new TransactionTemplate(transactions).executeWithoutResult(status -> {
			access.requireWriter(dm, Long.parseLong(author));
			new Thread(() -> removal.complete(jdbc.update(
					"DELETE FROM workspace_members WHERE workspace_id = ? AND user_id = ?", ws, Long.parseLong(reader))))
					.start();
			assertThatThrownBy(() -> removal.get(500, TimeUnit.MILLISECONDS)).isInstanceOf(TimeoutException.class);
		});
		assertThat(removal.get(5, TimeUnit.SECONDS)).isEqualTo(1);
	}

	// design.md §3.2 の 3: 見えない投稿と無い投稿は、同じ答え（説明の文まで）
	@Test
	void 見えない投稿の番号と無い番号は同じ404を返す() throws Exception {
		long hidden = message(secret, author, "秘密の投稿");
		for (long id : List.of(hidden, hidden + 999)) {
			for (ResultActions result : List.of(edit(other, id, "x"), remove(other, id),
					send(get("/api/messages/{id}/replies", id), other),
					send(put("/api/messages/{id}/reactions/{emoji}", id, "👍"), other),
					send(delete("/api/messages/{id}/reactions/{emoji}", id, "👍"), other))) {
				result.andExpect(status().isNotFound())
						.andExpect(jsonPath("$.detail").value("このメッセージは見られません"));
			}
		}
	}

	@Test
	void 未ログインは401() throws Exception {
		mvc.perform(get("/api/channels/{id}/messages", open)).andExpect(status().isUnauthorized());
	}
}
