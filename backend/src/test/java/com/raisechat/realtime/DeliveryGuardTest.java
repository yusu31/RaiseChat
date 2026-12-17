package com.raisechat.realtime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.raisechat.workspace.AccessPolicy;
import org.junit.jupiter.api.Test;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessageType;
import org.springframework.messaging.support.MessageBuilder;

/** 届ける直前の確認（ADR-0009 の B） */
class DeliveryGuardTest {

	private final AccessPolicy access = mock(AccessPolicy.class);
	private final ConnectionRegistry connections = mock(ConnectionRegistry.class);
	private final DeliveryGuard guard = new DeliveryGuard(access, connections);

	@Test
	void 利用者が引けない接続には配らず切る() {
		when(connections.userOf("unknown")).thenReturn(null);
		var headers = SimpMessageHeaderAccessor.create(SimpMessageType.MESSAGE);
		headers.setSessionId("unknown");
		headers.setDestination("/topic/channels/1");
		Message<byte[]> message = MessageBuilder.createMessage(new byte[0], headers.getMessageHeaders());

		assertThat(guard.preSend(message, mock(MessageChannel.class))).isNull();
		verify(connections).close("unknown");
		verifyNoInteractions(access);
	}
}
