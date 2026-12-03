import { suggestUsername, usernameProblem } from './username.util';

describe('usernameProblem', () => {
  it.each(['bataa_mlbb', 'nomin.gg', 'Abc', 'a1234567890123456789'])('accepts %s', (name) => {
    expect(usernameProblem(name)).toBeNull();
  });

  it.each(['ab', 'a12345678901234567890', 'бат', 'with space', 'dash-name', '.dot', 'dot.', 'a..b', ''])('rejects %s as invalid', (name) => {
    expect(usernameProblem(name)).toBe('invalid');
  });

  it.each(['admin', 'ADMIN', 'saftaz', 'SaFtAz', 'support', 'api', 'root', 'moderator', 'saftaz_official', 'admin.bat', 'deleted_123'])(
    'rejects %s as reserved',
    (name) => expect(usernameProblem(name)).toBe('reserved'),
  );
});

describe('suggestUsername', () => {
  it('transliterates Mongolian Cyrillic names', () => {
    expect(suggestUsername('Бат-Эрдэнэ')).toBe('bat_erdene');
    expect(suggestUsername('Өлзий Хүрэл')).toBe('ulzii_khurel');
  });

  it('always returns a valid, non-reserved name', () => {
    for (const raw of ['Saftaz', 'admin', '!!', 'a', 'Very Long Display Name From Google Account', '😀😀😀', '']) {
      const name = suggestUsername(raw);
      expect(usernameProblem(name)).toBeNull();
    }
  });
});
