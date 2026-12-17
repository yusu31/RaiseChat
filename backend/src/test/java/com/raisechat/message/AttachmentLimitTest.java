package com.raisechat.message;

import static org.assertj.core.api.Assertions.assertThat;

import com.raisechat.PostgresTestConfig;
import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.core.annotation.Order;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/** 添付の大きさの上限。本番の application の設定値を確かめる（ADR-0011） */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import({ PostgresTestConfig.class, AttachmentLimitTest.Upload.class })
class AttachmentLimitTest {

	private static final int MB = 1024 * 1024;

	@TestConfiguration(proxyBeanMethods = false)
	static class Upload {
		/** 上限だけを見るので、この試しの道はログイン無しで通す */
		@Bean
		@Order(0)
		SecurityFilterChain limitTestChain(HttpSecurity http) throws Exception {
			return http.securityMatcher("/limit-test/**").authorizeHttpRequests(a -> a.anyRequest().permitAll())
					.csrf(csrf -> csrf.disable()).build();
		}

		@Bean
		UploadController uploadController() {
			return new UploadController();
		}
	}

	@RestController
	static class UploadController {
		@PostMapping("/limit-test/upload")
		String upload(@RequestPart("files") MultipartFile[] files) {
			return Integer.toString(files.length);
		}
	}

	@LocalServerPort
	int port;

	private final HttpClient http = HttpClient.newHttpClient();

	private int upload(int... sizes) throws Exception {
		var body = new ByteArrayOutputStream();
		for (int size : sizes) {
			body.write(("--b\r\nContent-Disposition: form-data; name=\"files\"; filename=\"a.bin\"\r\n\r\n")
					.getBytes(StandardCharsets.US_ASCII));
			body.write(new byte[size]);
			body.write("\r\n".getBytes(StandardCharsets.US_ASCII));
		}
		body.write("--b--\r\n".getBytes(StandardCharsets.US_ASCII));
		var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/limit-test/upload"))
				.header("Content-Type", "multipart/form-data; boundary=b")
				.POST(HttpRequest.BodyPublishers.ofByteArray(body.toByteArray())).build();
		return http.send(request, HttpResponse.BodyHandlers.ofString()).statusCode();
	}

	@Test
	void ちょうど10MBは受け付ける() throws Exception {
		assertThat(upload(10 * MB)).isEqualTo(200);
	}

	@Test
	void 十MBを1バイト超えると413() throws Exception {
		assertThat(upload(10 * MB + 1)).isEqualTo(413);
	}

	@Test
	void 大きく超えても413が返る() throws Exception {
		assertThat(upload(30 * MB)).isEqualTo(413);
	}

	@Test
	void 十MBを5つは受け付ける() throws Exception {
		assertThat(upload(10 * MB, 10 * MB, 10 * MB, 10 * MB, 10 * MB)).isEqualTo(200);
	}

	@Test
	void 全体が51MBを超えると413() throws Exception {
		assertThat(upload(10 * MB, 10 * MB, 10 * MB, 10 * MB, 10 * MB, 2 * MB)).isEqualTo(413);
	}
}
