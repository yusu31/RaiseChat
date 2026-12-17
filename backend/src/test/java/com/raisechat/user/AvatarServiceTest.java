package com.raisechat.user;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.raisechat.storage.StorageService;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.transaction.support.TransactionTemplate;

class AvatarServiceTest {

	@Test
	void DBに書けなければ保存したファイルを消す() {
		var storage = mock(StorageService.class);
		var transaction = mock(TransactionTemplate.class);
		when(transaction.execute(any())).thenThrow(new IllegalStateException("DB"));
		var service = new AvatarService(mock(UserMapper.class), storage, transaction);

		assertThatThrownBy(() -> service.replace(1, "a.gif", "GIF89a".getBytes()))
				.isInstanceOf(IllegalStateException.class);

		var saved = ArgumentCaptor.forClass(UUID.class);
		verify(storage).save(saved.capture(), any());
		verify(storage).delete(saved.getValue());
	}
}
