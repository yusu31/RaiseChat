package com.raisechat.realtime;

/** 確定の後に、DM の当事者本人へ配る */
public record DmEvent(long userId, Object payload) {
}
