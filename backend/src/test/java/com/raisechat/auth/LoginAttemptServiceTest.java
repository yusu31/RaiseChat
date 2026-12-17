package com.raisechat.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.Test;

/** ADR-0008 の数え方。時計を差し替えて 15 分の前後を確かめる */
class LoginAttemptServiceTest {

	private final AtomicLong now = new AtomicLong();
	private final LoginAttemptService attempts = new LoginAttemptService(now::get);

	private void advance(Duration duration) {
		now.addAndGet(duration.toNanos());
	}

	private void fail(int times, String loginId, String ip) {
		for (int i = 0; i < times; i++) {
			assertThat(attempts.tryAcquire(loginId, ip)).as("%d 回目", i + 1).isTrue();
		}
	}

	@Test
	void 同じIDとIPは10回失敗すると止まり大文字でも同じIDとみなす() {
		fail(10, "yamada", "192.0.2.1");
		assertThat(attempts.tryAcquire("YAMADA", "192.0.2.1")).isFalse();
	}

	@Test
	void 他のIPと他のIDは止まらない() {
		fail(10, "yamada", "192.0.2.1");
		assertThat(attempts.tryAcquire("yamada", "192.0.2.2")).isTrue();
		assertThat(attempts.tryAcquire("suzuki", "192.0.2.1")).isTrue();
	}

	@Test
	void 止めるのは15分で止めている間の試行は時間を延ばさない() {
		fail(10, "yamada", "192.0.2.1");
		advance(Duration.ofMinutes(15).minusSeconds(1));
		assertThat(attempts.tryAcquire("yamada", "192.0.2.1")).isFalse();
		advance(Duration.ofSeconds(1));
		assertThat(attempts.tryAcquire("yamada", "192.0.2.1")).isTrue();
	}

	@Test
	void 成功すると数が0に戻る() {
		fail(9, "yamada", "192.0.2.1");
		assertThat(attempts.tryAcquire("yamada", "192.0.2.1")).isTrue();
		attempts.succeeded("yamada", "192.0.2.1");
		fail(10, "yamada", "192.0.2.1");
	}

	@Test
	void 同じIPはIDを変えても50回失敗すると15分止まる() {
		for (int i = 0; i < 50; i++) {
			assertThat(attempts.tryAcquire("user" + i, "192.0.2.1")).isTrue();
		}
		assertThat(attempts.tryAcquire("other", "192.0.2.1")).isFalse();
		assertThat(attempts.tryAcquire("other", "192.0.2.2")).isTrue();
		advance(Duration.ofMinutes(15));
		assertThat(attempts.tryAcquire("other", "192.0.2.1")).isTrue();
	}

	@Test
	void IPの数は15分より前の失敗を数えない() {
		for (int i = 0; i < 49; i++) {
			attempts.tryAcquire("user" + i, "192.0.2.1");
		}
		advance(Duration.ofMinutes(15));
		assertThat(attempts.tryAcquire("a", "192.0.2.1")).isTrue();
		assertThat(attempts.tryAcquire("b", "192.0.2.1")).isTrue();
	}

	@Test
	void 成功したログインはIPの数に入れない() {
		for (int i = 0; i < 200; i++) {
			assertThat(attempts.tryAcquire("user" + i, "192.0.2.1")).isTrue();
			attempts.succeeded("user" + i, "192.0.2.1");
		}
	}

	@Test
	void 止まっているIDへの試行はIPの数に入れない() {
		fail(10, "yamada", "192.0.2.1");
		for (int i = 0; i < 100; i++) {
			assertThat(attempts.tryAcquire("yamada", "192.0.2.1")).isFalse();
		}
		assertThat(attempts.tryAcquire("suzuki", "192.0.2.1")).isTrue();
	}

	@Test
	void IPが分からないときはIDだけで数えIPの規則は使わない() {
		for (int i = 0; i < 60; i++) {
			assertThat(attempts.tryAcquire("user" + i, null)).isTrue();
		}
		fail(10, "yamada", null);
		assertThat(attempts.tryAcquire("yamada", null)).isFalse();
	}
}
