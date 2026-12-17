package com.raisechat.channel;

/** 自分から見た DM。left は相手がワークスペースを退出したか（AC-55） */
record Dm(long channelId, String loginId, String displayName, boolean hasAvatar, boolean left) {
}
