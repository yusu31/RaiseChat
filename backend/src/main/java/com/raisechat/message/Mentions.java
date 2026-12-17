package com.raisechat.message;

import java.util.Locale;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/** 本文の @ユーザーID を取り出す（design.md §4.1）。メールアドレスの中の @ は数えない */
final class Mentions {

	private static final Pattern MENTION = Pattern.compile("(?<![A-Za-z0-9_])@([A-Za-z0-9_]{3,20})(?![A-Za-z0-9_])");

	private Mentions() {
	}

	/** 小文字にした ID を「,」でつないで返す。無ければ空 */
	static String names(String body) {
		return MENTION.matcher(body).results().map(m -> m.group(1).toLowerCase(Locale.ROOT)).distinct()
				.collect(Collectors.joining(","));
	}
}
