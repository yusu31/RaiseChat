package com.raisechat.message;

import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Options;
import org.apache.ibatis.annotations.Options.FlushCachePolicy;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

@Mapper
interface MessageMapper {

	String ROW = """
			SELECT m.id, m.channel_id, m.parent_id, m.author_id, u.login_id, u.display_name,
			       u.avatar_key IS NOT NULL AS has_avatar, m.body, m.created_at, m.edited_at
			FROM messages m JOIN users u ON u.id = m.author_id
			""";

	@Select("INSERT INTO messages (channel_id, author_id, body) VALUES (#{channelId}, #{authorId}, #{body}) RETURNING id")
	@Options(flushCache = FlushCachePolicy.TRUE)
	long insert(long channelId, long authorId, String body);

	/** 削除していない物だけ */
	@Select(ROW + "WHERE m.id = #{id} AND m.deleted_at IS NULL")
	@Options(flushCache = FlushCachePolicy.TRUE, useCache = false)
	MessageRow find(long id);

	/** 親のメッセージを新しい順に 50 件。before より前だけ（指定が無ければ最新から） */
	@Select(ROW + """
			WHERE m.channel_id = #{channelId} AND m.parent_id IS NULL AND m.deleted_at IS NULL
			  AND (#{before}::bigint IS NULL OR m.id < #{before})
			ORDER BY m.id DESC LIMIT 50
			""")
	@Options(flushCache = FlushCachePolicy.TRUE, useCache = false)
	List<MessageRow> findPage(long channelId, Long before);

	@Update("UPDATE messages SET body = #{body}, edited_at = now() WHERE id = #{id} AND deleted_at IS NULL")
	int updateBody(long id, String body);

	@Update("UPDATE messages SET deleted_at = now() WHERE id = #{id} AND deleted_at IS NULL")
	int markDeleted(long id);
}
