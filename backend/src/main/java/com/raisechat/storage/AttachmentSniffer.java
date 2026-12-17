package com.raisechat.storage;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Locale;
import java.util.Optional;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/** 添付の種類を、拡張子と中身の両方で判定する（design.md §4.1）。一覧に無いものは空 */
public class AttachmentSniffer {

	// 小さい ZIP が何 GB にも膨らむ物で CPU を使い切らないように、展開して読む量と項目の数を区切る
	private static final long MAX_UNZIPPED = 100L * 1024 * 1024;
	private static final int MAX_ENTRIES = 2000;

	public static Optional<String> detect(String fileName, byte[] content) {
		int dot = fileName.lastIndexOf('.');
		if (dot < 0) {
			return Optional.empty();
		}
		String extension = fileName.substring(dot + 1).toLowerCase(Locale.ROOT);
		return Optional.ofNullable(switch (extension) {
			case "jpg", "jpeg" -> at(content, 0, 0xFF, 0xD8, 0xFF) ? "image/jpeg" : null;
			case "png" -> at(content, 0, 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A) ? "image/png" : null;
			case "gif" -> at(content, 0, 'G', 'I', 'F', '8') ? "image/gif" : null;
			case "webp" -> at(content, 0, 'R', 'I', 'F', 'F') && at(content, 8, 'W', 'E', 'B', 'P') ? "image/webp" : null;
			case "mp4" -> at(content, 4, 'f', 't', 'y', 'p') ? "video/mp4" : null;
			case "webm" -> at(content, 0, 0x1A, 0x45, 0xDF, 0xA3) ? "video/webm" : null;
			case "pdf" -> at(content, 0, '%', 'P', 'D', 'F', '-') ? "application/pdf" : null;
			case "txt" -> isText(content) ? "text/plain" : null;
			case "csv" -> isText(content) ? "text/csv" : null;
			case "docx" -> hasZipEntry(content, "word/")
					? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : null;
			case "xlsx" -> hasZipEntry(content, "xl/")
					? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : null;
			case "pptx" -> hasZipEntry(content, "ppt/")
					? "application/vnd.openxmlformats-officedocument.presentationml.presentation" : null;
			default -> null;
		});
	}

	private static boolean at(byte[] content, int offset, int... magic) {
		if (content.length < offset + magic.length) {
			return false;
		}
		for (int i = 0; i < magic.length; i++) {
			if (content[offset + i] != (byte) magic[i]) {
				return false;
			}
		}
		return true;
	}

	/** 文字のファイルには目印が無いので、NUL が無いことと、HTML で始まらないことだけを見る */
	private static boolean isText(byte[] content) {
		for (byte b : content) {
			if (b == 0) {
				return false;
			}
		}
		byte[] head = Arrays.copyOf(content, Math.min(content.length, 4096));
		return !new String(head, StandardCharsets.ISO_8859_1).stripLeading().startsWith("<");
	}

	/** Office の文書は ZIP なので、先頭のバイトでは ZIP と区別できない。中の項目名を見る */
	private static boolean hasZipEntry(byte[] content, String prefix) {
		try (var zip = new ZipInputStream(new ByteArrayInputStream(content))) {
			long unzipped = 0;
			byte[] buffer = new byte[8192];
			ZipEntry entry = zip.getNextEntry();
			for (int count = 0; entry != null && count < MAX_ENTRIES; entry = zip.getNextEntry(), count++) {
				if (entry.getName().startsWith(prefix)) {
					return true;
				}
				for (int read = zip.read(buffer); read >= 0; read = zip.read(buffer)) {
					unzipped += read;
					if (unzipped > MAX_UNZIPPED) {
						return false;
					}
				}
			}
			return false;
		}
		catch (IOException | IllegalArgumentException e) {
			return false;
		}
	}
}
