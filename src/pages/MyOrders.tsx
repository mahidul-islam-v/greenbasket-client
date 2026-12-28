import { ArrowRight, ChevronLeft, ChevronRight, Package } from 'lucide-react';
import { useRef } from 'react';
import { Link, Navigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { LoadingState } from '../components/LoadingState';
import { OrderList } from '../components/OrderList';
import type { Account } from '../lib/auth-client';
import { customerHistoryPage, customerHistoryPath, useDashboardResource, type CustomerOrders } from '../lib/dashboard';
import { DashboardFeedback } from './Dashboard';

function historyPath(page: number) {
  return page === 1 ? customerHistoryPath : customerHistoryPath + '?page=' + page;
}

function CustomerHistory({ customerId }: { customerId: string }) {
  const [params] = useSearchParams();
  const page = customerHistoryPage(params);
  const heading = useRef<HTMLHeadingElement>(null);
  const { resource, refresh } = useDashboardResource<CustomerOrders>('/customer/orders?page=' + page, customerId);
  const data = resource.state === 'ready' ? resource.data : undefined;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  if (data && page > totalPages) return <Navigate replace to={historyPath(totalPages)} />;

  return (
    <section className="manager-page dashboard-page" aria-labelledby="history-title">
      <header className="dashboard-hero">
        <div><h1 id="history-title" tabIndex={-1} ref={heading}>My orders</h1><p>Track deliveries and revisit past orders.</p></div>
        <Link className="button" to="/shop">Shop the market<ArrowRight size={18} aria-hidden="true" /></Link>
      </header>
      {resource.state === 'loading' && <LoadingState label="Loading your orders…" />}
      {resource.state === 'error' && <DashboardFeedback error={resource.error} retry={refresh} />}
      {data && <div className="dashboard-panel">
        {data.orders.length ? <>
          <p className="dashboard-muted" role="status">Showing {(page - 1) * data.pageSize + 1}–{(page - 1) * data.pageSize + data.orders.length} of {data.total} orders</p>
          <OrderList orders={data.orders} />
        </> : <div className="dashboard-empty">
          <Package size={30} aria-hidden="true" />
          <h2>No orders yet</h2>
          <p>Visit the market to start your first order.</p>
          <Link className="manager-primary" to="/shop">Browse the market</Link>
        </div>}
        {totalPages > 1 && <nav className="dashboard-pagination" aria-label="Order history pages">
          {page > 1 && <Link className="manager-secondary" to={historyPath(page - 1)} rel="prev"
            onClick={() => heading.current?.focus({ preventScroll: true })}><ChevronLeft size={18} aria-hidden="true" />Previous</Link>}
          <span aria-current="page">Page {page} of {totalPages}</span>
          {page < totalPages && <Link className="manager-secondary" to={historyPath(page + 1)} rel="next"
            onClick={() => heading.current?.focus({ preventScroll: true })}>Next<ChevronRight size={18} aria-hidden="true" /></Link>}
        </nav>}
      </div>}
    </section>
  );
}

export function MyOrders() {
  const account = useOutletContext<Account>();
  if (account.dashboard !== 'customer') return <Navigate replace to="/dashboard" />;
  return <CustomerHistory key={account.user.id} customerId={account.user.id} />;
}
