import { useEffect, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useOutletContext } from 'react-router-dom';
import type { BasketContext } from '../lib/cart';
import { apiFetch, loginDestination, unavailableMessage, type Account } from '../lib/auth-client';
import { managerLoginDestination, managerReturnPath } from '../lib/inventory';

type Result =
  | { state: 'loading' | 'guest' | 'error' }
  | { state: 'signed-in'; account: Account };

export type CustomerContext = { account: Account; basket: BasketContext };

export function ProtectedRoute({ product = false, customer = false }: { product?: boolean; customer?: boolean }) {
  const { pathname, search, hash, key } = useLocation();
  const basket = useOutletContext<BasketContext>();
  const basketCustomer = customer ? basket.customerId : undefined;
  const requestKey = customer ? key + ':' + (basketCustomer ?? '') : key;
  const [loaded, setLoaded] = useState<{ key: string; result: Result }>();
  const [retry, setRetry] = useState(0);
  const result: Result = loaded && ((!product && !customer) || loaded.key === requestKey) ? loaded.result : { state: 'loading' };

  useEffect(() => {
    const controller = new AbortController();
    function finish(result: Result) {
      if (!controller.signal.aborted) setLoaded({ key: requestKey, result });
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
        finish({ state: 'signed-in', account });
      } catch {
        finish({ state: 'error' });
      }
    }
    void load();
    return () => controller.abort();
  }, [requestKey, retry]);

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
        {result.state === 'loading' ? <p role="status">Checking your account…</p> : (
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
