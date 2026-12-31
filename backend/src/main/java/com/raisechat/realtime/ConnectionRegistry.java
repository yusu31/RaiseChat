package com.raisechat.realtime;

import java.io.IOException;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Predicate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.WebSocketHandlerDecorator;

/** 「接続 → 利用者」の対応表（ADR-0009 の A）。サーバーは 1 台の前提（ADR-0001） */
@Component
class ConnectionRegistry {

	private static final Logger log = LoggerFactory.getLogger(ConnectionRegistry.class);

	private final Map<String, WebSocketSession> connections = new ConcurrentHashMap<>();
	private final ApplicationEventPublisher events;

	ConnectionRegistry(ApplicationEventPublisher events) {
		this.events = events;
	}

	WebSocketHandler decorate(WebSocketHandler handler) {
		return new WebSocketHandlerDecorator(handler) {
			@Override
			public void afterConnectionEstablished(WebSocketSession session) throws Exception {
				connections.put(session.getId(), session);
				super.afterConnectionEstablished(session);
				tell(session, true);
			}

			@Override
			public void afterConnectionClosed(WebSocketSession session, CloseStatus status) throws Exception {
				connections.remove(session.getId());
				tell(session, false);
				super.afterConnectionClosed(session, status);
			}
		};
	}

	private void tell(WebSocketSession session, boolean open) {
		if (session.getPrincipal() != null) {
			events.publishEvent(new ConnectionEvent(Long.parseLong(session.getPrincipal().getName()), open));
		}
	}

	boolean isConnected(long userId) {
		return connections.values().stream().anyMatch(ownedBy(userId));
	}

	private static Predicate<WebSocketSession> ownedBy(long userId) {
		String name = Long.toString(userId);
		return s -> s.getPrincipal() != null && s.getPrincipal().getName().equals(name);
	}

	/** 利用者の番号。引けなければ null */
	Long userOf(String connectionId) {
		WebSocketSession session = connections.get(connectionId);
		return session == null || session.getPrincipal() == null ? null
				: Long.valueOf(session.getPrincipal().getName());
	}

	void closeByUser(long userId) {
		closeMatching(ownedBy(userId));
	}

	void close(String connectionId) {
		closeMatching(s -> s.getId().equals(connectionId));
	}

	private void closeMatching(Predicate<WebSocketSession> target) {
		connections.values().stream().filter(target).toList().forEach(session -> {
			connections.remove(session.getId());
			try {
				session.close(CloseStatus.POLICY_VIOLATION);
			}
			catch (IOException e) {
				log.error("WebSocket の接続を切れなかった connectionId={}", session.getId(), e);
			}
		});
	}
}
