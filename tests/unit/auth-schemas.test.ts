import { describe, expect, it } from 'vitest';
import {
  newPasswordSchema,
  profileSchema,
  signInSchema,
  signUpSchema,
} from '../../src/lib/auth/schemas';
import { getSafeRedirectPath } from '../../src/lib/auth/redirect';

describe('authentication input schemas', () => {
  it('normalizes a valid sign-in email', () => {
    expect(
      signInSchema.parse({
        email: '  STUDENT@example.com ',
        password: 'secret',
      }),
    ).toEqual({ email: 'STUDENT@example.com', password: 'secret' });
  });

  it('rejects mismatched sign-up passwords', () => {
    expect(
      signUpSchema.safeParse({
        email: 'student@example.com',
        password: 'password-123',
        confirmPassword: 'password-456',
      }).success,
    ).toBe(false);
  });

  it('rejects new passwords shorter than eight characters', () => {
    expect(
      newPasswordSchema.safeParse({
        password: 'short',
        confirmPassword: 'short',
      }).success,
    ).toBe(false);
  });

  it('normalizes blank optional profile fields and semester', () => {
    expect(
      profileSchema.parse({
        displayName: '  Ana  ',
        institution: '',
        semester: '4',
      }),
    ).toEqual({ displayName: 'Ana', institution: null, semester: 4 });
  });

  it('rejects semesters outside the allowed range', () => {
    expect(
      profileSchema.safeParse({
        displayName: '',
        institution: '',
        semester: '21',
      }).success,
    ).toBe(false);
  });
});

describe('safe auth redirects', () => {
  it('preserves a local path and query string', () => {
    expect(getSafeRedirectPath('/app/account?welcome=1')).toBe(
      '/app/account?welcome=1',
    );
  });

  it('rejects absolute and protocol-relative destinations', () => {
    expect(getSafeRedirectPath('https://example.com')).toBe('/app');
    expect(getSafeRedirectPath('//example.com')).toBe('/app');
  });

  it('rejects backslash-based host redirects', () => {
    expect(getSafeRedirectPath('/\\example.com')).toBe('/app');
  });
});
