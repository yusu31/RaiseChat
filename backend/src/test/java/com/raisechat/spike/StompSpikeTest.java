package com.raisechat.spike;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.raisechat.PostgresTestConfig;
import jakarta.servlet.http.HttpSession;
import jakarta.servlet.http.HttpSessionEvent;
import jakarta.servlet.http.HttpSessionListener;
import java.lang.reflect.Type;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Queue;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.BooleanSupplier;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.messaging.converter.StringMessageConverter;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.stomp.StompFrameHandler;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSession;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;

/** Phase 6: 接続の認証・購読の認可・退出後に届かないこと・届く速さを本物のサーバーで確かめる */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
		properties = "server.tomcat.background-processor-delay=1s")
@Import({ PostgresTestConfig.class, SpikeWebSocketConfig.class, StompSpikeTest.Sessions.class })
class StompSpikeTest {

	private static final String PASSWORD = "court-sample-2026!";
	private static final AtomicLong SEQUENCE = new AtomicLong();

	/** 期限切れを試すために、できたセッションを覚えておく */
	@TestConfiguration(proxyBeanMethods = false)
	static class Sessions {
		static final Queue<HttpSession> CREATED = new ConcurrentLinkedQueue<>();

		@Bean
		HttpSessionListener rememberSessions() {
			return new HttpSessionListener() {
				@Override
				public void sessionCreated(HttpSessionEvent event) {
					CREATED.add(event.getSession());
				}
			};
		}
	}

	@LocalServerPort
	int port;

	@Autowired
	SimpMessagingTemplate broker;

	@Autowired
	Membership membership;

	@Autowired
	ConnectionRegistry registry;

	@Autowired
	DeliveryGuard deliveryGuard;

	@Autowired
	JdbcTemplate jdbc;

	private final HttpClient http = HttpClient.newHttpClient();
	private final ThreadPoolTaskScheduler scheduler = new ThreadPoolTaskScheduler();
	private final List<Tab> tabs = new ArrayList<>();
	private long channel;

	@BeforeEach
	void setUp() {
		scheduler.initialize();
		membership.createTable();
		channel = 1000 + SEQUENCE.incrementAndGet();
		deliveryGuard.enabled = true;
	}

	@AfterEach
	void tearDown() {
		tabs.forEach(Tab::disconnect);
		scheduler.shutdown();
	}

	/** 画面と同じように Cookie と CSRF トークンを持つ利用者 */
	private class Browser {
		final Map<String, String> cookies = new HashMap<>();
		long userId;

		int send(String method, String path, String body) throws Exception {
			var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
					.method(method, body == null ? HttpRequest.BodyPublishers.noBody()
							: HttpRequest.BodyPublishers.ofString(body))
					.header("Content-Type", "application/json");
			if (!cookies.isEmpty()) {
				request.header("Cookie", cookieHeader());
				request.header("X-XSRF-TOKEN", cookies.getOrDefault("XSRF-TOKEN", ""));
			}
			var response = http.send(request.build(), HttpResponse.BodyHandlers.ofString());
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

		String cookieHeader() {
			return cookies.entrySet().stream().map(c -> c.getKey() + "=" + c.getValue())
					.collect(Collectors.joining("; "));
		}

		Tab open() throws Exception {
			return open(SpikeWebSocketConfig.ORIGIN, cookies.get("XSRF-TOKEN"));
		}

		Tab open(String origin, String csrfToken) throws Exception {
			var client = new WebSocketStompClient(new StandardWebSocketClient());
			client.setMessageConverter(new StringMessageConverter());
			client.setTaskScheduler(scheduler);
			var handshake = new WebSocketHttpHeaders();
			handshake.setOrigin(origin);
			if (!cookies.isEmpty()) {
				handshake.add("Cookie", cookieHeader());
			}
			var connect = new StompHeaders();
			if (csrfToken != null) {
				connect.add("X-XSRF-TOKEN", csrfToken);
			}
			var tab = new Tab();
			tab.session = client
					.connectAsync("ws://localhost:" + port + "/ws", handshake, connect, tab)
					.get(5, TimeUnit.SECONDS);
			tabs.add(tab);
			return tab;
		}
	}

	private Browser login() throws Exception {
		var browser = new Browser();
		String loginId = "spike_" + System.nanoTime() % 1_000_000_000L;
		String body = "{\"loginId\":\"" + loginId + "\",\"password\":\"" + PASSWORD + "\"}";
		browser.send("GET", "/api/me", null);
		assertThat(browser.send("POST", "/api/auth/register", body)).isEqualTo(201);
		assertThat(browser.send("POST", "/api/auth/login", body)).isEqualTo(200);
		browser.send("GET", "/api/me", null);
		browser.userId = jdbc.queryForObject("SELECT id FROM users WHERE login_id = ?", Long.class, loginId);
		return browser;
	}

