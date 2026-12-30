package com.raisechat.realtime;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.github.benmanes.caffeine.cache.Ticker;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

/** 入力中を、同じ人・同じチャンネルで 2 秒に 1 通までに間引く（ADR-0015）。画面は 3 秒に 1 回しか送らない */
@Component
class TypingThrottle {

	private record Key(long userId, long channelId) {
	}

	private final Cache<Key, Boolean> recent;

	@Autowired
	TypingThrottle() {
		this(Ticker.systemTicker());
	}

	TypingThrottle(Ticker ticker) {
		// 期限が来たら消えるので、切れた接続や退出した人の分が残り続けない
		recent = Caffeine.newBuilder().expireAfterWrite(Duration.ofSeconds(2)).maximumSize(10_000).ticker(ticker)
				.build();
	}

	boolean tryAcquire(long userId, long channelId) {
		return recent.asMap().putIfAbsent(new Key(userId, channelId), true) == null;
	}
}
