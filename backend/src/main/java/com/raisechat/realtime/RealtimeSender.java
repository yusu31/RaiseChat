package com.raisechat.realtime;

import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

/** 書き込みが確定してから配る・切る。取り消された書き込みは、誰にも届かない */
@Component
class RealtimeSender {

	private final SimpMessagingTemplate broker;
	private final ConnectionRegistry connections;

	RealtimeSender(SimpMessagingTemplate broker, ConnectionRegistry connections) {
		this.broker = broker;
		this.connections = connections;
	}

	@TransactionalEventListener(fallbackExecution = true)
	void toChannel(ChannelEvent event) {
		broker.convertAndSend("/topic/channels/" + event.channelId(), event.payload());
	}

	@TransactionalEventListener(fallbackExecution = true)
	void toUser(UserEvent event) {
		broker.convertAndSendToUser(Long.toString(event.userId()), "/queue/notifications", event.payload());
	}

	@TransactionalEventListener(fallbackExecution = true)
	void toDm(DmEvent event) {
		broker.convertAndSendToUser(Long.toString(event.userId()), "/queue/dm", event.payload());
	}

	@TransactionalEventListener(fallbackExecution = true)
	void disconnect(DisconnectEvent event) {
		connections.closeByUser(event.userId());
	}
}