	private static class Tab extends StompSessionHandlerAdapter {
		StompSession session;
		final Queue<String> received = new ConcurrentLinkedQueue<>();
		final Queue<Long> latencyNanos = new ConcurrentLinkedQueue<>();
		volatile boolean failed;

		void subscribe(String destination) {
			session.subscribe(destination, new StompFrameHandler() {
				@Override
				public Type getPayloadType(StompHeaders headers) {
					return String.class;
				}

				@Override
				public void handleFrame(StompHeaders headers, Object payload) {
					String[] parts = ((String) payload).split(":");
					if (parts.length == 2) {
						latencyNanos.add(System.nanoTime() - Long.parseLong(parts[1]));
					}
					received.add(parts[0]);
				}
			});
		}

		@Override
		public void handleFrame(StompHeaders headers, Object payload) {
			failed = true; // ERROR フレーム
		}

		@Override
		public void handleTransportError(StompSession s, Throwable exception) {
			failed = true;
		}

		boolean closed() {
			return failed || !session.isConnected();
		}

		void disconnect() {
			try {
				if (session.isConnected()) {
					session.disconnect();
				}
			}
			catch (RuntimeException e) {
				// すでに切れている
			}
		}
	}

	private static void await(String what, BooleanSupplier condition, Duration limit) throws InterruptedException {
		long deadline = System.nanoTime() + limit.toNanos();
		while (!condition.getAsBoolean()) {
			assertThat(System.nanoTime()).as(what).isLessThan(deadline);
			Thread.sleep(20);
		}
	}

	private static void await(String what, BooleanSupplier condition) throws InterruptedException {
		await(what, condition, Duration.ofSeconds(5));
	}

	/** 購読がサーバーに登録されるまで、目印を送り続ける */
	private void ready(Tab... targets) throws InterruptedException {
		await("購読の登録", () -> {
			broker.convertAndSend("/topic/channels/" + channel, "probe");
			sleep(50);
			return List.of(targets).stream().allMatch(t -> t.received.contains("probe"));
		});
	}

	private static void sleep(long millis) {
		try {
			Thread.sleep(millis);
		}
		catch (InterruptedException e) {
			Thread.currentThread().interrupt();
		}
	}

	private Tab subscribed(Browser browser) throws Exception {
		Tab tab = browser.open();
		tab.subscribe("/topic/channels/" + channel);
		ready(tab);
		return tab;
	}

	private void publishSecret() {
		broker.convertAndSend("/topic/channels/" + channel, "secret");
		sleep(500);
	}

	@Test
	void ログインしていなければ接続できない() {
		assertThatThrownBy(() -> new Browser().open(SpikeWebSocketConfig.ORIGIN, null)).hasMessageContaining("401");
	}

	@Test
	void 他のオリジンからは接続できない() throws Exception {
		Browser browser = login();
		assertThatThrownBy(() -> browser.open("https://evil.example", browser.cookies.get("XSRF-TOKEN")))
				.hasMessageContaining("403");
	}

	@Test
	void CSRFトークンが違うCONNECTは断る() throws Exception {
		Browser browser = login();
		assertThatThrownBy(() -> browser.open(SpikeWebSocketConfig.ORIGIN, null)).isInstanceOf(Exception.class);
		assertThatThrownBy(() -> browser.open(SpikeWebSocketConfig.ORIGIN, "wrong")).isInstanceOf(Exception.class);
		assertThat(browser.open().session.isConnected()).isTrue();
	}

	@ParameterizedTest
	@ValueSource(strings = { "/topic/channels/999999", "/topic/**", "/topic/channels/*", "/topic/channels/{id}",
			"/topic/channels/01", "/queue/dm" })
	void 参加していないチャンネルや広い宛先は購読できない(String destination) throws Exception {
		Browser browser = login();
		Tab tab = browser.open();
		tab.subscribe(destination);
		await("ERROR で断る " + destination, tab::closed);
	}

	@Test
	void long型に収まらない番号は形の確認で断る() {
		assertThat(SubscriptionGuard.CHANNEL.matcher("/topic/channels/999999999999999999").matches()).isTrue();
		assertThat(SubscriptionGuard.CHANNEL.matcher("/topic/channels/9999999999999999999").matches()).isFalse();
	}

	@Test
	void 画面からのSENDは断り他の人に届かない() throws Exception {
		Browser member = login();
		Browser sender = login();
		membership.add(channel, member.userId);
		Tab listener = subscribed(member);
		Tab tab = sender.open();
		tab.session.send("/topic/channels/" + channel, "forged");
		await("SEND を断る", tab::closed);
		sleep(300);
		assertThat(listener.received).doesNotContain("forged");
	}

