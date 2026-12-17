package com.raisechat.workspace;

import java.util.List;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Options;
import org.apache.ibatis.annotations.Options.FlushCachePolicy;
import org.apache.ibatis.annotations.Select;

@Mapper
interface WorkspaceMapper {

	@Select("INSERT INTO workspaces (name, owner_id) VALUES (#{name}, #{ownerId}) RETURNING id")
	@Options(flushCache = FlushCachePolicy.TRUE)
	long insert(String name, long ownerId);

	@Insert("INSERT INTO workspace_members (workspace_id, user_id) VALUES (#{workspaceId}, #{userId})")
	void addMember(long workspaceId, long userId);

	@Select("""
			SELECT w.id, w.name, w.owner_id = m.user_id
			FROM workspace_members m JOIN workspaces w ON w.id = m.workspace_id
			WHERE m.user_id = #{userId}
			ORDER BY w.id
			""")
	List<Workspace> findByMember(long userId);
}
