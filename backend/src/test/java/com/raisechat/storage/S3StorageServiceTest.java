package com.raisechat.storage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.net.URI;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.ResponseBytes;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;

/** 本物の S3 には出ない。呼び出しの中身と、署名つき URL の中身を確かめる */
class S3StorageServiceTest {

	private static final UUID KEY = UUID.fromString("00000000-0000-0000-0000-000000000001");

	private final S3Client s3 = mock(S3Client.class);
	// 署名は通信をしない。鍵は試験用の文字
	private final S3Presigner presigner = S3Presigner.builder().region(Region.AP_NORTHEAST_1)
			.credentialsProvider(StaticCredentialsProvider.create(AwsBasicCredentials.create("test", "test")))
			.build();
	private final StorageService storage = new S3StorageService(s3, presigner, "files");

	@Test
	@SuppressWarnings("unchecked")
	void 保存と読み出しと削除は指定のバケットとキーで呼ぶ() {
		storage.save(KEY, new byte[] { 1, 2 });
		var put = ArgumentCaptor.forClass(PutObjectRequest.class);
		verify(s3).putObject(put.capture(), any(RequestBody.class));
		assertThat(put.getValue().bucket()).isEqualTo("files");
		assertThat(put.getValue().key()).isEqualTo(KEY.toString());

		ResponseBytes<?> found = ResponseBytes.fromByteArray(new Object(), new byte[] { 3 });
		when(s3.getObjectAsBytes(any(GetObjectRequest.class))).thenReturn((ResponseBytes) found);
		assertThat(storage.load(KEY)).hasValue(new byte[] { 3 });

		storage.delete(KEY);
		var deleted = ArgumentCaptor.forClass(DeleteObjectRequest.class);
		verify(s3).deleteObject(deleted.capture());
		assertThat(deleted.getValue().key()).isEqualTo(KEY.toString());
	}

	@Test
	void 無い物を読むと空() {
		when(s3.getObjectAsBytes(any(GetObjectRequest.class))).thenThrow(NoSuchKeyException.builder().build());
		assertThat(storage.load(KEY)).isEmpty();
	}

	@Test
	void 署名つきURLは5分で種類と扱いを指定する() {
		URI url = storage.downloadUrl(KEY, "application/pdf", "attachment").orElseThrow();
		assertThat(url.getPath()).endsWith(KEY.toString());
		assertThat(url.getRawQuery()).contains("X-Amz-Expires=300", "X-Amz-Signature=",
				"response-content-type=application%2Fpdf", "response-content-disposition=attachment");
	}
}
