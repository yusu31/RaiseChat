package com.raisechat.realtime;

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
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Queue;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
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
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageHandler;
import org.springframework.messaging.converter.SimpleMessageConverter;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessageType;
import org.springframework.messaging.simp.broker.SimpleBrokerMessageHandler;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.support.ExecutorChannelInterceptor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.stomp.StompFrameHandler;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSession;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;
import org.springframework.web.socket.messaging.WebSocketStompClient;

/** 本番の接続の設定で、REST の書き込みから画面に届くまでを確かめる（design.md §4.2・ADR-0009） */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
		properties = { "server.tomcat.background-processor-delay=1s", "raisechat.presence.offline-after=1s" })
@Import({ PostgresTestConfig.class, RealtimeTest.Sessions.class, RealtimeTest.SlowBroker.class })
class RealtimeTest {

	private static final String ORIGIN = "http://localhost:5173";
	private static final String PASSWORD = "court-sample-2026!";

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

	/**
	 * ブローカーがチャンネルの購読を登録する処理を遅らせ、登録の前に配られる隙間を広げる（#112）。
	 * 受け取った物を 1 本の列で処理していれば、/app/ready の返事はこの登録の後になる
	 */
	@TestConfiguration(proxyBeanMethods = false)
	static class SlowBroker implements WebSocketMessageBrokerConfigurer {
		@Override
		public void configureClientInboundChannel(ChannelRegistration inbound) {
			inbound.interceptors(new ExecutorChannelInterceptor() {
				@Override
				public Message<?> beforeHandle(Message<?> message, MessageChannel channel, MessageHandler handler) {
					var headers = SimpMessageHeaderAccessor.wrap(message);
					if (handler instanceof SimpleBrokerMessageHandler && headers.getMessageType() == SimpMessageType.SUBSCRIBE
							&& Destinations.channelId(headers.getDestination()) != null) {
						try {
							Thread.sleep(300);
						}
						catch (InterruptedException e) {
							Thread.currentThread().interrupt();
						}
					}
					return message;
				}
			});
		}
	}

	@LocalServerPort
	int port;

	@Autowired
	SimpMessagingTemplate broker;

	@Autowired
	JdbcTemplate jdbc;

	private final HttpClient http = HttpClient.newHttpClient();
	private final ThreadPoolTaskScheduler scheduler = new ThreadPoolTaskScheduler();
	private final List<Tab> tabs = new ArrayList<>();
	private long workspace;
	private long channel;
	private int users;

	@BeforeEach
	void setUp() {
		scheduler.initialize();
		clean();
		long creator = jdbc.queryForObject("""
				INSERT INTO users (login_id, password_hash, display_name) VALUES ('nobody', 'x', 'n') RETURNING id""",
				Long.class);
		workspace = jdbc.queryForObject("INSERT INTO workspaces (name, owner_id) VALUES ('w', ?) RETURNING id",
				Long.class, creator);
		channel = jdbc.queryForObject("""
				INSERT INTO channels (workspace_id, kind, name, created_by) VALUES (?, 'PRIVATE', 'c', ?)
				RETURNING id""", Long.class, workspace, creator);
	}

	@AfterEach
	void tearDown() {
		tabs.forEach(Tab::disconnect);
		scheduler.shutdown();
		clean();
	}

	private void clean() {
		for (String table : List.of("reactions", "mentions", "messages", "channel_members", "channels", "workspace_members", "workspaces",
				"users")) {
			jdbc.update("DELETE FROM " + table);
		}
	}

	/** 画面と同じように Cookie と CSRF トークンを持つ、登録してログインした利用者 */
	private class Browser {
		final Map<String, String> cookies = new HashMap<>();
		final String loginId = "rt_" + (++users) + "_" + System.nanoTime() % 100_000;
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

		String members() throws Exception {
			var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/workspaces/" + workspace + "/members"))
					.header("Cookie", cookieHeader()).build();
			return http.send(request, HttpResponse.BodyHandlers.ofString()).body();
		}

