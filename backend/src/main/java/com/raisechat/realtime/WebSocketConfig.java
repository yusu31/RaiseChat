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
	}

	@Override
	public void configureClientOutboundChannel(ChannelRegistration outbound) {
		outbound.interceptors(deliveryGuard);
	}
}
