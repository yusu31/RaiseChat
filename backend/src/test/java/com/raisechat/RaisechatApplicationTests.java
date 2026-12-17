package com.raisechat;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

@SpringBootTest
@Import(PostgresTestConfig.class)
class RaisechatApplicationTests {

	@Test
	void contextLoads() {
	}

}
