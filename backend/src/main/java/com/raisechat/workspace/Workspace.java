package com.raisechat.workspace;

/** 一覧と作成と更新の答え（design.md §4.1 の #8・#9）。icon・color はオーナーが選んだ見た目 */
record Workspace(long id, String name, boolean isOwner, String icon, String color) {
}
