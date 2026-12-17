package com.raisechat.message;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

/**
 * 空白と改行だけは送れない。文字数は絵文字も 1 文字（DB の char_length と同じ数え方）。
 * parentId はスレッドの返信のときだけ（編集では使わない）
 */
record MessageRequest(
		@NotNull(message = "本文は 1〜4,000 文字で入力してください")
		@Pattern(regexp = "(?sU)(?=.*\\S)[^\\x00]{1,4000}", message = "本文は 1〜4,000 文字で入力してください") String body,
		Long parentId) {
}
