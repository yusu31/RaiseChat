package com.raisechat.workspace;

import java.util.List;
import org.apache.ibatis.annotations.Delete;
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

	/** メンバーでなければ null、メンバーならオーナーかどうか */
	@Select("""
			SELECT w.owner_id = m.user_id
			FROM workspace_members m JOIN workspaces w ON w.id = m.workspace_id
			WHERE m.workspace_id = #{workspaceId} AND m.user_id = #{userId}
			""")
	Boolean findOwnership(long workspaceId, long userId);

	@Select("""
			SELECT u.login_id, u.display_name, u.status_text, u.avatar_key IS NOT NULL,
			       CASE WHEN w.owner_id = u.id THEN 'OWNER' ELSE 'MEMBER' END
			FROM workspace_members m
			JOIN users u ON u.id = m.user_id
			JOIN workspaces w ON w.id = m.workspace_id
			WHERE m.workspace_id = #{workspaceId}
			ORDER BY m.joined_at, u.id
			""")
	List<Member> findMembers(long workspaceId);

	@Insert("""
			INSERT INTO workspace_members (workspace_id, user_id) VALUES (#{workspaceId}, #{userId})
			ON CONFLICT DO NOTHING
			""")
	int addMemberIfAbsent(long workspaceId, long userId);

	@Delete("DELETE FROM workspace_members WHERE workspace_id = #{workspaceId} AND user_id = #{userId}")
	int removeMember(long workspaceId, long userId);
}
