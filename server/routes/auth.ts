import { Router, type Request, type Response } from 'express';
import {
  GOOGLE_AUTHORIZE_URL,
  GOOGLE_OAUTH_SCOPE,
  GOOGLE_TOKEN_URL,
  GOOGLE_USERINFO_URL,
} from '../constants.ts';
import {
  getResetCookieOptions,
  getSessionCookieOptions,
  getStateCookieOptions,
  requireAuthenticatedAccount,
} from '../httpHelpers.ts';
import {
  RESET_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  getExpectedOrigin,
  getInitiatorOrigin,
  getRedirectUri,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  takeOneTimeCrossOriginForward,
} from '../oauthHelpers.ts';
import {
  changeOrSetAccountPassword,
  completePasswordReset,
  createUserSession,
  getAccountBySessionId,
  loginNativeAccount,
  registerNativeAccount,
  revokeUserSession,
  startPasswordReset,
  syncLegacyAccountData,
  toCustomerDto,
  updateAccountProfile,
  upsertOrSyncGoogleAccount,
} from '../petCareStore.ts';
import type { BookingRecord, PetProfile } from '../../src/types/petCare.ts';

export const authRouter = Router();

authRouter.get('/api/auth/google/config', (req: Request, res: Response) => {
  const clientId = (process.env['GOOGLE_CLIENT_ID'] || '').trim();
  const clientSecret = (process.env['GOOGLE_CLIENT_SECRET'] || '').trim();
  res.json({
    configured: Boolean(clientId && clientSecret),
    redirectUri: getRedirectUri('/auth/callback', req),
  });
});

authRouter.get('/api/auth/google/url', (req: Request, res: Response) => {
  const clientId = (process.env['GOOGLE_CLIENT_ID'] || '').trim();
  const clientSecret = (process.env['GOOGLE_CLIENT_SECRET'] || '').trim();
  if (!clientId || !clientSecret) {
    res.status(503).json({
      error: 'GOOGLE_OAUTH_NOT_CONFIGURED',
      message:
        'Đăng nhập Google Cloud Console chưa được cấu hình GOOGLE_CLIENT_ID và GOOGLE_CLIENT_SECRET trong Settings > Secrets.',
      redirectUri: getRedirectUri('/auth/callback', req),
    });
    return;
  }

  const mode = req.query['mode'] === 'link' ? 'link' : 'login';
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const existingAcc = mode === 'link' ? getAccountBySessionId(sid) : null;

  const initiatorOrigin = getInitiatorOrigin(req, req.query['origin']);
  const { state, nonce } = createOAuthState(
    existingAcc ? 'link' : 'login',
    existingAcc?.uid,
    initiatorOrigin,
  );

  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...getStateCookieOptions(req),
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getRedirectUri('/auth/callback', req),
    response_type: 'code',
    scope: GOOGLE_OAUTH_SCOPE,
    prompt: 'select_account',
    access_type: 'online',
    state,
  });
  res.json({ url: `${GOOGLE_AUTHORIZE_URL}?${params.toString()}` });
});

authRouter.get(['/auth/callback', '/auth/callback/'], async (req: Request, res: Response) => {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  if (!error && code && state && !stateNonce) {
    const forwardOrigin = takeOneTimeCrossOriginForward(state, req);
    if (forwardOrigin) {
      const expectedOrigin = getExpectedOrigin(req);
      if (forwardOrigin !== expectedOrigin) {
        const forwardParams = new URLSearchParams({ code, state });
        res.redirect(302, `${forwardOrigin}/auth/callback?${forwardParams.toString()}`);
        return;
      }
    }
  }

  res.clearCookie(STATE_COOKIE_NAME, getStateCookieOptions(req));

  const stateCheck = consumeOAuthState(state, stateNonce);
  if (error || !code || !stateCheck.valid) {
    console.warn('Google OAuth callback rejected:', {
      hasError: Boolean(error),
      hasCode: Boolean(code),
      hasState: Boolean(state),
      hasStateCookie: Boolean(stateNonce),
      stateValid: stateCheck.valid,
    });
    res
      .status(400)
      .type('html')
      .send(
        renderOAuthCallbackHtml(
          false,
          error === 'access_denied'
            ? 'Bạn đã hủy đăng nhập Google.'
            : !stateNonce
              ? 'Trình duyệt chưa gửi cookie xác thực. Vui lòng bật cookie cho trang web và đăng nhập lại.'
              : 'Phiên xác thực Google không hợp lệ hoặc đã hết hạn.',
        ),
      );
    return;
  }

  const clientId = (process.env['GOOGLE_CLIENT_ID'] || '').trim();
  const clientSecret = (process.env['GOOGLE_CLIENT_SECRET'] || '').trim();
  if (!clientId || !clientSecret) {
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'Thiếu cấu hình Google OAuth trên máy chủ.'));
    return;
  }

  try {
    const tokenResp = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: getRedirectUri('/auth/callback', req),
      }),
    });

    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      error?: string;
      error_description?: string;
    };
    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
    }

    const userResp = await fetch(GOOGLE_USERINFO_URL, {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const userInfo = (await userResp.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    if (!userResp.ok || !userInfo.sub || !userInfo.email || userInfo.email_verified !== true) {
      throw new Error('Tài khoản Google chưa xác minh email.');
    }

    const { account } = upsertOrSyncGoogleAccount({
      sub: userInfo.sub,
      email: userInfo.email,
      displayName: userInfo.name || userInfo.email.split('@')[0],
      avatarUrl: typeof userInfo.picture === 'string' ? userInfo.picture : undefined,
      linkUid: stateCheck.mode === 'link' ? stateCheck.linkUid : undefined,
    });

    const sessionId = createUserSession(account.uid);
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...getSessionCookieOptions(req),
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('Google OAuth callback error:', err);
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'Không thể hoàn tất xác thực Google. Vui lòng thử lại.'));
  }
});

