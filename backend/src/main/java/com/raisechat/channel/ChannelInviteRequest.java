package com.raisechat.channel;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

record ChannelInviteRequest(
		@NotNull(message = "ユーザーID は半角英数字と _ の 3〜20 文字です")
		@Pattern(regexp = "[A-Za-z0-9_]{3,20}", message = "ユーザーID は半角英数字と _ の 3〜20 文字です") String loginId) {
}
