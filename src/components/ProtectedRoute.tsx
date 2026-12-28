import { useEffect, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useOutletContext } from 'react-router-dom';
import type { BasketContext } from '../lib/cart';
import { apiFetch, authClient, loginDestination, unavailableMessage, type Account } from '../lib/auth-client';
import { managerLoginDestination, managerReturnPath } from '../lib/inventory';
import { LoadingState } from './LoadingState';

type Result =
  | { state: 'loading' | 'guest' | 'error' }
  | { state: 'signed-in'; account: Account };

export type CustomerContext = { account: Account; basket: BasketContext };

export function ProtectedRoute({ product = false, customer = false }: { product?: boolean; customer?: boolean }) {
  const { pathname, search, hash, key } = useLocation();
  const basket = useOutletContext<BasketContext>();
  const session = authClient.useSession();
  const sessionId = session.data?.user.id;
  const checkingSession = session.isPending && !sessionId;
  const identity = JSON.stringify([sessionId, customer ? basket.customerId : undefined]);
  const [loaded, setLoaded] = useState<{ key: string; identity: string; result: Result }>();
  const [retry, setRetry] = useState(0);
  const result: Result = !checkingSession && loaded?.identity === identity &&
    ((!product && !customer) || loaded.key === key) ? loaded.result : { state: 'loading' };

  useEffect(() => {
    if (checkingSession) return;
    const controller = new AbortController();
    function finish(result: Result) {
      if (!controller.signal.aborted) setLoaded({ key, identity, result });
    }
    async function load() {
      try {
        const response = await apiFetch('/api/v1/account', controller.signal);
        if (response.status === 401) {
          finish({ state: 'guest' });
          return;
        }
        if (!response.ok) throw new Error('Account request failed');
        const account = await response.json() as Account;
        if (!account.user?.id || (sessionId && account.user.id !== sessionId)) throw new Error('Account changed');
        finish({ state: 'signed-in', account });
      } catch {
        finish({ state: 'error' });
      }
    }
    void load();
    return () => controller.abort();
  }, [checkingSession, identity, key, retry, sessionId]);

  if (result.state === 'guest') {
    const next = product ? pathname : pathname + search + hash;
    const destination = managerReturnPath(pathname) ? managerLoginDestination(pathname) : loginDestination(next);
    return <Navigate replace to={destination} />;
  }
  if (result.state === 'signed-in') {
    if (customer && result.account.user.role !== 'customer') {
      return (
        <div className="shell">
          <section className="utility-page account-status">
            <h1>Customer access required</h1>
            <p>Use a customer account to view a basket or check out.</p>
            <Link className="button dark-button" to="/dashboard">Back to dashboard</Link>
          </section>
        </div>
      );
    }
    return <Outlet context={product ? basket : customer ? { account: result.account, basket } satisfies CustomerContext : result.account} />;
  }

  return (
    <div className="shell">
      <section className="utility-page account-status">
        <h1>{product ? 'Product details' : customer ?
          (pathname === '/cart' ? 'Your basket' : pathname.startsWith('/orders/') ? 'Order status' : 'Checkout') : 'Dashboard'}</h1>
        {result.state === 'loading' ? <LoadingState label="Checking your account…" /> : (
          <>
            <p role="alert">{unavailableMessage}</p>
            <div className="account-status-actions">
              <button type="button" className="button dark-button" onClick={() => { setLoaded(undefined); setRetry(retry + 1); }}>Try again</button>
              <Link className="auth-link" to={product ? '/shop' : '/'}>{product ? 'Back to shop' : 'Back to market'}</Link>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
