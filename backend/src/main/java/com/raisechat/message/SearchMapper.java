package com.raisechat.message;

import java.time.Instant;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Options;
import org.apache.ibatis.annotations.Options.FlushCachePolicy;
import org.apache.ibatis.annotations.Select;

@Mapper
interface SearchMapper {

	record Row(long messageId, long channelId, String channelKind, String channelName, String dmPartner,
			Long parentId, String loginId, String displayName, boolean hasAvatar, String body, Instant createdAt) {
	}

	/** 自分の参加の記録で絞ってから本文を探す（ADR-0003）。返信は親も削除していない物だけ */
	@Select("""
			SELECT m.id, m.channel_id, c.kind, c.name, p.display_name AS dm_partner, m.parent_id,
			       u.login_id, u.display_name, u.avatar_key IS NOT NULL AS has_avatar, m.body, m.created_at
			FROM channel_members cm
			JOIN channels c ON c.id = cm.channel_id
			JOIN messages m ON m.channel_id = c.id
			JOIN users u ON u.id = m.author_id
			LEFT JOIN users p ON c.kind = 'DM'
			     AND p.id = CASE WHEN c.dm_user_low = cm.user_id THEN c.dm_user_high ELSE c.dm_user_low END
			WHERE cm.user_id = #{userId} AND c.workspace_id = #{workspaceId} AND c.deleted_at IS NULL
			  AND m.deleted_at IS NULL
			  AND (m.parent_id IS NULL OR EXISTS (
			       SELECT 1 FROM messages t WHERE t.id = m.parent_id AND t.deleted_at IS NULL))
			  AND m.body ILIKE #{pattern} ESCAPE '\\'
			ORDER BY m.id DESC LIMIT 50
			""")
	@Options(flushCache = FlushCachePolicy.TRUE, useCache = false)
	List<Row> search(long workspaceId, long userId, String pattern);
}
