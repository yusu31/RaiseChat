package com.raisechat.user;

import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;

/** 値は必ず #{} で渡す（${} は文字列の連結になり、SQL インジェクションを招く） */
@Mapper
public interface UserMapper {

	String COLUMNS = "id, login_id, password_hash, display_name, status_text, avatar_key IS NOT NULL";

	@Insert("""
			INSERT INTO users (login_id, password_hash, display_name)
			VALUES (#{loginId}, #{passwordHash}, #{loginId})
			""")
	void insert(String loginId, String passwordHash);

	@Select("SELECT " + COLUMNS + " FROM users WHERE lower(login_id) = lower(#{loginId})")
	User findByLoginId(String loginId);

	@Select("SELECT " + COLUMNS + " FROM users WHERE id = #{id}")
	User findById(long id);
}
