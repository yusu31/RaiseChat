package com.raisechat.workspace;

import java.util.List;
import org.apache.ibatis.annotations.Delete;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Options;
import org.apache.ibatis.annotations.Options.FlushCachePolicy;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

@Mapper
interface WorkspaceMapper {

	@Select("""
			INSERT INTO workspaces (name, owner_id, icon, color) VALUES (#{name}, #{ownerId}, #{icon}, #{color})
			RETURNING id""")
	@Options(flushCache = FlushCachePolicy.TRUE)
	long insert(String name, long ownerId, String icon, String color);

	@Update("UPDATE workspaces SET icon = #{icon}, color = #{color} WHERE id = #{workspaceId}")
	void updateStyle(long workspaceId, String icon, String color);

	@Select("""
			SELECT w.id, w.name, w.owner_id = m.user_id, w.icon, w.color
			FROM workspace_members m JOIN workspaces w ON w.id = m.workspace_id
			WHERE m.workspace_id = #{workspaceId} AND m.user_id = #{userId}
			""")
	@Options(flushCache = FlushCachePolicy.TRUE, useCache = false)
	Workspace findOne(long workspaceId, long userId);

	@Insert("INSERT INTO workspace_members (workspace_id, user_id) VALUES (#{workspaceId}, #{userId})")
	void addMember(long workspaceId, long userId);

	@Select("""
			SELECT w.id, w.name, w.owner_id = m.user_id, w.icon, w.color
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
			SELECT u.id, u.login_id, u.display_name, u.status_text, u.avatar_key IS NOT NULL,
			       CASE WHEN w.owner_id = u.id THEN 'OWNER' ELSE 'MEMBER' END
			FROM workspace_members m
			JOIN users u ON u.id = m.user_id
			JOIN workspaces w ON w.id = m.workspace_id
			WHERE m.workspace_id = #{workspaceId}
			ORDER BY m.joined_at, u.id
			""")
	List<MemberRow> findMembers(long workspaceId);

	/** どれかのワークスペースに一緒にいる人 */
	@Select("""
			SELECT DISTINCT b.user_id
			FROM workspace_members a JOIN workspace_members b USING (workspace_id)
			WHERE a.user_id = #{userId} AND b.user_id <> a.user_id
			""")
	List<Long> findColleagues(long userId);

	@Insert("""
			INSERT INTO workspace_members (workspace_id, user_id) VALUES (#{workspaceId}, #{userId})
			ON CONFLICT DO NOTHING
			""")
	int addMemberIfAbsent(long workspaceId, long userId);

	@Delete("DELETE FROM workspace_members WHERE workspace_id = #{workspaceId} AND user_id = #{userId}")
	int removeMember(long workspaceId, long userId);

	/** キックした人の、そのワークスペースの参加の記録を消す。DM の記録は残す（AC-18・AC-55） */
	@Delete("""
			DELETE FROM channel_members m USING channels c
			WHERE c.id = m.channel_id AND c.workspace_id = #{workspaceId} AND c.kind <> 'DM'
			  AND m.user_id = #{userId}
			""")
	void removeChannelMemberships(long workspaceId, long userId);

	@Select("""
			SELECT c.workspace_id, c.kind, w.owner_id = m.user_id AS is_owner, cm.user_id IS NOT NULL AS is_participant
			FROM channels c
			JOIN workspaces w ON w.id = c.workspace_id
			JOIN workspace_members m ON m.workspace_id = c.workspace_id AND m.user_id = #{userId}
			LEFT JOIN channel_members cm ON cm.channel_id = c.id AND cm.user_id = m.user_id
			WHERE c.id = #{channelId} AND c.deleted_at IS NULL
			""")
	@Options(flushCache = FlushCachePolicy.TRUE, useCache = false)
	ChannelAccess findChannelAccess(long channelId, long userId);

	@Select("""
			SELECT user_id FROM workspace_members
			WHERE workspace_id = #{workspaceId} AND user_id = #{userId} FOR SHARE
			""")
	@Options(flushCache = FlushCachePolicy.TRUE, useCache = false)
	Long lockMember(long workspaceId, long userId);

	@Select("""
			SELECT cm.user_id
			FROM channel_members cm
			JOIN channels c ON c.id = cm.channel_id
			JOIN workspace_members wm ON wm.workspace_id = c.workspace_id AND wm.user_id = cm.user_id
			WHERE cm.channel_id = #{channelId} AND cm.user_id = #{userId}
			FOR SHARE OF cm, wm
			""")
	@Options(flushCache = FlushCachePolicy.TRUE, useCache = false)
	Long lockParticipant(long channelId, long userId);

	/** DM の 2 人のうち、今もメンバーの人の行を押さえる */
	@Select("""
			SELECT w.user_id
			FROM channels c
			JOIN workspace_members w ON w.workspace_id = c.workspace_id
			     AND w.user_id IN (c.dm_user_low, c.dm_user_high)
			WHERE c.id = #{channelId}
			ORDER BY w.user_id
			FOR SHARE OF w
			""")
	@Options(flushCache = FlushCachePolicy.TRUE, useCache = false)
	List<Long> lockDmMembers(long channelId);

	/** DM の配り先。DM でなければ空 */
	@Select("""
			SELECT w.user_id
			FROM channels c
			JOIN workspace_members w ON w.workspace_id = c.workspace_id
			     AND w.user_id IN (c.dm_user_low, c.dm_user_high)
			WHERE c.id = #{channelId} AND c.kind = 'DM'
			""")
	@Options(flushCache = FlushCachePolicy.TRUE, useCache = false)
	List<Long> findDmRecipients(long channelId);

	@Select("""
			SELECT CASE WHEN dm_user_low = #{userId} THEN dm_user_high ELSE dm_user_low END
			FROM channels
			WHERE workspace_id = #{workspaceId} AND kind = 'DM' AND #{userId} IN (dm_user_low, dm_user_high)
			""")
	@Options(flushCache = FlushCachePolicy.TRUE, useCache = false)
	List<Long> findDmPartners(long workspaceId, long userId);
}
