import { describe, expect, it } from 'vitest';
import { loginDestination, passwordMeetsPolicy, safeAccountReturn } from './lib/auth-client';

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

  it('returns to the selected product after login', () => {
    const path = '/products/abc_123-demo';
    expect(safeAccountReturn(path)).toBe(path);
    expect(new URL(loginDestination(path), 'https://market.test').searchParams.get('next')).toBe(path);
  });

  it.each([
    null, 'https://example.test/dashboard', '//example.test/dashboard', '/\\example.test/dashboard',
    '/dashboard/../login', '/dashboard%2f..%2flogin', '/login', '/api/auth/sign-out',
    '/cart/../login', '/checkout?store=a&store=b', '/checkout?store=%2F%2Felsewhere.test', '/products/../login', '/products/%2f%2fother.test', '/products/id/extra', '/products/id\n',
    '/orders/../login', '/orders/012345678901234567890123?next=https://example.test',
  ])('falls back to the dashboard for an unsafe or unrelated target %j', (target) => {
    expect(safeAccountReturn(target)).toBe('/dashboard');
  });

  it.each(['/cart', '/checkout?store=market_123', '/orders/012345678901234567890123',
    '/orders/478910ad-fc5a-4455-858d-df3f92121ebf'])('returns to a safe customer path %s', (path) => {
    expect(safeAccountReturn(path)).toBe(path);
    expect(new URL(loginDestination(path), 'https://market.test').searchParams.get('next')).toBe(path);
  });
});

describe('customer dashboard login return paths', () => {
  it.each(['/dashboard/profile', '/dashboard/orders', '/dashboard/orders?page=2'])('restores %s', (target) => {
    expect(safeAccountReturn(target)).toBe(target);
    expect(new URL(loginDestination(target), 'https://market.test').searchParams.get('next')).toBe(target);
  });

  it.each(['/dashboard/orders?page=0', '/dashboard/orders?page=2&next=//example.test',
    '/dashboard/profile/..', '/dashboard/orders?page=1&page=2'])('rejects unsupported targets %s', (target) => {
    expect(safeAccountReturn(target)).toBe('/dashboard');
  });
});

describe('administrator login return paths', () => {
  it.each(['/dashboard/managers?status=inactive&q=Orchard', '/dashboard/transactions?status=expired&page=2',
    '/dashboard/transactions/COD-1234567890abcdef01234567?status=paid'])('restores %s', (target) => {
    expect(safeAccountReturn(target)).toBe(target);
    expect(new URL(loginDestination(target), 'https://market.test').searchParams.get('next')).toBe(target);
  });
  it.each(['/dashboard/managers/..', '/dashboard/transactions/../profile',
    '/dashboard/transactions/%2f%2felsewhere.test'])('rejects %s', (target) => {
    expect(safeAccountReturn(target)).toBe('/dashboard');
  });
});
