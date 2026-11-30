import { randomBytes } from 'crypto';
import { decrypt, encrypt, parseKey, sha256 } from './crypto.util';

describe('crypto.util (AES-256-GCM)', () => {
  const key = randomBytes(32);

  it('round-trips plaintext', () => {
    const token = 'ya29.a0AfH6SMB-oauth-access-token';
    const enc = encrypt(token, key);
    expect(enc.startsWith('v1.')).toBe(true);
    expect(enc).not.toContain(token);
    expect(decrypt(enc, key)).toBe(token);
  });

  it('uses a fresh IV for each encryption', () => {
    expect(encrypt('same', key)).not.toBe(encrypt('same', key));
  });

  it('fails with the wrong key', () => {
    const enc = encrypt('secret', key);
    expect(() => decrypt(enc, randomBytes(32))).toThrow();
  });

  it('detects tampering', () => {
    const [v, iv, tag, data] = encrypt('secret-value', key).split('.');
    const flipped = Buffer.from(data, 'base64url');
    flipped[0] ^= 0xff;
    expect(() => decrypt([v, iv, tag, flipped.toString('base64url')].join('.'), key)).toThrow();
  });

  it('parses base64 and hex keys and rejects bad lengths', () => {
    const raw = randomBytes(32);
    expect(parseKey(raw.toString('base64')).equals(raw)).toBe(true);
    expect(parseKey(raw.toString('hex')).equals(raw)).toBe(true);
    expect(() => parseKey(randomBytes(16).toString('base64'))).toThrow();
  });

  it('sha256 is stable hex', () => {
    expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});
