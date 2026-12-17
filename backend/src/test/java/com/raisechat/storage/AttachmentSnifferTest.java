package com.raisechat.storage;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** 添付の種類の判定（design.md §4.1 の許可の一覧） */
class AttachmentSnifferTest {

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
			"a.txt, latenul, ''", "a.html, html, ''", "png, png, ''", "a.svg, html, ''", "a.zip, docx, ''",
			"a.docx, zip, ''",
			"a.docx, docx, application/vnd.openxmlformats-officedocument.wordprocessingml.document" })
	void 拡張子と中身の両方が合うものだけ通す(String name, String kind, String expected) throws IOException {
		byte[] content = switch (kind) {
			case "png" -> new byte[] { (byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0 };
			case "pdf" -> "%PDF-1.7".getBytes(StandardCharsets.US_ASCII);
			case "html" -> "<html><script>alert(1)</script>".getBytes(StandardCharsets.US_ASCII);
			case "docx" -> zip("word/document.xml");
			case "zip" -> zip("evil.exe");
			// 先頭より後ろにある NUL も見つける
			case "latenul" -> ("a".repeat(5000) + "\0").getBytes(StandardCharsets.US_ASCII);
			default -> "こんにちは".getBytes(StandardCharsets.UTF_8);
		};
		assertThat(AttachmentSniffer.detect(name, content).orElse("")).isEqualTo(expected);
	}
}
