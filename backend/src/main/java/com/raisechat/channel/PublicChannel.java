package com.raisechat.channel;

/** 公開チャンネルの一覧の 1 行（#14） */
record PublicChannel(long id, String name, int memberCount, boolean joined) {
}
