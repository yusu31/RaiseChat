package com.raisechat.realtime;

/** その人の WebSocket の接続が 1 本増えた（open）か、1 本切れた */
record ConnectionEvent(long userId, boolean open) {
}
