package com.raisechat.realtime;

/** 確定の後に、この人の接続を全部切る（ADR-0009 の A） */
public record DisconnectEvent(long userId) {
}
