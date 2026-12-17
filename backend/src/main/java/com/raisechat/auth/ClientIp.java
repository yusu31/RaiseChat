package com.raisechat.auth;

import jakarta.servlet.http.HttpServletRequest;
import java.net.InetAddress;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * 回数の制限で使う送り元の IP（ADR-0008）。公開では CloudFront が付けるヘッダー
 * （値は「IP:ポート」）を設定で指定する。指定が無ければ接続の送り元を使う。
 */
@Component
class ClientIp {

	private static final Logger log = LoggerFactory.getLogger(ClientIp.class);

	private final String header;

	ClientIp(@Value("${raisechat.login.client-ip-header:}") String header) {
		this.header = header;
	}

	/** 分からないときは null */
	String resolve(HttpServletRequest request) {
		if (header.isBlank()) {
			return request.getRemoteAddr();
		}
		String value = request.getHeader(header);
		int colon = value == null ? -1 : value.lastIndexOf(':');
		if (colon > 0) {
			String ip = value.substring(0, colon).replace("[", "").replace("]", "");
			try {
				// ofLiteral は名前解決をしない
				return InetAddress.ofLiteral(ip).getHostAddress();
			}
			catch (IllegalArgumentException e) {
				// 下の WARN へ
			}
		}
		log.warn("送り元の IP を示すヘッダーが無いか、形が違う");
		return null;
	}
}
