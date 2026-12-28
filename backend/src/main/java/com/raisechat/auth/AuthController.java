package com.raisechat.auth;

import com.raisechat.user.MeResponse;
import com.raisechat.user.UserMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.authentication.session.SessionAuthenticationStrategy;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
class AuthController {

	private static final Logger log = LoggerFactory.getLogger(AuthController.class);

	private final UserMapper users;
	private final PasswordEncoder passwordEncoder;
	private final AuthenticationManager authenticationManager;
	private final SessionAuthenticationStrategy sessionStrategy;
	private final SecurityContextRepository contextRepository;
	private final boolean registrationEnabled;
	private final RegistrationService registration;
	private final LoginAttemptService attempts;
	private final ClientIp clientIp;

	AuthController(UserMapper users, PasswordEncoder passwordEncoder, AuthenticationManager authenticationManager,
			SessionAuthenticationStrategy sessionStrategy, SecurityContextRepository contextRepository,
			@Value("${raisechat.registration.enabled}") boolean registrationEnabled,
			RegistrationService registration, LoginAttemptService attempts, ClientIp clientIp) {
		this.users = users;
		this.passwordEncoder = passwordEncoder;
		this.authenticationManager = authenticationManager;
		this.sessionStrategy = sessionStrategy;
		this.contextRepository = contextRepository;
		this.registrationEnabled = registrationEnabled;
		this.registration = registration;
		this.attempts = attempts;
		this.clientIp = clientIp;
	}

	@PostMapping("/register")
	@ResponseStatus(HttpStatus.CREATED)
	void register(@Valid @RequestBody RegisterRequest request) {
		// 知らない人の登録が続いたときに、すぐ止められるようにする（ADR-0013）
		if (!registrationEnabled) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "新規登録は停止しています");
		}
		// 上限なら、重いハッシュの計算をする前に断る
		registration.requireRoom();
		try {
			// 先に「使われていないか」を調べると同時の登録をすり抜けるので、DB の一意の索引に任せる
			registration.insert(request.loginId(), passwordEncoder.encode(request.password()));
		}
		catch (DuplicateKeyException e) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "このユーザーID はすでに使われています");
		}
		log.info("利用者を登録した userId={}", users.findByLoginId(request.loginId()).id());
	}

	@PostMapping("/login")
	MeResponse login(@Valid @RequestBody LoginRequest body, HttpServletRequest request,
			HttpServletResponse response) {
		String ip = clientIp.resolve(request);
		// 止めている間は、重いハッシュの計算をする前に断る（design.md §4.1）
		if (!attempts.tryAcquire(body.loginId(), ip)) {
			throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "しばらくしてから試してください");
		}
		Authentication authentication;
		try {
			authentication = authenticationManager.authenticate(
					UsernamePasswordAuthenticationToken.unauthenticated(body.loginId(), body.password()));
		}
		catch (AuthenticationException e) {
			// 入力した値と IP は出さない
			log.warn("ログインに失敗した");
			throw e;
		}
		attempts.succeeded(body.loginId(), ip);
		// セッション番号と CSRF トークンを入れ替える（ログイン前の番号を知る人に乗っ取らせないため）
		sessionStrategy.onAuthentication(authentication, request, response);
		SecurityContext context = SecurityContextHolder.createEmptyContext();
		context.setAuthentication(authentication);
		SecurityContextHolder.setContext(context);
		contextRepository.saveContext(context, request, response);
		log.info("ログインした userId={}", authentication.getName());
		return MeResponse.from(users.findById(Long.parseLong(authentication.getName())));
	}
}
