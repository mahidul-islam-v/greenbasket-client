import { ArrowRight, Banknote, Boxes, CircleCheck, CircleOff, Clock3, Package, PackageCheck, Plus,
  ShoppingBag, Store, TriangleAlert, UserRoundCog, Users, XCircle } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useOutletContext, useSearchParams } from 'react-router-dom';
import { LoadingState } from '../components/LoadingState';
import { OrderList } from '../components/OrderList';
import { loginDestination, type Account } from '../lib/auth-client';
import { adminManagersPath, adminQuery, adminRequest, adminTransactionsPath, customerHistoryPath, formatOrderDate,
  managerRequest, transactionPath, useDashboardResource,
  managerOrderPath, managerOrdersPath, type AdminDashboard, type ChartDay, type CustomerDashboard, type ManagerDashboard, type SalesDay } from '../lib/dashboard';
import { addProductPath, editProductPath, managerReturnPath, storePath } from '../lib/inventory';
import type { OrderError } from '../lib/orders';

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
      {resource.state === 'loading' && <LoadingState label="Loading your dashboard…" layout="overview" />}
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

const productMetrics = [
  { key: 'total', label: 'Total products', icon: Boxes },
  { key: 'available', label: 'Available products', icon: PackageCheck },
  { key: 'lowStock', label: 'Low stock', icon: TriangleAlert, detail: '1–5 units' },
  { key: 'outOfStock', label: 'Out of stock', icon: CircleOff, detail: '0 units' },
] as const;
const orderMetrics = [
  { key: 'total', label: 'Total orders', icon: ShoppingBag },
  { key: 'pending', label: 'Pending orders', icon: Clock3, detail: 'Awaiting acceptance' },
  { key: 'completed', label: 'Completed orders', icon: CircleCheck, detail: 'Delivered' },
] as const;

