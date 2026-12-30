package com.raisechat.workspace;

import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/**
 * 権限の判定を 1 か所に集める（design.md §3）。存在を知られてはいけない物は 404、
 * 見えているが操作できないものは 403
 */
@Component
public class AccessPolicy {

	private static final Logger log = LoggerFactory.getLogger(AccessPolicy.class);

	private final WorkspaceMapper workspaces;

	AccessPolicy(WorkspaceMapper workspaces) {
		this.workspaces = workspaces;
	}

	/** 外の人（キックされた人を含む）には、無いのと同じ答えを返す */
	public void requireMember(long workspaceId, long userId) {
		ownerOrNot(workspaceId, userId);
	}

	public void requireOwner(long workspaceId, long userId) {
		if (!ownerOrNot(workspaceId, userId)) {
			log.warn("権限が無い操作を止めた userId={} workspaceId={}", userId, workspaceId);
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "オーナーだけができる操作です");
		}
	}

	/**
	 * 参加していない非公開チャンネルと他人の DM は、無いのと同じ答えを返す。公開チャンネルは
	 * 一覧で存在が見えるので、参加していなくても返す（読み書きの可否は呼ぶ側が確かめる）
	 */
	public ChannelAccess visibleChannel(long channelId, long userId) {
		ChannelAccess channel = workspaces.findChannelAccess(channelId, userId);
		if (!seen(channel)) {
			log.warn("見えないチャンネルへの操作を止めた userId={} channelId={}", userId, channelId);
			throw channelNotFound();
		}
		return channel;
	}

	/** 存在を知ってよいか。公開はメンバー全員、非公開と DM は参加者だけ */
	public boolean canSee(long channelId, long userId) {
		return seen(workspaces.findChannelAccess(channelId, userId));
	}

	private static boolean seen(ChannelAccess channel) {
		return channel != null && (channel.kind().equals("PUBLIC") || channel.isParticipant());
	}

	/** チャンネルの操作（削除・参加・退出・招待）。DM は当事者でも無いものとして扱う（design.md §3.2 の 5） */
	public ChannelAccess operableChannel(long channelId, long userId) {
		ChannelAccess channel = visibleChannel(channelId, userId);
		if (channel.kind().equals("DM")) {
			throw channelNotFound();
		}
		return channel;
	}

	public void requireParticipant(ChannelAccess channel, long userId) {
		if (!channel.isParticipant()) {
			log.warn("参加していない人の操作を止めた userId={} workspaceId={}", userId, channel.workspaceId());
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "このチャンネルに参加していません");
		}
	}

	/**
	 * 参加の記録を足す前に、相手のメンバーの行を押さえる（同時のキックの後に記録が残らないように）。
	 * トランザクションの中で呼ぶ
	 */
	public boolean lockMember(long workspaceId, long userId) {
		return workspaces.lockMember(workspaceId, userId) != null;
	}

	/**
	 * 書き込む前の確認。参加と所属の行を押さえるので、同時のキックや退出は書き込みの後になる
	 * （design.md §1）。トランザクションの中で呼ぶ
	 */
	public void requireWriter(long channelId, long userId) {
		ChannelAccess channel = visibleChannel(channelId, userId);
		requireParticipant(channel, userId);
		if (workspaces.lockParticipant(channelId, userId) == null) {
			throw channelNotFound();
		}
		// 相手が退出した DM は読むだけ（AC-55）
		if (channel.kind().equals("DM") && workspaces.lockDmMembers(channelId).size() < 2) {
			log.warn("相手が退出した DM への書き込みを止めた userId={} channelId={}", userId, channelId);
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "相手はこのワークスペースを退出しました");
		}
	}

	/** DM は本人あての宛先に配る。DM でなければ空（チャンネルの宛先に配る） */
	public List<Long> dmRecipients(long channelId) {
		return workspaces.findDmRecipients(channelId);
	}

	/** 在席を知らせてよい相手。同じワークスペースのメンバーだけ（A-24） */
	public List<Long> colleagues(long userId) {
		return workspaces.findColleagues(userId);
	}

	/** 中身（添付）を読んでよいか。参加者だけ（公開チャンネルでも、DM でも同じ） */
	public boolean canRead(long channelId, long userId) {
		ChannelAccess channel = workspaces.findChannelAccess(channelId, userId);
		return channel != null && channel.isParticipant();
	}

	/** 保存しない知らせ（入力中）を送ってよいか。行は押さえない。保存する書き込みは requireWriter で確かめる */
	public boolean canWrite(long channelId, long userId) {
		ChannelAccess channel = workspaces.findChannelAccess(channelId, userId);
		return channel != null && channel.isParticipant()
				&& (!channel.kind().equals("DM") || workspaces.findDmRecipients(channelId).size() == 2);
	}

	/** リアルタイムの配信を受け取ってよいか。DM は /user の宛先で配るので、ここでは断る */
	public boolean canSubscribe(long channelId, long userId) {
		ChannelAccess channel = workspaces.findChannelAccess(channelId, userId);
		return channel != null && channel.isParticipant() && !channel.kind().equals("DM");
	}

	private static ResponseStatusException channelNotFound() {
		return new ResponseStatusException(HttpStatus.NOT_FOUND, "この場所は見られません");
	}

	private boolean ownerOrNot(long workspaceId, long userId) {
		Boolean owner = workspaces.findOwnership(workspaceId, userId);
		if (owner == null) {
			log.warn("入っていない場所への操作を止めた userId={} workspaceId={}", userId, workspaceId);
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "この場所は見られません");
		}
		return owner;
	}
}
