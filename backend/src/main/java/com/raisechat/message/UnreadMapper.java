package com.raisechat.message;

import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Options;
import org.apache.ibatis.annotations.Options.FlushCachePolicy;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

@Mapper
interface UnreadMapper {

	record Count(long channelId, int unread, int mentions) {
	}

	/** 未読は他人の親の投稿だけ。自分あてのメンションは返信も数える（親が消えた返信は除く） */
	@Select("""
			SELECT cm.channel_id,
			       (SELECT count(*)::int FROM messages m
			        WHERE m.channel_id = cm.channel_id AND m.id > cm.last_read_message_id
			          AND m.parent_id IS NULL AND m.deleted_at IS NULL AND m.author_id <> cm.user_id) AS unread,
			       (SELECT count(*)::int FROM messages m JOIN mentions x ON x.message_id = m.id
			        WHERE m.channel_id = cm.channel_id AND m.id > cm.last_read_message_id
			          AND x.user_id = cm.user_id AND m.deleted_at IS NULL
			          AND (m.parent_id IS NULL OR EXISTS (
			               SELECT 1 FROM messages p WHERE p.id = m.parent_id AND p.deleted_at IS NULL))) AS mentions
			FROM channel_members cm JOIN channels c ON c.id = cm.channel_id
			WHERE cm.user_id = #{userId} AND c.workspace_id = #{workspaceId} AND c.deleted_at IS NULL
			ORDER BY cm.channel_id
			""")
	@Options(flushCache = FlushCachePolicy.TRUE, useCache = false)
	List<Count> count(long workspaceId, long userId);

	/** 前より小さくせず、そのチャンネルの今の最新を超えない（未来の番号で、見ていない投稿を既読にしない） */
	@Update("""
			UPDATE channel_members SET last_read_message_id = greatest(last_read_message_id,
			       least(#{lastMessageId}, (SELECT coalesce(max(id), 0) FROM messages WHERE channel_id = #{channelId})))
			WHERE channel_id = #{channelId} AND user_id = #{userId}
			""")
	void markRead(long channelId, long userId, long lastMessageId);
}