const salesNumber = new Intl.NumberFormat('en-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const scaleNumber = new Intl.NumberFormat('en-BD');

function DashboardTrend({ days, heading, description, unit, disclosure, caption, column, format }: {
  days: { date: string; value: number }[]; heading: string; description: ReactNode; unit: string;
  disclosure: string; caption: string; column: string; format: (value: number) => string;
}) {
  const title = useId();
  const summary = useId();
  const area = useId();
  const highest = Math.max(0, ...days.map(({ value }) => value));
  const interval = Math.max(1, highest / 4);
  const magnitude = 10 ** Math.floor(Math.log10(interval));
  const step = ([1, 2, 5, 10].find((factor) => factor * magnitude >= interval) ?? 10) * magnitude;
  const ticks = [4, 3, 2, 1, 0].map((factor) => factor * step);
  const points = days.map(({ value }, index) => [
    index * 300 / Math.max(1, days.length - 1), 100 - value * 25 / step,
  ]);
  const line = points.map(([x, y], index) => (index ? 'L' : 'M') + x + ',' + y).join(' ');
  const first = days[0];
  const last = days.at(-1);

  return (
    <section className="dashboard-panel dashboard-chart dashboard-sales-chart" aria-labelledby={title}>
      <div className="dashboard-panel-heading">
        <h2 id={title}>{heading}</h2>
        <span className="dashboard-scope">Last 30 days · Dhaka time</span>
      </div>
      <p id={summary}>{description}</p>
      <div className="dashboard-sales-graph">
        <span className="dashboard-sales-unit" aria-hidden="true">{unit}</span>
        <div className="dashboard-sales-scale" aria-hidden="true">
          {ticks.map((value) => <span key={value}>{scaleNumber.format(value)}</span>)}
        </div>
        <svg viewBox="0 0 300 100" preserveAspectRatio="none" role="img" aria-labelledby={title} aria-describedby={summary}>
          <defs><linearGradient id={area} x2="0" y2="1">
            <stop offset="0%" stopColor="#91ad66" stopOpacity=".35" />
            <stop offset="100%" stopColor="#91ad66" stopOpacity=".04" />
          </linearGradient></defs>
          {[0, 25, 50, 75, 100].map((y) => <line key={y} x1="0" x2="300" y1={y} y2={y} className="dashboard-chart-grid" />)}
          {first && <><path d={line + ' L300,100 L0,100 Z'} fill={'url(#' + area + ')'} />
            <path d={line} className="dashboard-sales-line" /></>}
        </svg>
        {first && last && <div className="dashboard-chart-dates" aria-hidden="true">
          <span>{formatOrderDate(first.date, 'short')}</span><span>{formatOrderDate(last.date, 'short')}</span>
        </div>}
      </div>
      <details className="dashboard-chart-data">
        <summary>{disclosure}</summary>
        <table>
          <caption className="sr-only">{caption}</caption>
          <thead><tr><th scope="col">Date</th><th scope="col">{column}</th></tr></thead>
          <tbody>{days.map(({ date, value }) => <tr key={date}><th scope="row">
            <time dateTime={date}>{formatOrderDate(date)}</time>
          </th><td>{format(value)}</td></tr>)}</tbody>
        </table>
      </details>
    </section>
  );
}

export function ManagerSalesChart({ days }: { days: SalesDay[] }) {
  const periodSales = days.reduce((total, day) => total + day.salesPoisha, 0);
  return <DashboardTrend days={days.map(({ date, salesPoisha }) => ({ date, value: salesPoisha / 100 }))}
    heading="Sales trend" unit="BDT" disclosure="View daily sales" caption="Paid merchandise sales per day in Dhaka"
    column="Sales (BDT)" format={salesNumber.format}
    description={<><strong>BDT {salesNumber.format(periodSales / 100)}</strong> in paid merchandise sales over the last 30 days.</>} />;
}

function ManagerOverview({ account }: { account: Account }) {
  const { resource, refresh } = useDashboardResource<ManagerDashboard>('/dashboard', account.user.id, managerRequest);
  const dashboard = resource.state === 'ready' ? resource.data : undefined;
  return (
    <section className="manager-page dashboard-page manager-overview" aria-labelledby="manager-dashboard-title">
      <header className="dashboard-hero">
        <div>
          <h1 id="manager-dashboard-title">Store Manager dashboard</h1>
          {dashboard && <p>{dashboard.store.name}</p>}
        </div>
        {dashboard && <div className="manager-overview-actions">
          <Link className="button" to={addProductPath}><Plus size={19} aria-hidden="true" />Add product</Link>
          <Link className="manager-secondary" to={storePath}>Open My Store<ArrowRight size={17} aria-hidden="true" /></Link>
        </div>}
      </header>
      {resource.state === 'loading' && <LoadingState label="Loading your store dashboard…" layout="overview" />}
      {resource.state === 'error' && <DashboardFeedback error={resource.error} retry={refresh} />}
      {dashboard && <ManagerDashboardData dashboard={dashboard} />}
    </section>
  );
}

function ManagerDashboardData({ dashboard }: { dashboard: ManagerDashboard }) {
  const lowStockCount = dashboard.products.lowStock;
  const outOfStockCount = dashboard.products.outOfStock;
  return <>
    <section className="manager-overview-metrics" aria-labelledby="manager-orders-heading">
      <div className="dashboard-panel-heading">
        <h2 id="manager-orders-heading">Orders &amp; sales</h2><span className="dashboard-scope">All time</span>
      </div>
      <dl className="dashboard-metrics">
        {orderMetrics.map(({ key, label, icon: Icon, ...metric }) => <div key={key} data-metric={key}>
          <dt><Icon size={18} aria-hidden="true" />{label}</dt>
          <dd>{dashboard.orders[key].toLocaleString('en-BD')}</dd>
          {'detail' in metric && <dd className="dashboard-metric-detail">{metric.detail}</dd>}
        </div>)}
        <div data-metric="sales">
          <dt><Banknote size={18} aria-hidden="true" />Paid sales</dt>
          <dd className="dashboard-metric-sales"><span>BDT</span> {salesNumber.format(dashboard.salesPoisha / 100)}</dd>
          <dd className="dashboard-metric-detail">Net merchandise sales</dd>
        </div>
      </dl>
    </section>
    <section className="manager-overview-metrics" aria-labelledby="manager-products-heading">
      <div className="dashboard-panel-heading">
        <h2 id="manager-products-heading">Inventory</h2>
      </div>
      <dl className="dashboard-metrics">
        {productMetrics.map(({ key, label, icon: Icon, ...metric }) => <div key={key} data-metric={key}>
          <dt><Icon size={18} aria-hidden="true" />{label}</dt>
          <dd>{dashboard.products[key].toLocaleString('en-BD')}</dd>
          {'detail' in metric && <dd className="dashboard-metric-detail">{metric.detail}</dd>}
        </div>)}
      </dl>
    </section>
    <ManagerSalesChart days={dashboard.days} />
    <div className="manager-overview-panels">
      <section className="dashboard-panel" aria-labelledby="manager-recent-orders">
        <div className="dashboard-panel-heading">
          <h2 id="manager-recent-orders">Recent incoming orders</h2>
          <Link className="manager-secondary" to={managerOrdersPath}>View all orders<ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
        {dashboard.recentOrders.length ? <OrderList orders={dashboard.recentOrders} orderHref={managerOrderPath} showStore={false} /> :
          <p className="dashboard-muted">Incoming orders will appear here when customers order from your store.</p>}
      </section>
      <section className="dashboard-panel" aria-labelledby="manager-stock-alerts">
        <div className="dashboard-panel-heading"><h2 id="manager-stock-alerts">Stock alerts</h2></div>
        <p className="dashboard-muted">{lowStockCount || outOfStockCount ?
          <><strong>{lowStockCount.toLocaleString('en-BD')}</strong> low stock · <strong>{outOfStockCount.toLocaleString('en-BD')}</strong> out of stock</> :
          'No products are at low stock or out of stock.'}</p>
        {dashboard.lowStockProducts.length > 0 && <ul className="manager-stock-alerts">
          {dashboard.lowStockProducts.map(({ id, name, stock }) => <li key={id}>
            <Link to={editProductPath(id)}>{name}</Link><span>{stock} {stock === 1 ? 'unit' : 'units'} left</span>
          </li>)}
        </ul>}
        {(lowStockCount > 0 || outOfStockCount > 0) && <Link className="manager-secondary dashboard-stock-link" to={storePath}>
          View inventory<ArrowRight size={17} aria-hidden="true" />
        </Link>}
      </section>
    </div>
  </>;
}

const adminMetrics = [
  { key: 'customers', label: 'Total customers', icon: Users },
  { key: 'managers', label: 'Total managers', icon: UserRoundCog },
  { key: 'stores', label: 'Total stores', icon: Store },
  { key: 'products', label: 'Total products', icon: Boxes },
  { key: 'orders', label: 'Total orders', icon: ShoppingBag },
  { key: 'pending', label: 'Pending orders', icon: Clock3 },
  { key: 'delivered', label: 'Delivered orders', icon: PackageCheck },
] as const;

function AdminOverview({ account }: { account: Account }) {
  const { resource, refresh } = useDashboardResource<AdminDashboard>('/dashboard', account.user.id, adminRequest);
  return (
    <section className="manager-page dashboard-page admin-overview" aria-labelledby="admin-dashboard-title">
      <header className="dashboard-hero">
        <div><h1 id="admin-dashboard-title">Admin dashboard</h1><p>Marketplace activity and account operations</p></div>
      </header>
      {resource.state === 'loading' && <LoadingState label="Loading the admin dashboard…" layout="overview" />}
      {resource.state === 'error' && (
        [403, 409].includes(resource.error.status) ? <div className="manager-state manager-error">
          <p role="alert">{resource.error.message}</p>
          <a href="/dashboard" className="manager-secondary">Reload dashboard</a>
        </div> : <DashboardFeedback error={resource.error} retry={refresh} />
      )}
      {resource.state === 'ready' && <AdminDashboardData dashboard={resource.data} />}
    </section>
  );
}

function AdminSummary({ heading, empty, link, children }: {
  heading: string; empty: string; link: { to: string; label: string }; children: ReactNode[];
}) {
  const title = useId();
  return (
    <section className="dashboard-panel admin-summary" aria-labelledby={title}>
      <h2 id={title}>{heading}</h2>
      {children.length ? <ul>{children}</ul> : <p className="dashboard-muted">{empty}</p>}
      <Link className="manager-order-link admin-summary-link" to={link.to}>{link.label}<ArrowRight size={16} aria-hidden="true" /></Link>
    </section>
  );
}

export function AdminDashboardData({ dashboard }: { dashboard: AdminDashboard }) {
  const title = useId();
  const { counts, days, revenuePoisha, recentTransactions, awaitingManagers, reviewPayments } = dashboard;
  const period = days.reduce((sum, day) => ({ orders: sum.orders + day.orders, revenue: sum.revenue + day.revenuePoisha }), {
    orders: 0, revenue: 0,
  });
  return <>
    <section className="admin-metrics" aria-labelledby={title}>
      <div className="dashboard-panel-heading"><h2 id={title}>Marketplace totals</h2><span className="dashboard-scope">All time</span></div>
      <dl className="dashboard-metrics">
        {adminMetrics.map(({ key, label, icon: Icon }) => <div key={key} data-metric={key}>
          <dt><Icon size={18} aria-hidden="true" />{label}</dt>
          <dd>{scaleNumber.format(counts[key])}</dd>
        </div>)}
        <div data-metric="revenue">
          <dt><Banknote size={18} aria-hidden="true" />Total revenue</dt>
          <dd className="dashboard-metric-sales"><span>BDT</span> {salesNumber.format(revenuePoisha / 100)}</dd>
        </div>
      </dl>
    </section>
    <div className="admin-trends">
      <DashboardTrend days={days.map(({ date, orders }) => ({ date, value: orders }))}
        heading="Order trend" unit="Orders" disclosure="View daily orders" caption="Orders placed per day in Dhaka"
        column="Orders" format={scaleNumber.format}
        description={<><strong>{scaleNumber.format(period.orders)} {period.orders === 1 ? 'order' : 'orders'}</strong> placed in this period.</>} />
      <DashboardTrend days={days.map(({ date, revenuePoisha }) => ({ date, value: revenuePoisha / 100 }))}
        heading="Revenue trend" unit="BDT" disclosure="View daily revenue" caption="Revenue received per day in Dhaka"
        column="Revenue (BDT)" format={salesNumber.format}
        description={<><strong>BDT {salesNumber.format(period.revenue / 100)}</strong> received from verified online payments and collected cash, including delivery.</>} />
    </div>
    <div className="admin-operations">
      <AdminSummary heading="Recent payments received" empty="No payments received yet."
        link={{ to: adminTransactionsPath + '?status=paid', label: 'View received payments' }}>
        {recentTransactions.map(({ id, orderNumber, method, amountPoisha, receivedAt }) => <li key={id}>
          <div><strong>{orderNumber}</strong><span>{method === 'cod' ? 'Cash on delivery' : 'Online payment'}</span></div>
          <div><strong>BDT {salesNumber.format(amountPoisha / 100)}</strong><time dateTime={receivedAt}>{formatOrderDate(receivedAt, 'short')}</time></div>
        </li>)}
      </AdminSummary>
      <div className="admin-queues">
        <AdminSummary heading="Managers awaiting activation" empty="No managers awaiting activation."
          link={{ to: adminManagersPath + '?status=inactive', label: 'View inactive managers' }}>
          {awaitingManagers.map(({ id, name, createdAt }) => <li key={id}>
            <Link className="manager-order-link" to={adminManagersPath + adminQuery({ search: /^[a-f\d]{24}$/.test(id) ? id : name })}>
              {name}
            </Link><time dateTime={createdAt}>{formatOrderDate(createdAt)}</time>
          </li>)}
        </AdminSummary>
        <AdminSummary heading="Payments needing review" empty="No payments needing review."
          link={{ to: adminTransactionsPath + '?status=review', label: 'View payments under review' }}>
          {reviewPayments.map(({ id, orderNumber, updatedAt }) => <li key={id}>
            <Link className="manager-order-link" to={/^[a-f\d]{24}$/.test(id) ? transactionPath(id, '?status=review') :
              adminTransactionsPath + '?status=review'}>{orderNumber ?? 'Order unavailable'}</Link>
            <time dateTime={updatedAt}>{formatOrderDate(updatedAt, 'time')}</time>
          </li>)}
        </AdminSummary>
      </div>
    </div>
  </>;
}

export function Dashboard() {
  const account = useOutletContext<Account>();
  const [params] = useSearchParams();
  const target = managerReturnPath(params.get('returnTo'));
  if (target && account.dashboard === 'manager') return <Navigate replace to={target} />;
  if (account.dashboard === 'customer') return <CustomerOverview account={account} />;
  if (account.dashboard === 'manager') return <ManagerOverview key={account.user.id + ':' + account.storeId} account={account} />;
  if (account.dashboard === 'admin') return <AdminOverview account={account} />;
  return (
    <section className="manager-page dashboard-page">
      <header className="dashboard-hero">
        <div><h1>Store Manager dashboard</h1><p>Your store access is pending. Store tools are available once your account is activated and assigned a store.</p></div>
        <Link className="button" to="/dashboard/profile">Edit profile<ArrowRight size={18} aria-hidden="true" /></Link>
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
