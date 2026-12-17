package com.raisechat.workspace;

/** ある利用者から見たチャンネル（削除していない、入っているワークスペースの中の物） */
public record ChannelAccess(long workspaceId, String kind, boolean isOwner, boolean isParticipant) {
}
