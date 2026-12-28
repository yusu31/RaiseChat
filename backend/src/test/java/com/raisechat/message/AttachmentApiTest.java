package com.raisechat.message;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.raisechat.PostgresTestConfig;
import com.raisechat.storage.StorageService;
import java.io.File;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Optional;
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
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** 添付（F-13。AC-35〜AC-38、design.md §4.1） */
@SpringBootTest(properties = "raisechat.storage.dir=build/test-attachments")
@AutoConfigureMockMvc
@Import(PostgresTestConfig.class)
class AttachmentApiTest {

	private static final byte[] PNG = { (byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0 };
	private static final byte[] MP4 = { 0, 0, 0, 24, 'f', 't', 'y', 'p', 'm', 'p', '4', '2' };
	private static final byte[] PDF = "%PDF-1.7".getBytes(StandardCharsets.US_ASCII);

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcTemplate jdbc;

	@MockitoSpyBean
	StorageService storage;

	// sato と suzuki は参加者、ito はメンバーだが参加していない（オーナー）
	private String sato;
	private String suzuki;
	private String ito;
	private long ws;
	private long channel;

	@BeforeEach
	void setUp() {
		clean();
		sato = insert("sato");
		suzuki = insert("suzuki");
		ito = insert("ito");
		ws = jdbc.queryForObject("INSERT INTO workspaces (name, owner_id) VALUES ('開発', ?) RETURNING id",
				Long.class, Long.parseLong(ito));
		for (String id : List.of(sato, suzuki, ito)) {
			jdbc.update("INSERT INTO workspace_members (workspace_id, user_id) VALUES (?, ?)", ws, Long.parseLong(id));
		}
		channel = jdbc.queryForObject(
				"INSERT INTO channels (workspace_id, kind, name, created_by) VALUES (?, 'PUBLIC', '雑談', ?) RETURNING id",
				Long.class, ws, Long.parseLong(sato));
		for (String id : List.of(sato, suzuki)) {
			jdbc.update("INSERT INTO channel_members (channel_id, user_id) VALUES (?, ?)", channel, Long.parseLong(id));
		}
	}

	@AfterEach
	void clean() {
		for (String table : List.of("attachments", "reactions", "mentions", "messages", "channel_members", "channels",
				"workspace_members", "workspaces", "users")) {
			jdbc.update("DELETE FROM " + table);
		}
	}

	private String insert(String loginId) {
		return jdbc.queryForObject("""
				INSERT INTO users (login_id, password_hash, display_name) VALUES (?, 'x', ?) RETURNING id""",
				Long.class, loginId, loginId).toString();
	}

	private static MockMultipartFile file(String name, byte[] content) {
		// 申告の種類は使わないことを確かめるため、わざと違う値にする
		return new MockMultipartFile("files", name, "text/html", content);
	}

	private ResultActions send(String as, String body, MockMultipartFile... files) throws Exception {
		var request = multipart("/api/channels/{id}/messages", channel);
		for (MockMultipartFile file : files) {
			request.file(file);
		}
		if (body != null) {
			request.param("body", body);
		}
		return mvc.perform(request.with(user(as)).with(csrf()));
	}

	private ResultActions fetch(String as, long id) throws Exception {
		return mvc.perform(get("/api/attachments/{id}", id).with(user(as)));
	}

	private long sentAttachment(String name, byte[] content) throws Exception {
		String created = send(sato, "", file(name, content)).andExpect(status().isCreated()).andReturn()
				.getResponse().getContentAsString();
		return ((Number) JsonPath.read(created, "$.attachments[0].id")).longValue();
	}

	private int saved() {
		File[] files = new File("build/test-attachments").listFiles();
		return files == null ? 0 : files.length;
	}

	private int count(String table) {
		return jdbc.queryForObject("SELECT count(*) FROM " + table, Integer.class);
	}

	@Test
	void 本文と一緒に送ると一覧に添付が出て中身はその場で表示の形で返る() throws Exception {
		send(sato, "@suzuki 見て", file("C:\\tmp\\絵 \"1\".png", PNG)).andExpect(status().isCreated())
				.andExpect(jsonPath("$.body").value("@suzuki 見て"))
				.andExpect(jsonPath("$.mentions[0]").value("suzuki"))
				.andExpect(jsonPath("$.attachments[0].name").value("絵 \"1\".png"))
				.andExpect(jsonPath("$.attachments[0].contentType").value("image/png"))
				.andExpect(jsonPath("$.attachments[0].size").value(PNG.length));
		long id = jdbc.queryForObject("SELECT id FROM attachments", Long.class);
		mvc.perform(get("/api/channels/{id}/messages", channel).with(user(suzuki)))
				.andExpect(jsonPath("$[0].attachments[0].id").value(id));
		fetch(suzuki, id).andExpect(status().isOk()).andExpect(content().bytes(PNG))
				.andExpect(header().string("Content-Type", "image/png"))
				.andExpect(header().string("X-Content-Type-Options", "nosniff"))
				.andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.startsWith("inline")));
	}

	@Test
	void 本文なしでも送れて動画は途中から取れPDFは保存の扱いになる() throws Exception {
		long video = sentAttachment("a.mp4", MP4);
		mvc.perform(get("/api/attachments/{id}", video).header("Range", "bytes=0-3").with(user(sato)))
				.andExpect(status().isPartialContent()).andExpect(content().bytes(new byte[] { 0, 0, 0, 24 }));
		fetch(sato, sentAttachment("a.pdf", PDF)).andExpect(status().isOk())
				.andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.startsWith("attachment")));
	}

	// #145: 中で開くのは、頼まれた PDF だけ。ほかの種類は頼まれても保存の扱いのまま
	@ParameterizedTest
	@CsvSource({ "a.pdf, %PDF-1.7, true, inline", "a.pdf, %PDF-1.7, false, attachment",
			"a.txt, hello, true, attachment" })
	void プレビューを頼まれたPDFだけ中で開く扱いで返す(String name, String text, String preview, String expected)
			throws Exception {
		long id = sentAttachment(name, text.getBytes(StandardCharsets.UTF_8));
		mvc.perform(get("/api/attachments/{id}", id).param("preview", preview).with(user(suzuki)))
				.andExpect(status().isOk()).andExpect(header().string("X-Content-Type-Options", "nosniff"))
				.andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.startsWith(expected)));
	}

	@Test
	void プレビューを頼んでも読めない人には返さない() throws Exception {
		long id = sentAttachment("a.pdf", PDF);
		mvc.perform(get("/api/attachments/{id}", id).param("preview", "true").with(user(ito)))
				.andExpect(status().isNotFound());
	}

	@ParameterizedTest
	@CsvSource({ "a.png, <html><script>alert(1)</script>, 415", "a.html, <p>x</p>, 415", "a.svg, <svg/>, 415",
			"a.exe, MZ, 415", "a.txt, '', 400" })
	void 許可していない種類や中身の違う物や空の物は保存しない(String name, String text, int expected) throws Exception {
		int before = saved();
		send(sato, "x", file("ok.png", PNG), file(name, text.getBytes(StandardCharsets.UTF_8)))
				.andExpect(status().is(expected));
		assertThat(count("messages")).isZero();
		assertThat(count("attachments")).isZero();
		assertThat(saved()).isEqualTo(before);
	}

	@Test
	void 添付は5つまでで本文も添付も無いと送れない() throws Exception {
		MockMultipartFile png = file("a.png", PNG);
		send(sato, "", png, png, png, png, png).andExpect(status().isCreated())
				.andExpect(jsonPath("$.attachments.length()").value(5));
		send(sato, "", png, png, png, png, png, png).andExpect(status().isBadRequest());
		send(sato, " \n ").andExpect(status().isBadRequest());
		send(sato, "あ".repeat(4001), png).andExpect(status().isBadRequest());
		assertThat(count("messages")).isEqualTo(1);
	}

	@Test
	void 参加していない人は送れず取れない() throws Exception {
		long id = sentAttachment("a.png", PNG);
		int before = saved();
		send(ito, "x", file("a.png", PNG)).andExpect(status().isForbidden());
		assertThat(saved()).isEqualTo(before);
		fetch(ito, id).andExpect(status().isNotFound());
		fetch(insert("outsider"), id).andExpect(status().isNotFound());
		fetch(sato, id + 1000).andExpect(status().isNotFound());
		jdbc.update("DELETE FROM channel_members WHERE user_id = ?", Long.parseLong(suzuki));
		fetch(suzuki, id).andExpect(status().isNotFound());
	}

	@Test
	void 置き場がURLを出すときは読める人だけそこへ送る() throws Exception {
		long id = sentAttachment("a.pdf", PDF);
		doReturn(Optional.of(URI.create("https://files.example/signed"))).when(storage).downloadUrl(any(), any(), any());

		fetch(ito, id).andExpect(status().isNotFound());
		verify(storage, never()).downloadUrl(any(), any(), any());

		fetch(suzuki, id).andExpect(status().isFound())
				.andExpect(header().string("Location", "https://files.example/signed"));
	}

	@Test
	void 削除したメッセージの添付は取れない() throws Exception {
		long id = sentAttachment("a.png", PNG);
		long message = jdbc.queryForObject("SELECT message_id FROM attachments WHERE id = ?", Long.class, id);
		mvc.perform(delete("/api/messages/{id}", message).with(user(sato)).with(csrf()))
				.andExpect(status().isNoContent());
		fetch(sato, id).andExpect(status().isNotFound());
	}

	// AC-38・AC-50: DM の添付は当事者 2 人だけ（オーナーも取れない）
	@Test
	void DMでも添付を送れて当事者だけが取れる() throws Exception {
		long dm = jdbc.queryForObject("""
				INSERT INTO channels (workspace_id, kind, dm_user_low, dm_user_high, created_by)
				VALUES (?, 'DM', ?, ?, ?) RETURNING id""", Long.class, ws, Long.parseLong(sato), Long.parseLong(suzuki),
				Long.parseLong(sato));
		for (String id : List.of(sato, suzuki)) {
			jdbc.update("INSERT INTO channel_members (channel_id, user_id) VALUES (?, ?)", dm, Long.parseLong(id));
		}
		channel = dm;
		long id = sentAttachment("a.png", PNG);
		fetch(suzuki, id).andExpect(status().isOk()).andExpect(content().bytes(PNG));
		fetch(ito, id).andExpect(status().isNotFound());
	}
}
