
import { useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useOutletContext } from 'react-router-dom';
import { DashboardSidebar } from './DashboardSidebar';
import type { Account } from '../lib/auth-client';
import { InventoryError, managerLoginDestination, storePath, useInventory, type ManagerStore } from '../lib/inventory';

export function DashboardLayout() {
  const account = useOutletContext<Account>();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  if (account.dashboard !== 'manager') return <Outlet context={account} />;

  return (
    <div className="shell manager-workspace" data-collapsed={collapsed}>
      <DashboardSidebar collapsed={collapsed} mobileOpen={mobileOpen}
        toggleCollapsed={() => setCollapsed((open) => !open)}
        toggleMobile={() => setMobileOpen((open) => !open)} closeMobile={() => setMobileOpen(false)} />
      <div className="manager-content"><Outlet context={account} /></div>
    </div>
  );
}

export function ManagerStoreRoute() {
  const account = useOutletContext<Account>();
  if (account.dashboard !== 'manager' || !account.storeId) return <Navigate replace to="/dashboard" />;
  return <StoreGate key={account.user.id + ':' + account.storeId} />;
}

function StoreGate() {
  const { resource, refresh } = useInventory<ManagerStore>('/store');

  if (resource.state === 'ready') return <Outlet context={resource.data} />;
  return (
    <section className="manager-page">
      <h1>My Store</h1>
      {resource.state === 'loading' ? <p className="manager-state" role="status">Loading your store…</p> :
        <InventoryFeedback error={resource.error} retry={refresh} />}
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
        failure?.status === 404 ? <Link className="manager-secondary" to={storePath}>Back to My Store</Link> :
        retry && <button type="button" className="manager-secondary" onClick={retry}>Try again</button>}
    </div>
  );
}
