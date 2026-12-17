package com.raisechat.realtime;

/** 確定（commit）の後に、そのチャンネルの参加者へ配る */
public record ChannelEvent(long channelId, Object payload) {
}
