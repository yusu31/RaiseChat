package com.raisechat.auth;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.github.benmanes.caffeine.cache.Ticker;
import java.time.Duration;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * ログインの失敗を「ID と IP の組」と「IP だけ」で数えて、多すぎたら 15 分止める（ADR-0008）。
 * 数はメモリだけに持つ。同時に送られても上限を超えないよう、照合の前に失敗として数え、成功したら取り消す。
 */
@Service
class LoginAttemptService {

	private static final Logger log = LoggerFactory.getLogger(LoginAttemptService.class);

	private static final int PAIR_LIMIT = 10;
	private static final int IP_LIMIT = 50;
	private static final Duration WINDOW = Duration.ofMinutes(15);
	private static final int MAX_ENTRIES = 100_000;

	private record Pair(int count, long lastAt) {
	}

	/** 値を読み書きするのは Cache の compute の中だけ */
	private static final class IpFailures {
		final Deque<Long> times = new ArrayDeque<>();
		Long blockedAt;
	}

	private final Ticker ticker;
	// 期限の判断は下の時刻で行う。Cache の期限と件数の上限は、メモリがあふれないようにするためのもの
	private final Cache<String, Pair> pairs;
	private final Cache<String, IpFailures> ips;

	@Autowired
	LoginAttemptService() {
		this(Ticker.systemTicker());
	}

	LoginAttemptService(Ticker ticker) {
		this.ticker = ticker;
		this.pairs = newCache(ticker);
		this.ips = newCache(ticker);
	}

	private static <V> Cache<String, V> newCache(Ticker ticker) {
		return Caffeine.newBuilder().expireAfterWrite(WINDOW).maximumSize(MAX_ENTRIES).ticker(ticker).build();
	}

	/** 試してよければ true。ip は分からなければ null（IP だけの規則は使わない） */
	boolean tryAcquire(String loginId, String ip) {
		long now = ticker.read();
		if (ip != null && !acquireIp(ip, now)) {
			return false;
		}
		boolean[] allowed = { true };
		pairs.asMap().compute(key(loginId, ip), (k, pair) -> {
			if (pair == null || expired(pair.lastAt(), now)) {
				return new Pair(1, now);
			}
			if (pair.count() >= PAIR_LIMIT) {
				allowed[0] = false;
				return pair;
			}
			if (pair.count() + 1 == PAIR_LIMIT) {
				log.warn("ログインの失敗が続いたため、この ID と送り元の組を一時停止する");
			}
			return new Pair(pair.count() + 1, now);
		});
		if (!allowed[0] && ip != null) {
			// パスワードを照合していないので、IP の失敗には数えない（同じ IP の人を巻き込まないため）
			releaseIp(ip);
		}
		return allowed[0];
	}

	void succeeded(String loginId, String ip) {
		pairs.invalidate(key(loginId, ip));
		if (ip != null) {
			releaseIp(ip);
		}
	}

	/** 先に数えた 1 件を取り消す */
	private void releaseIp(String ip) {
		ips.asMap().computeIfPresent(ip, (k, failures) -> {
			failures.times.pollLast();
			if (failures.times.size() < IP_LIMIT) {
				failures.blockedAt = null;
			}
			return failures;
		});
	}

	private boolean acquireIp(String ip, long now) {
		boolean[] allowed = { true };
		ips.asMap().compute(ip, (k, current) -> {
			IpFailures failures = current == null ? new IpFailures() : current;
			if (failures.blockedAt != null) {
				if (!expired(failures.blockedAt, now)) {
					allowed[0] = false;
					return failures;
				}
				failures.blockedAt = null;
				failures.times.clear();
			}
			while (!failures.times.isEmpty() && expired(failures.times.peekFirst(), now)) {
				failures.times.pollFirst();
			}
			failures.times.addLast(now);
			if (failures.times.size() >= IP_LIMIT) {
				failures.blockedAt = now;
				log.warn("1 つの送り元からのログインの失敗が多いため、一時停止する");
			}
			return failures;
		});
		return allowed[0];
	}

	private static boolean expired(long since, long now) {
		return now - since >= WINDOW.toNanos();
	}

	private static String key(String loginId, String ip) {
		return loginId.toLowerCase(Locale.ROOT) + '\n' + (ip == null ? "" : ip);
	}
}