	@Test
	void キックするとタブが2つとも切れて届かない() throws Exception {
		Browser browser = login();
		membership.add(channel, browser.userId);
		Tab first = subscribed(browser);
		Tab second = subscribed(browser);
		membership.remove(channel, browser.userId);
		registry.closeByUser(browser.userId);
		await("2 つとも切れる", () -> first.closed() && second.closed());
		publishSecret();
		assertThat(first.received).doesNotContain("secret");
		assertThat(second.received).doesNotContain("secret");
	}

	@Test
	void 切る処理が漏れても届ける直前の確認で届かない() throws Exception {
		Browser browser = login();
		membership.add(channel, browser.userId);
		Tab tab = subscribed(browser);
		membership.remove(channel, browser.userId);
		publishSecret();
		assertThat(tab.received).doesNotContain("secret");
		await("接続も切る", tab::closed);
	}

	@Test
	void 届ける直前の確認が無くても接続を切れば届かない() throws Exception {
		Browser browser = login();
		membership.add(channel, browser.userId);
		Tab tab = subscribed(browser);
		deliveryGuard.enabled = false;
		membership.remove(channel, browser.userId);
		registry.closeByUser(browser.userId);
		await("切れる", tab::closed);
		publishSecret();
		assertThat(tab.received).doesNotContain("secret");
	}

	@Test
	void ログアウトすると接続が切れる() throws Exception {
		Browser browser = login();
		membership.add(channel, browser.userId);
		Tab tab = subscribed(browser);
		assertThat(browser.send("POST", "/api/auth/logout", null)).isEqualTo(204);
		await("切れる", tab::closed);
	}

	@Test
	void ログインのセッションが期限切れになると接続が切れる() throws Exception {
		Sessions.CREATED.clear();
		Browser browser = login();
		membership.add(channel, browser.userId);
		Tab tab = subscribed(browser);
		Sessions.CREATED.forEach(session -> {
			try {
				session.setMaxInactiveInterval(1);
			}
			catch (IllegalStateException e) {
				// ログインの入れ替えなどで終わっているもの
			}
		});
		await("期限切れで切れる", tab::closed, Duration.ofSeconds(30));
	}

	@Test
	void セッション番号が変わった後のログアウトでも古い接続が切れる() throws Exception {
		Browser browser = login();
		membership.add(channel, browser.userId);
		Tab tab = subscribed(browser);
		String before = browser.cookies.get("JSESSIONID");
		String loginId = jdbc.queryForObject("SELECT login_id FROM users WHERE id = ?", String.class, browser.userId);
		assertThat(browser.send("POST", "/api/auth/login",
				"{\"loginId\":\"" + loginId + "\",\"password\":\"" + PASSWORD + "\"}")).isEqualTo(200);
		assertThat(browser.cookies.get("JSESSIONID")).isNotEqualTo(before);
		browser.send("GET", "/api/me", null);
		assertThat(browser.send("POST", "/api/auth/logout", null)).isEqualTo(204);
		await("切れる", tab::closed);
	}

	@Test
	void 三十の接続に百通を順番どおりに届けて時間を測る() throws Exception {
		Browser browser = login();
		membership.add(channel, browser.userId);
		List<Tab> targets = new ArrayList<>();
		for (int i = 0; i < 30; i++) {
			Tab tab = browser.open();
			tab.subscribe("/topic/channels/" + channel);
			targets.add(tab);
		}
		ready(targets.toArray(Tab[]::new));
		deliveryGuard.checkNanos.clear();
		IntStream.range(0, 100).forEach(
				i -> broker.convertAndSend("/topic/channels/" + channel, i + ":" + System.nanoTime()));
		await("100 通", () -> targets.stream().allMatch(t -> t.latencyNanos.size() == 100), Duration.ofSeconds(30));
		List<String> expected = IntStream.range(0, 100).mapToObj(Integer::toString).toList();
		targets.forEach(t -> assertThat(t.received.stream().filter(m -> !m.equals("probe")).toList())
				.isEqualTo(expected));

		double delivery = percentile95(targets.stream().flatMap(t -> t.latencyNanos.stream()).toList());
		double check = percentile95(List.copyOf(deliveryGuard.checkNanos));
		System.out.printf("SPIKE 届くまで p95=%.1fms / 直前の確認 p95=%.2fms（%d 回）%n", delivery, check,
				deliveryGuard.checkNanos.size());
		assertThat(delivery).isLessThan(500);
	}

	private static double percentile95(List<Long> nanos) {
		List<Long> sorted = nanos.stream().sorted().toList();
		return sorted.get((int) Math.ceil(sorted.size() * 0.95) - 1) / 1_000_000.0;
	}
}
