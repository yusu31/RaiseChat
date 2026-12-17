package com.raisechat.channel;

/** 自分が参加しているチャンネル（design.md §4.1 の #13・#15） */
record Channel(long id, String name, String kind) {
}
