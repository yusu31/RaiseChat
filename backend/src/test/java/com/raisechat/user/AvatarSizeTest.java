package com.raisechat.user;

import static org.assertj.core.api.Assertions.assertThat;

import com.raisechat.PostgresTestConfig;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/** 大きさの上限は本物のサーバーでしか効かないので、登録から通して確かめる */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(PostgresTestConfig.class)
class AvatarSizeTest {

	private static final int LIMIT = 10 * 1024 * 1024;

	@TempDir
	static Path uploads;

	@DynamicPropertySource
	static void storage(DynamicPropertyRegistry registry) {
		registry.add("raisechat.storage.dir", uploads::toString);
	}

	@LocalServerPort
	int port;

	private final HttpClient http = HttpClient.newHttpClient();
	private final java.net.CookieManager cookies = new java.net.CookieManager();

	private HttpResponse<String> send(String method, String path, String type, byte[] body) throws Exception {
		URI uri = URI.create("http://localhost:" + port + path);
		var request = HttpRequest.newBuilder(uri).method(method, HttpRequest.BodyPublishers.ofByteArray(body));
		var stored = cookies.getCookieStore().getCookies();
		// Secure の Cookie は http では自動で送られないので、自分で付ける
		request.header("Cookie", stored.stream().map(c -> c.getName() + "=" + c.getValue())
				.collect(Collectors.joining("; ")));
		stored.stream().filter(c -> c.getName().equals("XSRF-TOKEN"))
				.forEach(c -> request.header("X-XSRF-TOKEN", c.getValue()));
		request.header("Content-Type", type);
		var response = http.send(request.build(), HttpResponse.BodyHandlers.ofString());
		cookies.put(uri, response.headers().map());
		return response;
	}

	private HttpResponse<String> upload(int size) throws Exception {
		var body = new ByteArrayOutputStream();
		body.write("--b\r\nContent-Disposition: form-data; name=\"file\"; filename=\"a.png\"\r\n\r\n"
				.getBytes(StandardCharsets.US_ASCII));
		byte[] content = new byte[size];
		System.arraycopy(new byte[] { (byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A }, 0, content, 0, 8);
		body.write(content);
		body.write("\r\n--b--\r\n".getBytes(StandardCharsets.US_ASCII));
		return send("PUT", "/api/me/avatar", "multipart/form-data; boundary=b", body.toByteArray());
	}

	@Test
	void ちょうど10MBは受け付け1バイト超えと大幅超えは413() throws Exception {
		byte[] account = "{\"loginId\":\"size_user\",\"password\":\"court-sample-2026!\"}"
				.getBytes(StandardCharsets.US_ASCII);
		send("GET", "/api/me", "application/json", new byte[0]);
		assertThat(send("POST", "/api/auth/register", "application/json", account).statusCode()).isEqualTo(201);
		assertThat(send("POST", "/api/auth/login", "application/json", account).statusCode()).isEqualTo(200);
		send("GET", "/api/me", "application/json", new byte[0]);

		assertThat(upload(LIMIT).statusCode()).isEqualTo(200);
		var over = upload(LIMIT + 1);
		assertThat(over.statusCode()).isEqualTo(413);
		assertThat(over.body()).contains("10MB");
		assertThat(upload(3 * LIMIT).statusCode()).isEqualTo(413);
	}
}