		String credentials() {
			return "{\"loginId\":\"" + loginId + "\",\"password\":\"" + PASSWORD + "\"}";
		}

		String cookieHeader() {
			return cookies.entrySet().stream().map(c -> c.getKey() + "=" + c.getValue())
					.collect(Collectors.joining("; "));
		}

		Tab open(String... destinations) throws Exception {
			return openWith(ORIGIN, cookies.get("XSRF-TOKEN"), destinations);
		}

		Tab openWith(String origin, String csrfToken, String... destinations) throws Exception {
			var client = new WebSocketStompClient(new StandardWebSocketClient());
			client.setMessageConverter(new SimpleMessageConverter());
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
			tab.session = client.connectAsync("ws://localhost:" + port + "/ws", handshake, connect, tab)
					.get(5, TimeUnit.SECONDS);
			tabs.add(tab);
			for (String destination : destinations) {
				tab.subscribe(destination);
			}
			return tab;
		}
	}

	private Browser login() throws Exception {
		var browser = new Browser();
		browser.send("GET", "/api/me", null);
		assertThat(browser.send("POST", "/api/auth/register", browser.credentials())).isEqualTo(201);
		assertThat(browser.send("POST", "/api/auth/login", browser.credentials())).isEqualTo(200);
		browser.send("GET", "/api/me", null);
		browser.userId = jdbc.queryForObject("SELECT id FROM users WHERE login_id = ?", Long.class, browser.loginId);
		return browser;
	}

	/** ワークスペースのオーナーで、チャンネルの参加者 */
	private Browser owner() throws Exception {
		Browser browser = member();
		jdbc.update("UPDATE workspaces SET owner_id = ? WHERE id = ?", browser.userId, workspace);
		return browser;
	}

	/** チャンネルの参加者 */
	private Browser member() throws Exception {
		Browser browser = outsideChannel();
		jdbc.update("INSERT INTO channel_members (channel_id, user_id) VALUES (?, ?)", channel, browser.userId);
		return browser;
	}

	private Browser outsideChannel() throws Exception {
		Browser browser = login();
		jdbc.update("INSERT INTO workspace_members (workspace_id, user_id) VALUES (?, ?)", workspace, browser.userId);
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
					return byte[].class;
				}

