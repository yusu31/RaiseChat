package com.raisechat.spike;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.jdbc.core.JdbcTemplate;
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
 * Phase 6 の技術スパイク: design.md §4.2 と ADR-0009 の接続の設定。
 * ログアウトと期限切れで接続を切る処理は書いていない（Tomcat が切る。StompSpikeTest で確かめる）
 */
@TestConfiguration(proxyBeanMethods = false)
@EnableWebSocketMessageBroker
@EnableWebSocketSecurity
class SpikeWebSocketConfig implements WebSocketMessageBrokerConfigurer {

	static final String ORIGIN = "http://localhost:5173";
	private final ConnectionRegistry registry = new ConnectionRegistry();
	private final Membership membership;
	private final SubscriptionGuard subscriptionGuard;
	private final DeliveryGuard deliveryGuard;

	SpikeWebSocketConfig(JdbcTemplate jdbc) {
		this.membership = new Membership(jdbc);
		this.subscriptionGuard = new SubscriptionGuard(membership);
		this.deliveryGuard = new DeliveryGuard(membership, registry);
	}

	@Bean
	ConnectionRegistry connectionRegistry() {
		return registry;
	}

	@Bean
	Membership membership() {
		return membership;
	}

	@Bean
	DeliveryGuard deliveryGuard() {
		return deliveryGuard;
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
	}

	@Override
	public void registerStompEndpoints(StompEndpointRegistry endpoints) {
		endpoints.addEndpoint("/ws").setAllowedOrigins(ORIGIN);
	}

	@Override
	public void configureWebSocketTransport(WebSocketTransportRegistration transport) {
		transport.addDecoratorFactory(registry::decorate);
	}

	@Override
	public void configureClientInboundChannel(ChannelRegistration inbound) {
		inbound.interceptors(subscriptionGuard);
	}

	@Override
	public void configureClientOutboundChannel(ChannelRegistration outbound) {
		outbound.interceptors(deliveryGuard);
	}
}
