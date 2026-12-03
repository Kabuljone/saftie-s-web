import { validateConfig } from './config.validation';
import { trustProxySetting } from './utils/request.util';

const prod = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgresql://x',
  JWT_SECRET: 'x'.repeat(40),
  ENCRYPTION_KEY: 'k',
  FRONTEND_URL: 'https://saftaz.mn',
  COOKIE_DOMAIN: '.saftaz.mn',
};

describe('validateConfig', () => {
  it('accepts a complete production config', () => {
    expect(() => validateConfig(prod)).not.toThrow();
  });

  it.each([
    ['COOKIE_DOMAIN missing', { COOKIE_DOMAIN: undefined }, 'COOKIE_DOMAIN'],
    ['short JWT secret', { JWT_SECRET: 'short' }, 'JWT_SECRET'],
    ['http frontend', { FRONTEND_URL: 'http://saftaz.mn' }, 'https'],
    ['dev login on', { DEV_LOGIN_ENABLED: 'true' }, 'DEV_LOGIN_ENABLED'],
    ['encryption key missing', { ENCRYPTION_KEY: undefined }, 'ENCRYPTION_KEY'],
  ])('rejects production with %s', (_label, override, msg) => {
    expect(() => validateConfig({ ...prod, ...override })).toThrow(msg);
  });

  it('is lenient in development', () => {
    expect(() => validateConfig({ NODE_ENV: 'development', DATABASE_URL: 'x', JWT_SECRET: 'dev', DEV_LOGIN_ENABLED: 'true' })).not.toThrow();
  });
});

describe('trustProxySetting', () => {
  it.each([
    [undefined, 1],
    ['', 1],
    ['2', 2],
    ['true', true],
    ['false', false],
    ['loopback, 10.0.0.0/8', ['loopback', '10.0.0.0/8']],
  ])('%p -> %p', (raw, expected) => expect(trustProxySetting(raw)).toEqual(expected));
});
