package com.raisechat.realtime;

import org.springframework.messaging.simp.annotation.SubscribeMapping;
import org.springframework.stereotype.Controller;

/**
 * 購読の受け付け済みの返事（#112・design.md §4.2）。
 * 受け取った順に処理する設定（WebSocketConfig）なので、この返事が届いた時点で、同じ接続でその前に送った購読はブローカーに登録済み。
 * 画面はこの返事を待ってから一覧を取り直し、購読の前に配られた分を埋める。返事にはチャンネルの情報を載せない
 */
@Controller
class ReadyController {

	@SubscribeMapping("/ready")
	String ready() {
		return "ready";
	}
}