				@Override
				public void handleFrame(StompHeaders headers, Object payload) {
					String text = new String((byte[]) payload, StandardCharsets.UTF_8);
					// 「番号:送った時刻」の形は、かかった時間を控えて番号だけ残す
					String[] parts = text.split(":");
					if (!text.startsWith("{") && parts.length == 2) {
						latencyNanos.add(System.nanoTime() - Long.parseLong(parts[1]));
						text = parts[0];
					}
					received.add(text);
				}
			});
		}

		/** 目印を除いた通知 */
		List<String> events() {
			return received.stream().filter(m -> m.startsWith("{") && !m.contains("PRESENCE_CHANGED")).toList();
		}

		/** その人の在席の知らせ（オンラインなら true）を届いた順に */
		List<Boolean> presenceOf(Browser browser) {
			return received.stream().filter(m -> m.contains("PRESENCE_CHANGED") && m.contains("\"" + browser.loginId + "\""))
					.map(m -> m.contains("\"online\":true")).toList();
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

	private String topic() {
		return "/topic/channels/" + channel;
	}

	/** 購読がサーバーに登録されるまで、目印を送り続ける */
	private void ready(Tab... targets) throws InterruptedException {
		long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(5);
		while (!List.of(targets).stream().allMatch(t -> t.received.contains("probe"))) {
			assertThat(System.nanoTime()).as("購読の登録").isLessThan(deadline);
			broker.convertAndSend(topic(), "probe");
			Thread.sleep(50);
		}
	}

	private Tab subscribed(Browser browser) throws Exception {
		Tab tab = browser.open(topic());
		ready(tab);
		return tab;
	}

	private void publishSecret() throws InterruptedException {
		broker.convertAndSend(topic(), "secret");
		Thread.sleep(500);
	}

	@Test
	void ログインしていないと接続できない() {
		assertThatThrownBy(() -> new Browser().openWith(ORIGIN, null)).hasMessageContaining("401");
	}

	@Test
	void 他のオリジンとCSRFトークン違いは接続できない() throws Exception {
		Browser browser = login();
		assertThatThrownBy(() -> browser.openWith("https://evil.example", browser.cookies.get("XSRF-TOKEN")))
				.hasMessageContaining("403");
		// 断られたことが画面に返ること（待ちぼうけの時間切れでは、画面がつなぎ直さない。#112）
		assertThatThrownBy(() -> browser.openWith(ORIGIN, null)).isNotInstanceOf(TimeoutException.class);
		assertThatThrownBy(() -> browser.openWith(ORIGIN, "wrong")).isNotInstanceOf(TimeoutException.class);
		assertThat(browser.open().session.isConnected()).isTrue();
	}

	@ParameterizedTest
	@ValueSource(strings = { "/topic/channels/999999", "/topic/**", "/topic/channels/*", "/topic/channels/{id}",
			"/topic/channels/01", "/topic/channels/9999999999999999999", "/queue/dm", "/app/**", "/app/other",
			"/app/ready/1" })
	void 広い宛先や形の違う宛先は購読できない(String destination) throws Exception {
		Tab tab = member().open(destination);
		await("ERROR で断る " + destination, tab::closed);
	}

	@Test
	void 参加していないチャンネルは購読できない() throws Exception {
		Tab tab = outsideChannel().open(topic());
		await("ERROR で断る", tab::closed);
	}

	/** 参加の直後に届いた 1 通を取りこぼさない（#112）。目印を送り続けずに、返事の直後の 1 通で確かめる */
	@Test
	void 受け付け済みの返事が来たときには前の購読が登録されている() throws Exception {
		Browser browser = member();
		for (int i = 0; i < 5; i++) {
			Tab tab = browser.open(topic(), "/app/ready");
			String first = "first-" + i;
			await("受け付け済みの返事 " + i, () -> tab.received.contains("ready"));
			broker.convertAndSend(topic(), first);
			await("返事の後の 1 通目 " + i, () -> tab.received.contains(first));
			tab.disconnect();
		}
	}

	/** 画面と同じ順番（個人あて → 返事 → チャンネル → 返事）で購読しても、そのあとの投稿が届く */
	@Test
	void 画面と同じ順番で購読したあとも投稿と返信の数が届く() throws Exception {
		Browser author = member();
		Tab tab = member().open("/user/queue/notifications", "/user/queue/dm", "/app/ready");
		await("つないだ直後の返事", () -> tab.received.contains("ready"));
		tab.received.clear();
		tab.subscribe(topic());
		tab.subscribe("/app/ready");
		await("購読の返事", () -> tab.received.contains("ready"));
		assertThat(author.send("POST", "/api/channels/" + channel + "/messages", "{\"body\":\"hello\"}"))
				.isEqualTo(201);
		long id = jdbc.queryForObject("SELECT id FROM messages", Long.class);
		assertThat(author.send("POST", "/api/channels/" + channel + "/messages",
				"{\"body\":\"reply\",\"parentId\":" + id + "}")).isEqualTo(201);
		await("投稿と返信の数", () -> tab.events().stream().anyMatch(e -> e.contains("REPLY_COUNT_CHANGED")));
	}

	@Test
	void 画面からのSENDは断り他の人に届かない() throws Exception {
		Tab listener = subscribed(member());
		Tab sender = member().open();
		sender.session.send(topic(), "forged".getBytes(StandardCharsets.UTF_8));
		await("SEND を断る", sender::closed);
		Thread.sleep(300);
		assertThat(listener.received).doesNotContain("forged");
	}

	private static String typing(long channelId) {
		return "/app/channels/" + channelId + "/typing";
	}

	/** ほかの SEND は今までどおり断る（ADR-0015） */
	@ParameterizedTest
	@ValueSource(strings = { "/app/ready", "/app/channels/1", "/app/channels/01/typing", "/app/channels/*/typing",
			"/app/channels/1/typing/x", "/user/queue/dm", "/queue/dm" })
	void 入力中でない宛先へのSENDは断る(String destination) throws Exception {
		Tab sender = member().open();
		sender.session.send(destination, new byte[0]);
		await("断る " + destination, sender::closed);
	}

	/** AC-61・AC-63・AC-64 */
	@Test
	void 入力中は参加者にだけ届き書きかけの文も保存も無い() throws Exception {
		Browser writer = member();
		Tab listener = subscribed(member());
		Browser outside = outsideChannel();
		Tab outsideTab = outside.open("/user/queue/notifications", "/user/queue/dm");
		Tab sender = writer.open();
		sender.session.send(typing(channel), "書きかけの文".getBytes(StandardCharsets.UTF_8));
		await("届く", () -> listener.events().size() == 1);
		assertThat(listener.events().get(0)).contains("\"type\":\"TYPING\"", "\"channelId\":" + channel, writer.loginId)
				.doesNotContain("書きかけ");

		// 参加していない人の分は捨てる。接続は切らない（退出した直後の 1 通で切れないように）
		outsideTab.session.send(typing(channel), new byte[0]);
		// すぐの 2 通目は間引く
		sender.session.send(typing(channel), new byte[0]);
		Thread.sleep(500);
		assertThat(listener.events()).hasSize(1);
		assertThat(outsideTab.events()).isEmpty();
		assertThat(outsideTab.closed()).isFalse();
		assertThat(sender.closed()).isFalse();
		assertThat(jdbc.queryForObject("SELECT count(*) FROM messages", Long.class)).isZero();
	}

	@Test
	void DMの入力中は相手にだけ届き相手が退出したら配らない() throws Exception {
		Browser owner = owner();
		Browser sender = outsideChannel();
		Browser partner = outsideChannel();
		assertThat(sender.send("POST", "/api/workspaces/" + workspace + "/dms",
				"{\"loginId\":\"" + partner.loginId + "\"}")).isEqualTo(201);
		long dm = jdbc.queryForObject("SELECT id FROM channels WHERE kind = 'DM'", Long.class);
		Tab mine = sender.open("/user/queue/dm", "/app/ready");
		Tab theirs = partner.open("/user/queue/dm", "/app/ready");
		Tab other = owner.open("/user/queue/dm", "/app/ready");
		await("購読", () -> List.of(mine, theirs, other).stream().allMatch(t -> t.received.contains("ready")));

		// 当事者でないオーナーの分は捨てる
		other.session.send(typing(dm), new byte[0]);
		mine.session.send(typing(dm), new byte[0]);
		await("相手に届く", () -> theirs.events().size() == 1);
		assertThat(theirs.events().get(0)).contains("TYPING", sender.loginId);
		Thread.sleep(300);
		assertThat(theirs.events()).hasSize(1);
		assertThat(mine.events()).isEmpty();
		assertThat(other.events()).isEmpty();

		jdbc.update("DELETE FROM workspace_members WHERE user_id = ?", partner.userId);
		Thread.sleep(2000);
		mine.session.send(typing(dm), new byte[0]);
		Thread.sleep(500);
		assertThat(theirs.events()).hasSize(1);
	}

	@Test
	void 投稿と編集と削除が参加者に届き削除は本文を載せない() throws Exception {
		Browser author = member();
		Tab listener = subscribed(member());
		Tab silent = outsideChannel().open("/user/queue/notifications");

		assertThat(author.send("POST", "/api/channels/" + channel + "/messages", "{\"body\":\"hello\"}"))
				.isEqualTo(201);
		long id = jdbc.queryForObject("SELECT id FROM messages", Long.class);
		assertThat(author.send("PATCH", "/api/messages/" + id, "{\"body\":\"changed\"}")).isEqualTo(200);
		assertThat(author.send("DELETE", "/api/messages/" + id, null)).isEqualTo(204);

		await("3 通", () -> listener.events().size() == 3);
		assertThat(listener.events().get(0)).contains("MESSAGE_CREATED", "hello");
		assertThat(listener.events().get(1)).contains("MESSAGE_UPDATED", "changed");
		assertThat(listener.events().get(2)).contains("MESSAGE_DELETED").doesNotContain("changed", "hello");
		assertThat(silent.events()).isEmpty();
	}

	@Test
	void 返信とリアクションの変化が参加者に届く() throws Exception {
		Browser author = member();
		Tab listener = subscribed(member());
		assertThat(author.send("POST", "/api/channels/" + channel + "/messages", "{\"body\":\"親\"}"))
				.isEqualTo(201);
		long parent = jdbc.queryForObject("SELECT id FROM messages", Long.class);
		assertThat(author.send("POST", "/api/channels/" + channel + "/messages",
				"{\"body\":\"子\",\"parentId\":" + parent + "}")).isEqualTo(201);
		assertThat(author.send("PUT", "/api/messages/" + parent + "/reactions/%F0%9F%91%8D", null)).isEqualTo(204);

		await("4 通", () -> listener.events().size() == 4);
		assertThat(listener.events().get(1)).contains("MESSAGE_CREATED", "\"parentId\":" + parent);
		assertThat(listener.events().get(2)).contains("REPLY_COUNT_CHANGED", "\"replyCount\":1");
		assertThat(listener.events().get(3)).contains("REACTIONS_CHANGED", "👍", author.loginId);
	}

	@Test
	void DMは当事者の本人あてにだけ届き相手の退出で知らせる() throws Exception {
		Browser owner = owner();
		Browser sender = outsideChannel();
		Browser partner = outsideChannel();
		Tab mine = sender.open("/user/queue/dm", "/user/queue/notifications");
		Tab theirs = partner.open("/user/queue/dm");
		Tab other = owner.open("/user/queue/dm");
		Thread.sleep(500);
		assertThat(sender.send("POST", "/api/workspaces/" + workspace + "/dms",
				"{\"loginId\":\"" + partner.loginId + "\"}")).isEqualTo(201);
		long dm = jdbc.queryForObject("SELECT id FROM channels WHERE kind = 'DM'", Long.class);
		assertThat(sender.send("POST", "/api/channels/" + dm + "/messages", "{\"body\":\"内緒\"}")).isEqualTo(201);

		await("2 人に届く", () -> mine.events().stream().anyMatch(m -> m.contains("MESSAGE_CREATED"))
				&& theirs.events().stream().anyMatch(m -> m.contains("MESSAGE_CREATED")));
		assertThat(other.received).isEmpty();
		// DM の番号は、当事者でもチャンネルの宛先では購読できない
		Tab topic = sender.open("/topic/channels/" + dm);
		await("断る", topic::closed);

		assertThat(owner.send("DELETE", "/api/workspaces/" + workspace + "/members/" + partner.loginId, null))
				.isEqualTo(204);
		await("残った側に知らせる",
				() -> mine.events().stream().anyMatch(m -> m.contains("MEMBERSHIP_CHANGED")));
	}

	@Test
	void メンションは本人にだけ知らせて本文は載せず直して増えた分も知らせる() throws Exception {
		Browser author = member();
		Browser target = member();
		Tab mine = target.open("/user/queue/notifications");
		Tab other = member().open("/user/queue/notifications");
		Thread.sleep(500);
		assertThat(author.send("POST", "/api/channels/" + channel + "/messages",
				"{\"body\":\"@" + target.loginId + " 内緒の話\"}")).isEqualTo(201);
		await("通知", () -> mine.events().size() == 1);
		assertThat(mine.events().get(0)).contains("MENTIONED", "\"from\":", "\"channelName\":\"c\"")
				.doesNotContain("内緒の話");
		long id = jdbc.queryForObject("SELECT id FROM messages", Long.class);
		// 同じ相手のままの直しは、もう一度知らせない
		assertThat(author.send("PATCH", "/api/messages/" + id, "{\"body\":\"@" + target.loginId + " 直した\"}"))
				.isEqualTo(200);
		assertThat(author.send("PATCH", "/api/messages/" + id, "{\"body\":\"消した\"}")).isEqualTo(200);
		assertThat(author.send("PATCH", "/api/messages/" + id, "{\"body\":\"@" + target.loginId + "\"}"))
				.isEqualTo(200);
		await("増えた分", () -> mine.events().size() == 2);
		Thread.sleep(300);
		assertThat(mine.events()).hasSize(2);
		assertThat(other.events()).isEmpty();
	}

	/** AC-58〜AC-60。最後の 1 本が切れて、猶予（ここでは 1 秒）が過ぎてからオフライン */
	@Test
	void 在席は最初の接続と最後の切断で同じワークスペースの人にだけ届く() throws Exception {
		Browser target = outsideChannel();
		Tab colleague = outsideChannel().open("/user/queue/notifications", "/app/ready");
		Tab stranger = login().open("/user/queue/notifications", "/app/ready");
		await("購読", () -> colleague.received.contains("ready") && stranger.received.contains("ready"));

		Tab first = target.open();
		Tab second = target.open();
		await("オンライン", () -> colleague.presenceOf(target).equals(List.of(true)));
		assertThat(target.members()).contains("\"loginId\":\"" + target.loginId + "\"").contains("\"online\":true");

		first.disconnect();
		Thread.sleep(1500);
		assertThat(colleague.presenceOf(target)).as("1 つ残っていればオンラインのまま").containsExactly(true);

		second.disconnect();
		await("オフライン", () -> colleague.presenceOf(target).equals(List.of(true, false)));
		assertThat(stranger.received).containsExactly("ready");
	}

	@Test
	void 再読み込みですぐつなぎ直したときは在席を知らせない() throws Exception {
		Browser target = outsideChannel();
		Tab colleague = outsideChannel().open("/user/queue/notifications", "/app/ready");
		await("購読", () -> colleague.received.contains("ready"));
		Tab before = target.open();
		await("オンライン", () -> colleague.presenceOf(target).size() == 1);
		before.disconnect();
		Thread.sleep(300);
		target.open();
		Thread.sleep(1500);
		assertThat(colleague.presenceOf(target)).containsExactly(true);
	}

	@Test
	void 退出させられた人の在席はもう届かない() throws Exception {
		Browser owner = owner();
		Browser target = outsideChannel();
		Tab colleague = owner.open("/user/queue/notifications", "/app/ready");
		await("購読", () -> colleague.received.contains("ready"));
		target.open();
		await("オンライン", () -> colleague.presenceOf(target).size() == 1);
		assertThat(owner.send("DELETE", "/api/workspaces/" + workspace + "/members/" + target.loginId, null))
				.isEqualTo(204);
		Thread.sleep(2000);
		assertThat(colleague.presenceOf(target)).containsExactly(true);
	}

	@Test
	void 断られた書き込みは何も配らない() throws Exception {
		Tab listener = subscribed(member());
		assertThat(outsideChannel().send("POST", "/api/channels/" + channel + "/messages", "{\"body\":\"x\"}"))
				.isEqualTo(404);
		Thread.sleep(500);
		assertThat(listener.events()).isEmpty();
	}

	@Test
	void キックするとタブが2つとも切れて届かない() throws Exception {
		Browser owner = owner();
		Browser target = member();
		Tab first = subscribed(target);
		Tab second = subscribed(target);
		assertThat(owner.send("DELETE", "/api/workspaces/" + workspace + "/members/" + target.loginId, null))
				.isEqualTo(204);
		await("2 つとも切れる", () -> first.closed() && second.closed());
		publishSecret();
		assertThat(first.received).doesNotContain("secret");
		assertThat(second.received).doesNotContain("secret");
	}

	@Test
	void チャンネルを削除すると参加者の接続が切れる() throws Exception {
		Browser owner = owner();
		Tab tab = subscribed(member());
		assertThat(owner.send("DELETE", "/api/channels/" + channel, null)).isEqualTo(204);
		await("切れる", tab::closed);
	}

	@Test
	void 公開チャンネルを退出すると接続が切れる() throws Exception {
		jdbc.update("UPDATE channels SET kind = 'PUBLIC' WHERE id = ?", channel);
		Browser browser = member();
		Tab tab = subscribed(browser);
		assertThat(browser.send("DELETE", "/api/channels/" + channel + "/membership", null)).isEqualTo(204);
		await("切れる", tab::closed);
	}

	@Test
	void 招待されると本人にだけ知らせる() throws Exception {
		Browser owner = owner();
		Browser invited = outsideChannel();
		Tab tab = invited.open("/user/queue/notifications");
		Tab other = owner.open("/user/queue/notifications");
		Thread.sleep(500);
		assertThat(owner.send("POST", "/api/channels/" + channel + "/members",
				"{\"loginId\":\"" + invited.loginId + "\"}")).isEqualTo(201);
		await("通知", () -> tab.received.stream().anyMatch(m -> m.contains("MEMBERSHIP_CHANGED")));
		assertThat(other.events()).isEmpty();
	}

	@Test
	void 切る処理を通らない退出でも届ける直前の確認で届かない() throws Exception {
		Browser browser = member();
		Tab tab = subscribed(browser);
		jdbc.update("DELETE FROM channel_members WHERE user_id = ?", browser.userId);
		publishSecret();
		assertThat(tab.received).doesNotContain("secret");
		await("接続も切る", tab::closed);
	}

	@Test
	void ログアウトすると接続が切れる() throws Exception {
		Browser browser = member();
		Tab tab = subscribed(browser);
		assertThat(browser.send("POST", "/api/auth/logout", null)).isEqualTo(204);
		await("切れる", tab::closed);
	}

	@Test
	void ログインのセッションが期限切れになると接続が切れる() throws Exception {
		Sessions.CREATED.clear();
		Tab tab = subscribed(member());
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
		Browser browser = member();
		Tab tab = subscribed(browser);
		String before = browser.cookies.get("JSESSIONID");
		assertThat(browser.send("POST", "/api/auth/login", browser.credentials())).isEqualTo(200);
		assertThat(browser.cookies.get("JSESSIONID")).isNotEqualTo(before);
		browser.send("GET", "/api/me", null);
		assertThat(browser.send("POST", "/api/auth/logout", null)).isEqualTo(204);
		await("切れる", tab::closed);
	}

	@Test
	void 三十の接続に百通を順番どおりに届けて時間を測る() throws Exception {
		Browser browser = member();
		List<Tab> targets = new ArrayList<>();
		for (int i = 0; i < 30; i++) {
			targets.add(browser.open(topic()));
		}
		ready(targets.toArray(Tab[]::new));
		IntStream.range(0, 100).forEach(i -> broker.convertAndSend(topic(), i + ":" + System.nanoTime()));
		await("100 通", () -> targets.stream().allMatch(t -> t.latencyNanos.size() == 100), Duration.ofSeconds(30));
		List<String> expected = IntStream.range(0, 100).mapToObj(Integer::toString).toList();
		targets.forEach(t -> assertThat(t.received.stream().filter(m -> !m.equals("probe")).toList())
				.isEqualTo(expected));
		long[] nanos = targets.stream().flatMap(t -> t.latencyNanos.stream()).mapToLong(Long::longValue).sorted()
				.toArray();
		System.out.printf("届くまでの時間: 中央値 %d ms・95%% %d ms・最大 %d ms%n", nanos[nanos.length / 2] / 1_000_000,
				nanos[nanos.length * 95 / 100] / 1_000_000, nanos[nanos.length - 1] / 1_000_000);
	}
}
