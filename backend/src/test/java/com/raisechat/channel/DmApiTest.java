package com.raisechat.channel;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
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

/** DM（F-18。AC-48〜AC-50・AC-55、design.md §3.3 の A-18〜A-20） */
@SpringBootTest
@AutoConfigureMockMvc
@Import(PostgresTestConfig.class)
class DmApiTest {

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcTemplate jdbc;

	// owner はオーナー、sato と suzuki は DM の 2 人、outsider はワークスペースの外
	private String owner;
	private String sato;
	private String suzuki;
	private String outsider;
	private long ws;

	@BeforeEach
	void setUp() {
		clean();
		owner = insert("owner");
		sato = insert("sato");
		suzuki = insert("suzuki");
		outsider = insert("outsider");
		ws = jdbc.queryForObject("INSERT INTO workspaces (name, owner_id) VALUES ('開発', ?) RETURNING id",
				Long.class, Long.parseLong(owner));
		for (String id : List.of(owner, sato, suzuki)) {
			join(id);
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

	private void join(String userId) {
		jdbc.update("INSERT INTO workspace_members (workspace_id, user_id) VALUES (?, ?)", ws, Long.parseLong(userId));
	}

	private ResultActions send(MockHttpServletRequestBuilder request, String as) throws Exception {
		return mvc.perform(request.with(user(as)).with(csrf()));
	}

	private ResultActions start(String as, String loginId) throws Exception {
		return send(post("/api/workspaces/{ws}/dms", ws).contentType(MediaType.APPLICATION_JSON)
				.content("{\"loginId\":\"%s\"}".formatted(loginId)), as);
	}

	private long dm() throws Exception {
		String body = start(sato, "suzuki").andReturn().getResponse().getContentAsString();
		return ((Number) JsonPath.read(body, "$.channelId")).longValue();
	}

	private ResultActions dms(String as) throws Exception {
		return send(get("/api/workspaces/{ws}/dms", ws), as);
	}

	private ResultActions say(String as, long channelId, String body) throws Exception {
		return send(post("/api/channels/{id}/messages", channelId).contentType(MediaType.APPLICATION_JSON)
				.content("{\"body\":\"%s\"}".formatted(body)), as);
	}

	private long said(String as, long channelId, String body) throws Exception {
		String created = say(as, channelId, body).andExpect(status().isCreated()).andReturn().getResponse()
				.getContentAsString();
		return ((Number) JsonPath.read(created, "$.id")).longValue();
	}

	private ResultActions read(String as, long channelId) throws Exception {
		return send(get("/api/channels/{id}/messages", channelId), as);
	}

	private int count(String table) {
		return jdbc.queryForObject("SELECT count(*) FROM " + table, Integer.class);
	}

	private void kick(String loginId) throws Exception {
		send(delete("/api/workspaces/{ws}/members/{loginId}", ws, loginId), owner).andExpect(status().isNoContent());
	}

	@Test
	void 一覧は最後の投稿が新しい順で投稿が無ければ新しく作った順() throws Exception {
		long withSuzuki = dm();
		start(sato, "owner").andExpect(status().isCreated());
		dms(sato).andExpect(jsonPath("$[*].loginId").value(contains("owner", "suzuki")));
		said(suzuki, withSuzuki, "こんにちは");
		dms(sato).andExpect(jsonPath("$[*].loginId").value(contains("suzuki", "owner")));
	}

	@Test
	void 始めると2人のDMが1つだけでき相手から始めても同じになる() throws Exception {
		start(sato, "suzuki").andExpect(status().isCreated()).andExpect(jsonPath("$.loginId").value("suzuki"))
				.andExpect(jsonPath("$.left").value(false));
		long id = dm();
		start(suzuki, "sato").andExpect(status().isOk()).andExpect(jsonPath("$.channelId").value(id))
				.andExpect(jsonPath("$.loginId").value("sato"));
		assertThat(count("channels")).isEqualTo(1);
		assertThat(count("channel_members")).isEqualTo(2);
	}

	@ParameterizedTest
	@CsvSource({ "sato, sato, 400", "sato, outsider, 404", "sato, nobody, 404", "outsider, sato, 404" })
	void 自分や外の人とは始められない(String as, String target, int expected) throws Exception {
		start(as.equals("sato") ? sato : outsider, target).andExpect(status().is(expected));
		assertThat(count("channels")).isZero();
	}

	@Test
	void 当事者はメッセージと返信とリアクションと編集と削除が使える() throws Exception {
		long id = dm();
		long message = said(sato, id, "@suzuki こんにちは");
		read(suzuki, id).andExpect(status().isOk()).andExpect(jsonPath("$[0].mentions[0]").value("suzuki"));
		send(post("/api/channels/{id}/messages", id).contentType(MediaType.APPLICATION_JSON)
				.content("{\"body\":\"返信\",\"parentId\":%d}".formatted(message)), suzuki).andExpect(status().isCreated());
		send(put("/api/messages/{id}/reactions/{emoji}", message, "👍"), suzuki).andExpect(status().isNoContent());
		send(patch("/api/messages/{id}", message).contentType(MediaType.APPLICATION_JSON).content("{\"body\":\"直した\"}"),
				sato).andExpect(status().isOk());
		send(delete("/api/messages/{id}", message), sato).andExpect(status().isNoContent());
		send(get("/api/channels/{id}/members", id), suzuki).andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2));
	}

