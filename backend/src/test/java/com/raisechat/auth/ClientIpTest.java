package com.raisechat.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.mock.web.MockHttpServletRequest;

class ClientIpTest {

	private static final String HEADER = "CloudFront-Viewer-Address";

	private static MockHttpServletRequest request(String headerValue) {
		MockHttpServletRequest request = new MockHttpServletRequest();
		request.setRemoteAddr("10.0.0.5");
		if (headerValue != null) {
			request.addHeader(HEADER, headerValue);
		}
		return request;
	}

	@Test
	void 設定が無ければ接続の送り元を使いヘッダーは信じない() {
		assertThat(new ClientIp("").resolve(request("198.51.100.10:46532"))).isEqualTo("10.0.0.5");
	}

	@ParameterizedTest
	@CsvSource({
			"198.51.100.10:46532, 198.51.100.10",
			"[2001:db8::1]:46532, 2001:db8:0:0:0:0:0:1",
			"2001:db8::1:46532, 2001:db8:0:0:0:0:0:1" })
	void 設定したヘッダーからポートを除いて読む(String value, String expected) {
		assertThat(new ClientIp(HEADER).resolve(request(value))).isEqualTo(expected);
	}

	@ParameterizedTest
	@CsvSource(value = { "NULL", "abc:1", "198.51.100.10", "example.com:80" }, nullValues = "NULL")
	void ヘッダーが無いか形が違えば分からないとする(String value) {
		assertThat(new ClientIp(HEADER).resolve(request(value))).isNull();
	}
}
