package com.raisechat.channel;

import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Options;
import org.apache.ibatis.annotations.Options.FlushCachePolicy;
import org.apache.ibatis.annotations.Select;

@Mapper
interface DmMapper {

	/** 同じ 2 人の DM が既にあれば null（同時に始めても 1 つになる。AC-48） */
	@Select("""
			INSERT INTO channels (workspace_id, kind, dm_user_low, dm_user_high, created_by)
			VALUES (#{workspaceId}, 'DM', least(#{userId}, #{partnerId}), greatest(#{userId}, #{partnerId}), #{userId})
			ON CONFLICT (workspace_id, dm_user_low, dm_user_high) WHERE kind = 'DM' DO NOTHING
			RETURNING id
			""")
	@Options(flushCache = FlushCachePolicy.TRUE, useCache = false)
	Long insert(long workspaceId, long userId, long partnerId);

	/** 最後の投稿（返信を含む）が新しい順。投稿が無ければ新しく作った順（左の一覧で、最近話した相手を上に出す） */
	@Select("""
			SELECT c.id, u.login_id, u.display_name, u.avatar_key IS NOT NULL AS has_avatar,
			       w.user_id IS NULL AS is_left
			FROM channels c
			JOIN users u ON u.id = CASE WHEN c.dm_user_low = #{userId} THEN c.dm_user_high ELSE c.dm_user_low END
			LEFT JOIN workspace_members w ON w.workspace_id = c.workspace_id AND w.user_id = u.id
			WHERE c.workspace_id = #{workspaceId} AND c.kind = 'DM' AND #{userId} IN (c.dm_user_low, c.dm_user_high)
			ORDER BY (SELECT max(m.id) FROM messages m WHERE m.channel_id = c.id AND m.deleted_at IS NULL) DESC NULLS LAST,
			         c.id DESC
			""")
	@Options(flushCache = FlushCachePolicy.TRUE, useCache = false)
	List<Dm> findByUser(long workspaceId, long userId);
}
