package com.raisechat.spike;

import org.springframework.jdbc.core.JdbcTemplate;

/** 参加の確認の仮の形。表は Phase 7 で作るので、テストの中だけの表を使う */
class Membership {

	private final JdbcTemplate jdbc;

	Membership(JdbcTemplate jdbc) {
		this.jdbc = jdbc;
	}

	void createTable() {
		jdbc.execute("CREATE TABLE IF NOT EXISTS spike_members (channel_id bigint, user_id bigint,"
				+ " PRIMARY KEY (channel_id, user_id))");
	}

	void add(long channelId, long userId) {
		jdbc.update("INSERT INTO spike_members VALUES (?, ?) ON CONFLICT DO NOTHING", channelId, userId);
	}

	void remove(long channelId, long userId) {
		jdbc.update("DELETE FROM spike_members WHERE channel_id = ? AND user_id = ?", channelId, userId);
	}

	boolean canRead(long channelId, long userId) {
		return Boolean.TRUE.equals(jdbc.queryForObject(
				"SELECT EXISTS (SELECT 1 FROM spike_members WHERE channel_id = ? AND user_id = ?)",
				Boolean.class, channelId, userId));
	}
}
