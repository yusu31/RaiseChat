package com.raisechat.workspace;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

/** 絵と色の決まり。色は 5 つに固定、絵は書式だけ見る（名前の一覧は画面側が持つ。知らない名前は既定の絵で出る） */
record WorkspaceStyle(
		@NotNull(message = "絵を選んでください")
		@Pattern(regexp = ICON, message = "絵の指定が正しくありません") String icon,
		@NotNull(message = "色を選んでください")
		@Pattern(regexp = COLOR, message = "色の指定が正しくありません") String color) {

	static final String ICON = "(?=.{1,40}$)[a-z0-9]+(-[a-z0-9]+)*";
	static final String COLOR = "sky|leaf|amber|sakura|wisteria";
	static final String DEFAULT_ICON = "messages-square";
	static final String DEFAULT_COLOR = "sky";
}