authRouter.get('/api/auth/me', (req: Request, res: Response) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const acc = getAccountBySessionId(sid);
  if (!acc) {
    res.json({
      authenticated: false,
      customer: null,
      pets: [],
      bookings: [],
      aiQuotaTimestamps: [],
    });
    return;
  }
  res.json({
    authenticated: true,
    customer: toCustomerDto(acc),
    pets: acc.pets,
    bookings: acc.bookings,
    aiQuotaTimestamps: acc.aiQuotaTimestamps,
  });
});

authRouter.post('/api/auth/register', (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'FORBIDDEN_ORIGIN', message: 'Nguồn yêu cầu không hợp lệ.' });
    return;
  }
  const body = req.body as {
    displayName?: unknown;
    email?: unknown;
    password?: unknown;
    phone?: unknown;
    notificationEmail?: unknown;
  };

  try {
    const account = registerNativeAccount({
      displayName: typeof body.displayName === 'string' ? body.displayName : '',
      email: typeof body.email === 'string' ? body.email : '',
      password: typeof body.password === 'string' ? body.password : '',
      phone: typeof body.phone === 'string' ? body.phone : '',
      notificationEmail:
        typeof body.notificationEmail === 'string' && body.notificationEmail.trim()
          ? body.notificationEmail
          : undefined,
    });

    const sessionId = createUserSession(account.uid);
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...getSessionCookieOptions(req),
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.status(201).json({
      customer: toCustomerDto(account),
      pets: account.pets,
      bookings: account.bookings,
      aiQuotaTimestamps: account.aiQuotaTimestamps,
    });
  } catch (err) {
    const code = err instanceof Error ? err.message : 'REGISTER_FAILED';
    if (code === 'GOOGLE_ACCOUNT_EXISTS') {
      res.status(409).json({
        error: 'GOOGLE_ACCOUNT_EXISTS',
        message:
          'Email này đã đăng ký bằng Google trước đó. Hãy bấm "Đăng nhập bằng Google" (tự đồng bộ) hoặc vào "Quên mật khẩu" để xác minh SĐT và tạo mật khẩu riêng.',
      });
      return;
    }
    if (code === 'EMAIL_ALREADY_REGISTERED') {
      res.status(409).json({
        error: 'EMAIL_ALREADY_REGISTERED',
        message: 'Email này đã có tài khoản. Vui lòng đăng nhập hoặc dùng Quên mật khẩu.',
      });
      return;
    }
    const messageMap: Record<string, string> = {
      INVALID_NAME: 'Vui lòng nhập họ tên tối thiểu 2 ký tự.',
      INVALID_EMAIL: 'Địa chỉ email không hợp lệ.',
      INVALID_PASSWORD: 'Mật khẩu phải từ 6 đến 128 ký tự.',
      INVALID_PHONE: 'Vui lòng nhập số điện thoại hợp lệ (tối thiểu 8 chữ số) để nhận thông báo & khôi phục tài khoản.',
    };
    res.status(400).json({
      error: code,
      message: messageMap[code] || 'Không thể đăng ký tài khoản.',
    });
  }
});

