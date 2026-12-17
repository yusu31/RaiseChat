package com.raisechat.channel;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

/** 名前の決まりはワークスペースと同じ */
record ChannelRequest(
		@NotNull(message = "名前は 1〜30 文字で入力してください")
		@Pattern(regexp = "(?sU)(?=.*\\S)[^\\x00]{1,30}", message = "名前は 1〜30 文字で入力してください") String name,
		@NotNull(message = "公開か非公開を選んでください")
		@Pattern(regexp = "PUBLIC|PRIVATE", message = "公開か非公開を選んでください") String visibility) {
}
