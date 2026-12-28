package com.raisechat.user;

import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

/** 値は必ず #{} で渡す（${} は文字列の連結になり、SQL インジェクションを招く） */
@Mapper
public interface UserMapper {

	String COLUMNS = "id, login_id, password_hash, display_name, status_text, avatar_key IS NOT NULL";

	@Insert("""
			INSERT INTO users (login_id, password_hash, display_name)
			VALUES (#{loginId}, #{passwordHash}, #{loginId})
			""")
	void insert(String loginId, String passwordHash);

	/** 登録を 1 件ずつにする。読み取りは待たせず、トランザクションの終わりに外れる */
	@Update("LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE")
	void lockForInsert();

	@Select("SELECT count(*) FROM users")
	int count();

	@Select("SELECT " + COLUMNS + " FROM users WHERE lower(login_id) = lower(#{loginId})")
	User findByLoginId(String loginId);

	@Select("SELECT " + COLUMNS + " FROM users WHERE id = #{id}")
	User findById(long id);

	// null の項目は変えない。ステータスの空文字は「消す」
	@Update("""
			UPDATE users SET
			    display_name = COALESCE(#{displayName,jdbcType=VARCHAR}, display_name),
			    status_text = CASE WHEN #{statusText,jdbcType=VARCHAR}::text IS NULL THEN status_text
			                       ELSE NULLIF(#{statusText,jdbcType=VARCHAR}, '') END,
			    updated_at = now()
			WHERE id = #{id}
			""")
	void updateProfile(long id, String displayName, String statusText);

	@Select("""
			SELECT EXISTS (SELECT 1 FROM workspace_members a JOIN workspace_members b USING (workspace_id)
			               WHERE a.user_id = #{userId} AND b.user_id = #{otherId})
			""")
	boolean sharesWorkspace(long userId, long otherId);

	@Select("SELECT avatar_key::text FROM users WHERE id = #{id}")
	String findAvatarKey(long id);

	@Select("SELECT avatar_key::text FROM users WHERE id = #{id} FOR UPDATE")
	String lockAvatarKey(long id);

	@Update("UPDATE users SET avatar_key = #{key}::uuid, updated_at = now() WHERE id = #{id}")
	void updateAvatarKey(long id, String key);
}
