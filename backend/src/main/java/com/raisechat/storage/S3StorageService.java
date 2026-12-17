package com.raisechat.storage;

import java.net.URI;
import java.time.Duration;
import java.util.Optional;
import java.util.UUID;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;

/** 非公開の S3 に置く（ADR-0005）。取得は参加者を確かめた後に、5 分の署名つき URL で渡す */
class S3StorageService implements StorageService {

	private static final Duration VALID = Duration.ofMinutes(5);

	private final S3Client s3;
	private final S3Presigner presigner;
	private final String bucket;

	S3StorageService(S3Client s3, S3Presigner presigner, String bucket) {
		this.s3 = s3;
		this.presigner = presigner;
		this.bucket = bucket;
	}

	@Override
	public void save(UUID key, byte[] content) {
		s3.putObject(PutObjectRequest.builder().bucket(bucket).key(key.toString()).build(),
				RequestBody.fromBytes(content));
	}

	@Override
	public Optional<byte[]> load(UUID key) {
		try {
			return Optional.of(s3.getObjectAsBytes(GetObjectRequest.builder().bucket(bucket).key(key.toString()).build())
					.asByteArray());
		}
		catch (NoSuchKeyException e) {
			return Optional.empty();
		}
	}

	@Override
	public void delete(UUID key) {
		s3.deleteObject(DeleteObjectRequest.builder().bucket(bucket).key(key.toString()).build());
	}

	@Override
	public Optional<URI> downloadUrl(UUID key, String contentType, String contentDisposition) {
		var signed = presigner.presignGetObject(presign -> presign.signatureDuration(VALID)
				.getObjectRequest(get -> get.bucket(bucket).key(key.toString())
						.responseContentType(contentType)
						.responseContentDisposition(contentDisposition)));
		return Optional.of(URI.create(signed.url().toString()));
	}
}
