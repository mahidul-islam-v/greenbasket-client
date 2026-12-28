
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Link, Navigate, Outlet, useLocation, useOutletContext } from 'react-router-dom';
import { DashboardSidebar } from './DashboardSidebar';
import { LoadingState } from './LoadingState';
import { loginDestination, type Account } from '../lib/auth-client';
import { OrderError } from '../lib/orders';
import { bindInventoryScope, InventoryError, managerLoginDestination, storePath, useInventory, type ManagerStore } from '../lib/inventory';

export function DashboardLayout() {
  const account = useOutletContext<Account>();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const previousPath = useRef(pathname);

  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    const region = content.current;
    if (!region || region.contains(document.activeElement)) return;
    const heading = region.querySelector<HTMLHeadingElement>('h1[tabindex="-1"]');
    (heading ?? region).focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div className="shell manager-workspace dashboard-workspace" data-collapsed={collapsed}>
      <DashboardSidebar key={account.user.id} role={account.dashboard} collapsed={collapsed}
        toggleCollapsed={() => setCollapsed((open) => !open)} />
      <div className="manager-content" ref={content} role="region" aria-label="Dashboard content" tabIndex={-1}>
        <Suspense key={pathname} fallback={<LoadingState label="Loading dashboard page…" />}>
          <Outlet context={account} />
        </Suspense>
      </div>
    </div>
  );
}

export function ManagerStoreRoute() {
  const account = useOutletContext<Account>();
  if (account.dashboard !== 'manager' || !account.storeId) return <Navigate replace to="/dashboard" />;
  return <StoreGate key={account.user.id + ':' + account.storeId} managerId={account.user.id} storeId={account.storeId} />;
}

function StoreGate({ managerId, storeId }: { managerId: string; storeId: string }) {
  const scope = useMemo(() => ({ managerId, storeId }), [managerId, storeId]);
  const { resource, refresh } = useInventory<ManagerStore>('/store', scope);
  const ready = resource.state === 'ready' && resource.data.store.id === storeId;
  useLayoutEffect(() => ready ? bindInventoryScope(scope) : undefined, [ready, scope]);

  if (resource.state === 'ready' && ready) return <Outlet context={resource.data} />;
  const failure = resource.state === 'error' ? resource.error : new InventoryError('Your assigned store changed. Reopen My Store.', 409);
  return (
    <section className="manager-page">
      <h1>My Store</h1>
      {resource.state === 'loading' ? <LoadingState label="Loading your store…" /> :
        <InventoryFeedback error={failure} retry={refresh} />}
    </section>
  );
}

export function InventoryFeedback({ error, retry }: { error: unknown; retry?: () => void }) {
  const { pathname } = useLocation();
  const failure = error instanceof InventoryError ? error : undefined;
  return (
    <div className="manager-state manager-error">
      <p role="alert">{failure?.message ?? 'Inventory services are temporarily unavailable.'}</p>
      {failure?.status === 401 ? <Link className="manager-secondary" to={managerLoginDestination(pathname)}>Log in</Link> :
        failure?.status === 403 ? <Link className="manager-secondary" to="/dashboard">Back to dashboard</Link> :
        failure?.status === 409 ? <a className="manager-secondary" href={storePath}>Reload My Store</a> :
        failure?.status === 404 ? <Link className="manager-secondary" to={storePath}>Back to My Store</Link> :
        retry && <button type="button" className="manager-secondary" onClick={retry}>Try again</button>}
    </div>
  );
}

export function AdminRoute() {
  const account = useOutletContext<Account>();
  return account.dashboard === 'admin' ? <Outlet context={account} /> : <Navigate replace to="/dashboard" />;
}

export function AdminFeedback({ error, retry, back }: { error: OrderError; retry: () => void; back?: string }) {
  const { pathname, search } = useLocation();
  return <div className="manager-state manager-error">
    <p role="alert">{error.message}</p>
    {error.status === 401 ?
      <Link className="manager-secondary" to={loginDestination(pathname + search)}>Log in</Link> :
      error.status === 403 ? <a className="manager-secondary" href="/dashboard">Back to dashboard</a> :
      error.code === 'ACCOUNT_CHANGED' ? <a className="manager-secondary" href={pathname + search}>Reload page</a> :
      error.status === 404 && back ? <Link className="manager-secondary" to={back}>Back to transactions</Link> :
      <button type="button" className="manager-secondary" onClick={retry}>Try again</button>}
  </div>;
}

export function AdminPagination({ page, count, path, heading, label }: {
  page: number; count: number; path: (page: number) => string; heading: RefObject<HTMLHeadingElement | null>; label: string;
}) {
  if (count <= 1) return null;
  const focus = () => heading.current?.focus({ preventScroll: true });
  return <nav className="dashboard-pagination" aria-label={label}>
    {page > 1 && <Link className="manager-secondary" to={path(page - 1)} rel="prev" onClick={focus}>
      <ChevronLeft size={18} aria-hidden="true" />Previous
    </Link>}
    <span aria-current="page">Page {page} of {count}</span>
    {page < count && <Link className="manager-secondary" to={path(page + 1)} rel="next" onClick={focus}>
      Next<ChevronRight size={18} aria-hidden="true" />
    </Link>}
  </nav>;
}
