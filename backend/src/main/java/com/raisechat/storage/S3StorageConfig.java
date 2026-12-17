package com.raisechat.storage;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;

/** 公開の置き場。リージョンは AWS_REGION、鍵はタスクのロールから SDK が取る（鍵を持たせない） */
@Configuration
@ConditionalOnProperty(name = "raisechat.storage.type", havingValue = "s3")
class S3StorageConfig {

	@Bean
	S3Client s3Client() {
		return S3Client.create();
	}

	@Bean
	S3Presigner s3Presigner() {
		return S3Presigner.create();
	}

	@Bean
	StorageService storageService(S3Client s3, S3Presigner presigner,
			@Value("${raisechat.storage.bucket}") String bucket) {
		return new S3StorageService(s3, presigner, bucket);
	}
}
