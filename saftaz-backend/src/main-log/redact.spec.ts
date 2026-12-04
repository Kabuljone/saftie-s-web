import { MAX_BODY_BYTES, REDACTED, redact, redactBody, redactUrl } from './redact';
import { skipMainLog } from './main-log.service';

describe('main log redaction', () => {
  it('hides passwords, codes and tokens but keeps the rest', () => {
    const out = redact({
      email: 'a@b.mn',
      password: 'hunter22!',
      newPassword: 'x',
      currentPassword: 'y',
      code: '123456',
      challengeId: '5d2c…',
      accessToken: 'eyJ…',
      refreshToken: 'r',
      nested: { clientSecret: 's', ok: 1 },
    }) as Record<string, unknown>;
    expect(out).toMatchObject({ email: 'a@b.mn', challengeId: '5d2c…', nested: { clientSecret: REDACTED, ok: 1 } });
    for (const k of ['password', 'newPassword', 'currentPassword', 'code', 'accessToken', 'refreshToken']) expect(out[k]).toBe(REDACTED);
  });

  it('keeps error codes and boolean flags', () => {
    expect(redact({ success: false, code: 'SESSION_EXPIRED', otpRequired: true })).toEqual({ success: false, code: 'SESSION_EXPIRED', otpRequired: true });
  });

  it('removes OAuth code/state and signatures from URLs', () => {
    expect(redactUrl('https://accounts.google.com/o?client_id=abc&state=s3cr3t&code=xyz')).toBe(
      `https://accounts.google.com/o?client_id=abc&state=${encodeURIComponent(REDACTED)}&code=${encodeURIComponent(REDACTED)}`,
    );
    expect(redact({ uploadUrl: 'https://r2/x?X-Amz-Signature=abc' })).toEqual({ uploadUrl: REDACTED });
    expect(redact({ url: 'https://r2/x?X-Amz-Signature=abc&a=1' })).toEqual({ url: `https://r2/x?X-Amz-Signature=${encodeURIComponent(REDACTED)}&a=1` });
  });

  it('cuts large bodies and long arrays', () => {
    const big = redactBody({ items: Array.from({ length: 500 }, (_, i) => ({ i, text: 'x'.repeat(200) })) }) as { items: unknown[] };
    expect(big.items).toHaveLength(51);
    const huge = redactBody({ a: 'y'.repeat(1_999), b: 'z'.repeat(1_999), c: Array.from({ length: 40 }, () => 'q'.repeat(1_000)) }) as { truncated: boolean; preview: string };
    expect(huge.truncated).toBe(true);
    expect(huge.preview.length).toBe(MAX_BODY_BYTES);
    expect(redactBody('')).toBeNull();
  });

  it('skips health checks, Swagger and CORS preflights', () => {
    expect(skipMainLog('GET', '/api/v1/health')).toBe(true);
    expect(skipMainLog('GET', '/api/docs/swagger-ui.css')).toBe(true);
    expect(skipMainLog('OPTIONS', '/api/v1/auth/login')).toBe(true);
    expect(skipMainLog('GET', '/api/v1/videos')).toBe(false);
  });
});
