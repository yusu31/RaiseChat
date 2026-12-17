package com.raisechat.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.raisechat.PostgresTestConfig;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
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

@SpringBootTest
@AutoConfigureMockMvc
@Import(PostgresTestConfig.class)
class ProfileApiTest {

	private static final byte[] PNG = { (byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 1 };
	private static final byte[] JPEG = { (byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 1 };
	private static final byte[] GIF = "GIF89a".getBytes(StandardCharsets.US_ASCII);
	private static final byte[] WEBP = "RIFF0000WEBPVP8 ".getBytes(StandardCharsets.US_ASCII);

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

	private String me;
	private String other;

	@BeforeEach
	void clean() throws IOException {
		jdbc.update("DELETE FROM users");
		for (Path file : files()) {
			Files.delete(file);
		}
		me = insert("yamada");
		other = insert("sato");
	}

	private String insert(String loginId) {
		return jdbc.queryForObject("""
				INSERT INTO users (login_id, password_hash, display_name) VALUES (?, 'x', ?) RETURNING id""",
				Long.class, loginId, loginId).toString();
	}

	private static List<Path> files() throws IOException {
		try (var list = Files.list(uploads)) {
			return list.toList();
		}
	}

	private Map<String, Object> row(String id) {
		return jdbc.queryForMap("SELECT display_name, status_text, avatar_key FROM users WHERE id = ?",
				Long.parseLong(id));
	}

	private ResultActions update(String json) throws Exception {
		return mvc.perform(patch("/api/me/profile").with(user(me)).with(csrf())
				.contentType(MediaType.APPLICATION_JSON).content(json));
	}

	private static String field(String name, String value) {
		return "{\"%s\":\"%s\"}".formatted(name, value);
	}

	private ResultActions upload(String fileName, byte[] content) throws Exception {
		return mvc.perform(multipart(HttpMethod.PUT, "/api/me/avatar")
				.file(new MockMultipartFile("file", fileName, null, content)).with(user(me)).with(csrf()));
	}

	private ResultActions avatar(String as, String loginId) throws Exception {
		return mvc.perform(get("/api/users/{loginId}/avatar", loginId).with(user(as)));
	}

	@ParameterizedTest
	@CsvSource({ "a, 1", "a, 30", "山, 30", "😀, 30" })
	void 表示名は1から30文字を受け付ける(String unit, int count) throws Exception {
		update(field("displayName", unit.repeat(count))).andExpect(status().isOk())
				.andExpect(jsonPath("$.displayName").value(unit.repeat(count)));
		assertThat(row(me).get("display_name")).isEqualTo(unit.repeat(count));
	}

	@ParameterizedTest
	@ValueSource(strings = { "", " ", "　", "1234567890123456789012345678901", "a\\u0000" })
	void 範囲外の表示名は400で変わらない(String name) throws Exception {
		update(field("displayName", name)).andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.errors[0].field").value("displayName"));
		assertThat(row(me).get("display_name")).isEqualTo("yamada");
	}

	@Test
	void ステータスは100文字まで入り空にすると消える() throws Exception {
		update(field("statusText", "😀".repeat(100))).andExpect(status().isOk());
		update(field("statusText", "a".repeat(101))).andExpect(status().isBadRequest());
		assertThat(row(me).get("status_text")).isEqualTo("😀".repeat(100));

		update(field("statusText", "")).andExpect(status().isOk())
				.andExpect(jsonPath("$.statusText").doesNotExist());
		assertThat(row(me).get("status_text")).isNull();
	}

	@Test
	void 送らなかった項目は変わらない() throws Exception {
		update(field("statusText", "会議中")).andExpect(status().isOk());
		update(field("displayName", "山田")).andExpect(jsonPath("$.statusText").value("会議中"));
		update("{}").andExpect(status().isOk()).andExpect(jsonPath("$.displayName").value("山田"));
	}

	@Test
	void 他人の指定を混ぜても他人は変わらない() throws Exception {
		update("{\"displayName\":\"山田\",\"loginId\":\"sato\",\"id\":%s}".formatted(other))
				.andExpect(status().isOk()).andExpect(jsonPath("$.loginId").value("yamada"));
		assertThat(row(other).get("display_name")).isEqualTo("sato");
	}

	@Test
	void 未ログインは401でCSRFなしは403() throws Exception {
		mvc.perform(patch("/api/me/profile").with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{}"))
				.andExpect(status().isUnauthorized());
		mvc.perform(patch("/api/me/profile").with(user(me)).contentType(MediaType.APPLICATION_JSON)
				.content(field("displayName", "x"))).andExpect(status().isForbidden());
		mvc.perform(multipart(HttpMethod.PUT, "/api/me/avatar")
				.file(new MockMultipartFile("file", "a.png", null, PNG)).with(user(me)))
				.andExpect(status().isForbidden());
		mvc.perform(get("/api/users/yamada/avatar")).andExpect(status().isUnauthorized());
		assertThat(row(me).get("display_name")).isEqualTo("yamada");
		assertThat(row(me).get("avatar_key")).isNull();
	}

	@Test
	void 画像4種を設定でき本人は取り出せる() throws Exception {
		avatar(me, "yamada").andExpect(status().isNotFound());
		var images = Map.of("a.png", PNG, "a.JPG", JPEG, "a.gif", GIF, "a.webp", WEBP);
		var types = Map.of("a.png", "image/png", "a.JPG", "image/jpeg", "a.gif", "image/gif",
				"a.webp", "image/webp");
		for (var image : images.entrySet()) {
			upload(image.getKey(), image.getValue()).andExpect(status().isOk())
					.andExpect(jsonPath("$.hasAvatar").value(true));
			avatar(me, "YAMADA").andExpect(status().isOk())
					.andExpect(content().contentType(types.get(image.getKey())))
					.andExpect(content().bytes(image.getValue()))
					.andExpect(header().string("X-Content-Type-Options", "nosniff"));
		}
		// 差し替えた古いファイルは残さない
		assertThat(files()).hasSize(1);
	}

	@ParameterizedTest
	@CsvSource({ "a.png, <svg></svg>", "a.svg, <svg></svg>", "a.pdf, %PDF-1.7", "a.jpg, hello", "noext, GIF89a" })
	void 画像でないものは415で保存しない(String name, String text) throws Exception {
		upload(name, text.getBytes(StandardCharsets.US_ASCII)).andExpect(status().isUnsupportedMediaType());
		assertThat(files()).isEmpty();
		assertThat(row(me).get("avatar_key")).isNull();
	}

	@Test
	void 拡張子と中身が違う画像は415() throws Exception {
		upload("a.jpg", PNG).andExpect(status().isUnsupportedMediaType());
		assertThat(files()).isEmpty();
	}

	@Test
	void ファイルが無ければ400() throws Exception {
		mvc.perform(multipart(HttpMethod.PUT, "/api/me/avatar").with(user(me)).with(csrf()))
				.andExpect(status().isBadRequest());
	}

	@Test
	void 他人のアバターは404で居ないIDも404() throws Exception {
		// ワークスペースが無い間は、本人だけが見られる（7-b で同じワークスペースの人へ広げる）
		upload("a.png", PNG).andExpect(status().isOk());
		avatar(other, "yamada").andExpect(status().isNotFound());
		avatar(me, "nobody").andExpect(status().isNotFound());
	}
}
