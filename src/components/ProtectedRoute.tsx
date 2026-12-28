import { useEffect, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useOutletContext } from 'react-router-dom';
import type { BasketContext } from '../App';
import { apiFetch, loginDestination, unavailableMessage, type Account } from '../lib/auth-client';
import { managerLoginDestination, managerReturnPath } from '../lib/inventory';

type Result =
  | { state: 'loading' | 'guest' | 'error' }
  | { state: 'signed-in'; account: Account };

export function ProtectedRoute({ product = false }: { product?: boolean }) {
  const { pathname, search, hash, key } = useLocation();
  const basket = useOutletContext<BasketContext>();
  const [loaded, setLoaded] = useState<{ key: string; result: Result }>();
  const [retry, setRetry] = useState(0);
  const result: Result = loaded && (!product || loaded.key === key) ? loaded.result : { state: 'loading' };

  useEffect(() => {
    const controller = new AbortController();
    function finish(result: Result) {
      if (!controller.signal.aborted) setLoaded({ key, result });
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
  }, [key, retry]);

  if (result.state === 'guest') {
    const next = product ? pathname : pathname + search + hash;
    const destination = managerReturnPath(pathname) ? managerLoginDestination(pathname) : loginDestination(next);
    return <Navigate replace to={destination} />;
  }
  if (result.state === 'signed-in') return <Outlet context={product ? basket : result.account} />;

  return (
    <div className="shell">
      <section className="utility-page account-status">
        <h1>{product ? 'Product details' : 'Dashboard'}</h1>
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
