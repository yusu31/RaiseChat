package com.raisechat.realtime;

import com.raisechat.user.User;
import com.raisechat.user.UserMapper;
import com.raisechat.workspace.AccessPolicy;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ScheduledFuture;
import org.springframework.beans.factory.DisposableBean;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.event.EventListener;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;
import org.springframework.stereotype.Component;

/**
 * 在席（F-21・ADR-0015）。接続が 1 本でもあればオンライン。最後の 1 本が切れても、再読み込みや
 * つなぎ直しで点滅しないように少し待ってからオフラインにする。今いるかだけをメモリで持ち、DB にもログにも残さない
 */
@Component
public class Presence implements DisposableBean {

	private final ConnectionRegistry connections;
	private final UserMapper users;
	private final AccessPolicy access;
	private final ApplicationEventPublisher events;
	private final Duration offlineAfter;

	private final Set<Long> online = ConcurrentHashMap.newKeySet();
	private final Map<Long, ScheduledFuture<?>> leaving = new ConcurrentHashMap<>();
	// 1 本の列で判断して知らせるので、同じ人のオンラインとオフラインの順番が入れ替わらない
	private final ThreadPoolTaskScheduler queue = new ThreadPoolTaskScheduler();

	Presence(ConnectionRegistry connections, UserMapper users, AccessPolicy access, ApplicationEventPublisher events,
			@Value("${raisechat.presence.offline-after:5s}") Duration offlineAfter) {
		this.connections = connections;
		this.users = users;
		this.access = access;
		this.events = events;
		this.offlineAfter = offlineAfter;
		queue.setThreadNamePrefix("presence-");
		queue.initialize();
	}

	public boolean isOnline(long userId) {
		return online.contains(userId);
	}

	@EventListener
	void on(ConnectionEvent event) {
		long userId = event.userId();
		try {
			if (event.open()) {
				queue.execute(() -> update(userId));
			}
			else {
				// 待っている間にまた切れたら、そこから数え直す
				leaving.compute(userId, (id, waiting) -> {
					if (waiting != null) {
						waiting.cancel(false);
					}
					return queue.schedule(() -> {
						leaving.remove(userId);
						update(userId);
					}, Instant.now().plus(offlineAfter));
				});
			}
		}
		catch (TaskRejectedException e) {
			// サーバーを止めている途中。知らせる相手の接続も切れる
		}
	}

	private void update(long userId) {
		boolean now = connections.isConnected(userId);
		if (now ? online.add(userId) : online.remove(userId)) {
			tell(userId, now);
		}
	}

	private void tell(long userId, boolean now) {
		User user = users.findById(userId);
		if (user == null) {
			return;
		}
		var payload = Map.of("type", "PRESENCE_CHANGED", "loginId", user.loginId(), "online", now);
		access.colleagues(userId).forEach(id -> events.publishEvent(new UserEvent(id, payload)));
	}

	@Override
	public void destroy() {
		queue.shutdown();
	}
}
