import { ArrowLeft, ArrowUpRight, Banknote, ChevronLeft, ChevronRight, Package, Truck, XCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { LoadingState } from '../../components/LoadingState';
import { OrderTimeline } from '../../components/OrderList';
import { OrderSummary } from '../../components/OrderSummary';
import type { Account } from '../../lib/auth-client';
import { price } from '../../lib/catalogue';
import {
  customerHistoryPage, formatOrderDate, fulfillmentLabels, managerOrderPath, managerOrdersPath, managerScopedRequest,
  paymentLabels, useManagerResource, type ManagerOrder, type ManagerOrderDetail, type ManagerOrders,
} from '../../lib/dashboard';
import { OrderError, type FulfillmentStatus } from '../../lib/orders';
import { DashboardFeedback } from '../Dashboard';

type ManagerScope = { id: string; storeId: string };
type Action = { status: FulfillmentStatus } | { collect: true };
type Confirmation = { action: Action; invoker: HTMLButtonElement };

const stageAction: Partial<Record<FulfillmentStatus, string>> = {
  confirmed: 'Accept order', processing: 'Start preparing', 'ready-for-delivery': 'Mark ready for delivery',
  'out-for-delivery': 'Mark out for delivery', delivered: 'Mark delivered',
};

const refreshCodes = new Set(['ORDER_CHANGED', 'ORDER_TRANSITION_UNAVAILABLE', 'COLLECTION_AMOUNT_CHANGED']);
const contextCodes = new Set(['ACCOUNT_CHANGED', 'MANAGER_STORE_CHANGED', 'MANAGER_CONTEXT_REQUIRED']);

function pagePath(page: number) {
  return page > 1 ? managerOrdersPath + '?page=' + page : managerOrdersPath;
}

function OrdersFeedback({ error, retry, page }: { error: OrderError; retry: () => void; page: number }) {
  if (error.status === 403 || error.status === 404 || contextCodes.has(error.code)) {
    const missing = error.status === 404;
    return <div className="manager-state manager-error">
      <p role="alert">{error.message}</p>
      <Link className="manager-secondary" to={missing ? pagePath(page) : '/dashboard'}>
        {missing ? 'Back to Manage Orders' : 'Back to dashboard'}
      </Link>
    </div>;
  }
  return <DashboardFeedback error={error} retry={retry} />;
}

export function ManagerOrdersTable({ orders, page }: { orders: ManagerOrders['orders']; page: number }) {
  return (
    <table className="manager-orders-table" role="table">
      <caption className="sr-only">Orders for your store</caption>
      <thead role="rowgroup">
        <tr role="row">
          {['Order', 'Customer', 'Placed', 'Total', 'Payment', 'Fulfillment'].map((label) =>
            <th scope="col" role="columnheader" key={label}>{label}</th>)}
        </tr>
      </thead>
      <tbody role="rowgroup">
        {orders.map((order) => <tr role="row" key={order.id}>
          <th scope="row" role="rowheader">
            <Link className="manager-order-link" to={managerOrderPath(order.id, page)}
              aria-label={'View order ' + order.orderNumber}>{order.orderNumber}<ArrowUpRight size={16} aria-hidden="true" /></Link>
          </th>
          <td role="cell"><span className="manager-order-cell-label" aria-hidden="true">Customer</span>{order.customerName}</td>
          <td role="cell"><span className="manager-order-cell-label" aria-hidden="true">Placed</span>
            <time dateTime={order.createdAt}>{formatOrderDate(order.createdAt)}</time></td>
          <td role="cell"><span className="manager-order-cell-label" aria-hidden="true">Total</span>
            <strong>{price(order.totalPoisha / 100)}</strong></td>
          <td role="cell"><span className="manager-order-cell-label" aria-hidden="true">Payment</span>
            <span>{order.paymentMethod === 'cod' ? 'Cash on delivery' : 'Online payment'}</span>
            <strong className="manager-order-payment">{paymentLabels[order.paymentStatus]}</strong></td>
          <td role="cell"><span className="manager-order-cell-label" aria-hidden="true">Fulfillment</span>
            <span className="dashboard-order-badge" data-order-state={order.fulfillmentStatus}>
              {fulfillmentLabels[order.fulfillmentStatus]}
            </span></td>
        </tr>)}
      </tbody>
    </table>
  );
}

function ManagerOrderList({ scope, page }: { scope: ManagerScope; page: number }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const { resource, refresh } = useManagerResource<ManagerOrders>('/orders?page=' + page, scope.id, scope.storeId);
  const data = resource.state === 'ready' ? resource.data : undefined;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  if (data && page > totalPages) return <Navigate replace to={pagePath(totalPages)} />;

  return (
    <section className="manager-page dashboard-page manager-orders-page" aria-labelledby="manager-orders-title">
      <header className="dashboard-hero">
        <div><h1 id="manager-orders-title" ref={heading} tabIndex={-1}>Manage Orders</h1>
          {data && <p>{data.store.name}</p>}</div>
      </header>
      {resource.state === 'loading' && <LoadingState label="Loading store orders…" />}
      {resource.state === 'error' && <OrdersFeedback error={resource.error} retry={refresh} page={page} />}
      {data && <div className="dashboard-panel manager-orders-panel">
        {data.orders.length ? <>
          <p className="dashboard-muted" role="status">
            Showing {(page - 1) * data.pageSize + 1}–{(page - 1) * data.pageSize + data.orders.length} of {data.total} orders
          </p>
          <ManagerOrdersTable orders={data.orders} page={page} />
        </> : <div className="dashboard-empty">
          <Package size={30} aria-hidden="true" /><h2>No store orders yet</h2>
          <p>Orders will appear here when customers buy from your store.</p>
        </div>}
        {totalPages > 1 && <nav className="dashboard-pagination" aria-label="Store orders pages">
          {page > 1 && <Link className="manager-secondary" to={pagePath(page - 1)} rel="prev"
            onClick={() => heading.current?.focus({ preventScroll: true })}><ChevronLeft size={18} aria-hidden="true" />Previous</Link>}
          <span aria-current="page">Page {page} of {totalPages}</span>
          {page < totalPages && <Link className="manager-secondary" to={pagePath(page + 1)} rel="next"
            onClick={() => heading.current?.focus({ preventScroll: true })}>Next<ChevronRight size={18} aria-hidden="true" /></Link>}
        </nav>}
      </div>}
    </section>
  );
}

function ManagerOrderDetails({ scope, id, page }: { scope: ManagerScope; id: string; page: number }) {
  const path = '/orders/' + id;
  const { resource, refresh } = useManagerResource<ManagerOrderDetail>(path, scope.id, scope.storeId);
  const [confirmation, setConfirmation] = useState<Confirmation>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const heading = useRef<HTMLHeadingElement>(null);
  const actionRequest = useRef<AbortController | null>(null);
  const data = resource.state === 'ready' ? resource.data : undefined;

  useEffect(() => () => actionRequest.current?.abort(), []);

  function open(action: Action, invoker: HTMLButtonElement) {
    setError(undefined);
    setConfirmation({ action, invoker });
  }

  function closeAndRefresh(message: string) {
    setConfirmation(undefined);
    setNotice(message);
    refresh();
    window.requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  }

  async function confirm() {
    if (!confirmation || !data || actionRequest.current) return;
    const controller = new AbortController();
    actionRequest.current = controller;
    setPending(true);
    setError(undefined);
    const { action } = confirmation;
    const collect = 'collect' in action;
    const expectedStatus = data.order.fulfillmentStatus;
    const body = collect ? { expectedStatus, amountPoisha: data.order.totalPoisha } : { expectedStatus, status: action.status };
    try {
      const { order } = await managerScopedRequest<{ order: ManagerOrder }>(path + (collect ? '/collect' : '/status'),
        scope.id, scope.storeId, controller.signal, {
          method: collect ? 'POST' : 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        });
      if (!controller.signal.aborted) closeAndRefresh(collect ? 'Cash collection recorded. Order delivered.' :
        order.fulfillmentStatus === 'cancelled' ? 'Order cancelled and stock restored.' :
          'Order updated to ' + fulfillmentLabels[order.fulfillmentStatus].toLowerCase() + '.');
    } catch (failure) {
      if (controller.signal.aborted) return;
      if (failure instanceof OrderError && (refreshCodes.has(failure.code) || contextCodes.has(failure.code) ||
          failure.status === 401 || failure.status === 403 || failure.status === 404)) {
        closeAndRefresh(failure.message);
      } else {
        setError(failure instanceof Error ? failure.message : 'The order couldn’t be updated. Try again.');
      }
    } finally {
      if (actionRequest.current === controller) actionRequest.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  const nextStatus = data?.actions.nextStatus;
  const nextLabel = nextStatus && stageAction[nextStatus];
  const order = data?.order;

  return (
    <section className="manager-page dashboard-page manager-orders-page" aria-labelledby="manager-order-title">
      <Link className="manager-order-back" to={pagePath(page)}><ArrowLeft size={18} aria-hidden="true" />Manage Orders</Link>
      <header className="dashboard-hero">
        <div><h1 id="manager-order-title" ref={heading} tabIndex={-1}>{order ? 'Order ' + order.orderNumber : 'Order details'}</h1>
          {order && <p>{order.storeName} · <time dateTime={order.createdAt}>{formatOrderDate(order.createdAt, 'time')}</time></p>}</div>
      </header>
      {notice && <p className="manager-notice" role="status">{notice}</p>}
      {resource.state === 'loading' && <LoadingState label="Loading order details…" layout="detail" />}
      {resource.state === 'error' && <OrdersFeedback error={resource.error} retry={refresh} page={page} />}
      {order && data && <div className="manager-order-detail-layout">
        <div className="manager-order-detail-main">
          <section className="dashboard-panel" aria-labelledby="manager-fulfillment-heading">
            <h2 id="manager-fulfillment-heading">Fulfillment</h2>
            <dl className="manager-order-statuses">
              <div><dt>Order status</dt><dd><span className="dashboard-order-badge" data-order-state={order.fulfillmentStatus}>
                {fulfillmentLabels[order.fulfillmentStatus]}
              </span></dd></div>
              <div><dt>{order.paymentMethod === 'cod' ? 'Cash on delivery' : 'Online payment'}</dt>
                <dd><strong>{paymentLabels[order.paymentStatus]}</strong></dd></div>
            </dl>
            {(nextLabel || data.actions.canCollect || data.actions.canCancel) && <div className="manager-order-actions">
              {nextStatus && nextLabel && <button type="button" className="manager-primary" onClick={(event) =>
                open({ status: nextStatus }, event.currentTarget)}>{nextLabel}</button>}
              {data.actions.canCollect && <button type="button" className="manager-primary" onClick={(event) =>
                open({ collect: true }, event.currentTarget)}><Banknote size={18} aria-hidden="true" />Collect cash and mark delivered</button>}
              {data.actions.canCancel && <button type="button" className="manager-danger" onClick={(event) =>
                open({ status: 'cancelled' }, event.currentTarget)}>Cancel order</button>}
            </div>}
            {order.paymentStatus === 'review' && <p className="dashboard-muted manager-order-help">
              Fulfillment updates are paused while the payment is under review.
            </p>}
          </section>
          {order.delivery && <section className="dashboard-panel manager-order-contact" aria-labelledby="manager-contact-heading">
            <h2 id="manager-contact-heading">Delivery details</h2>
            <address>
              <strong>{order.delivery.name}</strong><span>{order.delivery.address}</span>
              {order.delivery.city && <span>{order.delivery.city} {order.delivery.postcode}</span>}
              <a href={'tel:' + order.delivery.phone}>{order.delivery.phone}</a>
            </address>
          </section>}
          <section className="dashboard-panel" aria-labelledby="manager-order-timeline">
            <h2 id="manager-order-timeline">Order timeline</h2>
            <OrderTimeline events={order.statusHistory} status={order.fulfillmentStatus} />
          </section>
        </div>
        <OrderSummary summary={order} showLines title="Order summary" />
      </div>}
      {order && confirmation && <OrderConfirmation {...confirmation} order={order} error={error} pending={pending}
        fallbackFocus={() => heading.current} onCancel={() => setConfirmation(undefined)} onConfirm={() => void confirm()} />}
    </section>
  );
}

function OrderConfirmation({ action, order, ...props }: Confirmation & {
  order: ManagerOrder; pending: boolean; error?: string; fallbackFocus: () => HTMLElement | null;
  onCancel: () => void; onConfirm: () => void;
}) {
  const collect = 'collect' in action;
  const cancel = 'status' in action && action.status === 'cancelled';
  const label = collect ? 'Confirm collection' : cancel ? 'Cancel order' : stageAction[action.status] ?? 'Update order';
  return (
    <ConfirmDialog {...props} title={collect ? 'Collect cash and mark delivered?' : cancel ? 'Cancel this order?' : label + '?'}
      icon={collect ? Banknote : cancel ? XCircle : Truck} confirmLabel={label}
      cancelLabel={cancel ? 'Keep order' : 'Go back'} pendingLabel={collect ? 'Recording collection…' : 'Updating order…'}
      pendingStatus="Saving order changes…" confirmTone={cancel ? 'danger' : 'primary'}>
      {collect ? <>Confirm you received <strong>{price(order.totalPoisha / 100)}</strong> in cash. This records payment and completes delivery.</> :
        cancel ? 'The order will be cancelled and its reserved quantities will return to stock.' :
          <>The customer will see the new order status in their timeline.</>}
    </ConfirmDialog>
  );
}

export function ManageOrders() {
  const account = useOutletContext<Account>();
  const [params] = useSearchParams();
  const { id } = useParams();
  const page = customerHistoryPage(params);
  if (account.dashboard !== 'manager' || !account.storeId) return <Navigate replace to="/dashboard" />;
  if (id && !/^[a-f\d]{24}$/.test(id)) return (
    <section className="manager-page dashboard-page">
      <h1>Order not found</h1>
      <Link className="manager-order-back" to={pagePath(page)}><ArrowLeft size={18} aria-hidden="true" />Manage Orders</Link>
    </section>
  );
  const scope = { id: account.user.id, storeId: account.storeId };
  const scopeKey = scope.id + ':' + scope.storeId;
  return id ? <ManagerOrderDetails key={scopeKey + ':' + id} scope={scope} id={id} page={page} /> :
    <ManagerOrderList key={scopeKey} scope={scope} page={page} />;
}
