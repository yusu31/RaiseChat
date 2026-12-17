package com.raisechat;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
class RaisechatApplicationTests {

	@Test
	void contextLoads() {
	}

}

// CI が落ちることの確認用
class BrokenOnPurposeTest {
	@org.junit.jupiter.api.Test
	void fails() {
		org.junit.jupiter.api.Assertions.fail("CI check");
	}
}
