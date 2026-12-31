package com.raisechat.realtime;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.Test;

/** 同じ人・同じチャンネルの入力中は 2 秒に 1 通（ADR-0015） */
class TypingThrottleTest {

	private final AtomicLong now = new AtomicLong();
	private final TypingThrottle throttle = new TypingThrottle(now::get);

	@Test
	void 二秒の手前は捨てて二秒からは通す() {
		assertThat(throttle.tryAcquire(1, 10)).isTrue();
		now.addAndGet(Duration.ofMillis(1999).toNanos());
		assertThat(throttle.tryAcquire(1, 10)).isFalse();
		now.addAndGet(Duration.ofMillis(1).toNanos());
		assertThat(throttle.tryAcquire(1, 10)).isTrue();
	}

	@Test
	void 人かチャンネルが違えば別に数える() {
		assertThat(throttle.tryAcquire(1, 10)).isTrue();
		assertThat(throttle.tryAcquire(2, 10)).isTrue();
		assertThat(throttle.tryAcquire(1, 11)).isTrue();
	}
}
