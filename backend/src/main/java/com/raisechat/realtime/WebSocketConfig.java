package com.raisechat.realtime;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.Message;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;
import org.springframework.security.authorization.AuthorizationManager;
import org.springframework.security.config.annotation.web.socket.EnableWebSocketSecurity;
import org.springframework.security.messaging.access.intercept.MessageMatcherDelegatingAuthorizationManager;
import org.springframework.security.messaging.web.csrf.CsrfChannelInterceptor;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketTransportRegistration;

/**
 * design.md §4.2 と ADR-0009・ADR-0011 の接続の設定。
 * ログアウトと期限切れで接続を切る処理は書いていない（Tomcat が切る。試験で確かめる）
 */
@Configuration
@EnableWebSocketMessageBroker
@EnableWebSocketSecurity
class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

	private final ConnectionRegistry connections;
	private final SubscriptionGuard subscriptionGuard;
	private final DeliveryGuard deliveryGuard;
	private final String allowedOrigin;

	WebSocketConfig(ConnectionRegistry connections, SubscriptionGuard subscriptionGuard, DeliveryGuard deliveryGuard,
			@Value("${raisechat.websocket.allowed-origin:http://localhost:5173}") String allowedOrigin) {
		this.connections = connections;
		this.subscriptionGuard = subscriptionGuard;
		this.deliveryGuard = deliveryGuard;
		this.allowedOrigin = allowedOrigin;
	}

	@Bean
	AuthorizationManager<Message<?>> messageAuthorizationManager() {
		return MessageMatcherDelegatingAuthorizationManager.builder().anyMessage().authenticated().build();
	}

	/**
	 * CONNECT の CSRF の確認。既定はマスクしたトークンを求めるので、Cookie の値をそのまま送る
	 * この画面（csrf.spa()）では接続が全部断られる。名前を csrfChannelInterceptor にすると差し替わる
	 */
	@Bean
	ChannelInterceptor csrfChannelInterceptor() {
		return new CsrfChannelInterceptor();
	}

	@Override
	public void configureMessageBroker(MessageBrokerRegistry broker) {
		ThreadPoolTaskScheduler heartbeat = new ThreadPoolTaskScheduler();
		heartbeat.setThreadNamePrefix("ws-heartbeat-");
		heartbeat.initialize();
		broker.enableSimpleBroker("/topic", "/queue")
				.setTaskScheduler(heartbeat)
				.setHeartbeatValue(new long[] { 10_000, 10_000 });
		// これが無いと、続けて配った通知が画面に順番どおり届かない
		broker.setPreservePublishOrder(true);
		// 購読の受け付け済みの返事（ReadyController）と入力中（TypingController）の宛先
		broker.setApplicationDestinationPrefixes("/app");
	}

	@Override
	public void registerStompEndpoints(StompEndpointRegistry endpoints) {
		endpoints.addEndpoint("/ws").setAllowedOrigins(allowedOrigin);
	}

	@Override
	public void configureWebSocketTransport(WebSocketTransportRegistration transport) {
		transport.addDecoratorFactory(connections::decorate);
	}

	@Override
	public void configureClientInboundChannel(ChannelRegistration inbound) {
		inbound.interceptors(subscriptionGuard);
		// 受け取った物の処理（ブローカーへの購読の登録・/app/ready の返事）を 1 本の列で、来た順に行う。
		// これで /app/ready の返事が届いたときには、同じ接続でその前に送った購読が登録済みになる（#112・design.md §4.2）。
		// 確認（CSRF・SubscriptionGuard）は受け取ったスレッドで先に走るので、断ったときは今までどおり ERROR が返る。
		// setPreserveReceiveOrder は使わない: 確認の例外が Spring の中でログに書かれるだけになり、画面が返事を待ち続けた。
		// 受け取るのは CONNECT と購読と間引いた入力中だけ（書き込みは REST）で、少人数の規模なので 1 本で足りる
		inbound.taskExecutor().corePoolSize(1).maxPoolSize(1);
	}

	@Override
	public void configureClientOutboundChannel(ChannelRegistration outbound) {
		outbound.interceptors(deliveryGuard);
	}
}
