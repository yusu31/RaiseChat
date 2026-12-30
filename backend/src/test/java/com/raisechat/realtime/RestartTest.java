package com.raisechat.realtime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.raisechat.RaisechatApplication;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.WebSocket;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * サーバーを本当に止めて起動し直す（AC-57）。ログインはメモリで持つので消える（ADR-0002）。
 * 画面は、切れたときに /api/me の 401 を見てログイン画面へ案内する
 */
class RestartTest {

	private static final String CREDENTIALS = "{\"loginId\":\"restart\",\"password\":\"court-sample-2026!\"}";

	private final HttpClient http = HttpClient.newHttpClient();
	private final Map<String, String> cookies = new HashMap<>();
	private int port;

	@Test
	void 再起動すると接続とログインが切れ_ログインし直せばまたつながる() throws Exception {
		try (var postgres = new PostgreSQLContainer("postgres:18.7")) {
			postgres.start();
			var closed = new CompletableFuture<Integer>();
			try (var first = start(postgres, 0)) {
				port = Integer.parseInt(first.getEnvironment().getProperty("local.server.port"));
				send("GET", "/api/me", null);
				assertThat(send("POST", "/api/auth/register", CREDENTIALS)).isEqualTo(201);
				assertThat(send("POST", "/api/auth/login", CREDENTIALS)).isEqualTo(200);
				assertThat(send("GET", "/api/me", null)).isEqualTo(200);
				connect(closed);
			}
			// 画面には、止まったことが「切れた」として伝わる
			closed.get(5, TimeUnit.SECONDS);

			try (var second = start(postgres, port)) {
				assertThat(send("GET", "/api/me", null)).isEqualTo(401);
				assertThatThrownBy(() -> connect(new CompletableFuture<>())).hasMessageContaining("WebSocketHandshakeException");

				assertThat(send("POST", "/api/auth/login", CREDENTIALS)).isEqualTo(200);
				connect(new CompletableFuture<>()).abort();
			}
		}
	}

	private ConfigurableApplicationContext start(PostgreSQLContainer postgres, int serverPort) {
		return new SpringApplicationBuilder(RaisechatApplication.class).run("--server.port=" + serverPort,
				"--spring.datasource.url=" + postgres.getJdbcUrl(),
				"--spring.datasource.username=" + postgres.getUsername(),
				"--spring.datasource.password=" + postgres.getPassword());
	}

	private int send(String method, String path, String body) throws Exception {
		var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
				.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body))
				.header("Content-Type", "application/json");
		if (!cookies.isEmpty()) {
			request.header("Cookie", cookieHeader()).header("X-XSRF-TOKEN", cookies.getOrDefault("XSRF-TOKEN", ""));
		}
		var response = http.send(request.build(), HttpResponse.BodyHandlers.discarding());
		for (String header : response.headers().allValues("set-cookie")) {
			String[] pair = header.split(";", 2)[0].split("=", 2);
			if (pair[1].isEmpty()) {
				cookies.remove(pair[0]);
			}
			else {
				cookies.put(pair[0], pair[1]);
			}
		}
		return response.statusCode();
	}

	private String cookieHeader() {
		return cookies.entrySet().stream().map(c -> c.getKey() + "=" + c.getValue()).collect(Collectors.joining("; "));
	}

	private WebSocket connect(CompletableFuture<Integer> closed) throws Exception {
		return http.newWebSocketBuilder().header("Cookie", cookieHeader()).header("Origin", "http://localhost:5173")
				.subprotocols("v12.stomp")
				.buildAsync(URI.create("ws://localhost:" + port + "/ws"), new WebSocket.Listener() {
					@Override
					public CompletionStage<?> onClose(WebSocket socket, int status, String reason) {
						closed.complete(status);
						return null;
					}

					@Override
					public void onError(WebSocket socket, Throwable error) {
						closed.complete(-1);
					}
				}).get(5, TimeUnit.SECONDS);
	}
}
