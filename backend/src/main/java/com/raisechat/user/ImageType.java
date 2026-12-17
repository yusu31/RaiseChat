package com.raisechat.user;

import java.util.Locale;
import java.util.Optional;

/** アバターに使える画像の形式（AC-09・design.md §4.1）。先頭のバイト列で判定する */
enum ImageType {

	JPEG("image/jpeg", "jpg", "jpeg"), PNG("image/png", "png"), GIF("image/gif", "gif"), WEBP("image/webp", "webp");

	final String contentType;
	private final String[] extensions;

	ImageType(String contentType, String... extensions) {
		this.contentType = contentType;
		this.extensions = extensions;
	}

	/** 中身から形式を決める。どれでもなければ空（SVG は命令を動かせるので入れない） */
	static Optional<ImageType> of(byte[] content) {
		if (at(content, 0, 0xFF, 0xD8, 0xFF)) {
			return Optional.of(JPEG);
		}
		if (at(content, 0, 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A)) {
			return Optional.of(PNG);
		}
		if (at(content, 0, 'G', 'I', 'F', '8')) {
			return Optional.of(GIF);
		}
		if (at(content, 0, 'R', 'I', 'F', 'F') && at(content, 8, 'W', 'E', 'B', 'P')) {
			return Optional.of(WEBP);
		}
		return Optional.empty();
	}

	boolean matches(String fileName) {
		String name = fileName == null ? "" : fileName.toLowerCase(Locale.ROOT);
		for (String extension : extensions) {
			if (name.endsWith("." + extension)) {
				return true;
			}
		}
		return false;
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
}
