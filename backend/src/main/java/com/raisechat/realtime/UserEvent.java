package com.raisechat.realtime;

/** 確定の後に、本人だけへ配る */
public record UserEvent(long userId, Object payload) {
}
