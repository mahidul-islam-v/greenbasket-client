import { ArrowRight, CircleCheck, Clock3, Package, ShoppingBag, XCircle } from 'lucide-react';
import { useId } from 'react';
import { Link, Navigate, useLocation, useOutletContext, useSearchParams } from 'react-router-dom';
import { OrderList } from '../components/OrderList';
import { loginDestination, type Account } from '../lib/auth-client';
import { customerHistoryPath, formatOrderDate, useDashboardResource, type ChartDay, type CustomerDashboard } from '../lib/dashboard';
import { managerReturnPath, storePath } from '../lib/inventory';
import type { OrderError } from '../lib/orders';

const panels = {
  manager: { title: 'Store Manager dashboard', description: 'Manage products, prices and stock for your assigned store.' },
  'manager-pending': { title: 'Store Manager dashboard', description: 'Your store access is pending. Store tools are available once your account is activated and assigned a store.' },
  admin: { title: 'Admin dashboard', description: 'Your account has administrator access.' },
} as const;

const metrics = [
  { key: 'total', label: 'Total orders', icon: Package },
  { key: 'pending', label: 'Pending', icon: Clock3 },
  { key: 'completed', label: 'Completed', icon: CircleCheck },
  { key: 'cancelled', label: 'Cancelled', icon: XCircle },
] as const;

export function DashboardFeedback({ error, retry }: { error: OrderError; retry: () => void }) {
  const { pathname, search } = useLocation();
  return (
    <div className="manager-state manager-error">
      <p role="alert">{error.message}</p>
      {error.status === 401 ? <Link className="manager-secondary" to={loginDestination(pathname + search)}>Log in</Link> :
        <button type="button" className="manager-secondary" onClick={retry}>Try again</button>}
    </div>
  );
}

export function OrdersChart({ days }: { days: ChartDay[] }) {
  const title = useId();
  const summary = useId();
  const total = days.reduce((count, day) => count + day.count, 0);
  const highest = Math.max(1, ...days.map((day) => day.count));
  const first = days[0];
  const last = days.at(-1);
  return (
    <section className="dashboard-panel dashboard-chart" aria-labelledby={title}>
      <h2 id={title}>Order activity</h2>
      <p id={summary}><strong>{total} {total === 1 ? 'order' : 'orders'}</strong> placed over the last 30 days · Dhaka time</p>
      <svg viewBox="0 0 300 100" preserveAspectRatio="none" role="img" aria-labelledby={title} aria-describedby={summary}>
        {[10, 35, 60, 85].map((y) => <line key={y} x1="0" x2="300" y1={y} y2={y} className="dashboard-chart-grid" />)}
        {days.map(({ date, count }, index) => {
          const height = count === 0 ? 0 : Math.max(2, count / highest * 75);
          return <rect key={date} x={index * 10 + 1.5} y={85 - height} width="7" height={height} rx="1" />;
        })}
      </svg>
      {first && last && <div className="dashboard-chart-dates" aria-hidden="true">
        <span>{formatOrderDate(first.date, 'short')}</span><span>{formatOrderDate(last.date, 'short')}</span>
      </div>}
      <details className="dashboard-chart-data">
        <summary>View daily totals</summary>
        <table>
          <caption className="sr-only">Orders placed per day in Dhaka</caption>
          <thead><tr><th scope="col">Date</th><th scope="col">Orders</th></tr></thead>
          <tbody>{days.map((day) => <tr key={day.date}><th scope="row">
            <time dateTime={day.date}>{formatOrderDate(day.date)}</time>
          </th><td>{day.count}</td></tr>)}</tbody>
        </table>
      </details>
    </section>
  );
}

function CustomerOverview({ account }: { account: Account }) {
  const { resource, refresh } = useDashboardResource<CustomerDashboard>('/customer/dashboard', account.user.id);
  return (
    <section className="manager-page dashboard-page" aria-labelledby="customer-dashboard-title">
      <header className="dashboard-hero">
        <div><h1 id="customer-dashboard-title">Customer dashboard</h1><p>Welcome, {account.user.name}.</p></div>
        <Link className="button" to="/shop">Shop the market<ArrowRight size={18} aria-hidden="true" /></Link>
      </header>
      {resource.state === 'loading' && <p className="manager-state" role="status">Loading your dashboard…</p>}
      {resource.state === 'error' && <DashboardFeedback error={resource.error} retry={refresh} />}
      {resource.state === 'ready' && <>
        <dl className="dashboard-metrics" aria-label="All-time order counts">
          {metrics.map(({ key, label, icon: Icon }) => <div key={key} data-metric={key}>
            <dt><Icon size={18} aria-hidden="true" />{label}</dt>
            <dd>{resource.data.counts[key].toLocaleString('en-BD')}</dd>
          </div>)}
        </dl>
        <OrdersChart days={resource.data.days} />
        <section className="dashboard-panel" aria-labelledby="recent-orders-title">
          <div className="dashboard-panel-heading">
            <h2 id="recent-orders-title">Recent orders</h2>
            <Link className="manager-secondary" to={customerHistoryPath}>View all orders<ArrowRight size={17} aria-hidden="true" /></Link>
          </div>
          {resource.data.recentOrders.length ? <OrderList orders={resource.data.recentOrders} /> :
            <p className="dashboard-muted">Your orders will appear here after your first checkout.</p>}
        </section>
      </>}
    </section>
  );
}

export function Dashboard() {
  const account = useOutletContext<Account>();
  const [params] = useSearchParams();
  const target = managerReturnPath(params.get('returnTo'));
  if (target && account.dashboard === 'manager') return <Navigate replace to={target} />;
  if (account.dashboard === 'customer') return <CustomerOverview account={account} />;
  const panel = panels[account.dashboard];
  return (
    <section className="manager-page dashboard-page">
      <header className="dashboard-hero">
        <div><h1>{panel.title}</h1><p>{panel.description}</p></div>
        {account.dashboard === 'manager' && <Link className="button" to={storePath}>Open My Store<ArrowRight size={18} aria-hidden="true" /></Link>}
      </header>
      <section className="dashboard-panel dashboard-details" id="details" aria-labelledby="details-title">
        <h2 id="details-title">Your account</h2>
        <dl>
          <div><dt>Name</dt><dd>{account.user.name}</dd></div>
          <div><dt>Email address</dt><dd>{account.user.email}</dd></div>
          {account.storeId && <div><dt>Assigned store</dt><dd>{account.storeId}</dd></div>}
        </dl>
      </section>
    </section>
  );
}