authRouter.post('/api/auth/login', (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'FORBIDDEN_ORIGIN', message: 'Nguồn yêu cầu không hợp lệ.' });
    return;
  }
  const body = req.body as { email?: unknown; password?: unknown };
  try {
    const account = loginNativeAccount({
      email: typeof body.email === 'string' ? body.email : '',
      password: typeof body.password === 'string' ? body.password : '',
    });
    const sessionId = createUserSession(account.uid);
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...getSessionCookieOptions(req),
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.json({
      customer: toCustomerDto(account),
      pets: account.pets,
      bookings: account.bookings,
      aiQuotaTimestamps: account.aiQuotaTimestamps,
    });
  } catch (err) {
    const code = err instanceof Error ? err.message : 'INVALID_CREDENTIALS';
    if (code === 'GOOGLE_ONLY_ACCOUNT') {
      res.status(401).json({
        error: 'GOOGLE_ONLY_ACCOUNT',
        message:
          'Tài khoản này trước đó đăng ký bằng Google và chưa có mật khẩu website. Bạn hãy bấm "Đăng nhập bằng Google" rồi vào Quản lý tài khoản để tạo mật khẩu nhé.',
      });
      return;
    }
    res.status(401).json({
      error: 'INVALID_CREDENTIALS',
      message: 'Email hoặc mật khẩu chưa chính xác.',
    });
  }
});

authRouter.post('/api/auth/logout', (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'FORBIDDEN_ORIGIN', message: 'Nguồn yêu cầu không hợp lệ.' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  revokeUserSession(sid);
  res.clearCookie(SESSION_COOKIE_NAME, getSessionCookieOptions(req));
  res.json({ ok: true });
});

authRouter.post('/api/auth/forgot-password', (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'FORBIDDEN_ORIGIN', message: 'Nguồn yêu cầu không hợp lệ.' });
    return;
  }
  const body = req.body as { email?: unknown; phone?: unknown };
  try {
    const result = startPasswordReset({
      email: typeof body.email === 'string' ? body.email : '',
      phone: typeof body.phone === 'string' ? body.phone : '',
    });
    res.cookie(RESET_COOKIE_NAME, result.challengeNonce, {
      ...getResetCookieOptions(req),
      maxAge: 10 * 60 * 1000,
    });
    res.json({
      ok: true,
      challengeId: result.challengeId,
      maskedEmail: result.maskedEmail,
      verificationCode: result.verificationCode,
    });
  } catch (err) {
    const code = err instanceof Error ? err.message : 'RESET_FAILED';
    const messageMap: Record<string, string> = {
      ACCOUNT_NOT_FOUND: 'Không tìm thấy tài khoản nào ứng với email này.',
      USE_GOOGLE_RECOVERY:
        'Tài khoản Google này chưa lưu số điện thoại. Vui lòng bấm "Đăng nhập bằng Google" để vào lại tài khoản và đặt mật khẩu mới.',
      PHONE_VERIFICATION_UNAVAILABLE: 'Tài khoản chưa có số điện thoại xác minh.',
      PHONE_MISMATCH: 'Số điện thoại chưa khớp với số điện thoại đã đăng ký của tài khoản này.',
    };
    res.status(400).json({
      error: code,
      message: messageMap[code] || 'Không thể xác minh khôi phục mật khẩu.',
    });
  }
});

authRouter.post('/api/auth/reset-password', (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'FORBIDDEN_ORIGIN', message: 'Nguồn yêu cầu không hợp lệ.' });
    return;
  }
  const body = req.body as {
    challengeId?: unknown;
    email?: unknown;
    code?: unknown;
    newPassword?: unknown;
  };
  const challengeNonce = req.cookies?.[RESET_COOKIE_NAME] as string | undefined;

  try {
    const account = completePasswordReset({
      challengeId: typeof body.challengeId === 'string' ? body.challengeId : '',
      challengeNonce,
      email: typeof body.email === 'string' ? body.email : '',
      code: typeof body.code === 'string' ? body.code : '',
      newPassword: typeof body.newPassword === 'string' ? body.newPassword : '',
    });
    res.clearCookie(RESET_COOKIE_NAME, getResetCookieOptions(req));
    const sessionId = createUserSession(account.uid);
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...getSessionCookieOptions(req),
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.json({
      ok: true,
      customer: toCustomerDto(account),
      pets: account.pets,
      bookings: account.bookings,
      aiQuotaTimestamps: account.aiQuotaTimestamps,
    });
  } catch (err) {
    const code = err instanceof Error ? err.message : 'RESET_FAILED';
    const messageMap: Record<string, string> = {
      INVALID_PASSWORD: 'Mật khẩu mới phải từ 6 đến 128 ký tự.',
      RESET_EXPIRED: 'Phiên khôi phục đã hết hạn. Vui lòng gửi lại yêu cầu.',
      RESET_FORBIDDEN: 'Phiên khôi phục không hợp lệ.',
      TOO_MANY_ATTEMPTS: 'Bạn đã nhập sai quá 5 lần. Vui lòng yêu cầu mã mới.',
      INVALID_CODE: 'Mã xác thực chưa đúng. Vui lòng kiểm tra lại.',
    };
    res.status(400).json({
      error: code,
      message: messageMap[code] || 'Không thể đặt lại mật khẩu.',
    });
  }
});

