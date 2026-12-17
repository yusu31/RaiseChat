package com.raisechat.message;

import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Options;
import org.apache.ibatis.annotations.Options.FlushCachePolicy;
import org.apache.ibatis.annotations.Select;

@Mapper
interface AttachmentMapper {

	record Stored(long channelId, String storageKey, String originalName, String contentType) {
	}

	@Insert("""
			INSERT INTO attachments (message_id, storage_key, original_name, content_type, size_bytes)
			VALUES (#{messageId}, #{key}::uuid, #{name}, #{contentType}, #{size})
			""")
	void insert(long messageId, String key, String name, String contentType, long size);

	/** 削除したメッセージの添付は、無いものとして扱う（添付は親のメッセージにだけ付く） */
	@Select("""
			SELECT m.channel_id, a.storage_key::text, a.original_name, a.content_type
			FROM attachments a JOIN messages m ON m.id = a.message_id
			WHERE a.id = #{id} AND m.deleted_at IS NULL
			""")
	@Options(flushCache = FlushCachePolicy.TRUE, useCache = false)
	Stored find(long id);
}
