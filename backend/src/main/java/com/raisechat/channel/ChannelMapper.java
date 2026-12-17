package com.raisechat.channel;

import java.util.List;
import org.apache.ibatis.annotations.Delete;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Options;
import org.apache.ibatis.annotations.Options.FlushCachePolicy;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

@Mapper
interface ChannelMapper {

	@Select("""
			INSERT INTO channels (workspace_id, kind, name, created_by)
			VALUES (#{workspaceId}, #{kind}, #{name}, #{createdBy}) RETURNING id
			""")
	@Options(flushCache = FlushCachePolicy.TRUE)
	long insert(long workspaceId, String kind, String name, long createdBy);

	@Update("UPDATE channels SET deleted_at = now() WHERE id = #{channelId} AND deleted_at IS NULL")
	void markDeleted(long channelId);

	// 参加する前の投稿は未読にしない（design.md §4.1）
	@Insert("""
			INSERT INTO channel_members (channel_id, user_id, last_read_message_id)
			VALUES (#{channelId}, #{userId},
			        (SELECT coalesce(max(id), 0) FROM messages WHERE channel_id = #{channelId}))
			ON CONFLICT DO NOTHING
			""")
	int addMember(long channelId, long userId);

	@Delete("DELETE FROM channel_members WHERE channel_id = #{channelId} AND user_id = #{userId}")
	void removeMember(long channelId, long userId);

	@Select("""
			SELECT c.id, c.name, c.kind
			FROM channel_members m JOIN channels c ON c.id = m.channel_id
			WHERE m.user_id = #{userId} AND c.workspace_id = #{workspaceId}
			  AND c.kind <> 'DM' AND c.deleted_at IS NULL
			ORDER BY c.id
			""")
	List<Channel> findJoined(long workspaceId, long userId);

	@Select("""
			SELECT c.id, c.name, count(m.user_id)::int, coalesce(bool_or(m.user_id = #{userId}), false)
			FROM channels c LEFT JOIN channel_members m ON m.channel_id = c.id
			WHERE c.workspace_id = #{workspaceId} AND c.kind = 'PUBLIC' AND c.deleted_at IS NULL
			GROUP BY c.id
			ORDER BY c.id
			""")
	List<PublicChannel> findPublic(long workspaceId, long userId);

	@Select("""
			SELECT u.login_id, u.display_name, u.avatar_key IS NOT NULL
			FROM channel_members m JOIN users u ON u.id = m.user_id
			WHERE m.channel_id = #{channelId}
			ORDER BY m.joined_at, u.id
			""")
	List<Participant> findParticipants(long channelId);

	@Select("SELECT user_id FROM channel_members WHERE channel_id = #{channelId}")
	@Options(flushCache = FlushCachePolicy.TRUE, useCache = false)
	List<Long> findParticipantIds(long channelId);
}
