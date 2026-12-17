package com.raisechat.channel;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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

/** design.md §3.3 の A-08〜A-13 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(PostgresTestConfig.class)
class ChannelApiTest {

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcTemplate jdbc;

	// yamada=オーナー、sato=公開と非公開の参加者、suzuki=どちらにも入っていないメンバー、tanaka=外の人
	private String owner;
	private String member;
	private String other;
	private String outsider;
	private long ws;
	private long open;
	private long secret;
	private long dm;

	@BeforeEach
	void setUp() {
		clean();
		owner = insert("yamada");
		member = insert("sato");
		other = insert("suzuki");
		outsider = insert("tanaka");
		ws = jdbc.queryForObject("INSERT INTO workspaces (name, owner_id) VALUES ('開発', ?) RETURNING id",
				Long.class, Long.parseLong(owner));
		for (String id : List.of(owner, member, other)) {
			jdbc.update("INSERT INTO workspace_members (workspace_id, user_id) VALUES (?, ?)", ws, Long.parseLong(id));
		}
		open = channel("PUBLIC", "雑談");
		secret = channel("PRIVATE", "秘密");
		for (long c : List.of(open, secret)) {
			join(c, owner);
			join(c, member);
		}
		dm = jdbc.queryForObject("""
				INSERT INTO channels (workspace_id, kind, dm_user_low, dm_user_high, created_by)
				VALUES (?, 'DM', ?, ?, ?) RETURNING id""", Long.class, ws, Long.parseLong(owner),
				Long.parseLong(member), Long.parseLong(owner));
		join(dm, owner);
		join(dm, member);
	}

	@AfterEach
	void clean() {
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

	private List<String> participants(long channelId) {
		return jdbc.queryForList("""
				SELECT u.login_id FROM channel_members m JOIN users u ON u.id = m.user_id
				WHERE m.channel_id = ? ORDER BY u.id""", String.class, channelId);
	}

	private boolean deleted(long channelId) {
		return jdbc.queryForObject("SELECT deleted_at IS NOT NULL FROM channels WHERE id = ?", Boolean.class,
				channelId);
	}

	private ResultActions send(MockHttpServletRequestBuilder request, String as) throws Exception {
		return mvc.perform(request.with(user(as)).with(csrf()));
	}

	private ResultActions create(String as, String body) throws Exception {
		return send(post("/api/workspaces/{ws}/channels", ws).contentType(MediaType.APPLICATION_JSON).content(body),
				as);
	}

	private ResultActions invite(String as, long channelId, String loginId) throws Exception {
		return send(post("/api/channels/{id}/members", channelId).contentType(MediaType.APPLICATION_JSON)
				.content("{\"loginId\":\"%s\"}".formatted(loginId)), as);
	}

	private ResultActions remove(String as, long channelId) throws Exception {
		return send(delete("/api/channels/{id}", channelId), as);
	}

	private ResultActions joinSelf(String as, long channelId) throws Exception {
		return send(put("/api/channels/{id}/membership", channelId), as);
	}

	private ResultActions leave(String as, long channelId) throws Exception {
		return send(delete("/api/channels/{id}/membership", channelId), as);
	}

	@ParameterizedTest
	@ValueSource(strings = { "PUBLIC", "PRIVATE" })
	void オーナーは公開と非公開を追加できて参加者になる(String visibility) throws Exception {
		create(owner, "{\"name\":\"新しい\",\"visibility\":\"%s\"}".formatted(visibility))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.name").value("新しい"))
				.andExpect(jsonPath("$.kind").value(visibility));
		long id = jdbc.queryForObject("SELECT id FROM channels WHERE name = '新しい'", Long.class);
		assertThat(participants(id)).containsExactly("yamada");
	}

	@ParameterizedTest
	@ValueSource(strings = { "{\"name\":\"\",\"visibility\":\"PUBLIC\"}", "{\"name\":\"　\",\"visibility\":\"PUBLIC\"}",
			"{\"name\":\"1234567890123456789012345678901\",\"visibility\":\"PUBLIC\"}",
			"{\"name\":\"a\",\"visibility\":\"DM\"}", "{\"name\":\"a\"}", "{\"visibility\":\"PUBLIC\"}" })
	void 名前と種類の形でないものは400で作らない(String body) throws Exception {
		create(owner, body).andExpect(status().isBadRequest());
		assertThat(jdbc.queryForObject("SELECT count(*) FROM channels", Integer.class)).isEqualTo(3);
	}

	@Test
	void 名前は30文字まで() throws Exception {
		create(owner, "{\"name\":\"123456789012345678901234567890\",\"visibility\":\"PUBLIC\"}")
				.andExpect(status().isCreated());
	}

	@Test
	void 追加はメンバー403で外の人404() throws Exception {
		String body = "{\"name\":\"a\",\"visibility\":\"PUBLIC\"}";
		create(member, body).andExpect(status().isForbidden());
		create(outsider, body).andExpect(status().isNotFound());
		assertThat(jdbc.queryForObject("SELECT count(*) FROM channels", Integer.class)).isEqualTo(3);
	}

	@Test
	void 一覧には参加している公開と非公開だけが出る() throws Exception {
		send(get("/api/workspaces/{ws}/channels", ws), member).andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2))
				.andExpect(jsonPath("$[0].name").value("雑談"))
				.andExpect(jsonPath("$[0].kind").value("PUBLIC"))
				.andExpect(jsonPath("$[1].kind").value("PRIVATE"));
		send(get("/api/workspaces/{ws}/channels", ws), other).andExpect(jsonPath("$.length()").value(0));
		send(get("/api/workspaces/{ws}/channels", ws), outsider).andExpect(status().isNotFound());
	}

	@Test
	void 公開の一覧に非公開とDMは出ない() throws Exception {
		send(get("/api/workspaces/{ws}/public-channels", ws), other).andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].name").value("雑談"))
				.andExpect(jsonPath("$[0].memberCount").value(2))
				.andExpect(jsonPath("$[0].joined").value(false));
		send(get("/api/workspaces/{ws}/public-channels", ws), member).andExpect(jsonPath("$[0].joined").value(true));
		send(get("/api/workspaces/{ws}/public-channels", ws), outsider).andExpect(status().isNotFound());
	}

	@Test
	void 公開は参加と退出ができて2回目も同じ答え() throws Exception {
		joinSelf(other, open).andExpect(status().isNoContent());
		joinSelf(other, open).andExpect(status().isNoContent());
		assertThat(participants(open)).containsExactly("yamada", "sato", "suzuki");
		leave(other, open).andExpect(status().isNoContent());
		leave(other, open).andExpect(status().isNoContent());
		assertThat(participants(open)).containsExactly("yamada", "sato");
	}

	@ParameterizedTest
	@CsvSource({ "suzuki, 404, 404", "sato, 204, 400", "yamada, 204, 400" })
	void 非公開は自分で参加も退出もできない(String who, int joinCode, int leaveCode) throws Exception {
		String as = who.equals("sato") ? member : who.equals("suzuki") ? other : owner;
		// 参加者の参加は「もう入っている」ので変わらない
		joinSelf(as, secret).andExpect(status().is(joinCode));
		leave(as, secret).andExpect(status().is(leaveCode));
		assertThat(participants(secret)).containsExactly("yamada", "sato");
	}

	@Test
	void 外の人の参加と退出は404() throws Exception {
		joinSelf(outsider, open).andExpect(status().isNotFound());
		leave(outsider, open).andExpect(status().isNotFound());
		assertThat(participants(open)).containsExactly("yamada", "sato");
	}

	@Test
	void オーナーは削除できて一覧から消え番号を指しても404() throws Exception {
		remove(owner, open).andExpect(status().isNoContent());
		remove(owner, secret).andExpect(status().isNoContent());
		assertThat(deleted(open)).isTrue();
		send(get("/api/workspaces/{ws}/channels", ws), member).andExpect(jsonPath("$.length()").value(0));
		send(get("/api/workspaces/{ws}/public-channels", ws), member).andExpect(jsonPath("$.length()").value(0));
		remove(owner, open).andExpect(status().isNotFound());
		joinSelf(other, open).andExpect(status().isNotFound());
		send(get("/api/channels/{id}/members", open), member).andExpect(status().isNotFound());
	}

	@ParameterizedTest
	@CsvSource({ "sato, true, 403", "sato, false, 403", "suzuki, true, 404", "suzuki, false, 403",
			"tanaka, true, 404", "tanaka, false, 404" })
	void オーナー以外は削除できない(String who, boolean isPrivate, int code) throws Exception {
		String as = who.equals("sato") ? member : who.equals("suzuki") ? other : outsider;
		long target = isPrivate ? secret : open;
		remove(as, target).andExpect(status().is(code));
		assertThat(deleted(target)).isFalse();
	}

	@Test
	void オーナーは非公開にメンバーを招待できる() throws Exception {
		invite(owner, secret, "SUZUKI").andExpect(status().isCreated());
		assertThat(participants(secret)).containsExactly("yamada", "sato", "suzuki");
	}

	@ParameterizedTest
	@CsvSource({ "true, tanaka, 404", "true, nobody, 404", "true, sato, 409", "false, suzuki, 400" })
	void 招待できない相手や場所(boolean isPrivate, String loginId, int code) throws Exception {
		long target = isPrivate ? secret : open;
		invite(owner, target, loginId).andExpect(status().is(code));
		assertThat(participants(target)).containsExactly("yamada", "sato");
	}

	@Test
	void 非公開への招待はオーナー以外できない() throws Exception {
		invite(member, secret, "suzuki").andExpect(status().isForbidden());
		invite(other, secret, "suzuki").andExpect(status().isNotFound());
		invite(outsider, secret, "suzuki").andExpect(status().isNotFound());
		assertThat(participants(secret)).containsExactly("yamada", "sato");
	}

	@Test
	void 参加者の一覧は参加者だけが見られる() throws Exception {
		send(get("/api/channels/{id}/members", secret), member).andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2))
				.andExpect(jsonPath("$[0].loginId").value("yamada"))
				.andExpect(jsonPath("$[0].passwordHash").doesNotExist());
		send(get("/api/channels/{id}/members", open), other).andExpect(status().isForbidden());
		send(get("/api/channels/{id}/members", secret), other).andExpect(status().isNotFound());
		send(get("/api/channels/{id}/members", secret), outsider).andExpect(status().isNotFound());
	}

	@ParameterizedTest
	@ValueSource(strings = { "yamada", "sato", "suzuki" })
	void DMはチャンネルの操作の対象にならない(String who) throws Exception {
		String as = who.equals("sato") ? member : who.equals("suzuki") ? other : owner;
		remove(as, dm).andExpect(status().isNotFound());
		joinSelf(as, dm).andExpect(status().isNotFound());
		leave(as, dm).andExpect(status().isNotFound());
		invite(as, dm, "suzuki").andExpect(status().isNotFound());
		assertThat(deleted(dm)).isFalse();
		assertThat(participants(dm)).containsExactly("yamada", "sato");
	}

	@Test
	void キックすると参加の記録が消えDMは残り他のワークスペースは変わらない() throws Exception {
		long another = jdbc.queryForObject("INSERT INTO workspaces (name, owner_id) VALUES ('別', ?) RETURNING id",
				Long.class, Long.parseLong(member));
		long elsewhere = jdbc.queryForObject("""
				INSERT INTO channels (workspace_id, kind, name, created_by) VALUES (?, 'PUBLIC', '別の場', ?)
				RETURNING id""", Long.class, another, Long.parseLong(member));
		join(elsewhere, member);

		send(delete("/api/workspaces/{ws}/members/sato", ws), owner).andExpect(status().isNoContent());

		assertThat(participants(open)).containsExactly("yamada");
		assertThat(participants(secret)).containsExactly("yamada");
		assertThat(participants(dm)).containsExactly("yamada", "sato");
		assertThat(participants(elsewhere)).containsExactly("sato");
		send(get("/api/channels/{id}/members", secret), member).andExpect(status().isNotFound());
	}

	@Test
	void 未ログインは401() throws Exception {
		mvc.perform(get("/api/workspaces/{ws}/channels", ws)).andExpect(status().isUnauthorized());
	}
}