authRouter.patch('/api/account/profile', (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
    return;
  }
  const acc = requireAuthenticatedAccount(req, res);
  if (!acc) return;

  const body = req.body as {
    displayName?: unknown;
    phone?: unknown;
    notificationEmail?: unknown;
    address?: unknown;
  };

  try {
    const updated = updateAccountProfile(acc.uid, {
      ...(typeof body.displayName === 'string' ? { displayName: body.displayName } : {}),
      ...(typeof body.phone === 'string' ? { phone: body.phone } : {}),
      ...(typeof body.notificationEmail === 'string'
        ? { notificationEmail: body.notificationEmail }
        : {}),
      ...(typeof body.address === 'string' ? { address: body.address } : {}),
    });
    res.json({ customer: toCustomerDto(updated) });
  } catch (err) {
    const code = err instanceof Error ? err.message : 'UPDATE_FAILED';
    const messageMap: Record<string, string> = {
      INVALID_NAME: 'Tên hiển thị phải có tối thiểu 2 ký tự.',
      INVALID_PHONE: 'Số điện thoại phải có tối thiểu 8 chữ số.',
      INVALID_EMAIL: 'Email nhận thông báo không hợp lệ.',
    };
    res.status(400).json({
      error: code,
      message: messageMap[code] || 'Không thể cập nhật thông tin tài khoản.',
    });
  }
});

authRouter.post('/api/account/change-password', (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
    return;
  }
  const acc = requireAuthenticatedAccount(req, res);
  if (!acc) return;

  const body = req.body as { currentPassword?: unknown; newPassword?: unknown };
  try {
    const updated = changeOrSetAccountPassword(acc.uid, {
      currentPassword:
        typeof body.currentPassword === 'string' ? body.currentPassword : undefined,
      newPassword: typeof body.newPassword === 'string' ? body.newPassword : '',
    });
    res.json({ customer: toCustomerDto(updated) });
  } catch (err) {
    const code = err instanceof Error ? err.message : 'PASSWORD_UPDATE_FAILED';
    const messageMap: Record<string, string> = {
      INVALID_PASSWORD: 'Mật khẩu mới phải từ 6 đến 128 ký tự.',
      WRONG_CURRENT_PASSWORD: 'Mật khẩu hiện tại chưa chính xác.',
    };
    res.status(400).json({
      error: code,
      message: messageMap[code] || 'Không thể đổi mật khẩu lúc này.',
    });
  }
});

authRouter.post('/api/account/sync-legacy', (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
    return;
  }
  const acc = requireAuthenticatedAccount(req, res);
  if (!acc) return;

  const body = req.body as {
    legacyEmail?: unknown;
    phone?: unknown;
    pets?: unknown;
    bookings?: unknown;
    aiQuotaTimestamps?: unknown;
  };

  try {
    const result = syncLegacyAccountData(acc.uid, {
      legacyEmail: typeof body.legacyEmail === 'string' ? body.legacyEmail : undefined,
      phone: typeof body.phone === 'string' ? body.phone : undefined,
      pets: Array.isArray(body.pets) ? (body.pets as PetProfile[]) : undefined,
      bookings: Array.isArray(body.bookings) ? (body.bookings as BookingRecord[]) : undefined,
      aiQuotaTimestamps: Array.isArray(body.aiQuotaTimestamps)
        ? (body.aiQuotaTimestamps as number[])
        : undefined,
    });
    res.json({
      customer: toCustomerDto(result.account),
      pets: result.account.pets,
      bookings: result.account.bookings,
      aiQuotaTimestamps: result.account.aiQuotaTimestamps,
      importedPets: result.importedPets,
      importedBookings: result.importedBookings,
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'SYNC_FAILED',
      message: 'Không thể đồng bộ dữ liệu cũ vào tài khoản.',
    });
  }
});
