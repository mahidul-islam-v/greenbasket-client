import { describe, expect, it } from 'vitest';
import { passwordMeetsPolicy, safeAccountReturn } from './lib/auth-client';

describe('account form validation and redirect targets', () => {
  it.each(['Abcdef', 'MarketPass', ' FreshA '])('accepts a mixed-case password %j', (password) => {
    expect(passwordMeetsPolicy(password)).toBe(true);
  });

  it.each(['abcde', 'abcdef', 'ABCDEF', 'Ab1!', 'Aa'.repeat(65)])('rejects an invalid password %j', (password) => {
    expect(passwordMeetsPolicy(password)).toBe(false);
  });

  it('restores the intended dashboard URL with its search and hash', () => {
    expect(safeAccountReturn('/dashboard?view=account#details')).toBe('/dashboard?view=account#details');
  });

  it.each([
    null, 'https://example.test/dashboard', '//example.test/dashboard', '/\\example.test/dashboard',
    '/dashboard/../login', '/dashboard%2f..%2flogin', '/login', '/api/auth/sign-out',
  ])('falls back to the dashboard for an unsafe or unrelated target %j', (target) => {
    expect(safeAccountReturn(target)).toBe('/dashboard');
  });
});