	@Test
	void 当事者でない人はオーナーでも読み書きできない() throws Exception {
		long id = dm();
		long message = said(sato, id, "内緒");
		read(owner, id).andExpect(status().isNotFound());
		say(owner, id, "割り込み").andExpect(status().isNotFound());
		send(get("/api/messages/{id}/replies", message), owner).andExpect(status().isNotFound());
		send(put("/api/messages/{id}/reactions/{emoji}", message, "👍"), owner).andExpect(status().isNotFound());
		send(get("/api/channels/{id}/members", id), owner).andExpect(status().isNotFound());
		dms(owner).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
		assertThat(count("messages")).isEqualTo(1);
	}

	@ParameterizedTest
	@ValueSource(strings = { "sato", "owner" })
	void DMはチャンネルの操作の対象にならない(String who) throws Exception {
		long id = dm();
		String as = who.equals("sato") ? sato : owner;
		send(delete("/api/channels/{id}", id), as).andExpect(status().isNotFound());
		send(put("/api/channels/{id}/membership", id), as).andExpect(status().isNotFound());
		send(delete("/api/channels/{id}/membership", id), as).andExpect(status().isNotFound());
		send(post("/api/channels/{id}/members", id).contentType(MediaType.APPLICATION_JSON)
				.content("{\"loginId\":\"owner\"}"), as).andExpect(status().isNotFound());
		assertThat(count("channel_members")).isEqualTo(2);
		assertThat(jdbc.queryForObject("SELECT count(*) FROM channels WHERE deleted_at IS NULL", Integer.class))
				.isEqualTo(1);
		send(get("/api/workspaces/{ws}/channels", ws), as).andExpect(jsonPath("$.length()").value(0));
	}

	@Test
	void 相手が退出すると残った側は読むだけになり退出した側は読めない() throws Exception {
		long id = dm();
		long message = said(sato, id, "また明日");
		kick("suzuki");
		dms(sato).andExpect(jsonPath("$[0].loginId").value("suzuki")).andExpect(jsonPath("$[0].left").value(true));
		read(sato, id).andExpect(status().isOk()).andExpect(jsonPath("$[0].body").value("また明日"));
		say(sato, id, "届く？").andExpect(status().isForbidden());
		send(patch("/api/messages/{id}", message).contentType(MediaType.APPLICATION_JSON).content("{\"body\":\"直す\"}"),
				sato).andExpect(status().isForbidden());
		send(delete("/api/messages/{id}", message), sato).andExpect(status().isForbidden());
		send(put("/api/messages/{id}/reactions/{emoji}", message, "👍"), sato).andExpect(status().isForbidden());
		read(suzuki, id).andExpect(status().isNotFound());
		dms(suzuki).andExpect(status().isNotFound());
		start(sato, "suzuki").andExpect(status().isNotFound());
		assertThat(count("messages")).isEqualTo(1);

		join(suzuki);
		say(sato, id, "おかえり").andExpect(status().isCreated());
		read(suzuki, id).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2));
	}
}
