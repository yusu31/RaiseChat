package com.raisechat.message;

import java.util.List;
import org.apache.ibatis.annotations.Delete;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Options;
import org.apache.ibatis.annotations.Options.FlushCachePolicy;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

@Mapper
interface MessageMapper {

	String ROW = """
			SELECT m.id, m.channel_id, m.parent_id, m.author_id, u.login_id, u.display_name,
			       u.avatar_key IS NOT NULL AS has_avatar, m.body, m.created_at, m.edited_at,
			       (SELECT count(*)::int FROM messages c
			        WHERE c.parent_id = m.id AND c.deleted_at IS NULL) AS reply_count,
			       (SELECT string_agg(r.emoji || ':' || ru.login_id, ',' ORDER BY r.created_at, r.user_id)
			        FROM reactions r JOIN users ru ON ru.id = r.user_id WHERE r.message_id = m.id) AS reaction_list,
			       (SELECT string_agg(mu.login_id, ',' ORDER BY mu.login_id)
			        FROM mentions x JOIN users mu ON mu.id = x.user_id WHERE x.message_id = m.id) AS mention_list,
			       (SELECT json_agg(json_build_object('id', a.id, 'name', a.original_name,
			               'contentType', a.content_type, 'size', a.size_bytes) ORDER BY a.id)::text
			        FROM attachments a WHERE a.message_id = m.id) AS attachment_list
			FROM messages m JOIN users u ON u.id = m.author_id
			""";

	@Select("""
			INSERT INTO messages (channel_id, author_id, parent_id, body)
			VALUES (#{channelId}, #{authorId}, #{parentId}, #{body}) RETURNING id
			""")
	@Options(flushCache = FlushCachePolicy.TRUE)
	long insert(long channelId, long authorId, Long parentId, String body);

	/** 削除していない物だけ。返信は、親も削除していない物だけ（design.md §3.2 の 6） */
	@Select(ROW + """
			WHERE m.id = #{id} AND m.deleted_at IS NULL
			  AND (m.parent_id IS NULL OR EXISTS (
			       SELECT 1 FROM messages p WHERE p.id = m.parent_id AND p.deleted_at IS NULL))
			""")
	@Options(flushCache = FlushCachePolicy.TRUE, useCache = false)
	MessageRow find(long id);

	/** 同じメッセージへの返信やリアクションを順番にする（数と一覧の通知が食い違わないように） */
	@Select("SELECT id FROM messages WHERE id = #{id} AND deleted_at IS NULL FOR NO KEY UPDATE")
	@Options(flushCache = FlushCachePolicy.TRUE, useCache = false)
	Long lock(long id);

	/** 親のメッセージを新しい順に 50 件。before より前だけ（指定が無ければ最新から） */
	@Select(ROW + """
			WHERE m.channel_id = #{channelId} AND m.parent_id IS NULL AND m.deleted_at IS NULL
			  AND (#{before}::bigint IS NULL OR m.id < #{before})
			ORDER BY m.id DESC LIMIT 50
			""")
	@Options(flushCache = FlushCachePolicy.TRUE, useCache = false)
	List<MessageRow> findPage(long channelId, Long before);

	/** 指定の投稿とその前で 25 件、後で 26 件まで（26 件目は、さらに後ろがあるかの目印）。新しい順（検索の結果からその場所へ移る。S-08） */
	@Select("SELECT * FROM ((" + ROW + """
			WHERE m.channel_id = #{channelId} AND m.parent_id IS NULL AND m.deleted_at IS NULL AND m.id <= #{around}
			ORDER BY m.id DESC LIMIT 25) UNION ALL (""" + ROW + """
			WHERE m.channel_id = #{channelId} AND m.parent_id IS NULL AND m.deleted_at IS NULL AND m.id > #{around}
			ORDER BY m.id LIMIT 26)) x ORDER BY id DESC
			""")
	@Options(flushCache = FlushCachePolicy.TRUE, useCache = false)
	List<MessageRow> findAround(long channelId, long around);

	/** スレッドの返信（古い順） */
	@Select(ROW + "WHERE m.parent_id = #{parentId} AND m.deleted_at IS NULL ORDER BY m.id")
	@Options(flushCache = FlushCachePolicy.TRUE, useCache = false)
	List<MessageRow> findReplies(long parentId);

	@Update("UPDATE messages SET body = #{body}, edited_at = now() WHERE id = #{id} AND deleted_at IS NULL")
	int updateBody(long id, String body);

	@Update("UPDATE messages SET deleted_at = now() WHERE id = #{id} AND deleted_at IS NULL")
	int markDeleted(long id);

	@Select("SELECT user_id FROM mentions WHERE message_id = #{messageId}")
	@Options(flushCache = FlushCachePolicy.TRUE, useCache = false)
	List<Long> findMentioned(long messageId);

	record Place(String kind, String name) {
	}

	@Select("SELECT kind, name FROM channels WHERE id = #{channelId}")
	Place findPlace(long channelId);

	@Delete("DELETE FROM mentions WHERE message_id = #{messageId}")
	void removeMentions(long messageId);

	/** 参加している他の人の ID と一致した分だけをメンションにする（AC-41） */
	@Insert("""
			INSERT INTO mentions (message_id, user_id)
			SELECT #{messageId}, u.id FROM channel_members cm JOIN users u ON u.id = cm.user_id
			WHERE cm.channel_id = #{channelId} AND u.id <> #{authorId}
			  AND lower(u.login_id) = ANY (string_to_array(#{names}, ','))
			""")
	void addMentions(long messageId, long channelId, long authorId, String names);

	@Insert("""
			INSERT INTO reactions (message_id, user_id, emoji) VALUES (#{messageId}, #{userId}, #{emoji})
			ON CONFLICT DO NOTHING
			""")
	int addReaction(long messageId, long userId, String emoji);

	@Delete("DELETE FROM reactions WHERE message_id = #{messageId} AND user_id = #{userId} AND emoji = #{emoji}")
	int removeReaction(long messageId, long userId, String emoji);
}
