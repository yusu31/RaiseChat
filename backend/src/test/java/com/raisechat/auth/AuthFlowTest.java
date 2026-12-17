package com.raisechat.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.raisechat.PostgresTestConfig;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.HashMap;
import java.util.Map;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;

/** 本物のサーバーを立て、画面と同じように Cookie と CSRF トークンをやりとりする */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(PostgresTestConfig.class)
class AuthFlowTest {

	private static final String BODY = "{\"loginId\":\"flow_user\",\"password\":\"court-sample-2026!\"}";

	@LocalServerPort
	int port;

	private final HttpClient http = HttpClient.newHttpClient();
	private final Map<String, String> cookies = new HashMap<>();

	private int send(String method, String path, String body) throws Exception {
		HttpRequest.Builder request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
				.method(method, body == null ? HttpRequest.BodyPublishers.noBody()
						: HttpRequest.BodyPublishers.ofString(body));
		if (body != null) {
			request.header("Content-Type", "application/json");
		}
		if (!cookies.isEmpty()) {
			request.header("Cookie", cookies.entrySet().stream()
					.map(c -> c.getKey() + "=" + c.getValue()).collect(Collectors.joining("; ")));
		}
		if (cookies.containsKey("XSRF-TOKEN")) {
			request.header("X-XSRF-TOKEN", cookies.get("XSRF-TOKEN"));
		}
		HttpResponse<String> response = http.send(request.build(), HttpResponse.BodyHandlers.ofString());
		for (String header : response.headers().allValues("set-cookie")) {
			String[] pair = header.split(";", 2)[0].split("=", 2);
			if (pair.length < 2 || pair[1].isEmpty()) {
				cookies.remove(pair[0]);
			}
			else {
				cookies.put(pair[0], pair[1]);
			}
		}
		return response.statusCode();
	}

	// 公開では CloudFront から後ろが HTTP なので、接続を見て決めると Secure が落ちる（#42 で確認）
	@Test
	void CSRFのCookieは接続がHTTPでもSecureを付ける() throws Exception {
		HttpResponse<Void> response = http.send(
				HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/me")).build(),
				HttpResponse.BodyHandlers.discarding());

		assertThat(response.headers().allValues("set-cookie"))
				.filteredOn(header -> header.startsWith("XSRF-TOKEN="))
				.singleElement().asString().contains("; Secure").doesNotContain("HttpOnly");
	}

	@Test
	void ログインのたびにセッション番号が入れ替わり古い番号は使えない() throws Exception {
		assertThat(send("GET", "/api/me", null)).isEqualTo(401);
		assertThat(cookies).containsKey("XSRF-TOKEN");
		assertThat(send("POST", "/api/auth/register", BODY)).isEqualTo(201);

		assertThat(send("POST", "/api/auth/login", BODY)).isEqualTo(200);
		String first = cookies.get("JSESSIONID");
		assertThat(send("GET", "/api/me", null)).isEqualTo(200);

		assertThat(send("POST", "/api/auth/login", BODY)).isEqualTo(200);
		String second = cookies.get("JSESSIONID");
		assertThat(second).isNotNull().isNotEqualTo(first);
		assertThat(send("GET", "/api/me", null)).isEqualTo(200);

		cookies.put("JSESSIONID", first);
		assertThat(send("GET", "/api/me", null)).isEqualTo(401);

		cookies.put("JSESSIONID", second);
		send("GET", "/api/me", null);
		assertThat(send("POST", "/api/auth/logout", null)).isEqualTo(204);
		cookies.put("JSESSIONID", second);
		assertThat(send("GET", "/api/me", null)).isEqualTo(401);
	}
}
