package com.raisechat.workspace;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

/** 表示名と同じ決まり（絵文字は 1 文字・空白だけと NUL は断る）。絵と色は省くと既定になる */
record WorkspaceRequest(
		@NotNull(message = "名前は 1〜30 文字で入力してください")
		@Pattern(regexp = "(?sU)(?=.*\\S)[^\\x00]{1,30}", message = "名前は 1〜30 文字で入力してください") String name,
		@Pattern(regexp = WorkspaceStyle.ICON, message = "絵の指定が正しくありません") String icon,
		@Pattern(regexp = WorkspaceStyle.COLOR, message = "色の指定が正しくありません") String color) {
}
