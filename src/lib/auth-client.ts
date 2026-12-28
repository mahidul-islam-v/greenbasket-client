import { useEffect, useState } from 'react';
import { createAuthClient } from 'better-auth/react';

const apiOrigin = import.meta.env.VITE_API_URL?.trim().replace(/\/$/, '') ?? '';
export const authClient = createAuthClient({ baseURL: apiOrigin || undefined });

export type AccountChoice = 'customer' | 'store-manager';

export type Account = {
  user: { id: string; name: string; email: string; image: string | null; phone?: string; address?: string; role: AccountChoice | 'admin' };
  dashboard: 'customer' | 'manager' | 'manager-pending' | 'admin';
  storeId: string | null;
};

export const unavailableMessage = 'Account services are currently unavailable.';
export const passwordMessage = '6–128 characters with an uppercase and a lowercase letter.';

export function passwordMeetsPolicy(password: string) {
  return password.length >= 6 && password.length <= 128 && /[A-Z]/.test(password) && /[a-z]/.test(password);
}

export function safeAccountReturn(target: string | null) {
  if (target && !/[\u0000-\u001f\u007f]/.test(target) &&
      (/^\/dashboard\/?(?:[?#][^\\]*)?$/.test(target) || /^\/products\/[a-z\d_-]{1,128}$/i.test(target) ||
        target === '/cart' || target === '/checkout' || /^\/checkout\?store=[a-z\d_-]{1,128}$/i.test(target) ||
        /^\/orders\/(?:[a-f\d]{24}|[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12})$/i.test(target))) return target;
  return '/dashboard';
}

export function loginDestination(next: string) {
  return `/login?${new URLSearchParams({ next: safeAccountReturn(next) })}`;
}

export function apiFetch(path: string, signal?: AbortSignal, options?: RequestInit) {
  return fetch(`${apiOrigin}${path}`, { ...options, credentials: 'include', signal });
}

type Capabilities = { email: boolean; google: boolean; recovery: boolean };
const offline: Capabilities = { email: false, google: false, recovery: false };

export function useAuthCapabilities() {
  const [capabilities, setCapabilities] = useState<Capabilities>();
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await apiFetch('/api/v1/auth/capabilities', controller.signal);
        if (!response.ok) throw new Error('Capabilities unavailable');
        const data = await response.json() as Capabilities;
        if (!controller.signal.aborted) setCapabilities(data);
      } catch {
        if (!controller.signal.aborted) setCapabilities(offline);
      }
    }
    void load();
    return () => controller.abort();
  }, []);
  return capabilities;
}

export function authFailure(status: number | undefined, fallback: string) {
  return !status || status >= 500 ? unavailableMessage : fallback;
}
