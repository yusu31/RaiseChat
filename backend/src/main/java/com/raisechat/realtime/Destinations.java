package com.raisechat.realtime;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

final class Destinations {

	// 19 桁は数値の型に収まらないことがある
	private static final Pattern CHANNEL = Pattern.compile("^/topic/channels/([1-9][0-9]{0,17})$");

	private static final Pattern TYPING = Pattern.compile("^/app/channels/[1-9][0-9]{0,17}/typing$");

	private Destinations() {
	}

	/** 画面から送ってよい、ただ 1 つの形（ADR-0015） */
	static boolean isTyping(String destination) {
		return destination != null && TYPING.matcher(destination).matches();
	}

	/** チャンネルの宛先ならその番号。違えば null */
	static Long channelId(String destination) {
		if (destination == null) {
			return null;
		}
		Matcher channel = CHANNEL.matcher(destination);
		return channel.matches() ? Long.valueOf(channel.group(1)) : null;
	}
}
