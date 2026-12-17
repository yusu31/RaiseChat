package com.raisechat.channel;

import jakarta.validation.constraints.NotBlank;

record DmRequest(@NotBlank(message = "相手を選んでください") String loginId) {
}
