package com.raisechat.spike;

import static org.assertj.core.api.Assertions.assertThat;

import com.raisechat.PostgresTestConfig;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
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

/** Phase 6: 添付の大きさの上限と、中身の判定 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
		"spring.servlet.multipart.max-file-size=10MB", "spring.servlet.multipart.max-request-size=51MB",
		// これが無いと、大きすぎる送信は応答を返す前に接続が切れ、画面に 413 が届かない
		"server.tomcat.max-swallow-size=60MB" })
@Import({ PostgresTestConfig.class, AttachmentSpikeTest.Upload.class })
class AttachmentSpikeTest {

	private static final int MB = 1024 * 1024;

	@TestConfiguration(proxyBeanMethods = false)
	static class Upload {
		/** 上限だけを見るので、この試しの道はログイン無しで通す */
		@Bean
		@Order(0)
		SecurityFilterChain spikeChain(HttpSecurity http) throws Exception {
			return http.securityMatcher("/spike/**").authorizeHttpRequests(a -> a.anyRequest().permitAll())
					.csrf(csrf -> csrf.disable()).build();
		}

		@Bean
		UploadController uploadController() {
			return new UploadController();
		}
	}

	@RestController
	static class UploadController {
		@PostMapping("/spike/upload")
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
		var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/spike/upload"))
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

	private static byte[] zip(String entry) throws IOException {
		var bytes = new ByteArrayOutputStream();
		try (var zip = new ZipOutputStream(bytes)) {
			zip.putNextEntry(new ZipEntry(entry));
			zip.write('x');
		}
		return bytes.toByteArray();
	}

	@ParameterizedTest
	@CsvSource({ "a.png, png, image/png", "a.PNG, png, image/png", "a.pdf, pdf, application/pdf",
			"a.png, pdf, ''", "a.pdf, html, ''", "a.txt, text, text/plain", "a.txt, html, ''", "a.txt, png, ''",
			"a.html, html, ''", "png, png, ''", "a.svg, html, ''", "a.zip, docx, ''", "a.docx, zip, ''",
			"a.docx, docx, application/vnd.openxmlformats-officedocument.wordprocessingml.document" })
	void 拡張子と中身の両方が合うものだけ通す(String name, String kind, String expected) throws IOException {
		byte[] content = switch (kind) {
			case "png" -> new byte[] { (byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0 };
			case "pdf" -> "%PDF-1.7".getBytes(StandardCharsets.US_ASCII);
			case "html" -> "<html><script>alert(1)</script>".getBytes(StandardCharsets.US_ASCII);
			case "docx" -> zip("word/document.xml");
			case "zip" -> zip("evil.exe");
			default -> "こんにちは".getBytes(StandardCharsets.UTF_8);
		};
		assertThat(AttachmentSniffer.detect(name, content).orElse("")).isEqualTo(expected);
	}
}
