import { useEffect, useState } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { apiFetch, loginDestination, unavailableMessage, type Account } from '../lib/auth-client';
import { managerLoginDestination, managerReturnPath } from '../lib/inventory';

type Result =
  | { state: 'loading' | 'guest' | 'error' }
  | { state: 'signed-in'; account: Account };

export function ProtectedRoute() {
  const { pathname, search, hash, key } = useLocation();
  const [result, setResult] = useState<Result>({ state: 'loading' });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await apiFetch('/api/v1/account', controller.signal);
        if (response.status === 401) {
          if (!controller.signal.aborted) setResult({ state: 'guest' });
          return;
        }
        if (!response.ok) throw new Error('Account request failed');
        const account = await response.json() as Account;
        if (!controller.signal.aborted) setResult({ state: 'signed-in', account });
      } catch {
        if (!controller.signal.aborted) setResult({ state: 'error' });
      }
    }
    void load();
    return () => controller.abort();
  }, [key, retry]);

  if (result.state === 'guest') {
    const destination = managerReturnPath(pathname) ? managerLoginDestination(pathname) : loginDestination(pathname + search + hash);
    return <Navigate replace to={destination} />;
  }
  if (result.state === 'signed-in') return <Outlet context={result.account} />;

  return (
    <div className="shell">
      <section className="utility-page account-status">
        <h1>Dashboard</h1>
        {result.state === 'loading' ? <p role="status">Checking your account…</p> : (
          <>
            <p role="alert">{unavailableMessage}</p>
            <div className="account-status-actions">
              <button type="button" className="button dark-button" onClick={() => { setResult({ state: 'loading' }); setRetry(retry + 1); }}>Try again</button>
              <Link className="auth-link" to="/">Back to market</Link>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
